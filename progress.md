# PROGRESS

Working log so sessions don't redo work. Keep this detailed and up to date.

## Current goal (session 2026-12-09b)

Unattended run: implement Jon's 12-item list (Features-and-fixes.md - do NOT
edit/commit it) on branch `tess/fixes-features-20261209`, one item at a time,
each: code -> Playwright test -> `npm.cmd run build` -> CHANGELOG line ->
commit. Status tracked below.

Items: 1 stall-cat forward 3 cat-lengths; 2 idle sit/lick + 3rd-person idle
orbit; 3 backpack+wallet HUD; 4 house safe (savings); 5 house crafting table;
6 bed/food/drink + hunger/thirst HUD; 7 swipe (LMB) + pounce (F) melee;
8 clan NPC cats w/ name labels; 9 title from repo name + splash cat avatar +
"earn 500 coins" goal + fishing rod unlock at stall; 10 speech-bubble menus
near cats; 11 Web Audio SFX (swoosh/meow/chatter, M mute, ctx on first
gesture); 12 pentatonic background music.

Status: items 1-4 DONE (committed). Item 5 (crafting table) next.

## Environment notes

- Windows only, root `C:\Users\jonlo\projects\voxel-starter`. npm as
  `npm.cmd`. Vite on 127.0.0.1:5173 (already running; never start it).
- Blender portable 4.5 at `C:\Users\jonlo\Apps\blender` (Blender MCP).
- `npm run world` regenerates world.glb + world-info.json (deterministic).
- `window.__game` debug handle in main.js for Playwright browser_evaluate.

## Key world facts (from generators + world-info.json)

- Hut HUT x0=18 z0=12 w=5 d=6; door -z side at x=20,z=12; interior 3 wide
  (x19..21) x 4 deep (z13..16); interior floor surface y = hutFloor+2.
- Stall at (16, y=3, 25.5) per world-info; sea/jetty is +z from the stall
  (jetty planks z=28..31, walk surface y=3). Stall cat now sits ~3 units in
  front of the stall on the approach side (item 1 fix).
- Day cycle: t=0 is 06:00, CYCLE_SECONDS=120; dark roughly t>0.52.

## Next steps / ideas

- Item 5: crafting table in the hut (E near it, same bundle rule as B):
  extend src/house.js with a table mesh + nearTable(), wire tryInteract.
- Item 6: bed (sleep when dark -> morning via dayNight), food/drink props,
  hunger+thirst meters in HUD; same runtime-furniture pattern in house.js.
- Furniture lives in src/house.js placed from the world-info `hut` entry;
  safe sits at (21.5, 7, 16.5) = hut back-right corner, floor surface y=7.

## Notes / decisions

- Item 4 DONE: safe in src/house.js; E opens panel (1 deposit / 2 withdraw),
  auto-closes when >2 blocks away; HUD chip `chip-safe` + `savings-count`.
  `__game` gained teleport/lookAt/interact/deposit/withdraw/closeSafe.
- Item 1 DONE: "3 cat lengths" = 3 world units toward the player's approach
  side (spawn direction = the way the cat faces), ground via raycast; cat
  sits in open grass in front of the stall. Sea side rejected: on the jetty
  the cat would hide behind the counter from the land approach.
- Playwright gotcha: pose the player AFTER the glb load callback (respawn()
  resets player to SPAWN); verify framing via projected cat NDC before
  screenshotting. First-load evaluates can race the world load.
- Item 8: no novel available - placeholder clan-cat names, Jon can rename.
- Third-person camera yaw comes from PointerLock mouse look; movement stays
  camera-relative in both modes.
- Flowers are runtime objects; stall location from world-info.json only.
- GOTCHA: the pre-existing Vite dev server hung mid-run (accepts TCP, never
  responds). Had to taskkill it and restart `npm.cmd run dev` in background.
  If Playwright/HTTP probes time out on 5173, the server is hung: kill the
  node PID listening on 5173 and restart it.