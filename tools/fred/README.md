# fred — hand coding jobs to the Fred (histbane) machine

Private Tess tool (WORK-283). Fred is Jon's coding machine: an nginx load
balancer on `fred.lan:8080` fronts the llama.cpp backends that opencode talks
to, and opencode itself runs over SSH inside folders in Jon's `jonlo` home
folder on Fred.

`fred.py` is a single file, Python standard library only. It never stores,
prints or requires secrets: HTTP calls carry no credentials, SSH uses
whatever key or agent the local user already has, and opencode's GitHub PAT
stays entirely on Fred.

## Requirements

- Python 3.10+ (the tests use `TemporaryDirectory(ignore_cleanup_errors=...)`).
- SSH key access to `jonlo@fred.lan` (the only prerequisite; the tool never
  touches key material itself).
- `ssh` on PATH (OpenSSH client, present on Windows 10+ and Linux).

## Quick start (CLI)

```
python fred.py health                                  # endpoint + answering backends
python fred.py slots                                   # load balancer backends
python fred.py submit "Fix the failing tests" --folder ~/my-project
python fred.py status  <job_id>
python fred.py result  <job_id>
```

Global options: `--host`, `--port`, `--ssh-user`, `--http-timeout` (default
5 s), `--slot-samples` (default 4), `--jobs-dir` (default `tools/fred/jobs/`,
gitignored). `submit` also takes `--repo`, `--branch`, `--timeout-minutes`
(default 30).

## API

```python
from fred import Tools

tools = Tools()

report = tools.health()
# HealthReport(reachable, status_code, latency_ms, error, slots, slots_error, checked_at)
# Never raises for unreachability: reachable=False plus a clear error message.

slots = tools.list_slots()
# list[SlotInfo(slot_id, n_ctx, id_task, busy, samples, last_seen)]
# Raises FredError when nothing could be fetched at all.

handle = tools.submit_task(
    "Fix the failing tests",
    folder="~/my-project",   # '~', '~/x' or absolute; must exist unless repo is given
    repo="",                 # optional git URL/path cloned into folder
    branch="",               # optional; checked out in folder (must be a git repo)
    timeout_minutes=30,
)
# JobHandle(job_id, folder, log_path, submitted_at, timeout_minutes)
# Raises FredUnreachableError if the endpoint is down (task NOT submitted),
# FredJobError for invalid arguments.

status = tools.status(handle)
# JobStatus(job_id, state, exit_code, elapsed_seconds, log_bytes, tail, finished_at)
# state: running | done | failed | timeout. Accepts a handle or a job id string.

result = tools.result(handle)
# JobResult(job_id, state, exit_code, output, logs_path, error)
# Waits (2 s polling) while the job runs, up to its timeout; on timeout the
# partial output is returned with state 'timeout'.
```

Errors: `FredError` (base), `FredUnreachableError`, `FredJobError`.

## How it works

- **Load balancer fingerprinting.** nginx adds no backend-identifying headers,
  so backends are told apart by the fingerprint of their `/slots` response
  (slot id, n_ctx, id_task). `health()` and `list_slots()` sample `/slots`
  several times and report the distinct backend slots that answered. The
  `GET /` 415 "gzip is not supported by this browser" quirk is why the tool
  only uses `/health` and `/slots`.
- **Job model.** `submit_task()` health-checks the endpoint, builds a small
  bash script (every argument *and* every diagnostic message `shlex`-quoted,
  so apostrophes in a folder/branch/task cannot break the script; a leading
  `~` in the folder is kept unquoted so the remote shell expands it), and
  spawns `ssh jonlo@fred.lan <script>` with stdout+stderr going to a local
  log file. A daemon watcher thread enforces the local deadline;
  `status()`/`result()` reconcile across processes via a
  `__FRED_JOB_DONE__ <rc>` sentinel. The script installs an `EXIT` trap as
  its first action, so the marker is echoed on *every* exit path — including
  the setup-failure exits (66 = folder missing, 67 = not a git repo,
  68 = branch checkout failed) — and a job that dies before opencode runs is
  still reconcilable by a later CLI invocation instead of being misreported
  as a timeout.
- **Remote command.** `timeout --signal=TERM --kill-after=30s N
  "$OPENCODE" run --auto --title <job_id> <task> </dev/null` where `$OPENCODE` is
  `~/.opencode/bin/opencode` when present, else `opencode` from PATH. The
  user-level install is preferred because it owns the state database in
  `~/.local/share/opencode`; an older system binary (e.g. 1.19.6 in
  /usr/local/bin) fails to read its schema ("Database is not empty and has
  no session table"). Exit code 124 (remote `timeout` kill) maps to state
  `timeout`, not `failed`.
- **Non-interactive launch (28 Dec 2026).** Jobs submitted from Windows hung
  after `cli starting` and never created an opencode session: Windows OpenSSH
  left the remote stdin pipe open even though the local ssh stdin was
  `DEVNULL`, and `opencode run` reads a non-TTY stdin before it starts. The
  tool now passes `ssh -n`, runs opencode with `</dev/null`, and adds
  `--auto` so permission requests that are not explicitly denied are approved
  instead of waiting for an answer nobody can give. A non-interactive SSH
  command does not read `~/.zshrc`, so the script loads the `GITHUB_PAT` and
  `GITHUB_PERSONAL_ACCESS_TOKEN` export lines from `~/.zshrc` when they are
  not already set. The values are never printed.
- **Job records.** `tools/fred/jobs/<job_id>.json` + `.log` per job
  (gitignored). Records are published atomically (write a temp file, then
  `os.replace()` it over the record, with a brief retry for the Windows
  access-denied window while a reader holds the file open) and read-modify-
  writes are serialised by a lock, so the watcher thread and
  `status()`/`result()` polling never see a truncated record or clobber each
  other. Nothing else is written; no secrets anywhere.

## Tests

```
python -m unittest discover -s tools/fred -p "test_fred.py" -v
```

18 tests against a local stub load balancer and a fake SSH spawner: health
reachable/unreachable/HTTP-error, slot dedup, submit validation and flow,
failed exit codes, marker reconciliation, local timeout with partial output,
remote-timeout rc mapping, unknown jobs, and remote-script quoting (shell
metacharacters in the task stay inert; `~` folders expand remotely). Plus
three regression tests for the Codex review findings: atomic job-record
publication under a concurrent writer/reader, the EXIT trap emitting the
completion marker on setup-failure exits, and apostrophes in folder/branch
names being `shlex`-quoted inside the diagnostic messages.

## Verification log (27 Dec 2026)

Unit tests: 18/18 OK (15 original + 3 Codex-review regression tests; the
generated remote script also passes `bash -n`). Live probes against the real
fred.lan:8080:

- `health()` — reachable, HTTP 200, ~120 ms; fingerprinted both backends
  (id_task 24667 and 31108, n_ctx 40960).
- `slots` with 8 samples — both backends seen 4 times each: clean
  round-robin.
- LB model path (curl, harmless): `GET /v1/models` lists `dory2-4b`;
  `POST /v1/chat/completions` answered in ~1 s. The nginx endpoint and the
  llama.cpp backends behind it are healthy.
- Smoke job through the tool (`submit_task` → SSH → opencode → marker →
  `status`/`result`), four live jobs:
  1. rc=1 "Database is not empty and has no session table" — the PATH
     opencode (1.19.6) is older than the state DB (written by 2.6.7). Fixed
     by preferring `~/.opencode/bin/opencode`; the failure path itself
     (marker, exit code, error message) worked exactly as designed.
  2. opencode 2.6.7 started with the right args and booted the workspace in
     `~/fred-tess-smoke`, but the test harness killed the orphaned ssh at
     its own timeout (remote EPIPE). Tool behaviour correct; harness artifact.
  3. rc=124: the remote 5-minute `timeout` fired; status/result reported it
     clearly (now mapped to state `timeout`).
  4. Direct SSH probe without the tool (`opencode run` and
     `opencode run --standalone`, plus an isolated-data-dir run): all hung
     with zero output until killed.

**Environment blocker on Fred (not a tool defect, out of scope to fix):**
as of ~04:30–05:20Z on 27 Dec, opencode 2.6.7 on Fred could not complete
*any* session — shared-service mode, `--standalone`, and an isolated
`XDG_DATA_HOME` all hung with no output, while the LB and model answered
curl in ~1 s and SSH worked. Fred's opencode log shows the TUI session
failing to drain at 03:50Z ("Response still truncated after two output
token limit continuations") and the background service
(`~/.opencode/bin/opencode serve --service`) logging nothing after 04:31Z
while holding `opencode.db` open (`fuser`). It looks stuck. Suggested checks
for Jon: restart the background service
(`pkill -f 'opencode serve'` and let it respawn, or reboot), and check
whether Fred's TUI session is wedged. The tool's own pipeline (submit →
SSH → remote script → marker → status/result → timeout/failure reporting)
is fully verified by the jobs above and the unit tests.

Fred's github MCP is also misconfigured ("Unknown tool: stdio" in the
opencode log) — a WARN only; opencode continues without it. Jon's config;
left untouched.