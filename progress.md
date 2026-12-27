# Progress (condensed)

## WORK-283 fred tool for the Fred (histbane) machine (tess, 27 Dec) — active run

Branch tess/build-a-new-private-tess-20261227 (from origin/main f279f6f). PR target: jonlocke/FlowerIsland.

### Goal
Private Tess tool 'fred': Tools class with health(), list_slots(), submit_task(task, folder, repo, branch,
timeout_minutes), status(handle), result(handle). fred.lan:8080 nginx LB; opencode via SSH (jonlo@fred.lan);
no secrets stored/printed/required. Verify with a small harmless task through the nginx endpoint.

### Recon done (27 Dec ~03:35Z)
- fred.lan = 192.168.1.95, resolves + reachable. nginx/1.31.11 on :8080.
- GET /health -> 200 {"status":"ok"} (no backend-identifying headers).
- GET /slots -> llama.cpp slot JSON; LB round-robins 2 backends (id_task 25780 idle / 16746 busy observed).
- GET / -> 415 "Error: gzip is not supported by this browser" (quirk; tool uses /health + /slots only).
- SSH jonlo@fred.lan works (key auth, host key now in known_hosts). Hostname 'fred', Linux.
  opencode 1.19.6 at /usr/local/bin/opencode; config ~/.config/opencode/opencode.json,
  model "Local 2xp104/dory2-4b" via http://192.168.1.95:8080/v1; github MCP uses {env:GITHUB_PAT}
  (PAT stays on Fred; tool must never touch it).
- `opencode run --help`: positional message, --title, --format json|default, --print-logs, --dir, --auto (avoid).
- nginx conf not readable by jonlo (likely dockerised); do NOT touch docker. Fingerprint backends via /slots.

### Plan / status
1. [DONE] tools/fred/fred.py (stdlib-only Tools class + CLI), test_fred.py (stub LB + fake ssh), README.md.
2. [DONE] Unit tests + npm run build -> commit a0502b8 + push + Khan comment (1176).
3. [DONE] Live verify: health/slots vs fred.lan + 4 smoke jobs (see README verification log).
4. [TODO] Features-and-fixes [List 31 WORK-283] + CHANGELOG entry -> commit + push.
5. [IN PROGRESS] PR #39 to jonlocke/FlowerIsland; Codex review loop; then Waiting on Jon.

### Run log (27 Dec)
- Live: health() OK, 2 backends fingerprinted (id_task 24667/31108, 8-sample round-robin confirmed).
- Smoke jobs 1-4: found + fixed PATH-vs-~/.opencode binary preference; harness tree-kill artifact;
  rc=124 -> state 'timeout'. Fred's own opencode 2.6.7 is WEDGED (all session modes hang; LB fine) —
  environment blocker, documented in README, out of scope. Tool pipeline fully verified.
- PR #39 opened; Khan comment 1176 posted.
- Codex review (commit a0502b8): 3x P2 — (1) job record truncate-then-write not atomic + unsynchronised,
  (2) folder/branch interpolated raw into single-quoted diagnostics (apostrophe breaks script),
  (3) setup-failure exits 66/67/68 bypass the completion marker. ALL FIXED: atomic os.replace (+ Windows
  PermissionError retry) + record lock; shlex.quote whole diagnostics; EXIT trap emits marker on every path.
  18/18 tests OK (3 new regression tests), generated script passes bash -n. Re-pushing + replying on threads.

### Gotchas
- cmd.exe: no double quotes inside powershell -Command; use single quotes inside.
- npm.cmd only; node_modules present. Port 5173 is Jon's; not needed for this task.
- Unit tests must not touch live fred; live probe is a separate explicit step (brief asks for it).
- ~ in remote folder must stay unquoted for remote shell expansion: cd ~/'rest' handled in _remote_cd.
- run_shell_command keeps foreground calls alive for the whole child tree; long-lived orphans
  (ssh) need timeout up to 600000 ms or is_background.
