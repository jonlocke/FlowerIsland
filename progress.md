# PROGRESS

Working log so sessions don't redo work. Keep this detailed and up to date.

## Current goal (session 2026-12-09c, unattended, list 2)

Branch `tess/list2-20261209` (from main c14af5a). Implement Jon's SECOND
Features-and-fixes.md list (do NOT edit/commit that file) + 2 Codex review
items. Order: 12, 13, then To do 1-11. Each item: code -> Playwright test
(?debug=1, window.__game hooks) -> `npm.cmd run build` -> CHANGELOG line ->
commit "Item N: ..." -> push branch. PR body goes OUTSIDE the repo to
C:\Users\jonlo\Apps\ai-game-lab\runs\tess-pr-body-20261209-list2.md.

Status: items 12 (f760879) + 13 (e931759) DONE + pushed. To do 1-10 DONE
(10 = gateway monoliths, base 8c86e89 + hardened return trip). To do 11 IN
PROGRESS - CODE COMPLETE: 5 window holes in both generators + world.glb
regenerated (in sync, 468252 bytes); munch/glug in audio.js hooked into
tryEat/tryDrink + __game.sound; lantern (cord/cap/glass + shadow-casting
PointLight 0xffb168, dist 12) in house.js place(), setLamp(n) driven by
new skyCycle getNight() in render loop, gated to blender world; __game.lamp
getter. TESTED (?debug=1): eat -> 3 noise bursts, drink -> 3 sine blips
(node-count patch); lamp noon off / night intensity 8 / 3% residual at 07:00
(dawn fade band, by design); KeyW walks cat 20.5->21.68 stopping at +x wall
face 22 - radius (window column blocks, y stays 7); KeyC to code world ->
intensity 0, back -> 8. Screenshots: day interior window hole w/ sky, night
exterior warm glow through hole, night interior glowing lantern + starry sky
through window. 0 console errors. Build clean. CHANGELOG done. NEXT: commit
+ push. NOTE for tests: flowers added by
respawn() need one render frame before raycasts hit them (matrixWorld); await
2 rAF in browser_evaluate after setHours/dawn/teleport before picking.
Third-person picking = nearest flower in reach (no camera ray); hint matches.

## Environment notes

- Windows only, root `C:\Users\jonlo\projects\voxel-starter`. npm as
  `npm.cmd`. Vite ALREADY RUNNING on 127.0.0.1:5173 (Jon has it open) - do
  NOT start/stop/restart it, do not run npm run dev. It hot-reloads.
- `window.__game` debug handle (main.js): teleport/lookAt/interact/setHours/
  deposit/withdraw/closeSafe/setView/swipe/pounce/buyRod/showChallenge/talk/
  dlgSelect/dlgClose/sound/music + goal/dialogue getters + debug() + camera/
  scene/player/playerCat/stallCat/clanCats/flowers/house objects.
- Playwright: pose the player AFTER glb load; hide #overlay via
  classList.add('hidden') for clean shots; pointer lock may not work headless.
- Headless AudioContext runs (Playwright autoplay flag).
- git: stay on tess/list2-20261209; add files BY NAME; never `git add -A`;
  never commit Features-and-fixes.md; push with GIT_TERMINAL_PROMPT=0.

## Key world facts

- Hut x0=18 z0=12 w=5 d=6 floorY=7; door -z x=20 z=12; interior x19..21
  z13..16; wall blocks y7..9 (y0=6); ONE window hole already in world.glb at
  block (22,8,15) (+x wall). Furniture: table (19.5,7,13.5), food
  (21.5,7,13.5), water (21.5,7,14.5), bed (19.5,7,16.0), safe (21.5,7,16.5).
- Stall (16,3,25.5). Jetty END at (16,3,31) from world-info.json `jetty`;
  jetty runs +z from shore (~z=27), deck walk surface y=3, water top y=2.
- Day cycle (skyCycle.js): t=0 is 06:00 sunrise, t=0.5 sunset; currently
  CYCLE_SECONDS=120 uniform (item 8 makes day 20min / night 5min).
- Flowers: 42 max, runtime objects in flowers.js, pick range 3.5, bundle=
  1r+1y+1b (12 coins), loose flower 4 coins. Goal 500 credits lifetime,
  rod 250 at stall.
- Cats: buildCat rig in cat.js; playerCat hidden in first person; CLAN_CATS
  Bramble/Snowpaw/Storm/Thistle/Ember. Clan cats + stallCat watch player.
- Water = 'world_water' mesh in world.glb; groundBelow() raycasts activeRoot.

## Item status (list 2)

- 12 flowers respawn at dawn: DONE (f760879). Test: 3 in-game days, 42
  picked+sold per day (168cr), dawn respawns 42 no dups, goalDone at 504.
- 13 third-person orbit pitch + pick: DONE (e931759). Pitch clamps
  -0.12..1.35, mouse Y steers; 3rd-person pick = flowers.nearest() (eye to
  bloom <=3.5); hint uses same rule; 1st-person ray unchanged. Tested.
- To do 1 third person default: DONE (d21594c). setThirdPerson(true)
  at end of init after facing LOOK_AT; pitch/clamp/V from item 13.
- To do 2 fisherman NPC + fishing: DONE (3a9df00). src/fisherman.js new
  (createFisherman/updateFisherman/createCatRod); main.js: JETTY from
  world-info.json, placeFisherman on load (faces the sea SIDE via
  groundBelow probe), fishing state machine (idle/wait/bite, E cast at tip,
  E strike on dip, FISH_PRICE 6, eat/sell), fisherman talk (teach/chat/
  bye), fish-count HUD chip, hints, loop calls updateFishing+
  updateFisherman, __game hooks giveRod/teachFishing/giveFish/castFishing/
  reelFishing + fishing getter. Bobber fix: cat's line+bobber now live in a
  scene-space group (rodRig.world) parked by doCast() at JETTY + jettyDir*
  1.2 (past the physical deck end), y=JETTY.y-0.98; first-person camera at
  the tip looks past the world edge (empty sky shot is normal - use
  setView(true)+setOrbit(PI,0.5) for a jetty screenshot).
- To do 3 chat close no overlay: DONE (18d44d2). closeDialogue() now calls
  controls.lock() instead of re-showing #overlay; new canvas click listener
  re-locks if the browser refuses (post-Esc cooldown). Test: talk() near
  stallCat, hide overlay, dlgClose() -> dialogue hidden AND overlay stays
  hidden (was: overlay popped back).
- To do 4 splash font smaller: DONE (7c8db5d). style.css: h1 32->22px, .big
  22->15px, ul 16(default)->12.5px lh 1.55, avatar 96->72px, panel padding
  24/36->18/30. Screenshot-verified compact.
- To do 5 lore + journal: DONE (9fbc2da). src/lore.js (8 entries + SPLASH_LORE +
  localStorage unlock persistence); main.js: J toggles #journal (z 11, above
  overlay), unlockLore() hooks in openDialogue(stall/clan/fisher), first
  catch, first bundle, rod buy; splash gets intro <p>; __game.journal
  getter + openJournal/closeJournal. NOTE: headless pointer-lock is flaky -
  lock/unlock bursts inside ONE browser_evaluate log Chrome "Pointer is
  already locked"; spaced calls are clean. Test: J opens, talk stall unlocks
  'stall' + persists, J closes.
- To do 6 water bounce: DONE (af8452b). audio.js splashYelp (yelp cry + noise
  splash); main.js: surfaceHit() returns the ray hit, isWaterHit() matches
  /water/ up the parent chain (blender meshes world_*; chunk has no water and
  its lowest ground is y=2 so height alone is unsafe), nearestLand() ring
  scan (0.5 steps <r3 else 1), splashOut() = yelp + teleport to nearest land
  + velocity.y 7 hop + showMessage; ground collision calls splashOut on water
  hits (splashCd 1.5s). __game.groundY/isWaterAt hooks. Test: teleport over
  sea (2.5,4,2.5) -> yelp message + player back on land y=3, not water.
- To do 7 splash logo: DONE (f6dd92e). index.html #splash-avatar redrawn as a
  32x32 pixel cat sitting on a mini island (grass/dirt/stone bands, one red
  flower) holding a red+yellow+blue bouquet with paws and curled tail.
  Screenshot + zoom verified.
- To do 8 longer cycles: DONE (3f53feb). skyCycle.js: CYCLE_SECONDS = 25*60
  (one knob), DAY_SHARE 0.8 => 20-min day / 5-min night; tToAngle() warps the
  sun (day band t<0.8 -> angle 0..PI), getTime/hourToT map clock 06:00-18:00
  day / 18:00-06:00 night; setHours uses hourToT; sleep's setHours(7) still
  daylight. Test: setHours 6/12/18/22/0/3/7 -> clock matches (0.5s label
  throttle - wait 700ms); bg ff9f6b at noon, 070b1e at midnight.
- To do 9 backpack on cat avatar: DONE (30bc8af). cat.js createPlayerCat():
  box-built pack (brown pack+flap+buckle, 3 blooms on stems) added to
  parts.body, morphs PACK_STAND (0,0.68,-0.1) rot 0 <-> PACK_SIT
  (0,0.49,-0.37) rot -1.35 with sit; visible = ctx.bundle (bundles > 0).
  main.js passes bundle: flowers.inventory.bundles > 0 in playerCat ctx.
  Test: bundles=1, sit morph verified numerically both poses; screenshots
  standing (day, blooms out of pack) + sitting. NOTE: idle-sit re-engages
  3 s after any stand; to force standing for a shot use a KeyA turn or a
  teleport drop (both reset idleTime) then shoot within 3 s. setHours(10)
  for daylight shots.
- To do 10 gateway black monoliths: DONE. src/gateway.js: createGatewayStone
  (named gateway-stone/gateway-seam so ground probes ignore them),
  GATEWAY_CREDITS = 1000 (second 1,000-credit goal). main.js: raiseGateway
  (returns bool; non-dev gate = rod + 1000 lifetime; dev 'tt' combo and
  __game hooks pass {dev:true}); travelGateway(to) with arrivalSpotIn ground
  probe (front 2.4/3.2/4.2 + sidesteps + ring scan, all outside the 1.3
  trigger; fallback = stone base + 8s cooldown); groundIn counts only terrain
  meshes /^(world|chunk)_/, groundInJittered retries 4 offsets for unstable
  grid-corner rays. Base 8c86e89; hardening commit on top (this branch).
  Test (?debug=1, one evaluate): raise true, blender stone on world_grass,
  code stone on chunk_grass y=6 (exact-corner ray misses - use jitter);
  round trip code->blender lands 2.40u from island stone on world_grass y=5,
  drift 0 over 1s, no re-trigger; raiseGated false with no rod/credits.
  GOTCHA: dt clamped to 0.05, so gatewayCd (2s) drains slower than wall
  time in slow headless frames - poll travelGateway in tests, don't sleep.
  PR #2 review fixes (this branch, on top of 58888f1): (1) setWorld() set
  .visible on the gatewayStones metadata record, not the group -> code-world
  stone invisible on arrival (collision/trigger stayed active). Fixed to
  stone.group.visible; only spot of its kind (raiseGateway's place() sets
  the group directly, fine). (2) Monolith widened one block: voxel blocks
  are 1x1x1 (voxelChunk.js PlaneGeometry(1,1)) so slab 1.4->2.4 wide, seam
  0.36->0.6, GATEWAY_TRIGGER 1.3->1.6 (half-width 1.2 + body radius 0.3;
  arrivalSpotIn min distance = trigger+0.5 = 2.1, front probes 2.4+ still
  outside). Test (?debug=1, poll-based): after travel to code, code stone
  group visible=true / blender false, player on chunk_grass y=6 at 2.4u
  from stone; round trip back lands on world_grass y=5, visibilities flip
  correctly. npm run build clean.
- To do 11 eat/drink sounds + hut lantern + windows: DONE. audio.js munch/
  glug hooked into tryEat/tryDrink; house.js lantern (cord/cap/glass +
  shadow PointLight) + setLamp(n); skyCycle getNight(); main.js render loop
  drives setLamp(getNight()) gated to blender world; __game.sound + __game.lamp.
  5 window holes (both generators + world.glb regenerated, in sync).
  Collision intact (knee/waist rays hit solid y7 wall under the y8 holes).

## Assumptions / decisions

- (item 1/13) Jon: "First person for picking flowers"; bracket default says
  auto-switch to first person while picking. Item 13's test REQUIRES picking
  to work IN third person, so picking gets its own aim in both modes and no
  forced switch; V toggles, third person is default. Noted for Jon.
- (item 5) Lore is original children's-story text (no novel available);
  Jon can rewrite. Uses clan names Bramble/Snowpaw/Storm/Thistle/Ember.