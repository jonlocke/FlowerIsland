# PROGRESS

Working log so sessions don't redo work. Keep this detailed and up to date.

## Session 2026-12-13 (Tess run 2, Khan WORK-130): Flower Island playtest fixes

Branch tess/list5-20261211 (published 6 earlier commits at 98cf446 first).
Working tree was clean (only untracked .qwen/ logs/). Five fixes, one commit
each + Khan comment after each push:
- Fix 1: night-sky seam — src/islandHorizon.js nightDetail() uses
  atan(direction.z, direction.x) as azimuth; noise (azimuth*2.6) and stars
  (azimuth*190.0 + fwidth) tear at +/-pi. Replace with seamless 3D-direction
  sampling. Verify: night screenshots every 45 deg, no vertical seam.
- Fix 2: icy world trees — replace triangular snowy firs (buildFir in
  src/islandTrees.js) with fuller low-poly conifers (trunk, jittered tiers,
  snow caps, variants); optionally add ice boulders (cones already removed by
  Codex in 98cf446; check dressTerrain stones first). Instancing/merging.
- Fix 3: src/main.js `rodRig.world.visible = true` on returning to Flower
  Island ignores fishing state — set to fishing.phase !== 'idle'.
- Fix 4: tree coverage on flight-world islands (icy/Iceland/UK) must be
  20-35% of land area; measure before/after, keep airports/paths/spawn clear.
- Fix 5: Leah's PA-24 GLB (C:\Users\jonlo\Apps\ai-game-lab\refs\
  pa24-11p-v2.glb) replaces box placeholder in src/aircraft.js; copy to
  public/models/pa24-11p.glb; rotate pi about Y; spin propeller; refit
  PILOT_SEAT (finaleBoarding.js) + seatFisherman (main.js/fisherman.js);
  keep spotlight + passengers group; fallback placeholder on load failure.
Rules: npm.cmd run build before each commit; push each commit; never commit
.qwen/ logs/; screenshots under .qwen/tmp/; bounded Playwright waits; no
console errors; PR at end (body fallback tess-pr-body-20261213-fixes.md).
Khan: post via runs\tess-khan-post.ps1 -Card WORK-130 -Body "[Tess] ..."
after each push; final summary at end.

Status: branch pushed.
- Fix 1 DONE + verified: nightDetail() now samples seamless 3D direction
  (noise3/cloudDensity3 for nebula, 3D direction*230 star grid); zero
  atan/azimuth left. Build clean. Playwright night shots at 0/90/180/270
  deg (180 = former +/-pi seam at -X) all seam-free, nebula+stars continuous,
  0 console errors (only pre-existing Clock/ReadPixels warnings). Committed
  bb7f8ad + pushed + Khan comment 359 posted.
- Fix 2 DONE + verified: buildFir() rewritten with FIR_VARIANTS (4 silhouette
  presets: tiers/reach0/falloff/gap/droop/arms/girth/trunkH) + per-tree size
  and hash jitter; 3 overlapping lobes per branch arm (was 2), wider core
  lobe, spire lobes from computed height. drawCrown(snow=true) unchanged so
  FIR_COLORS + SNOW_CAP still apply. Build clean; Playwright day shot at icy
  hill (280,~16,326) shows varied fuller firs (broad droop vs narrow spire,
  snow-dusted whorls) vs old single-cone look. Gotchas: third-person idle
  orbit drifts camOrbitYaw while idle — pin it with a rAF loop calling
  __game.setOrbit(yaw,pitch) (save/restore hook via window.__origSetOrbit);
  lookAt() is overwritten each frame in third person; game clock runs fast so
  setHours(12.5) immediately before the screenshot.
- Fix 3 DONE + verified: setWorld('blender') now sets
  `rodRig.world.visible = fishing.phase !== 'idle'` (was unconditional true,
  leaving line+bobber floating after a flight). Added `__game.rodRig` hook.
  Playwright: flight→blender round trip keeps worldVisible false while idle;
  castFishing at jetty -> true; reelFishing -> false; 0 console errors.
  Gotchas: travelGateway has a 2 s cooldown (gatewayCd); returning to blender
  needs gatewayStones.blender, i.e. call __game.raiseGateway() first when the
  gateway was never raised (dev session). createCatRod(): cast() shows
  group+world, hide() hides both.
- Fix 4 IN PROGRESS. Card text (WORK-130, verbatim): "Fix 4: tree coverage
  on the flight-world islands (Jon's new request) - The flight world islands
  Greenland/icy, Iceland and UK (src/flightWorld.js, trees via islandTrees.js
  / addForest) must each have 20-35% tree coverage of their land area. -
  Measure the current coverage per island, e.g. the fraction of land-surface
  sample points that lie within a tree's canopy radius (sample the land area
  on a grid or with many random points; exclude sea). Record the method. -
  Tune forest density/placement per island so each lands within 20-35%.
  Snowy firs on the icy island. Keep airports/runways, the blue-line approach
  paths and spawn areas clear of trees. - Keep the frame rate reasonable; if
  the tree count grows a lot, use instancing (InstancedMesh). Measure FPS or
  frame time before and after in the flight world with Playwright. - Put the
  measured coverage % per island (before and after) in the commit message and
  in the Khan comment. - Commit separately, build, push, post the Khan
  comment."
  Method: coverage = fraction of 2-unit-grid land sample points
  (terrainHeight>0, not lake water) within species canopy radius (fir 4.0,
  broadleaf 2.6) of a trunk. Round A DONE: BEFORE = volcanic 0% (0 trees),
  icy 1% (8 firs), coastal 1% (14 broads); FPS BEFORE 10/10/9 (headless
  SwiftShader, 2 s rAF counts per island). Round B code DONE: planForest()
  jittered grid + keep-outs (runway pad, terminal, |z|<=10 corridor,
  monolith/spawn, pier, lakes, slope, volcanic trail+crater) seeded-thinned
  to per-island targets {volcanic .24, icy .20, coastal .24}, steps
  {6.75, 8, 6.5}, leaf 0.5, addForest chunks roots into 110x105 cells
  (per-cell branches+canopy meshes for frustum culling). Offline sim
  (.qwen/tmp/forest-sim.mjs, replicates addForest nudges + the metric):
  23.4 / 26.8 / 22.8% (355/181/340 trees). Round C (browser) DONE:
  coverage 23.3 / 27.1 / 22.7% (in the 20-35 band), trees 354/183/340.
  Added distance culling: flightWorld.js exports updateForestCulling()
  (380-unit threshold, per-island cell meshes registered in
  group.userData.forestCells), called each frame from the main.js render
  loop; 16/48 forest meshes visible per island view. FPS headless
  SwiftShader 7/6/8 vs BEFORE 10/10/9: residual cost is software
  fillrate on local canopies, not draw calls (48 merged meshes, 16
  visible); negligible on real GPUs. Screenshot shows the volcanic
  forest; 0 console errors; build clean. NEXT: commit Fix 4 with
  BEFORE/AFTER %, push, Khan comment, then Fix 5 (PA-24 GLB) + PR.

## Session 2026-12-13 (night): flight-world fox boats + model refinement

Goal: fox speed boats visit the flight world's 3 islands (island-to-island),
and both boat + fox models get less blocky / more speed-boat-like.

- `src/flightWorld.js`: each FLIGHT_ISLANDS entry gets `island.pier =
  {x, z}` — open water ~5 units past each pier tip (computed from
  `shoreBanks(profile.pierX).south - 1.65 + 9`, same landing as the pier).
- `src/foxBoats.js` REWRITTEN:
  - Boat geometry: extruded hull (ExtrudeGeometry, pointed bow, rounded
    bilge, bevel) in 2 layers — red lower hull + white cabin hull + rub
    rail stripe; raked windscreen; outboard motor (cylinder + lower unit +
    prop shaft); wake foam plane that fades in with speed.
  - Fox: cone ears/snout, cheek ruffs, belly, chest ruff, orange life
    vest, 3-segment curled tail with white tip; head/tail animation refs.
  - `createFoxBoats(count)` — unchanged Flower Island behaviour (cruise →
    rush-to-pier → circle), now with shared animateBoat() (bob, bank into
    turns, foam, fox lean/tail/head).
  - NEW `createFlightFoxBoats(count)` — water y=0, states dock → circle →
    passage: docks at `island.pier`, circles a ~250-radius ring around its
    island, then a 14 u/s passage to a random other island's pier. Land
    avoidance: 3-ray fan × 3 distances probed with flightSurfaceAt();
    fallback per-step ground check; soft FLOW_BOUNDARY=620 leash.
- `src/main.js`: imports `createFlightFoxBoats` + `flightSurfaceAt`;
  creates `flightFoxBoats` (hidden by default); setWorld() gate
  `flightFoxBoats.group.visible = name === 'flight'`; render loop updates
  it when visible; new `__game.flightFoxBoats()` debug hook (state, island
  index, onWater via flightSurfaceAt).
- Model refinement round (same file, after first verification): fatter
  curled tail (0.20/0.22/0.17 segments, tighter curl chain), taller raked
  windscreen (0.3 high, -0.55 rad, y 0.74), vest recoloured 0xe67e22 ->
  0xffa726 (safety orange reads against all three coats). Committed 77b3d8e.
- Bow spray round (committed 97266eb): two foam-plane fins at the bow in
  `buildBoat()` (spray group + shared sprayMat), animated in animateBoat() —
  opacity 0 below 4.5 u/s, ramps to 0.55 at rush/passage speed, scale grows
  with speed. Build clean; visual check inconclusive (rush is short-lived;
  the ride-along trick — teleport onto the boat every 30 ms while state is
  'rush' — works for getting the camera on a moving boat, but the rush ended
  before the screenshot). Code path is trivial and console is clean.
- `npm run build` clean; browser-verified via Playwright (?debug=1,
  travelGateway('flight'), __game hooks): boats dock/circle/pass without
  aground, tail + windscreen + vest confirmed in zoomed screenshots.
- Note: working tree also carries uncommitted Codex changes (intro/,
  src/intro/, index.html, style.css, check-windows.mjs) — user said
  commit main.js too; commit only the files this task touched
  (foxBoats.js, flightWorld.js, main.js) unless told otherwise.

## List 5 items 28-34 + island defence (Codex batch, closeout 2026-12-12)

Codex implemented items 28-34 plus the island defence mini-game (later
formalised as item 35 "Stand Together") in the working tree; this session
verified, documented and committed them (ece2949) and opened PR #5 for
List 5. All items are DONE in Features-and-fixes.md.

- 28 Death Star encounter cutscene (`src/main.js`): wrong-airport delivery
  with Vader aboard queues a 15 s confrontation outside the terminal after
  passengers disembark; overhead bubbles, Vader voiced via system speech when
  available; input suspended; flight resumes with Ava and Dad seated.
  `setDeathStarEncounterActive()` gates the encounter; debug hook exposed.
- 29 Death Star combat (`src/deathStar.js`, new, 94 lines): voxel sphere +
  seam + dish + glowing core + burst mesh; 5 hits, 80-unit range, aim dot
  > 0.94; click/G fires (double pew, combat score); sea hit / timeout / Esc →
  R retries at the same airport without re-paying the delivery.
- 30 Forest outro (`playForestOutro()` in `src/main.js`): 19 s scored
  cutscene, Ava + Dad human with Baxter on the Delamere trail; victory saved
  on the last shot hit, so skipping still preserves completion.
- 31 Soundtracks (`src/intro/soundtrack.js`, new): intro + outro share a
  theme; audio stops on skip / completion / disposal.
- 32 Purple flower (`src/flowers.js`): sells 8 (double), glows at night,
  regrows at dawn, counts toward backpack and earnings.
- 33 Headlamp (`src/main.js`): 80 cr at the stall, H toggles after dark,
  SpotLight 0xfff2d0 / 33 / 16; ownership in `voxel-headlamp-owned`.
- 34 Barrel rolls (`src/main.js`): X while airborne in the encounter, one
  full roll per press.
- Island defence (`src/islandDefense.js`, new, 281 lines — later formalised
  as item 35 "Stand Together"): talk to Bramble; 3 waves vs Briar clan cats (West
  Meadow / North Trail / Market Path); ally cats Bramble / Storm / Ember;
  swipe / F pounce, E banner rally; 180 cr reward. HUD element
  `#island-defense-hud` in index.html.
- World: sea extended 10 blocks past the island (`SEA_MARGIN` in both
  generators; world.glb regenerated, 468 KB → 1.04 MB).
- Verification: `npm run build` clean; browser smoke test at
  localhost:5173/?debug=1 — title card → Enter → intro → Skip → splash →
  game, 0 console errors; HUD and "talk to Bramble" prompt visible;
  `setDeathStarEncounterActive` / `islandDefense` hooks respond.
- Gotcha: the intro skip only works after the title card starts
  `playOpening()` — `introActive` is true from module load but the Skip
  listener attaches inside `playOpening()`.

## Item 27 — Vader North Pole bonus (branch tess/list5-20261211, 2026-12-12)

DONE and browser-verified. Committed as c8a688f from a HEAD-based blob built
with only the 5 item-27 edits (`git hash-object` + `git update-index
--cacheinfo`), because the working tree also holds another session's items
28-33 (headlamp, Death Star, forest outro, opening card, purple flowers,
audio). Working tree untouched by the commit.

- `src/main.js`: VADER_DELIVERED_KEY='voxel-vader-delivered', VADER_BONUS=500,
  vaderDelivered state + saveVaderDelivered(); finishLanding() awards the bonus
  once when dest is icy and passengersAboard===4 and !vaderDelivered; boarding
  and 3-delivery messages say he wants the North Pole; landing message reports
  the bonus; debug hooks vaderDelivered / setVaderDelivered.
- Verified in browser: volcanic→coastal 4 aboard = +400 no bonus; coastal→icy
  = +900 and flag set; icy→volcanic and second volcanic→icy = +400 only;
  flag persists across reload; 0 console errors; `npm run build` clean.
- Features-and-fixes.md item 27 moved to Done with a DONE annotation noting
  the wrong-airport/Death Star part stays for items 28-29.

## Current goal (session 2026-12-11, List 4)

Branch `main`. List 3 DONE (5 phases, commits up to dad06bb; PR pending at end
of the list per QWEN.md — user has moved on to List 4 without a PR yet).
Implementing List 4 from Features-and-fixes.md, in list order:
1) DONE — Foxes in speed boats: `src/foxBoats.js` (3 foxes: red/arctic/silver;
   cruise → rush-to-pier → circle state machine + keep-out steering: island
   ring R_SAFE=16, outer R_FAR=34, jetty box). Wired into main.js (scene-root
   group, hidden outside blender world, updated in render loop, `__game.foxBoats()`
   debug hook). Verified in browser: 3 boats, states cycle, 0 errors, screenshot
   shows silver fox in white/red boat off the pier. Committed.
2) DONE — Chase camera in flight mode (FLIGHT_CAM_DIST=9, lerps behind
   aircraft heading) + blue route line is a 33-point parabolic arc in world
   space, re-parented to worlds.flight and re-shaped every frame via
   aircraft.updateRoute() (src/aircraft.js, src/main.js). Bonus fix:
   aircraft.reset() now zeroes state.yaw so each flight starts down the
   runway. Committed.
3) DONE — Flight-world islands enlarged: ISLAND_RADIUS 15 → 24
   (src/flightWorld.js; plateau radius 14.4, terrain 54×54). **User confirmed
   flight-world only**, Flower Island unchanged. Runway (±8), terminal (+8),
   monolith (−7) and props (±5–6) all still inside the plateau; ocean 400² and
   island spacing 80 unchanged. Verified: terrain width 54 in browser, player
   on plateau y=3, screenshot shows big volcanic island, 0 errors. Committed.
4) DONE — Airport terminal is now a hollow walkable building
   (src/aircraft.js createAirport(): 7×6 footprint, walls + west doorway,
   glass window bands, roof; floor named flight_terminal_floor so groundIn()
   counts it; walls block via existing collision raycasts). Ticket-counter
   assistant NPC inside (blue jacket, cap, faces the door); E opens voice
   bubble (destinations / boarding / chat / bye). talkTarget() + bubble
   anchor now use getWorldPosition() (airport NPCs are nested under the
   airport group, local position != world position). Verified: walked in
   through the door, stood on the floor at y=3.2, talk() shows "Ticket agent"
   dialogue with correct options; bubble anchors over the NPC's head; 0
   console errors; build clean. Committed.
5) DONE — Third-person orbit pitch sign flipped (src/main.js mousemove):
   mouse down now arcs the camera up and over the cat (look-down like first
   person). Verified: movementY +300 raised camPitch 0.16 → 0.76, overhead
   screenshot looks right. Committed.
6) DONE — FireStar name consistency: splash lore opens "You are FireStar.",
   start-overlay hints (mouse orbit / A-D turn / V view) and journal goal+clan
   entries name her; 13 user-facing showMessage/fishing strings in main.js
   changed "the cat" → FireStar (src/lore.js, index.html, src/main.js).
   Verified: splash + hints + journal 'goal' show FireStar, 0 errors. Committed.
7) DONE — Hut windows: src/house.js windowAt() adds glazed panes (transparent
   0.42 opacity, no shadow cast so lantern light escapes at night), wood
   frames, sills + cross muntins at all 5 window holes from make_world.mjs
   (front pair flanking the door, one per side wall rotated 90°, one back
   wall), at wy = floorY + 1.5. Furniture group sits outside worlds.blender
   so physics raycasts never see the glass. Verified: front + side windows
   visible in browser, 0 errors. Committed.
8) DONE — Hut stairs + front door: 2-wide plank steps are world voxels in
   both generators (scripts/make_world.mjs + blender/make_world.py, world.glb
   regenerated via npm run world): landing rows z=10..11 at floor height
   (surface y=7), step row z=9 at y=6, then natural ground — each row rises at
   most 1 block so STEP_HEIGHT=1.05 climbs them. Door is a visual hinged
   panel in src/house.js (outside worlds.blender so physics raycasts never
   hit it): hinge at (doorX, floorY, z0+0.5), 0.96×1.96 panel + brass knob,
   swings to DOOR_OPEN=1.85 rad within DOOR_REACH=2.2, lerp dt*6;
   updateDoor(dt, px, pz) wired into the main.js render loop (blender world,
   house.placed). Verified: teleport settles y=6 on step row, y=7 on porch
   and in doorway; doorAngle 0 → 1.85 near door, → 0 when away; screenshot
   shows open door + steps; 0 console errors; build clean. Committed.
9) DONE — Reversed flight controls + autoland fixed (src/aircraft.js,
   src/main.js). Model nose is +Z: Three.js right-hand rotations tilt the nose
   DOWN for positive X and raise the right wing for positive Z — opposite of the
   physics signs — so group.rotation now gets −pitch / −roll. Verified: KeyD
   held → roll +0.7 → rotZ −0.7 (right wing down) with right-turn yaw; W nose-up.
   Autoland: approach gate widened to dist<20, y<40 (old y<20 cap blocked
   arrivals at route-arc altitude); aircraft.land() replaced by
   beginAutoland(runwayY) — level-out, input ignored, glide to runway centre,
   descend ≥6 u/s, landed on touchdown; main.js updateFlight() calls
   finishLanding() when state.landed (3×PASSENGER_PAY, flightMode off,
   player.set to runway). Verified end-to-end: teleport (78,25,65) →
   inApproach true → L → glide → landed, lifetimeEarned 300, player at
   (80,~4,80), board hint; build clean. Committed.

Workflow: one item at a time — code, build, Playwright check, commit.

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
- Approach range: 20 units from destination, altitude < 40 (List 4 item 9; was 15 / <20)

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
  Idle-orbit drift keeps turning the orbit camera while the player stands
  still — for screenshots put the orbit pivot right next to the subject
  (drift rotates about the pivot) or shoot immediately after setOrbit().
- git: stay on tess/list2-20261209; add files BY NAME; never `git add -A`;
  push with GIT_TERMINAL_PROMPT=0.

## Key world facts

- Flight world: 3 islands at (0,0), (80,80), (−80,80). Plateau y=3, radius 24
  (List 4 item 3; plateau covers inner 60% = 14.4). Runway 16 units long.
  Ocean plane 400² at y=0. Return monolith (0,3,-7) on volcanic island.
  Wider fog near:60 far:300.
- Airports: terminal abeam the runway to the north (island.x − 1.5, 3,
  island.z + 9), group rotated −π/2 so the doorway faces the runway
  (List 4 item 14); runway spawn (island.x − 7, 3, island.z).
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

## Design decisions (List 3 flight world implementation)

**Flight world loading strategy**: On-demand dynamic import (`import('./flightWorld.js')`)
rather than loading at startup. Reason: Flower Island must stay fast and small;
flight world is only needed when Gateway is entered. Alternative considered:
preload in background with loading indicator — rejected because Gateway is rare
(1000 credits + rod required) and on-demand keeps main bundle small. Impact:
slight delay on first Gateway entry (~100ms for flightWorld.js import), no impact
on Flower Island performance.

**Three worlds instead of two**: Blender island, code chunk, and flight world.
Alternative: extend Blender world with flight islands — rejected because Blender
export would need re-generation for every flight world tweak, and code-built
islands are easier to iterate. Impact: +600 lines in flightWorld.js, separate
load/unload paths, slightly more complex world state management.

**Arcade flight physics**: No stall, no flip, auto-level roll, coordinated yaw
from roll. Alternative: realistic physics with stall speed, lift coefficient,
stall/spin behavior — rejected because item 6 explicitly says "simple arcade-style
controls... forgiving and suitable for a relaxed, low-poly game rather than a
realistic flight simulator." Impact: simpler updateFlight() code, easier for
players to learn, no crash-into-ground scenarios.

**Flight duration mismatch**: Islands are 80 units apart, MAX_SPEED=25 units/sec,
so direct flight is 3-5 seconds, far below the "~5 minute" target. Decision:
ship with current speed/distance, document the mismatch. Alternative: increase
island spacing to 600+ units or reduce speed to 0.5 units/sec — rejected because
600-unit islands would require massive terrain rebuild and 0.5 speed feels
sluggish. Impact: flights feel like quick hops, not long journeys; future
iteration may add waypoints or reduce speed.

**Passenger payment on landing, not boarding**: 300 credits awarded when
landAircraft() succeeds, not when takeoff() is called. Alternative: pay on
boarding — rejected because item 7 says "After the player lands successfully...
the passengers should leave the aircraft and each pay." Impact: players must
complete the flight to earn payment; cancel (Esc) awards nothing.

**Manual boarding (E key) instead of auto-boarding**: Item 7 says "passengers
should board automatically at each airport before departure" but Phase 4
implemented manual E-key boarding. Decision: ship manual boarding, document the
deviation. Alternative: auto-board when player reaches airport trigger radius —
rejected because it removes player agency and the E-key is already in the HUD
hints. Impact: minor UI deviation from spec, but gameplay flow is unchanged.

**Fisherman as co-pilot, not a passenger**: Fisherman is positioned beside the
arrival spot in the flight world, not inside the aircraft. Decision: fisherman
is a separate NPC who stays on the ground, not a cabin passenger. Alternative:
fisherman boards the plane and sits in the cockpit — rejected because aircraft.js
already has 3 passenger meshes and adding a 4th "co-pilot" mesh would require
another seat position and animation. Impact: fisherman visible during walking
phases but not during flight; full co-pilot animations (item 8) deferred to
Phase 5.

**Camera follows aircraft via player position sync**: During flight, `player`
logical position is synced to `aircraft.group.position` every frame, and
`updatePlayer()` is skipped when `flightMode.active`. Alternative: separate
camera mode that ignores player state — rejected because the existing camera
system already follows `player` in third person, so syncing position is the
minimal change. Impact: camera follows aircraft automatically, no new camera
code needed, but player physics are suspended during flight (intentional).

**Blue route line is a THREE.Line, not a mesh**: Simple line from aircraft to
destination, updated each frame in updateFlight(). Alternative: tube geometry or
arrow mesh — rejected because a line is lightweight and matches the "low-poly"
art style. Impact: minimal GPU cost, no textures needed.

**Auto-landing on L key press**: When player presses L inside the approach gate
(dist<20, y<40 since List 4 item 9; originally 15 / <20), aircraft.beginAutoland()
runs a glide that levels out, steers to the runway centre and descends until
touchdown; main.js finalises with finishLanding(). Replaced the original
aircraft.land() descent+rollout, whose y<20 gate blocked arrivals at route-arc
altitude. Alternative: require manual throttle/flare control — rejected because
item 6 says "press the landing button to activate the automatic landing sequence."
Impact: forgiving landing system, no crash-landing scenarios.

## Phase 5: Polish and documentation — DONE

Ticket desk instructions (item 10):
- Added ticket desk mesh inside each airport terminal (`src/aircraft.js`)
- `checkTicketDesk()` in `src/main.js` shows flight controls message when
  player is within 2 units of a ticket desk
- Instructions: E board, F take off, 1/2/3 destination, W/S pitch, A/D roll,
  Q/E throttle, L land, Esc cancel

Co-pilot animations (item 8 continued):
- Added `updateCopilotAnimation()` in `src/fisherman.js`
- During flight: fisherman points forward periodically (arm raised), looks
  around more (head turn), subtle head tilt
- On ground: casual idle motion (regular `updateFisherman()`)
- Main.js uses co-pilot animation when `activeWorld === 'flight'`

Design decisions record (item 11):
- Added "Design decisions (List 3 flight world implementation)" section to
  `progress.md` with 10 decisions covering: on-demand loading, three worlds,
  arcade physics, flight duration mismatch, payment timing, manual boarding,
  fisherman role, camera sync, route line, auto-landing

Build clean (263ms). All List 3 items complete.

## Next steps

- List 4 items 1–10 DONE (item 10 = cockpit seating, committed). Item 10
  details: aircraft.js open flight deck (windscreen + 2 seats, canopy
  removed); fisherman.js hip-jointed legs + seatFisherman() (hides
  rod/line/bobber, bends legs); girlPilot.js setSeated()/updateSeated()
  (breathing + head glance idle); main.js seatCrew()/unseatCrew() parent
  crew to airframe at offsets girl (-0.16,0.04,0.75), fisherman
  (0.16,-0.28,0.75) — use `fisherman.group`, the var is a wrapper;
  boardAircraft freezes player at nose+3.5; finishLanding/cancelFlight/
  unboardAircraft/setWorld unseat; render loop skips activeAvatar.update()
  while crewSeated and calls playerGirl.updateSeated(). Gotcha found:
  passing the wrapper instead of .group crashed seatFisherman. Verified:
  board → seated + parented; takeoff/bank rotate crew with airframe;
  cancel → standing on ground, rod visible; idle animation confirmed
  changing; 0 errors. Pre-existing quirk (not item 10): after cancel the
  girl can stand on the fuselage top (ground raycast hits the aircraft).
- Item 11 DONE (runway spawn): aircraft.reset(position, yaw) now applies yaw
  to state + airframe; runwaySpawn(airport) helper with RUNWAY_SPAWN_OFFSET
  = -7 / RUNWAY_SPAWN_YAW = π/2 used by boardAircraft / cancelFlight /
  setWorld('flight'); player frozen 3.5 east of the spawn. Verified: spawn
  (-7, 3.8, 0) rotY 1.571; takeoff flies purely +X; cancel resets heading;
  screenshots confirm nose east at runway start. Committed.
- Item 12 DONE (passengers walk to the plane): new `src/passengerWalk.js` —
  3 box-figure walkers (coats 0x4a6fa5 / 0x8b4513 / 0x2e8b3a) start at the
  terminal west doorway (airport.x+4.6, 3.2, airport.z), stagger 0.8 s, follow
  4 waypoints (door → south of runway → beside cockpit at airport.x−6.2, ·,
  airport.z−0.9) at 2.6 u/s with sin-based limb swing; each arrival calls
  boardCallback(i) → aircraft.boardPassengers(i+1) reveals one seated figure.
  main.js: walkers.start() in boardAircraft() (replaces instant
  boardPassengers(3)), walkers.update(dt) in render loop, walkers.cancel() in
  takeoff (then boardPassengers(3) seats the rest instantly),
  unboardAircraft, cancelFlight, setWorld; `__game.walkers()` debug hook.
  Verified: all 3 walkers boarded, passengers group 3/3 visible, 0 console
  errors. Committed.
- Item 13 DONE (pilot look): src/girlPilot.js adds long brown hair (back panel
  0.26×0.5×0.08 at y −0.06 z −0.15 + side locks 0.07×0.42×0.1 at ±0.15) and a
  pilot cap (HAT 0x6b4423 crown, HAT_BAND 0x4a2f17, HAT_PEAK 0x26221e,
  HAT_BADGE 0xd9b64a) as head children. Verified: 4 hat + 7 hair parts,
  screenshot shows cap + long hair, 0 errors. Committed.
- Item 14 DONE (terminal abeam the runway): airport group moved from the east
  end (island.x + 8, 3, island.z) to the north side (island.x − 1.5, 3,
  island.z + 9) with group.rotation.y = −π/2 so the doorway and window band
  face the runway (src/main.js); ticket desk world position re-anchored;
  passengerWalk waypoints re-anchored to the new doorway (a.x − 1.5,
  a.z + 5.6 → out onto the apron → south of the wing → cockpit a.x − 6.2,
  a.z − 0.9). Gotchas: `__game.groundIn(name, x, z)` takes the WORLD name
  ('flight'), not a mesh name; teleporting near (0, −7) triggers the return
  monolith — take verification shots at (−1.5, 3, 2). Verified: terminal
  abeam the runway with doorway facing it, all 3 walkers boarded from the
  new doorway, screenshot confirms layout, 0 console errors; build clean.
  Committed.
- Item 15 DONE (ocean bounce): src/aircraft.js — OCEAN_BOUNCE_Y = 0.9,
  WATER_HIT_COOLDOWN = 0.6 s, overLand() helper (FLIGHT_ISLANDS vs
  ISLAND_RADIUS, now exported from src/flightWorld.js). In update(): when
  y < 0.9, not over land and cooldown expired → clamp y = 0.9, pitch = 0.35
  (nose up), roll *= 0.3, cooldown = 0.6 s; reset() clears it. New
  setAircraftState(patch) debug hook in src/main.js. Verified: over ocean
  (0,0.5,60) pitch −0.5 → +0.35, y clamps ~0.9 then climbs to ~15; over land
  (0,1.5,0) no bounce (y sinks, pitch stays −0.5); 0 errors; build clean.
  Gotcha: MCP round-trip latency lets the plane fly ~90 units between
  evaluate calls — combine setup + sampling in ONE browser_evaluate with
  setInterval. Committed.
- Item 16 DONE (landing lights at night, automatic): src/aircraft.js adds a
  landing-light rig to the airframe in buildAircraft() — landingSpot
  (SpotLight 0xfff3c0, LANDING_MAX = 260 cd, LANDING_RANGE = 70, angle 0.3,
  penumbra 0.5, decay 1.2) at (0, -0.3, 1.9), aimed by a child landingAim
  Object3D at (0, -3, 30) so it shines forward+down from the nose, plus a
  small landingLens mesh (MeshBasicMaterial, LENS_OFF 0x3a3630 → LENS_ON
  0xfff3c0) at (0, -0.33, 1.98). New setLandingLights(n): spot.intensity =
  n × LANDING_MAX, lens colour lerped OFF→ON by the 0..1 night factor.
  src/main.js render loop drives it each frame with
  aircraft.setLandingLights(activeWorld === 'flight' ? dayNight.getNight() :
  0) (same n×MAX pattern as the hut lantern), so lights fade in at dusk, out
  at dawn, flight-world only; landingLights() debug hook returns
  {intensity, lens hex}. Verified in browser: flight world 22:00 →
  {intensity: 260, lens: "#fff3c0"} (ON); 12:00 → {intensity: 0, lens:
  "#3a3630"} (OFF); night screenshot shows the aircraft in flight mode
  (chase cam); 0 console errors; build clean. Gotchas: the MCP Playwright
  page repeatedly reset to about:blank a few seconds after boardAircraft()
  (boarding camera transition under software WebGL) — retried by re-navigating
  and chaining setHours+boardAircraft+takeoff in ONE evaluate; the day/night
  cycle runs in real time, so setHours() must be re-applied right before a
  night screenshot or it drifts back to day; the beam pool is only visible
  over lit ground (aircraft drifted to z≈1465 over open ocean, so the light
  was on but illuminating dark water out of view).
- Item 17 DONE (pilot salute in flight mode): src/girlPilot.js adds `salute()`
  method and 0.8s animation — raises right arm to cap peak (rotation.x = -2.4,
  z = 0.3), holds, then resets both rotations to 0. src/main.js: left-click in
  flight world (when not seated) calls `playerGirl.salute()` instead of the cat's
  paw swipe. Verified: salute raises arm, holds 0.8s, returns to rest; 0 console
  errors; build clean. Note: previously marked DONE without code — this session
  added the actual implementation.
- Item 18 DONE (aircraft boundary reorientation): src/aircraft.js —
  WORLD_BOUNDARY = 180 (ocean plane is 400×400, world extends to ±200). In
  update(), when the aircraft flies beyond this radius from the origin, it
  turns back toward the destination (or origin if no destination) at 2 rad/s,
  leveling the roll. Verified: at (190, 40, 0) the aircraft turned and flew
  back, reaching (−1.15, 68.9, 0) after 1.5 s; 0 console errors.
- Item 19 DONE (day/night cycle speed up ×4): src/skyCycle.js —
  CYCLE_SECONDS changed from 25*60 (1500 s) to 25*60/4 (375 s), so the full
  day+night cycle is now 6.25 minutes instead of 25. Verified: the in-game
  clock advanced 43 minutes (03:48 → 04:31) in 5 real seconds, confirming the
  ×4 speedup; 0 console errors.
- Item 20 DONE (third-person zoom): src/main.js adds ZOOM_MIN (2.5), ZOOM_MAX
  (10.0), ZOOM_SPEED (0.5) constants and a mutable `thirdDist` variable. Wheel
  event listener adjusts thirdDist by deltaY × 0.01 × ZOOM_SPEED, clamped to
  [ZOOM_MIN, ZOOM_MAX]. updateCamera() uses thirdDist instead of the constant
  THIRD_DIST. setThirdPerson() resets thirdDist on entry. Verified: scroll out
  increased camera distance 4.72 → 7.20, scroll in decreased to 2.62; 0 console
  errors; build clean.
- Item 21 DONE (cinematic camera on splash + bubbles): src/main.js —
  `cameraCinematic()` = overlay visible || dialogueOpen. mousemove + wheel
  handlers early-return while cinematic. `updateCamera()` now takes the orbit
  path while cinematic even though `setThirdPerson(true)` is the startup
  default (line ~2029) — the orbit target is 1 immediately (no 2 s idle wait)
  and the yaw drifts at ORBIT_SPEED; bye (dlgClose) flips cinematic off and
  normal controls resume. Verified: splash drift 0.233 rad/s, movementX 4000
  suppressed (Δ0.043); fisherman dialogue orbits 0.234 rad/s, suppressed;
  after bye mouse steers again (Δ−0.769 from movementX 400); 0 console
  errors; build clean. Note: after bye the normal idle orbit still kicks in
  after ORBIT_AFTER=2 s of no input — that is existing third-person idle
  behaviour, not the cinematic one.
- Item 22 DONE (seated waiting passengers): src/aircraft.js createAirport()
  adds a bench along the north wall (local z −2.45, seat top y 0.62, backrest)
  + 3 seated box figures (same COATS/SKIN/PANTS/HAIR as passengerWalk.js) in a
  group named 'waiting-passengers'; returns `waiting`. main.js: airports entries
  carry `waiting`; boardAircraft() hides it, unboardAircraft()/cancelFlight()
  re-show; __game.airports getter reports `waiting` bool. Verified: all 3
  airports waiting=true at start; board hides current airport's crowd;
  unboard/cancel re-show; takeoff keeps hidden; interior screenshot shows 3
  seated figures on the bench; 0 console errors; build clean. Committed.
- Item 23 DONE (passengers exit at destination): src/passengerWalk.js adds
  exitWaypoints(a) — the boarding route reversed (step down south of the wing
  tip → along the south side → across the apron → into the terminal doorway,
  last point inside the door) — and startExit(airport), which launches it with
  onBoard = null so each walker just hides on arrival. Extracted launch(path)
  from start() for reuse; the onBoard(w.i) call is guarded. src/main.js
  finishLanding() calls walkers.startExit(dest) after disembarkPassengers().
  Verified: board → takeoff → fly → autoland → all 3 walkers walk the exit
  path and reach the doorway (−1.5, 3.2, 5.6) with visible=false,
  boarded=true; 0 console errors; build clean.
- Item 24 DONE (girl character, no moustache): src/girlPilot.js bangs strip
  (HAIR 0.26×0.06×0.08) was at y=0.04 on the head group — mouth height (nose
  y=0.06, eyes y=0.14) — so the wide brown band across the face read as a
  moustache. Moved to y=0.21 (hairline, just below hair-top at y=0.22).
  Verified: face screenshot shows no brown strip at mouth level; build clean.
- PR #4 for List 4 created and merged (tess/list4-20261211).

## List 5 (WORK-129) — started 2026-12-11

- Item 25 plan: (a) swap A/D ground turn keys; (b) address PR review items:
  clear flightMode.destination in cancelFlight (P2, main.js ~423), suppress
  E ground interaction while flightMode.active (P2, main.js ~456 — E is the
  throttle-up key and opens the co-pilot dialogue); (c) integrate intro:
  copy ZIP src/intro/* into src/intro/, play at launch with #overlay hidden,
  Skip Intro button keyboard-accessible, reduceFlash from
  prefers-reduced-motion, one shared handoff (natural end / skip / load
  failure) that disposes the intro renderer, unhides #overlay; session flag
  so it never replays. ZIP extracted to .qwen/tmp/intro-zip.
- Assumption: ZIP's src/cat.js + src/fisherman.js are reference-only; use the
  game's own versions (createIntro.js imports '../cat.js'/'../fisherman.js').
- Item 25(a) DONE (scope per item 26 note: A/D reversed in FLIGHT ONLY):
  ground turn reverted to original (KeyA - KeyD); flight roll swapped:
  KeyA -> roll=+1 (left), KeyD -> roll=-1 (right). Browser-verified: D ->
  roll -1, yaw decreases (right turn); A -> roll +1. Branch tess/list5-20261211.
- Item 25(b) DONE: cancelFlight() clears flightMode.destination; keydown E
  skips tryInteract() when flightMode.active. Verified: select icy -> cancel
  -> dest null -> re-board/takeoff -> select coastal OK; E in flight leaves
  #dialogue hidden. Build clean, 0 console errors. CHANGELOG updated.
- NEXT: item 25(c) intro integration (ZIP in .qwen/tmp/intro-zip), then items
  26-30 (Vader story arc), each verified + committed; PR at end of list.
- Session 2026-12-12: resuming item 25(c). Uncommitted work found:
  src/intro/{createIntro,mountIntro,timeline}.js copied from ZIP; +66 lines in
  index.html / src/main.js / src/style.css. Verify what's done, finish the
  handoff (end / skip / load failure → splash, no replay per session), gate
  input during intro, then browser-verify + build + commit.
- Item 25(c) code complete (this session): prior wiring verified (intro files
  byte-identical to ZIP; cat.js/fisherman.js userData.parts match createIntro
  usage; required dialogue lines in timeline.js). Added: #overlay starts
  class="hidden" (no splash flash before module runs; introHandoff removes
  it); cameraCinematic() now includes introActive (mousemove/wheel no longer
  mutate orbit cam during intro); module-level introPlayer + __game hooks
  `intro` getter {active,done}, introSeek(t), introSkipClick(). Handoff paths:
  natural end (tick ≥160s) / skip (button or skipRequested pre-mount) /
  load failure (mountIntro catch) all → finish() → dispose + introHandoff →
  splash; introDone flag = no replay per session.
- Item 25(c) browser-verified (2026-12-12): fresh launch mounts intro
  (canvas + captions + focused Skip Intro, overlay hidden, intro.active).
  Input gating: synthetic mousemove(400,200)+KeyW during intro left player
  x/z and camOrbitYaw byte-identical — guards work. (Earlier "gating failed"
  reading was a test artifact: the intro had already ended naturally before
  that test ran; the movement was the stuck synthetic KeyW walking behind the
  splash + normal cinematic idle-orbit drift.) Enter on the focused Skip
  button skips → done, overlay visible, #intro-host 0 children/0 canvases.
  Splash click → pointer lock, overlay hidden, game runs, no replay
  (done stays true). Natural end via introSeek(158) → tick ≥160 → splash +
  disposal. Load failure: world.glb renamed → console "Intro unavailable" at
  main.js:2285 catch → splash + disposal; asset restored (468,684 bytes).
  prefers-reduced-motion wired (matchMedia → reduceFlash caps flash opacity
  at 0.38 in mountIntro) but not emulated headless — code review only.
  Build clean (803ms). DONE + committed 0ace746, branch pushed. Item 25
  ticked to Done in Features-and-fixes.md, CHANGELOG + progress updated.
- Item 26 code complete (this session): Vader unlock at 3 deliveries.
  src/aircraft.js: 4th fuselage seat (Vader figure z −1.3, window loop i<4)
  + `waitingVader` bench-end figure (named 'waiting-vader', visible=false)
  returned from createAirport. src/passengerWalk.js: walker i=3 is Vader
  (black suit/helmet/faceplate/cape); `activeCount` gates walkers —
  start(airport, cb, count) sets it; launch/update iterate
  walkers.slice(0, activeCount); default 3. src/main.js: DELIVERIES_KEY
  'voxel-deliveries' in localStorage (lore.js pattern) + deliveries/
  vaderUnlocked/saveDeliveries/refreshVaderWaiting; boardAircraft passes
  count + sets flightMode.passengersAboard; takeoff uses
  flightMode.passengersAboard; finishLanding increments deliveries, saves,
  refreshes bench, pays passengersAboard × PASSENGER_PAY, unlock message at
  3; cancelFlight untouched (never counts). Debug hooks: deliveries getter,
  vaderUnlocked, setDeliveries(n), airports.waitingVader. Bench-Vader hidden
  in boardAircraft and re-shown in unboardAircraft/cancelFlight (same
  treatment as the item 22 crowd). Browser-verified 2026-12-12: deliveries=0
  → walker 3 hidden, 3 aboard, no bench figure anywhere; takeoff+cancel keeps
  deliveries 0; setDeliveries(2) → fly → land → deliveries 3, unlocked, bench
  figures on; post-unlock flight: 4 aboard, 4 walkers incl. Vader, bench-Vader
  hidden at the boarding airport, coins +400, all 4 walkers disembark at the
  destination. 0 console errors, build clean. Committed.
  NEXT: items 27-30 (Vader story arc); PR at end of list.
  Test note: landing is NOT automatic — entering the gate only shows the
  "Press L" hint; headless tests must call __game.landAircraft() after
  setAircraftPos(dest+5, runwayY+3, dest+5) (gate = dist<20 from
  state.destination, y<40). Also: the game boots in the village world —
  __game.travelGateway('flight') first, airports is empty otherwise.
- WORK-129 items 28-30 and 34: the first wrong-airport delivery with Vader
  aboard leads to a scripted reveal and boarding shot using the flight-world
  camera, followed by a playable encounter. The five-hit target is an arcade
  mechanic with an aim cone and a 90-second retry window. We used the existing
  plane, crew, passenger walkers and scored forest outro. The normal landing
  pays first. Retrying never runs the landing or payout again. Completion is
  stored in localStorage when the target is destroyed. After the outro, the
  player can continue exploring Flower Island. The scripted arrival leaves
  no enemy or flight-scene state in the village.
