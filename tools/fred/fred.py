"""fred - private Tess tool for handing coding jobs to Fred (histbane).

Fred is Jon's coding machine. An nginx load balancer on fred.lan:8080 fronts
the llama.cpp backends that opencode talks to, and opencode itself is run
over SSH inside folders in Jon's jonlo home folder on Fred.

This module is dependency-free (Python standard library only) and never
stores, prints or requires secrets: HTTP calls carry no credentials, SSH
uses whatever key or agent the local user already has, and opencode's
GitHub PAT stays entirely on Fred.

Library usage:

    from fred import Tools

    tools = Tools()
    print(tools.health())                      # reachable? which slots answered?
    handle = tools.submit_task(                # run opencode on Fred
        "Fix the failing tests", folder="~/my-project")
    print(tools.status(handle))                # poll
    print(tools.result(handle))                # final output + log path

CLI usage:

    python fred.py health
    python fred.py slots
    python fred.py submit "Fix the failing tests" --folder ~/my-project
    python fred.py status <job_id>
    python fred.py result <job_id>

Notes on the load balancer: nginx adds no backend-identifying headers, so
backends are told apart by the fingerprint of their /slots response (slot id,
n_ctx and id_task). health() and list_slots() sample /slots a few times and
report the distinct backend slots that answered.

Notes on the remote binary: the job script runs ~/.opencode/bin/opencode when
it exists, else whatever "opencode" is on PATH. The user-level install is the
one that owns the state database in ~/.local/share/opencode; an older system
binary can fail to read its schema ("Database is not empty and has no session
table").
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shlex
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import uuid
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional
from urllib import error as urlerror
from urllib import request as urlrequest

__version__ = "1.0.0"

DEFAULT_HOST = "fred.lan"
DEFAULT_PORT = 8080
DEFAULT_SSH_USER = "jonlo"
DEFAULT_HTTP_TIMEOUT = 5.0
DEFAULT_SLOT_SAMPLES = 4
DONE_MARKER = "__FRED_JOB_DONE__"

_JOB_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*$")


class FredError(Exception):
    """Base error for the fred tool."""


class FredUnreachableError(FredError):
    """Raised when the fred.lan endpoint cannot be reached."""


class FredJobError(FredError):
    """Raised for bad job handles, arguments or job state."""


@dataclass
class SlotInfo:
    """One backend slot observed behind the load balancer."""

    slot_id: int
    n_ctx: int
    id_task: int
    busy: bool
    samples: int = 1
    last_seen: str = ""


@dataclass
class HealthReport:
    """Result of a health() check."""

    reachable: bool
    status_code: Optional[int]
    latency_ms: Optional[float]
    error: Optional[str]
    slots: list
    slots_error: Optional[str]
    checked_at: str


@dataclass
class JobHandle:
    """Handle returned by submit_task(); pass it to status()/result()."""

    job_id: str
    folder: str
    log_path: str
    submitted_at: str
    timeout_minutes: int


@dataclass
class JobStatus:
    """Snapshot of a job, as returned by status()."""

    job_id: str
    state: str  # running | done | failed | timeout
    exit_code: Optional[int]
    elapsed_seconds: float
    log_bytes: int
    tail: list
    finished_at: Optional[str]


@dataclass
class JobResult:
    """Final output of a job, as returned by result()."""

    job_id: str
    state: str
    exit_code: Optional[int]
    output: str
    logs_path: str
    error: Optional[str]


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


class Tools:
    """Public interface of the fred tool.

    All HTTP calls use a short timeout (http_timeout seconds, default 5) and
    fail clearly when fred.lan is unreachable. No secrets are ever read,
    stored or printed by this class.
    """

    def __init__(
        self,
        host: str = DEFAULT_HOST,
        port: int = DEFAULT_PORT,
        ssh_user: str = DEFAULT_SSH_USER,
        http_timeout: float = DEFAULT_HTTP_TIMEOUT,
        slot_samples: int = DEFAULT_SLOT_SAMPLES,
        jobs_dir: Optional[str] = None,
        health_path: str = "/health",
        ssh_options: Optional[list] = None,
    ) -> None:
        self.host = host
        self.port = int(port)
        self.ssh_user = ssh_user
        self.http_timeout = float(http_timeout)
        self.slot_samples = max(1, int(slot_samples))
        self.health_path = health_path
        self.jobs_dir = (
            Path(jobs_dir) if jobs_dir else Path(__file__).resolve().parent / "jobs"
        )
        self.ssh_options = list(
            ssh_options
            if ssh_options is not None
            else [
                "BatchMode=yes",
                "ConnectTimeout=8",
                "StrictHostKeyChecking=accept-new",
                "ServerAliveInterval=15",
                "ServerAliveCountMax=4",
                "RequestTTY=no",
            ]
        )
        self._procs: dict = {}
        # Serialises read-modify-write of a job record so the watcher thread
        # and status()/result() polling cannot interleave their updates.
        self._record_lock = threading.Lock()

    # ------------------------------------------------------------------ HTTP

    def _request(self, path: str) -> tuple:
        """GET one path on the fred endpoint; returns (status, body, latency_ms).

        Raises FredUnreachableError when the endpoint cannot be reached at all.
        HTTP error responses (4xx/5xx) are returned, not raised.
        """
        url = f"http://{self.host}:{self.port}{path}"
        req = urlrequest.Request(
            url,
            headers={"User-Agent": "tess-fred/" + __version__, "Accept": "application/json"},
        )
        start = time.monotonic()
        try:
            with urlrequest.urlopen(req, timeout=self.http_timeout) as resp:
                body = resp.read()
                return resp.status, body, (time.monotonic() - start) * 1000.0
        except urlerror.HTTPError as exc:
            try:
                body = exc.read()
            except OSError:
                body = b""
            return exc.code, body, (time.monotonic() - start) * 1000.0
        except (urlerror.URLError, OSError) as exc:
            reason = getattr(exc, "reason", exc)
            raise FredUnreachableError(
                f"{self.host}:{self.port} unreachable: {reason}"
            ) from exc

    def _sample_slots(self) -> tuple:
        """Sample /slots several times; returns (list_of_SlotInfo, first_error).

        The nginx load balancer round-robins between backends, so repeated
        samples reveal the distinct backends. Backends are fingerprinted by
        (slot id, n_ctx, id_task) because nginx sends no identity headers.
        """
        seen: dict = {}
        first_error: Optional[str] = None
        for _ in range(self.slot_samples):
            try:
                status, body, _latency = self._request("/slots")
                if status != 200:
                    raise FredError(f"/slots returned HTTP {status}")
                data = json.loads(body.decode("utf-8", errors="replace"))
                if not isinstance(data, list):
                    raise FredError("/slots payload is not a JSON list")
                now = _utc_now_iso()
                for item in data:
                    if not isinstance(item, dict):
                        continue
                    slot = SlotInfo(
                        slot_id=int(item.get("id", -1)),
                        n_ctx=int(item.get("n_ctx", 0)),
                        id_task=int(item.get("id_task", -1)),
                        busy=bool(item.get("is_processing", False)),
                        samples=1,
                        last_seen=now,
                    )
                    key = (slot.slot_id, slot.n_ctx, slot.id_task)
                    if key in seen:
                        seen[key].samples += 1
                        seen[key].busy = seen[key].busy or slot.busy
                        seen[key].last_seen = now
                    else:
                        seen[key] = slot
            except (FredError, ValueError, json.JSONDecodeError, OSError) as exc:
                if first_error is None:
                    first_error = str(exc)
        return list(seen.values()), first_error

    # ------------------------------------------------------------- public API

    def health(self) -> HealthReport:
        """Check the fred.lan endpoint is reachable and report which backend
        slots answered. Never raises for unreachability: the report carries
        reachable=False plus a clear error message instead."""
        checked = _utc_now_iso()
        try:
            status, _body, latency = self._request(self.health_path)
        except FredUnreachableError as exc:
            return HealthReport(False, None, None, str(exc), [], None, checked)
        if status < 200 or status >= 300:
            return HealthReport(
                False,
                status,
                round(latency, 1),
                f"fred endpoint returned HTTP {status}",
                [],
                None,
                checked,
            )
        slots, slots_error = self._sample_slots()
        return HealthReport(True, status, round(latency, 1), None, slots, slots_error, checked)

    def list_slots(self) -> list:
        """Show the load balancer backends: the distinct backend slots that
        answered /slots during sampling. Raises FredError when nothing could
        be fetched at all."""
        slots, err = self._sample_slots()
        if err is not None and not slots:
            raise FredError(f"could not list fred slots: {err}")
        return slots

    def submit_task(
        self,
        task: str,
        folder: str,
        repo: str = "",
        branch: str = "",
        timeout_minutes: int = 30,
    ) -> JobHandle:
        """SSH into Fred and run opencode with the task inside the given
        folder; returns a job handle for status()/result().

        folder is the working directory on Fred ('~', '~/x' or an absolute
        path; it must exist unless repo is given). repo is an optional git
        URL or path that is cloned into folder. branch, when given, is
        checked out in the folder (which must then be a git repository).

        Raises FredUnreachableError when the fred endpoint is down, and
        FredJobError for invalid arguments.
        """
        task = (task or "").strip()
        folder = (folder or "").strip()
        if not task:
            raise FredJobError("task must not be empty")
        if not folder:
            raise FredJobError("folder must not be empty")
        timeout_minutes = int(timeout_minutes)
        if timeout_minutes <= 0:
            raise FredJobError("timeout_minutes must be positive")

        report = self.health()
        if not report.reachable:
            raise FredUnreachableError(
                f"fred endpoint is unreachable ({report.error}); task not submitted"
            )

        job_id = (
            f"fred-{datetime.now(timezone.utc):%Y%m%d-%H%M%S}Z-{uuid.uuid4().hex[:6]}"
        )
        self.jobs_dir.mkdir(parents=True, exist_ok=True)
        log_path = self.jobs_dir / f"{job_id}.log"
        script = self._build_remote_script(
            task, folder, repo.strip(), branch.strip(), job_id, timeout_minutes
        )
        argv = self._ssh_argv(script)
        with open(log_path, "wb") as log_fh:
            proc = self._spawn(argv, log_fh)

        record = {
            "job_id": job_id,
            "folder": folder,
            "repo": repo.strip(),
            "branch": branch.strip(),
            "task": task,
            "submitted_at": _utc_now_iso(),
            "timeout_minutes": timeout_minutes,
            "log_path": str(log_path),
            "state": "running",
            "exit_code": None,
            "finished_at": None,
            "pid": getattr(proc, "pid", None),
        }
        self._write_record(record)
        self._procs[job_id] = proc
        threading.Thread(
            target=self._watch,
            args=(job_id, proc, timeout_minutes * 60),
            daemon=True,
        ).start()
        return JobHandle(
            job_id=job_id,
            folder=folder,
            log_path=str(log_path),
            submitted_at=record["submitted_at"],
            timeout_minutes=timeout_minutes,
        )

    def status(self, handle) -> JobStatus:
        """Poll a job's progress. Accepts a JobHandle or a job id string."""
        job_id = self._job_id_of(handle)
        record = self._read_record(job_id)
        if record is None:
            raise FredJobError(f"unknown fred job {job_id!r}")
        state = record["state"]
        proc = self._procs.get(job_id)

        if state == "running" and proc is not None:
            rc = proc.poll()
            if rc is not None:
                self._finalize(job_id, self._state_for_rc(rc), rc)
                record = self._read_record(job_id) or record
                state = record["state"]

        if state == "running":
            marker_rc = self._scan_marker(record["log_path"])
            if marker_rc is not None:
                with self._record_lock:
                    record = self._read_record(job_id) or record
                    if record.get("state") == "running":
                        record["state"] = self._state_for_rc(marker_rc)
                        record["exit_code"] = marker_rc
                        record["finished_at"] = _utc_now_iso()
                        self._write_record(record)
                    state = record.get("state", state)

        if state == "running" and self._elapsed_seconds(record) > record["timeout_minutes"] * 60:
            self._finalize(job_id, "timeout", None, killed=proc)
            record = self._read_record(job_id) or record
            state = record["state"]

        log_path = Path(record["log_path"])
        log_bytes = log_path.stat().st_size if log_path.exists() else 0
        return JobStatus(
            job_id=job_id,
            state=state,
            exit_code=record.get("exit_code"),
            elapsed_seconds=round(self._elapsed_seconds(record), 1),
            log_bytes=log_bytes,
            tail=self._tail_lines(record["log_path"], 20),
            finished_at=record.get("finished_at"),
        )

    def result(self, handle) -> JobResult:
        """Fetch a job's final output and logs. Waits (polling every 2 s)
        while the job is still running, up to its timeout; returns partial
        output with state 'timeout' when the deadline passes."""
        job_id = self._job_id_of(handle)
        record = self._read_record(job_id)
        if record is None:
            raise FredJobError(f"unknown fred job {job_id!r}")
        st = self.status(job_id)
        remaining = record["timeout_minutes"] * 60 + 90 - st.elapsed_seconds
        deadline = time.monotonic() + max(1.0, remaining)
        while st.state == "running" and time.monotonic() < deadline:
            time.sleep(2)
            st = self.status(job_id)
        if st.state == "running":
            st = self.status(job_id)

        error: Optional[str] = None
        if st.state == "failed":
            error = f"opencode exited with code {st.exit_code}"
        elif st.state == "timeout":
            error = (
                f"job exceeded its {record['timeout_minutes']}-minute timeout; "
                "partial output follows"
            )
        return JobResult(
            job_id=job_id,
            state=st.state,
            exit_code=st.exit_code,
            output=self._read_log_without_marker(record["log_path"]),
            logs_path=record["log_path"],
            error=error,
        )

    # ------------------------------------------------------------- internals

    def _job_id_of(self, handle) -> str:
        job_id = handle.job_id if isinstance(handle, JobHandle) else str(handle)
        if not _JOB_ID_RE.match(job_id):
            raise FredJobError(f"invalid fred job id {job_id!r}")
        return job_id

    def _record_path(self, job_id: str) -> Path:
        return self.jobs_dir / f"{job_id}.json"

    def _read_record(self, job_id: str) -> Optional[dict]:
        path = self._record_path(job_id)
        if not path.exists():
            return None
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            return None

    def _write_record(self, record: dict) -> None:
        # Publish atomically: write a temp file in the same directory and
        # os.replace() it over the record. A reader (status()/result() in
        # this or another process, or the watcher thread) then only ever
        # sees the old or the new complete JSON, never a truncated file.
        self.jobs_dir.mkdir(parents=True, exist_ok=True)
        path = self._record_path(record["job_id"])
        fd, tmp_name = tempfile.mkstemp(dir=str(self.jobs_dir), suffix=".tmp")
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as fh:
                fh.write(json.dumps(record, indent=2))
            # os.replace() is atomic, but on Windows it is denied while a
            # concurrent reader still holds the destination open (Python
            # opens files without FILE_SHARE_DELETE). The reader's handle
            # closes within milliseconds, so retry briefly instead of
            # failing the whole write.
            for attempt in range(50):
                try:
                    os.replace(tmp_name, path)
                    break
                except PermissionError:
                    if attempt == 49:
                        raise
                    time.sleep(0.02)
        except BaseException:
            try:
                os.unlink(tmp_name)
            except OSError:
                pass
            raise

    @staticmethod
    def _elapsed_seconds(record: dict) -> float:
        submitted = datetime.fromisoformat(record["submitted_at"])
        return max(0.0, (datetime.now(timezone.utc) - submitted).total_seconds())

    def _ssh_argv(self, script: str) -> list:
        ssh = shutil.which("ssh") or "ssh"
        target = f"{self.ssh_user}@{self.host}"
        # -n: redirect ssh's own stdin from /dev/null (NUL on Windows). Without
        # it, Windows OpenSSH leaves the remote stdin open and "opencode run",
        # which reads a non-TTY stdin, waits forever before creating a session.
        return [ssh, "-n"] + [f"-o{opt}" for opt in self.ssh_options] + [target, script]

    def _spawn(self, argv: list, stdout_fh) -> subprocess.Popen:
        return subprocess.Popen(
            argv,
            stdout=stdout_fh,
            stderr=subprocess.STDOUT,
            stdin=subprocess.DEVNULL,
        )

    def _remote_cd(self, folder: str) -> str:
        """Quote a remote working directory, keeping a leading ~ unquoted so
        the remote shell expands it."""
        if folder == "~":
            return "~"
        if folder.startswith("~/") and len(folder) > 2:
            return "~/" + shlex.quote(folder[2:])
        return shlex.quote(folder)

    def _build_remote_script(
        self,
        task: str,
        folder: str,
        repo: str,
        branch: str,
        job_id: str,
        timeout_minutes: int,
    ) -> str:
        q = shlex.quote
        cd_target = self._remote_cd(folder)
        seconds = int(timeout_minutes) * 60
        lines = ["set -u"]
        # Publish the completion marker on EVERY exit path, including the
        # setup failures below (exit 66/67/68). Without this, a job that
        # dies before opencode runs leaves no marker, and a later CLI
        # invocation (whose watcher is gone) would report it as running
        # until the deadline and then wrongly as a timeout.
        lines.append(f"trap {q(f'echo {DONE_MARKER} $?')} EXIT")
        if repo:
            lines.append(f"git clone {q(repo)} {cd_target}")
        # Diagnostic messages interpolate user-supplied values; quote each
        # whole message so an apostrophe in a folder or branch name cannot
        # break the shell string (bash parses these lines even on success).
        cd_diag = f"fred: working folder not found: {folder}"
        lines.append(f"cd {cd_target} || {{ echo {q(cd_diag)} >&2; exit 66; }}")
        if branch:
            lines.append(
                "git rev-parse --git-dir >/dev/null 2>&1 || "
                + f"{{ echo {q('fred: branch requested but folder is not a git repository')} >&2; exit 67; }}"
            )
            lines.append("git fetch origin >/dev/null 2>&1 || true")
            checkout_diag = f"fred: cannot check out branch {branch}"
            lines.append(
                f"git checkout {q(branch)} || {{ echo {q(checkout_diag)} >&2; exit 68; }}"
            )
        # Prefer the user-level install: it owns the state database in
        # ~/.local/share/opencode, and an older binary on PATH (e.g. a system
        # /usr/local/bin/opencode) can fail to read its schema.
        lines.append(
            'if [ -x "$HOME/.opencode/bin/opencode" ]; then '
            'OPENCODE="$HOME/.opencode/bin/opencode"; else OPENCODE="opencode"; fi'
        )
        # A non-interactive SSH command does not read ~/.zshrc, which is where
        # Fred exports GITHUB_PAT / GITHUB_PERSONAL_ACCESS_TOKEN. Load each
        # variable from its own export line only when that variable is unset,
        # so a token already in the environment is never overwritten. Values
        # are never printed.
        lines.append(
            'if [ -r "$HOME/.zshrc" ]; then '
            'if [ -z "${GITHUB_PAT:-}" ]; then '
            '_fred_tok="$(grep -E "^[[:space:]]*export[[:space:]]+GITHUB_PAT=" "$HOME/.zshrc" | tail -n 1 || true)"; '
            'if [ -n "$_fred_tok" ]; then eval "$_fred_tok"; fi; fi; '
            'if [ -z "${GITHUB_PERSONAL_ACCESS_TOKEN:-}" ]; then '
            '_fred_tok="$(grep -E "^[[:space:]]*export[[:space:]]+GITHUB_PERSONAL_ACCESS_TOKEN=" "$HOME/.zshrc" | tail -n 1 || true)"; '
            'if [ -n "$_fred_tok" ]; then eval "$_fred_tok"; fi; fi; '
            'unset _fred_tok; fi'
        )
        lines.append(
            'if [ -z "${GITHUB_PAT:-}" ] && [ -n "${GITHUB_PERSONAL_ACCESS_TOKEN:-}" ]; then '
            'GITHUB_PAT="$GITHUB_PERSONAL_ACCESS_TOKEN"; fi'
        )
        lines.append(
            'if [ -z "${GITHUB_PERSONAL_ACCESS_TOKEN:-}" ] && [ -n "${GITHUB_PAT:-}" ]; then '
            'GITHUB_PERSONAL_ACCESS_TOKEN="$GITHUB_PAT"; fi'
        )
        lines.append('export GITHUB_PAT GITHUB_PERSONAL_ACCESS_TOKEN 2>/dev/null || true')
        # --auto: approve permissions that are not explicitly denied, as the
        # successful non-interactive opencode runs on Fred do. </dev/null: never
        # wait on the SSH stdin pipe, even if the client leaves it open.
        lines.append(
            f"timeout --signal=TERM --kill-after=30s {seconds} "
            f'"$OPENCODE" run --auto --title {job_id} {q(task)} </dev/null'
        )
        # The EXIT trap above emits the marker with this status.
        lines.append("exit $?")
        return "\n".join(lines) + "\n"

    def _watch(self, job_id: str, proc, timeout_seconds: int) -> None:
        try:
            rc = proc.wait(timeout=timeout_seconds)
        except subprocess.TimeoutExpired:
            self._finalize(job_id, "timeout", None, killed=proc)
            return
        except Exception:
            self._finalize(job_id, "failed", None)
            return
        self._finalize(job_id, self._state_for_rc(rc), rc)

    @staticmethod
    def _state_for_rc(rc: Optional[int]) -> str:
        if rc == 0:
            return "done"
        if rc == 124:  # the remote coreutils timeout killed the command
            return "timeout"
        return "failed"

    def _finalize(self, job_id: str, state: str, exit_code, killed=None) -> None:
        # The whole read-modify-write runs under the record lock so two
        # competing finalisers (watcher thread vs. a status() poll) cannot
        # overwrite each other's update; the second one sees a terminal
        # state and becomes a no-op.
        with self._record_lock:
            record = self._read_record(job_id)
            if record is None or record.get("state") in ("done", "failed", "timeout"):
                self._procs.pop(job_id, None)
                return
            if killed is not None:
                try:
                    killed.kill()
                except OSError:
                    pass
                try:
                    killed.wait(timeout=10)
                except Exception:
                    pass
            record["state"] = state
            record["exit_code"] = exit_code
            record["finished_at"] = _utc_now_iso()
            self._write_record(record)
            self._procs.pop(job_id, None)

    def _scan_marker(self, log_path: str) -> Optional[int]:
        path = Path(log_path)
        if not path.exists():
            return None
        try:
            with open(path, "rb") as fh:
                fh.seek(max(0, path.stat().st_size - 4096))
                chunk = fh.read().decode("utf-8", errors="replace")
        except OSError:
            return None
        rc: Optional[int] = None
        for line in chunk.splitlines():
            if line.startswith(DONE_MARKER):
                parts = line.split()
                if len(parts) == 2:
                    try:
                        rc = int(parts[1])
                    except ValueError:
                        rc = None
        return rc

    @staticmethod
    def _tail_lines(log_path: str, count: int) -> list:
        path = Path(log_path)
        if not path.exists():
            return []
        try:
            text = path.read_text(encoding="utf-8", errors="replace")
        except OSError:
            return []
        return text.splitlines()[-count:]

    @staticmethod
    def _read_log_without_marker(log_path: str) -> str:
        path = Path(log_path)
        if not path.exists():
            return ""
        text = path.read_text(encoding="utf-8", errors="replace")
        kept = [
            line
            for line in text.splitlines()
            if not line.startswith(DONE_MARKER)
        ]
        return "\n".join(kept)


def main(argv: Optional[list] = None) -> int:
    parser = argparse.ArgumentParser(
        prog="fred",
        description="Hand coding jobs to the Fred (histbane) machine via SSH + opencode.",
    )
    parser.add_argument("--host", default=DEFAULT_HOST)
    parser.add_argument("--port", type=int, default=DEFAULT_PORT)
    parser.add_argument("--ssh-user", default=DEFAULT_SSH_USER)
    parser.add_argument("--http-timeout", type=float, default=DEFAULT_HTTP_TIMEOUT)
    parser.add_argument("--slot-samples", type=int, default=DEFAULT_SLOT_SAMPLES)
    parser.add_argument("--jobs-dir", default=None)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("health", help="check the endpoint and list answering backend slots")
    sub.add_parser("slots", help="list the load balancer backends")
    ps = sub.add_parser("submit", help="run an opencode task on Fred")
    ps.add_argument("task")
    ps.add_argument("--folder", required=True)
    ps.add_argument("--repo", default="")
    ps.add_argument("--branch", default="")
    ps.add_argument("--timeout-minutes", type=int, default=30)
    pst = sub.add_parser("status", help="poll a job")
    pst.add_argument("job_id")
    pr = sub.add_parser("result", help="fetch a job's final output and logs")
    pr.add_argument("job_id")
    args = parser.parse_args(argv)

    tools = Tools(
        host=args.host,
        port=args.port,
        ssh_user=args.ssh_user,
        http_timeout=args.http_timeout,
        slot_samples=args.slot_samples,
        jobs_dir=args.jobs_dir,
    )
    try:
        if args.command == "health":
            report = tools.health()
            print(json.dumps(asdict(report), indent=2))
            return 0 if report.reachable else 2
        if args.command == "slots":
            print(json.dumps([asdict(s) for s in tools.list_slots()], indent=2))
            return 0
        if args.command == "submit":
            handle = tools.submit_task(
                args.task,
                args.folder,
                repo=args.repo,
                branch=args.branch,
                timeout_minutes=args.timeout_minutes,
            )
            print(json.dumps(asdict(handle), indent=2))
            return 0
        if args.command == "status":
            print(json.dumps(asdict(tools.status(args.job_id)), indent=2))
            return 0
        if args.command == "result":
            res = tools.result(args.job_id)
            print(json.dumps(asdict(res), indent=2))
            return 0 if res.state == "done" else 1
    except FredError as exc:
        print(f"fred: {exc}", file=sys.stderr)
        return 1
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
