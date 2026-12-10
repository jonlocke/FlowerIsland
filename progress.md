# PROGRESS

Working log so sessions don't redo work. Keep this detailed and up to date.

## Current goal (session 2026-12-10, List 3)

Branch `main` (merged from tess/list2-20261209). Implement List 3 from
Features-and-fixes.md (5 phases, Option B). Phase 1 (items 1, 4, 5) DONE.
Phase 2 (items 8, 9 — character system) DONE. Next: Phase 3 (aircraft).
PR at end of ALL 5 phases.

## Phase 1: Flight world foundation — DONE

New file `src/flightWorld.js`: `createFlightWorld()` returns `{group,
islands, returnStone, updateMatrixWorld}`. Three flat-plateau islands
(PLATEAU_Y=3, ISLAND_RADIUS=15, spaced 80 units apart): volcanic (brown,
cone+crater), icy (white, ice spikes), green coastal (green, trees). Each
has a 16-unit runway. Ocean plane named `flight-water` (matches isWaterHit).
Terrain meshes named `flight_terrain_{name}` (matches groundIn regex).
Return monolith at (0, 3, -7) on volcanic island, named with hyphens so it's
never mistaken for terrain ground.

Main.js changes (~15 edit locations):
- `loadFlightWorld()`: dynamic import, GLTFLoader not needed (code-built),
  `updateMatrixWorld(true)` after prepareMeshes (BUG FIX: raycasts against
  identity matrixWorld landed player at y=14.7 instead of y=3).
- `unloadFlightWorld()`: full GPU disposal traverse (geometry.dispose,
  material.dispose).
- `registerFlightStone()`: sets `gatewayStones.flight` from returnStone.
- `setWorld()`: wider fog for flight (near:60, far:300 vs 40/110); hides
  scene-root actors (house, stallCat, fisherman, clanCats, rodRig) — they're
  added to scene directly, not children of worlds.blender (BUG FIX: they
  floated in flight world sky). Restores on return via placeFisherman/
  placeClanCats.
- `toggleWorld()`: blocked when activeWorld === 'flight' (Gateway-only).
- `groundIn()`: regex `/^(world|chunk|flight)_/`.
- `raiseGateway()`: only places blender stone (removed code stone at 16,16).
- `travelGateway()`: loads+registers flight stone on entry; unloads+deletes
  on exit from flight; world-specific messages.
- `updateGateway()`/`nearGateway()`: routes flight→blender, null guard.
- Dev "tt" combo: routes to flight/blender instead of blender/code.
- `__game` hooks: `gateway.flight`, `flightWorld` getter, `travelGateway`
  accepts any world string.

Test results: full round-trip passed. Gateway→flight (3 islands visible,
actors hidden, player on volcanic plateau at y=3)→walk into return monolith→
Flower Island (actors restored, flight unloaded, player near gateway stone).
0 console errors, build clean (288-346ms).

## Phase 2: Character system — DONE

New file `src/girlPilot.js`: `createGirlPilot()` builds a 10-year-old girl
from boxes (blue jacket, brown hair, dark pants). Same update() interface as
the cat: { x, z, feetY, yaw, speed, running, onGround, idleTime }. Walk
animation with leg/arm swing, idle breathing, jump tuck pose.

Main.js changes:
- Import createGirlPilot, create playerGirl instance, add to scene.
- setWorld(): in flight world, hide playerCat + show playerGirl; on return,
  reverse. Fisherman visible in flight world as co-pilot (positioned beside
  arrival spot in travelGateway).
- Render loop: update activeAvatar (girl in flight, cat elsewhere) based on
  activeWorld.
- travelGateway(): position fisherman at (player.x + 2, player.y, player.z)
  when entering flight. Updated messages to mention transformation.
- __game hooks: expose playerGirl and fisherman for testing.

Test results: Gateway→flight (cat hidden, girl visible, fisherman visible at
co-pilot position)→Gateway→blender (cat restored, girl hidden, fisherman back
on jetty). 0 console errors, build clean (213ms).

## Environment notes

- Windows only, root `C:\Users\jonlo\projects\voxel-starter`. npm as
  `npm.cmd`. Vite ALREADY RUNNING on 127.0.0.1:5173 — do NOT restart it.
- `window.__game` debug handle: teleport/lookAt/setHours/travelGateway/
  raiseGateway + gateway/flightWorld getters + camera/scene/player objects.
- Playwright: ?debug=1, hide #overlay for clean shots, pointer lock may not
  work headless. Await 2 rAF after teleport before raycasts (matrixWorld).
- git: stay on tess/list2-20261209; add files BY NAME; never `git add -A`;
  push with GIT_TERMINAL_PROMPT=0.

## Key world facts

- Flight world: 3 islands at x=-80/0/+80, z=0. Plateau y=3, radius 15.
  Runway 16 units long. Ocean plane at y=1. Return monolith (0,3,-7) on
  volcanic island. Wider fog near:60 far:300.
- Hut x0=18 z0=12 w=5 d=6 floorY=7. Stall (16,3,25.5). Jetty end (16,3,31).
- Water = 'world_water' mesh; flight water = 'flight-water'.
- Day cycle: CYCLE_SECONDS=25*60, 20-min day / 5-min night.
- Gateway: 1000 credits + fishing rod to raise. Dev 'tt' bypasses.

## Next steps

- Phase 3: Aircraft basics (items 2, 6). Low-poly PA-24-style aircraft,
  arcade controls, passengers, route lines.
- Phase 4: Flight gameplay (items 3, 7). Blue route line, auto-landing,
  passenger payments.
- Phase 5: Polish and documentation (items 8 continued, 10, 11). Full
  co-pilot animations, ticket desk instructions, design decisions record.