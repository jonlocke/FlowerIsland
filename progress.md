# Progress (condensed)

## WORK-182 multiplayer join code (tess, 15 Dec) — branch tess/multiplayer-join-code-20261215
Ava via Jon: optional multiplayer for Flower Island. Enable = she gets a code
to give a friend. PRESENCE/AVATARS ONLY (no player block editing in this game).

### Done (all code + docs written, tested; NOT yet committed)
- scripts/mpRelay.mjs: dependency-free Node relay (SSE downlink + POST uplink).
  Rooms: 4-char codes (no O/0/I/1), 8 players/room, 512 rooms, 10-min empty
  TTL, 4096-byte bodies, 40 msgs/s/participant, unguessable random participant
  ids so /send `from` can't be spoofed. Endpoints /health /room /check /stream
  /send. Events welcome/join/leave/msg.
- scripts/multiplayer-server.mjs: standalone server (`npm run multiplayer`,
  127.0.0.1:8790, --host 0.0.0.0 for LAN). vite.config.js mounts the same
  relay at /api/mp for same-origin dev.
- src/multiplayer.js: createMultiplayer host/join/stop/update; remote cats via
  createPlayerCat + name sprite, name-hashed palette, 8 Hz pos sends, damped
  interp, world-aware visibility, avatarRoot group (raycasts target specific
  roots so physics unaffected). Server URL + name in localStorage.
- UI: #mp-panel <details> in overlay .panel (stopPropagation; handleAction
  ignores keys while focus inside), #mp-hud chip. Host mode auto-hosts on
  panel open; Join pane has code input + Join button; Copy code; Leave;
  server-address <details> setting.
- package.json: "multiplayer" script. Docs: Features-and-fixes [List 25
  WORK-182] + [DONE], CHANGELOG, README Files table, PHONE.md shipped note.

### Testing done
- node .qwen/tmp/mp-relay-test.mjs: 14/14 PASS (health, code format, check,
  SSE host+friend, welcome/join/leave/msg relay, no echo, spoof rejected, 404).
  Gotcha: port 8791 is squatted by Docker wslrelay on IPv6 ([::]:8791) — test
  uses 8792; standalone server binds 127.0.0.1 so no clash in real use.
- npm.cmd run build: passes.
- ONE browser check (Vite 5174, ?debug=1): 0 console errors; window.__game.mp
  hook sane ({active:false,...}); #mp-panel + name/server inputs present in
  overlay; screenshot shows intro title over island (single-player intact).
  Gotcha: __game.mp is a getter, not a function.

### Next
commit -> fetch/rebase origin/main -> rebuild -> push --force-with-lease ->
ONE PR via gh (C:\Users\jonlo\code\.tools\bin\gh.exe) -> verify MERGEABLE+CLEAN
-> Khan WORK-182 two-sentence comment + PR link + Waiting on Jon.
Gotchas: port 5173 = Jon's; npm.cmd; no \" inside cmd-wrapped PowerShell.