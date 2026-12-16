# Progress (condensed)

## WORK-210 Bring up the play server on 5173 (tess, 16 Dec) — done, PR pending

Branch tess/bring-up-the-flower-island-20261216 from origin/main 442d972.
Card WORK-210, assignee Tess.

### What was done
- Port 5173 was free; the conflict was a stale flower-island-game-1 container
  on 5176, started from C:\Users\jonlo\Projects\voxel-starter-codex (leftover
  of WORK-208, same compose project name). Stopped it with docker compose
  down from this worktree and noted it.
- Rebuilt the image from this worktree at main and started the container with
  GAME_PORT=5173 via scripts/game-container.ps1 Start. compose.yaml was left
  untouched - the merged GAME_PORT override is the documented mechanism.
- Verified: docker ps shows 0.0.0.0:5173->5176, healthy; GET
  http://127.0.0.1:5173/ returns 200 with the game HTML; HEAD
  /models/world.glb returns 200; netstat shows 5173 listening (docker
  backend + wslrelay) and nothing on 5176 any more.
- No firewall changes (hard rule): LAN on 5173 would need an admin AllowLan
  run with GAME_PORT=5173 - Jon's step, noted on the card.

### Docs in this commit
- Features-and-fixes.md: new List 29 WORK-210 with DONE note.
- CHANGELOG.md: Unreleased line for the 5173 play server.

### Gotchas
- Restart command for the play server on 5173 - set the env inside PowerShell;
  cmd-style set "GAME_PORT=5173" && ... does NOT reliably reach docker compose
  through the agent shell wrapper (first attempt published 5176):
  powershell -NoProfile -Command "$env:GAME_PORT='5173'; & 'C:\Users\jonlo\Projects\voxel-starter-tess\scripts\game-container.ps1' Start"
  Without GAME_PORT, compose publishes 5176 again.
- WORK-211 (Codex, In Progress) claims src/multiplayer.js,
  scripts/staticServer.mjs, Dockerfile, README.md and will rebuild/restart the
  live container; this run touched none of those files.
- Only npm.cmd; Khan helpers live in C:\Users\jonlo\Apps\ai-game-lab\runs and
  tess-tools\tess-workbench.

### Next
1. Build, commit docs, push branch, Khan comment on WORK-210.
2. Rebase on origin/main, push --force-with-lease, open PR, wait for Codex
   review, reply to findings, then card to Waiting on Jon.