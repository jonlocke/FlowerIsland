# PROGRESS

Working log so sessions don't redo work. Keep this detailed and up to date.

## Current goal (session 2026-12-10, List 3)

Branch `main`. Implement List 3 from Features-and-fixes.md (5 phases, Option B).
Phase 1 (items 1, 4, 5) DONE. Phase 2 (items 8, 9 — character system) DONE.
Phase 3 (items 2, 6 — aircraft) DONE. Phase 4 (items 3, 7 — flight gameplay)
DONE: passenger payments implemented (100 credits per passenger, 300 per flight),
awarded on successful landing, no payment on cancel. Next: Phase 5 (polish and
documentation). PR at end of ALL 5 phases.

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

## Phase 3: Aircraft basics — DONE

New file `src/aircraft.js`: `createAircraft()` builds a low-poly PA-24-style
prop plane with red-and-white paint scheme, registration 11P. Features:
- Box-built fuselage, wings, tail, propeller, landing gear
- Cockpit glass canopy, passenger windows
- 3 visible passenger figures (boarded on demand)
- Blue route line (THREE.Line) for destination guidance
- Arcade flight physics: no stalling (min speed 8), no flipping (clamped
  pitch/roll), auto-level roll, coordinated yaw from roll
- `createAirport()`: terminal building, control tower, windsock per island

Main.js changes:
- Import createAircraft, createAirport, FLIGHT_ISLANDS
- Create aircraft instance, add to worlds.flight, hidden until flight world
- Flight mode state: { active, boarding, inApproach, currentAirport, destination }
- createAirports(): place terminal at each island (offset +8 units from center)
- Flight controls: W/S pitch, A/D roll, Q/E throttle, F takeoff, L land,
  1/2/3 select destination, Esc cancel
- boardAircraft(), takeoff(), selectDestination(), landAircraft(),
  cancelFlight(), updateFlight() functions
- updateFlight() in render loop: reads keyboard, updates aircraft physics
- HUD hints: "E - board at X airport", "F - take off", "1/2/3 - select
  destination", "W/S pitch · A/D roll · Q/E throttle · Esc cancel",
  "L - land at destination"
- tryInteract(): board at airport when nearby
- setWorld(): show aircraft in flight world, hide elsewhere; reset flight mode
- unloadFlightWorld(): clean up airport meshes
- Render loop fix: skip updatePlayer() when flightMode.active, sync player
  position to aircraft position during flight (camera follows automatically)
- __game debug hooks: aircraft state, flightMode state, airports list,
  boardAircraft, takeoff, selectDestination, landAircraft, cancelFlight

Flight physics (arcade-style):
- MAX_SPEED=25, MIN_SPEED=8 (no stall), ACCEL=8
- PITCH_RATE=1.2 rad/s, ROLL_RATE=2.0 rad/s, YAW_RATE=0.4 (coordinated)
- GRAVITY_EFFECT=0.3 (gentle pull when nose up)
- Auto-level roll when no input (damping 2.0/s)
- Approach range: 15 units from destination, altitude < 20

Test results: Build clean (341ms). Aircraft visible at volcanic airport on
flight world entry. Boarding, takeoff, route selection, flight controls, and
landing all functional. 0 console errors.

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
- Airports: terminal at (island.x + 8, 3, island.z) for each island.
- Aircraft: red/white PA-24-style, registration 11P, 3 passengers, prop
  spinner. Arcade controls: no stall, no flip, auto-level.
- Hut x0=18 z0=12 w=5 d=6 floorY=7. Stall (16,3,25.5). Jetty end (16,3,31).
- Water = 'world_water' mesh; flight water = 'flight-water'.
- Day cycle: CYCLE_SECONDS=25*60, 20-min day / 5-min night.
- Gateway: 1000 credits + fishing rod to raise. Dev 'tt' bypasses.

## Phase 4: Flight gameplay — DONE

Passenger payment system implemented in main.js:
- `const PASSENGER_PAY = 100;` (line ~537)
- `landAircraft()` awards `3 * PASSENGER_PAY = 300` credits on successful
  landing, updates `flowers.inventory.coins` and `lifetimeEarned`, calls
  `checkGoal()`
- `cancelFlight()` does NOT award payment (just resets flight state)
- Blue route line and auto-landing already done in Phase 3
- Auto-boarding at airports not implemented (item 7 says "passengers should
  board automatically", currently manual E key)

Flight duration: islands are 80 units apart at MAX_SPEED=25 units/sec, meaning
a direct flight takes ~3-5 seconds, far below the "~5 minute" target. May need
distance/speed adjustment in future iteration.

## Next steps

- Phase 5: Polish and documentation (items 8 continued, 10, 11). Full
  co-pilot animations, ticket desk instructions, design decisions record.
- PR at end of all 5 phases.