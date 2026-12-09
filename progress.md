# PROGRESS

Working log so sessions don't redo work. Keep this detailed and up to date.

## Current goal (session 2026-12-09b)

Unattended run: implement Jon's 12-item list (Features-and-fixes.md - do NOT
edit/commit it) on branch `tess/fixes-features-20261209`, one item at a time,
each: code -> Playwright test -> `npm.cmd run build` -> CHANGELOG line ->
commit.

Status: ALL 13 items DONE (1-5, 13, 6-12 committed). Finishing now: final
summary section below, then stop.

- 11 DONE: src/audio.js Web Audio synth (initAudio on overlay click,
  audioState, swoosh = bandpass noise sweep, meow = saw+vibrato+fall,
  chirp = 2-3 random triangle blips). main.js: jump + pounce -> swoosh(),
  trySwipe -> meow(), renderDialogue -> chirp(); __game.sound(name) inits +
  plays + returns ctx state. Playwright headless: ctx "running" (Playwright
  autoplay flag), swoosh/meow/chirp + jump/pounce/talk paths 0 errors;
  build passes. GOTCHA: headless AudioContext runs because Playwright
  launches with --autoplay-policy=no-user-gesture-required.
- 10 DONE: voice-bubble dialogue. main.js: TALK_RANGE 2.4, talkTarget()
  (stallCat + clanCats, visible + dist), dialogueOptions() (shop: sell /
  rod-about|buy-rod / chat / bye; clan: hello / ask-island / bye),
  openDialogue/closeDialogue (unlock handler keeps overlay hidden while
  talking; close shows overlay to re-capture), keydown ignores everything
  but E/Esc while open, hint "E - talk to <name>", loop projects cat head
  (y+2.1) to screen and clamps bubble (offsetHeight/offsetWidth based),
  sellAll() extracted from stall E block. index.html #dialogue bubble div,
  style.css bubble + .dlg-opt buttons. __game: dialogue getter, talk(),
  dlgSelect(num|substring), dlgClose(). Playwright: shop sell x42 -> 504
  earned -> goal fires, option swaps to Buy rod (250), purchase 504->254
  coins + hasRod, Chat/ask/hello lines, w suppressed while open, E closes +
  overlay + hint "E - talk to Bramble", bubble screenshot OK, 0 console
  errors; build passes.
- 9 DONE: index.html title/h1 "Flower Island", #splash-avatar boxy SVG cat
  licking paw, goal chip (#goal-text) in #stats, R hint line; style.css
  #splash-avatar + overlay scrollable (overflow:auto, panel margin:auto);
  main.js GOAL_CREDITS 500 / ROD_PRICE 250, lifetimeEarned (sell flow),
  goalDone/hasRod, showChallenge() on first pointer lock, tryBuyRod() on R,
  hint "R - buy rod", __game.goal/buyRod/showChallenge. Playwright: goal
  fires at 500 earned, rod needs goal + 250 coins, chip/hint states OK,
  0 console errors; build passes.

## Environment notes

- Windows only, root `C:\Users\jonlo\projects\voxel-starter`. npm as
  `npm.cmd`. Vite on 127.0.0.1:5173. GOTCHA: the Vite dev server can hang
  (accepts TCP, never responds); kill the node PID on 5173 and restart
  `npm.cmd run dev` in background, leave it running.
- GOTCHA: the edit/write tool's atomic rename can EPERM on index.html;
  workaround if it happens: write `index.html.new` then
  `copy /y index.html.new index.html`. (Plain `edit` worked on 2026-12-09.)
- `window.__game` debug handle: teleport/lookAt/interact/setHours/deposit/
  withdraw/closeSafe/setView/swipe/pounce/buyRod/showChallenge/talk/
  dlgSelect/dlgClose/sound/music + goal & dialogue getters + debug() (idleTime,
  orbitWeight, thirdPerson, catYaw, camOrbitYaw, hunger, thirst, hours,
  spot, swiping, pouncing) + camera/scene/player/playerCat/flowers/house/
  stallCat/clanCats objects.

## Key world facts

- Hut x0=18 z0=12 w=5 d=6; door -z x=20,z=12; interior x19..21, z13..16;
  floor y=7. Furniture: table (19.5,7,13.5), food (21.5,7,13.5), water
  (21.5,7,14.5), bed (19.5,7,16.0), safe (21.5,7,16.5). Stall (16,3,25.5).
- Day cycle: t=0 is 06:00, CYCLE_SECONDS=120; skyCycle.isDarkNow() = night>0.5.

## Item status

- 13 DONE: A/D turn the cat (no strafe), mouse steers camOrbitYaw, idle orbit
  keeps the cat still while the camera moves.
- 6 DONE: HUT_SPOTS + computeSpot() (nearest within range) drives all five
  E interactions (safe/table/bed/food/water). trySleep only when
  isDarkNow() -> setHours(7) + 0.25 both meters; tryEat/tryDrink + 0.5.
  HUD chips `chip-hunger`/`chip-thirst` with `.meter-fill` bars (low <=50
  orange, crit <=20 red); decay 1/360 and 1/300 per second; warn once <0.25.
- 7 DONE: LMB swipe (SWIPE_TIME 0.28 s, cooldown 0.5) and F pounce (burst
  POUNCE_SPEED 10 for 0.3 s + hop, cooldown 1.4, ground only). Poses in
  cat.js via ctx.swipe (0..1 progress) / ctx.pounce: paw swing + body twist,
  lunge pitch -0.3 and stretched legs. Cat is hidden in first person, so
  test poses in third person (setView(true)).
- 8 DONE: CLAN_CATS palettes + createClanCat() in cat.js (buildCat now takes
  {fur,belly,eye}); NPC idles with glance + tail sway, greets player <5 units
  (head yaw to player, faster wag). main.js: clanCats added to scene hidden
  until placeClanCats() after glb load; CLAN_SPOTS [[8,8],[26,7],[7,18],
  [25,20],[10,26]] + spiral nudge, skips inHutFootprint; __game.clanCats.
  Verified: 5 distinct coat hexes, ground y per spot, head yaw tracks player.
- 12 DONE: background melody in src/audio.js - MELODY 32-step pentatonic
  (semitones over A3=220 Hz), melodyNote() triangle + sub-octave sine (peak
  gain 0.06, 1.15 s), scheduleMusic() with 0.6 s lookahead on a 250 ms
  interval, startMusic() guarded by musicTimer, musicInfo() export. main.js:
  overlay click does initAudio() + startMusic() + lock; __game.music() hook.
  Playwright: state "running", step 1 -> 31 over ~19 s wall (~0.62 s/step,
  correct rate), 0 console errors; build passes.

## Notes / decisions

- Flowers are runtime objects; stall and hut positions come only from
  world-info.json.
- Playwright gotcha: pose the player AFTER the glb load callback (respawn()
  resets to SPAWN); hide #overlay via classList.add('hidden') for clean shots.
- Third-person camera yaw comes from PointerLock mouse look; movement stays
  camera-relative in both modes.

## Final summary (run complete, 2026-12-09b)

All 13 items of Features-and-fixes.md are implemented on
`tess/fixes-features-20261209`, each its own commit: 13 first (a1bb1c9),
then 6-12 (baa473b, f9bdcea, c137ee4, 6b9f226, 34fa5d0, 42dcbf5, a5dda37);
items 1-5 were committed in earlier sessions (fe48da1..a87ea57). Every item
followed the loop: code -> Playwright test against
http://127.0.0.1:5173/?debug=1 via `window.__game` hooks -> `npm.cmd run
build` -> CHANGELOG line -> commit. Final build passes; working tree clean
apart from untracked Features-and-fixes.md (never edited or committed, per
brief). Branch not pushed; master untouched.