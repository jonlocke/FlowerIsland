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

Status: items 1-5 DONE (committed), item 13 DONE (committed). Item 6 (bed,
food/drink, hunger/thirst HUD) next; then 7,8,9,10,11,12.

## Environment notes

- Windows only, root `C:\Users\jonlo\projects\voxel-starter`. npm as
  `npm.cmd`. Vite on 127.0.0.1:5173. NOTE: this session Vite was NOT running
  at start (probe refused); per the gotcha below I started `npm.cmd run dev`
  in background (task bg_e0342bb9). Leave it running; do not start a 2nd.
- `npm run world` regenerates world.glb + world-info.json (deterministic).
- `window.__game` debug handle in main.js for Playwright browser_evaluate:
  teleport/lookAt/interact/setHours/deposit/withdraw/closeSafe, plus
  camera/scene/player/flowers/house objects.

## Key world facts (from generators + world-info.json)

- Hut x0=18 z0=12 w=5 d=6; door -z side x=20,z=12; interior 3x4 cells
  (x19..21, z13..16); floor surface y=7. Stall (16,3,25.5); jetty +z of it.
- Day cycle: t=0 is 06:00, CYCLE_SECONDS=120; dark roughly t>0.52.

## Next steps

- Item 6: bed (sleep when dark -> morning), food/drink props, hunger+thirst
  meters in HUD (no death). Runtime-furniture pattern in house.js; bed along
  -x wall centre ~ (19.5, 7, 15.5) clears door, table and safe. Sleep: reuse
  skyCycle (setHours hook exists) to jump t to morning.
- Items 7-12 as listed above; 11/12 need Web Audio synthesis (no audio files).

## Item 13 (DONE)

- Third person: catYaw kept, A/D turn cat (no strafe), W/S walk along facing;
  mouse movementX steers camOrbitYaw; idle orbit ramps orbitWeight 1 after
  ORBIT_AFTER and cat stays still (verified: catRotDelta 0 over 1.6 s while
  camera moved 1.64 u). First person: A/D premultiply yaw quat on camera.
- __game.debug() now returns idleTime/orbitWeight/thirdPerson/catYaw/
  camOrbitYaw; __game.setView(v) toggles third person.

## Notes / decisions

- Item 5 DONE: crafting table (19.5, 7, 13.5) front-left cell in house.js;
  E near it calls tryCraft() (same rule as B); hint 'E - craft a bundle at
  the table'; house.nearTable/tablePos exposed via __game.house.
- Item 4 DONE: safe (21.5, 7, 16.5) back-right; E opens panel (1 deposit /
  2 withdraw), auto-closes >2 away; HUD chip `chip-safe` + `savings-count`.
- Item 1 DONE: "3 cat lengths" = 3 units toward the player's approach side,
  ground via raycast; cat sits in open grass in front of the stall.
- Item 8: no novel available - placeholder clan-cat names, Jon can rename.
- Playwright gotcha: pose the player AFTER the glb load callback (respawn()
  resets to SPAWN); hide #overlay via classList.add('hidden') for clean
  screenshots; first-load evaluates can race the world load.
- Third-person camera yaw comes from PointerLock mouse look; movement stays
  camera-relative in both modes.
- Flowers are runtime objects; stall location from world-info.json only.
- GOTCHA: the pre-existing Vite dev server can hang (accepts TCP, never
  responds). Kill the node PID on 5173 and restart `npm.cmd run dev` in
  background if probes time out.