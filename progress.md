# Progress (condensed)

## WORK-205 Docker support for Flower Island (tess, 16 Dec) — branch tess/add-docker-support-to-flower-20261216

Jon's brief: `docker compose up --build -d` must serve the BUILT game: multi-stage
Dockerfile (npm ci + npm run build), dependency-free Node static server binding
GAME_BIND_ADDRESS (default 0.0.0.0) on port 5176, compose passing GAME_BIND_ADDRESS
through, npm docker:up/docker:down scripts, .dockerignore, README section.
Supersedes Codex's WORK-201 dev-server container (port 5173, feedback volume).

### Done (all implemented and verified)
- scripts/staticServer.mjs: node:http static server, dist/ on 5176, binds
  GAME_BIND_ADDRESS (default 0.0.0.0), traversal-safe, GET/HEAD, mime map incl .glb
- Dockerfile: multi-stage node:24-bookworm-slim; build stage npm ci + npm run build;
  runtime stage copies dist + server only, runs as node user, EXPOSE 5176
- compose.yaml: ports ${GAME_PORT:-5176}:5176, GAME_BIND_ADDRESS passthrough,
  healthcheck fetch on 5176; feedback volume dropped (prod build hides feedback btn)
- package.json: docker:up / docker:down scripts
- .dockerignore: explicit node_modules/ dist/ feedback/ .git/ exclusions
- game-container.ps1: Verify -> `docker build --target build` (runtime has no npm)
- README "Run with Docker" (replaces old section), PHONE.md docker pointer,
  Features-and-fixes List 27 WORK-205, CHANGELOG Unreleased entry
- Verified: npm.cmd run build OK; docker compose build OK; up --wait healthy;
  curl / = 200 (17259 B), /assets/*.js = 200, /../../etc/passwd = 404;
  printenv GAME_BIND_ADDRESS = 0.0.0.0 in container; compose down clean

### Next
- Commit (feature + docs), push branch, raise PR into main
- Wait for Codex review, fix findings, reply on threads, rebase/retest if main moves
- Confirm MERGEABLE + CLEAN, put PR link on WORK-205, card -> Waiting on Jon
- Post the one two-sentence [Tess] comment on WORK-205

### Gotchas
- Port 5173 = Jon's dev server; container uses 5176. npm.cmd only.
- Built-game multiplayer defaults to standalone relay http://127.0.0.1:8790/
  (`npm run multiplayer -- --host 0.0.0.0` for LAN) — documented in README.
- No \" inside cmd-wrapped PowerShell; use ConvertTo-Json hashtables for Khan calls.