"""Unit tests for the fred tool.

Everything runs against a local stub load balancer and a fake SSH spawner;
no live network, no SSH host and no secrets are touched.

Run with:  python -m unittest discover -s tools/fred -p "test_fred.py" -v
"""

from __future__ import annotations

import json
import shlex
import socket
import subprocess
import tempfile
import threading
import time
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from fred import (
    DONE_MARKER,
    FredError,
    FredJobError,
    FredUnreachableError,
    JobHandle,
    Tools,
)

_SLOT_A = json.dumps(
    [{"id": 0, "n_ctx": 40960, "id_task": 111, "is_processing": False}]
).encode("utf-8")
_SLOT_B = json.dumps(
    [{"id": 0, "n_ctx": 40960, "id_task": 222, "is_processing": True}]
).encode("utf-8")


class _StubHandler(BaseHTTPRequestHandler):
    """Mimics the fred.lan:8080 nginx endpoint: /health, round-robining
    /slots, 415 on /, and a /bad path that always 503s."""

    slots_calls = 0
    lock = threading.Lock()

    def log_message(self, *args) -> None:
        pass

    def _send(self, code: int, body: bytes, ctype: str = "application/json") -> None:
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        if self.path == "/health":
            self._send(200, b'{"status":"ok"}')
        elif self.path == "/slots":
            with _StubHandler.lock:
                _StubHandler.slots_calls += 1
                n = _StubHandler.slots_calls
            self._send(200, _SLOT_A if n % 2 == 0 else _SLOT_B)
        elif self.path == "/bad":
            self._send(503, b'{"error":"down"}')
        else:
            self._send(415, b"Error: gzip is not supported by this browser", "text/plain")


class FakePopen:
    """Stand-in for subprocess.Popen: writes canned log text, then exits
    (or blocks until killed)."""

    def __init__(self, log_text: str = "", exit_code: int = 0, block: bool = False) -> None:
        self.log_text = log_text
        self.exit_code = exit_code
        self.block = block
        self.killed = False
        self.pid = 4242

    def write_to(self, fh) -> "FakePopen":
        if self.log_text:
            fh.write(self.log_text.encode("utf-8"))
            fh.flush()
        return self

    def wait(self, timeout=None):
        if not self.block:
            return self.exit_code
        end = time.monotonic() + (timeout if timeout is not None else 30)
        while time.monotonic() < end:
            if self.killed:
                return -9
            time.sleep(0.05)
        raise subprocess.TimeoutExpired(cmd="fake-ssh", timeout=timeout)

    def poll(self):
        return None if self.block else self.exit_code

    def kill(self) -> None:
        self.killed = True


def _closed_port() -> int:
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
    s.close()
    return port


class FredToolsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), _StubHandler)
        cls.port = cls.server.server_address[1]
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=5)

    def setUp(self) -> None:
        # ignore_cleanup_errors: a watcher thread may still hold the job
        # record open for a few ms on Windows; the temp dir is throwaway.
        self._tmp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.jobs_dir = self._tmp.name
        _StubHandler.slots_calls = 0

    def tearDown(self) -> None:
        time.sleep(0.15)  # let watcher threads finish writing records
        self._tmp.cleanup()

    def _tools(self, **kwargs) -> Tools:
        kwargs.setdefault("host", "127.0.0.1")
        kwargs.setdefault("port", self.port)
        kwargs.setdefault("jobs_dir", self.jobs_dir)
        return Tools(**kwargs)

    def _patch_spawn(self, tools: Tools, fake: FakePopen) -> list:
        captured: list = []

        def _spawn(argv, stdout_fh):
            captured.append(argv)
            return fake.write_to(stdout_fh)

        tools._spawn = _spawn  # type: ignore[assignment]
        return captured

    # ------------------------------------------------------------- health()

    def test_health_reachable_and_reports_backends(self) -> None:
        tools = self._tools(slot_samples=4)
        report = tools.health()
        self.assertTrue(report.reachable)
        self.assertEqual(report.status_code, 200)
        self.assertIsNone(report.error)
        id_tasks = {s.id_task for s in report.slots}
        self.assertEqual(id_tasks, {111, 222}, "both LB backends should be seen")
        busy = {s.id_task: s.busy for s in report.slots}
        self.assertFalse(busy[111])
        self.assertTrue(busy[222])

    def test_health_unreachable_fails_clearly(self) -> None:
        tools = self._tools(port=_closed_port())
        report = tools.health()
        self.assertFalse(report.reachable)
        self.assertIn("unreachable", report.error or "")
        self.assertIn("127.0.0.1", report.error or "")

    def test_health_http_error_is_reported(self) -> None:
        tools = self._tools(health_path="/bad")
        report = tools.health()
        self.assertFalse(report.reachable)
        self.assertIn("503", report.error or "")

    def test_list_slots_dedupes_backends(self) -> None:
        tools = self._tools(slot_samples=5)
        slots = tools.list_slots()
        self.assertEqual({s.id_task for s in slots}, {111, 222})
        self.assertEqual(sum(s.samples for s in slots), 5)

    def test_list_slots_raises_when_nothing_answers(self) -> None:
        tools = self._tools(port=_closed_port())
        with self.assertRaises(FredError) as ctx:
            tools.list_slots()
        self.assertIn("could not list fred slots", str(ctx.exception))

    # --------------------------------------------------------- submit_task()

    def test_submit_validates_arguments(self) -> None:
        tools = self._tools()
        with self.assertRaises(FredJobError):
            tools.submit_task("", folder="~/x")
        with self.assertRaises(FredJobError):
            tools.submit_task("do stuff", folder="")
        with self.assertRaises(FredJobError):
            tools.submit_task("do stuff", folder="~/x", timeout_minutes=0)

    def test_submit_fails_clearly_when_endpoint_down(self) -> None:
        tools = self._tools(port=_closed_port())
        with self.assertRaises(FredUnreachableError) as ctx:
            tools.submit_task("do stuff", folder="~/x")
        self.assertIn("unreachable", str(ctx.exception))
        self.assertIn("not submitted", str(ctx.exception))

    def test_submit_status_result_flow(self) -> None:
        tools = self._tools()
        fake = FakePopen(log_text="working on it\npong\n" + DONE_MARKER + " 0\n")
        self._patch_spawn(tools, fake)
        handle = tools.submit_task("Reply with pong", folder="~/smoke")
        self.assertIsInstance(handle, JobHandle)
        st = tools.status(handle)
        self.assertEqual(st.state, "done")
        self.assertEqual(st.exit_code, 0)
        self.assertIn("pong", st.tail)
        res = tools.result(handle)
        self.assertEqual(res.state, "done")
        self.assertIn("pong", res.output)
        self.assertNotIn(DONE_MARKER, res.output)
        self.assertTrue(Path(res.logs_path).exists())
        self.assertIsNone(res.error)

    def test_failed_exit_code_surfaces(self) -> None:
        tools = self._tools()
        fake = FakePopen(log_text="boom\n" + DONE_MARKER + " 1\n", exit_code=1)
        self._patch_spawn(tools, fake)
        handle = tools.submit_task("do stuff", folder="~/x")
        res = tools.result(handle)
        self.assertEqual(res.state, "failed")
        self.assertEqual(res.exit_code, 1)
        self.assertIn("exited with code 1", res.error or "")

    def test_marker_reconciles_untracked_job(self) -> None:
        tools = self._tools()
        fake = FakePopen(log_text="half output\n" + DONE_MARKER + " 3\n", block=True)
        self._patch_spawn(tools, fake)
        handle = tools.submit_task("do stuff", folder="~/x")
        st = tools.status(handle)
        self.assertEqual(st.state, "failed")
        self.assertEqual(st.exit_code, 3)
        fake.killed = True

    def test_timeout_state_and_partial_output(self) -> None:
        tools = self._tools()
        fake = FakePopen(log_text="partial work...\n", block=True)
        self._patch_spawn(tools, fake)
        handle = tools.submit_task("do stuff", folder="~/x", timeout_minutes=30)
        # Wind the clock: pretend the job was submitted two hours ago.
        record_path = Path(self.jobs_dir) / f"{handle.job_id}.json"
        record = json.loads(record_path.read_text(encoding="utf-8"))
        record["submitted_at"] = "2026-12-27T00:00:00+00:00"
        record_path.write_text(json.dumps(record), encoding="utf-8")
        st = tools.status(handle)
        self.assertEqual(st.state, "timeout")
        self.assertTrue(fake.killed, "ssh process should be killed on timeout")
        res = tools.result(handle)
        self.assertEqual(res.state, "timeout")
        self.assertIn("partial work", res.output)
        self.assertIn("timeout", res.error or "")
        fake.killed = True

    def test_remote_timeout_rc_maps_to_timeout_state(self) -> None:
        tools = self._tools()
        fake = FakePopen(log_text="slow work...\n" + DONE_MARKER + " 124\n", block=True)
        self._patch_spawn(tools, fake)
        handle = tools.submit_task("do stuff", folder="~/x")
        st = tools.status(handle)
        self.assertEqual(st.state, "timeout")
        self.assertEqual(st.exit_code, 124)
        res = tools.result(handle)
        self.assertEqual(res.state, "timeout")
        self.assertIn("timeout", res.error or "")
        self.assertIn("slow work", res.output)
        fake.killed = True

    def test_unknown_job_raises(self) -> None:
        tools = self._tools()
        with self.assertRaises(FredJobError):
            tools.status("no-such-job")
        with self.assertRaises(FredJobError):
            tools.result("no-such-job")

    # ------------------------------------------------------- remote script

    def test_remote_script_is_safely_quoted(self) -> None:
        tools = self._tools()
        fake = FakePopen(exit_code=0)
        captured = self._patch_spawn(tools, fake)
        nasty = "it's a `test`; echo pwned && rm -rf /"
        handle = tools.submit_task(
            nasty, folder="~/my project", repo="https://example.com/r.git", branch="feat/x"
        )
        self.assertEqual(len(captured), 1)
        argv = captured[0]
        self.assertTrue(argv[0].lower().endswith(("ssh", "ssh.exe")))
        self.assertEqual(argv[-2], "jonlo@127.0.0.1")
        script = argv[-1]
        self.assertIn(shlex.quote(nasty), script, "task must be single-quoted")
        self.assertIn("echo pwned", script)  # inside the quoted task, not executed
        self.assertIn("git clone https://example.com/r.git ~/'my project'", script)
        self.assertIn("git checkout feat/x", script)
        self.assertIn(DONE_MARKER, script)
        self.assertIn(handle.job_id, script)  # job id used as the opencode --title
        self.assertIn("1800", script)  # 30-minute timeout wrapper
        self.assertIn(
            "$HOME/.opencode/bin/opencode", script
        )  # prefer the user-level binary over an older PATH one
        self.assertEqual(tools.status(handle).state, "done")
        fake.killed = True

    def test_remote_script_tilde_and_plain_folder(self) -> None:
        tools = self._tools()
        fake = FakePopen(exit_code=0)
        captured = self._patch_spawn(tools, fake)
        tools.submit_task("t", folder="~/plain")
        self.assertIn("cd ~/plain ", captured[0][-1])
        captured.clear()
        tools.submit_task("t", folder="/home/jonlo/work")
        self.assertIn("cd /home/jonlo/work ", captured[0][-1])
        captured.clear()
        tools.submit_task("t", folder="~")
        self.assertIn("cd ~ ", captured[0][-1])
        fake.killed = True

    def test_launch_does_not_wait_on_stdin_and_uses_auto(self) -> None:
        tools = self._tools()
        fake = FakePopen(exit_code=0)
        captured = self._patch_spawn(tools, fake)
        tools.submit_task("t", folder="~/plain")
        argv = captured[0]
        self.assertIn("-n", argv, "ssh must not leave the remote stdin open")
        self.assertLess(argv.index("-n"), len(argv) - 1)
        script = argv[-1]
        self.assertIn('"$OPENCODE" run --auto --title ', script)
        self.assertIn("</dev/null", script)
        self.assertIn("GITHUB_PAT", script)
        self.assertNotIn("ghp_", script)
        fake.killed = True

    # ------------------------------------------------- Codex review fixes

    def test_record_writes_are_atomic_under_concurrency(self) -> None:
        # Codex finding: _write_record used to truncate-then-write, so a
        # concurrent _read_record could observe empty/partial JSON and report
        # an existing job as unknown. Atomic os.replace() publication must
        # keep every reader seeing a complete record.
        tools = self._tools()
        fake = FakePopen(block=True)  # watcher stays blocked; only our writer writes
        self._patch_spawn(tools, fake)
        handle = tools.submit_task("t", folder="~/x")
        job_id = handle.job_id
        stop = threading.Event()

        def writer():
            i = 0
            while not stop.is_set():
                i += 1
                tools._write_record(
                    {
                        "job_id": job_id,
                        "folder": "~/x",
                        "repo": "",
                        "branch": "",
                        "task": "t",
                        "submitted_at": "2026-12-27T00:00:00+00:00",
                        "timeout_minutes": 30,
                        "log_path": "x.log",
                        "state": "running",
                        "exit_code": None,
                        "finished_at": None,
                        "pid": None,
                        "blob": "x" * 8192,
                        "seq": i,
                    }
                )

        t = threading.Thread(target=writer, daemon=True)
        t.start()
        try:
            for _ in range(200):
                rec = tools._read_record(job_id)
                self.assertIsNotNone(rec, "reader must never see a partial record")
                self.assertIsInstance(rec, dict)
                self.assertEqual(rec.get("job_id"), job_id)
        finally:
            stop.set()
            t.join(timeout=5)
            fake.killed = True

    def test_setup_failures_emit_completion_marker(self) -> None:
        # Codex finding: explicit exit 66/67/68 for folder/branch setup
        # failures used to bypass the completion marker, so a later CLI
        # invocation (whose watcher is gone) could never reconcile the job
        # and would wrongly report it as running-then-timeout. An EXIT trap
        # must publish the marker on every exit path.
        tools = self._tools()
        fake = FakePopen(exit_code=0)
        captured = self._patch_spawn(tools, fake)
        tools.submit_task("t", folder="~/x", branch="feat/x")
        script = captured[0][-1]
        expected_trap = "trap " + shlex.quote(f"echo {DONE_MARKER} $?") + " EXIT"
        self.assertIn(expected_trap, script)
        self.assertIn("exit 66", script)
        self.assertIn("exit 67", script)
        self.assertIn("exit 68", script)
        fake.killed = True

    def test_folder_and_branch_apostrophes_are_quoted_in_diagnostics(self) -> None:
        # Codex finding: folder/branch values interpolated into the
        # single-quoted diagnostic messages broke the generated script when
        # they contained an apostrophe (bash parses those lines even on
        # success, so the job never started). Each whole diagnostic must be
        # shlex.quote()d.
        tools = self._tools()
        fake = FakePopen(exit_code=0)
        captured = self._patch_spawn(tools, fake)
        tricky_folder = "/home/jonlo/Jon's project"
        tricky_branch = "feat/Jon's branch"
        tools.submit_task("t", folder=tricky_folder, branch=tricky_branch)
        script = captured[0][-1]
        folder_diag = f"fred: working folder not found: {tricky_folder}"
        branch_diag = f"fred: cannot check out branch {tricky_branch}"
        self.assertIn(shlex.quote(folder_diag), script)
        self.assertIn(shlex.quote(branch_diag), script)
        # The raw, unquoted interpolation must not survive.
        self.assertNotIn("Jon's project' >&2", script)
        self.assertNotIn("Jon's branch' >&2", script)
        fake.killed = True


if __name__ == "__main__":
    unittest.main()
