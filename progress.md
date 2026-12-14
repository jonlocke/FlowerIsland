# Christmas quality pass (WORK-143, 8 points)

Done: visual standard, town, volcanic apron, Christmas props, fleet and finale. Round one playthrough passed and PR #7 is open.

## Flower Island visual standard

- Home hut: pitched shingle roof with projecting fascia, timber siding and trim, framed panes, stepping porch, planters and a warm night lantern.
- Market and jetty: readable silhouettes, striped awning and working counter, weathered boards and posts. Paths and shore details join each structure to the terrain.
- Airport: walkable shell, long mullioned glass bands, layered roof and a staffed ticket desk. Regional colours, weathered surfaces and warm accents.
- Match those cues at eye level. Keep approaches open and use shared geometry and materials for repeated details.

## Decisions made

- Keep existing shop entrances and Grandma's post-counter location aligned with their quest stops. Give Grandma a separate cottage on the square.
- Baseline screenshots show the old hangar already sat at the volcanic foothill, but read as a separate shed with an unmarked approach. Group it with Bruno on a marked volcanic apron.
- Baseline town measurement: 6.38 FPS in headless SwiftShader over 15 animation frames, with 28 chunks loaded.
- Put the hangar east of Bruno on a graded apron and signpost the existing runway boarding flow. A Citation purchase, selection and takeoff worked in Chromium.
- Kept all aircraft handling and story phase rules while shaping the existing models and effects. Moved the kitten clues just inside both shops and put the basket clear of the post-office awning.
- Count meadow flowers picked before entering the Flower Show. The parcel playthrough picked the only golden rose before the show opened.
- The first redesigned town sweep measured 4.32 FPS at the same 28 chunks. Reduced flower geometry and disabled town point lights in daylight and at a distance after that sweep.
- Added a short takeoff roll for standard planes while preserving the longer A320 roll, Harrier hover and the scripted finale launch.
- Chromium verified all five Christmas quests, the post-office walk-in route, fishing, Bruno paint, Citation ground roll and takeoff, North Pole gift, finale retry, all phases and return. No console errors.

## Round 2

- Fresh home saves rendered the flight fixtures before the first Gateway trip. Mount the hangar and yard on the volcanic island at load time and detach them on return.
- Round two rebased onto 7061eb4 (the merge of round-one PR #7). Full playthrough passed, including fresh and saved unlocks, boat, flower sites, volcanic flights and finale. Awaiting review in a follow-up PR from the same branch.
- Button's three clues stay on the home island and the existing lost-kitten completion flag unlocks the north island. Shift+T twice records completion without the quest payout.
- Jon's Alpine reference informs the clock tower, half-timber buildings, curved lanes, snowy firs and dense roofs. Meadow ridges rise around the flat town and keep the bridge approach graded.
- Ava's flower collection saves individual sites and awards credits on first discovery. Regular flowers regrow at dawn. Pine replenishes food and water meters, Sun adds a warm sparkle, Tark gains a protective ring, and the lily needs the jetty rowboat.
- Jon's follow-up uses a shared softened terrain field and blended normals on Flower Island, with smoother, noisy transitions in meadow, village and flight terrain. Round two terrain sweep: 4.58 to 4.60 FPS with 27 chunks in SwiftShader.

## Round 3

- Branch codex/xmas-ava-20261214 is stacked on PR 8 at 42388f1. The fisherman unlocks the rowboat for 50 coins. Lily patches regrow per bloom after one real-time minute. Button rides in a local seat and leaves at the chosen landing.
- Clan renames preserve all quest IDs and migrate parcel names at load. Sandstorm has a nursery where Leafkit settles after rescue. Invite her through Sandstorm to take her boating.
- Integrated Chromium playthrough passed through the boat, rescue, reunion, town quests, flights, finale and reload with no console errors. Stacked on PR 8 for review.

## WORK-130 List 5 follow-ups (tess, 13 Dec)

- Fixes 1-4 (night-sky seam, icy firs, fishing line, forest coverage) merged
  to main earlier. Fix 5 swaps the box placeholder for Leah's glTF at
  public/models/pa24-11p.glb via loadAircraftModel() in src/aircraft.js
  (scale 0.5, y -0.875, re-pivoted propeller, refit seats and landing
  light); placeholder stays as fallback if the load fails.
- Fleet integration with main's setModel(): the glTF group is tracked in
  group.userData.gltfModel, hidden off pa24, and placeholder groups stay
  hidden once the glTF has loaded; seatCrew() uses COPILOT_SEAT for pa24
  and [0.16, -0.28, 1.68] for jets.
- Verified: build clean; headless Playwright 0 console errors with the glTF
  loaded and all placeholder groups hidden; crew seated on the glTF airframe
  at the runway spawn checked earlier with a screenshot.
- PR #9 (tess/list5-20261211 -> main) raised; waiting on Jon to merge.

## Round 4

- The requested branch already existed at the verified parent 82ded81.
- q: Use the pier's weathered timber palette for mounted signs and readable two-sided plank arms on freestanding posts.
- r: Share the jetty material palette and keep the bridge collision plane continuous under the uneven boards.
- s: Use three instanced sunflower poses and align picking with each bowed flower head.
- t: Rotate translucent markers above Clan cats with an unaccepted quest. Active quest dialogue and parcel handoffs stay available through conversation.
- u: Add firs and berry shrubs east of town, two linked loops and a cross-trail. Batch foliage by terrain chunk and cull distant batches.

## WORK-144 Villages + orchards (tess, 14 Dec)

Branch tess/villages-orchards-20261214 off main (7449f13). Jon: "The Island
still looks barren, can we have more villages on town island? And more trees
like orchards lining the road to town?" Items: 1) 3-5 village clusters on
Town island, 2) orchard/tree rows lining the road to town, 3) extra greenery
on bare land, 4) docs (done first). Hard stop 08:00 GMT, wrap by 07:40.

- Docs setup committed: List 6 added to Features-and-fixes.md, Ava's
  Christmas section itemised per merged PR (#6-#12). CHANGELOG [Unreleased]
  verified in sync (Round 4 + Ava's Christmas + List 5 follow-ups already
  recorded), so no new line until items 1-3 land.
- Terrain survey (.qwen/tmp/scan.mjs, scratch): village sites on the flat
  western/southwestern plains (Willow Hollow -66,-96; Millbrook -56,-70;
  Stonefield -46,-56; Longmoor -62,-132); orchards flank the avenue at
  +/-5.2-6.1 from the road centreline, z -78..-22. Keep-outs: town core
  (r 26), meadows, woodland, road corridor, village centres (r 11).
- Code done: src/islandVillages.js (new) exports createLifeChunk() and
  villageTrailDistance(); islandExpansion.js imports it, colours village
  tracks into terrain vertices, adds the life group per chunk, and its
  eviction/visibility loops now cover ALL child batches (were children[0]
  only). Houses = box walls + cone roof + snow cap + door/windows/chimney;
  orchard trees = trunk + 2 leaf blobs + 4 apple dots; greenery = scattered
  trees/bushes on a 4-unit grid, 60% fill.
- Gotcha: port 5173 serves Jon's MAIN checkout, not this worktree (fetch of
  /src/islandVillages.js returned the SPA fallback). Worktree tests need a
  second Vite on --port 5174 (background task bg_3c17e0a9; stop when done).
- Verified in browser (5174, ?debug=1, Shift+T town unlock): Willow Hollow
  cottages with snow caps render, orchard rows with apples line the road,
  greenery covers the plains; 20 fps = 20 fps baseline; 0 console errors.
- Docs: [DONE] markers for List 6 items 1-3 and CHANGELOG entry added.
- Shipped: commit 8727df6, build clean, PR #15 open and MERGEABLE/CLEAN;
  card moved to Waiting on Jon with wrap-up comment. 5174 dev server stopped.

## WORK-158 Town island rise cinematic (tess, 14 Dec)

- New src/cutscenes/townIslandRise.js + townIslandRise.css: skippable 11.5 s
  cinematic on FIRST Town unlock, once per save (SAVE_KEYS.townIslandRise).
  Town + expansion groups ease y=-24 to 0, camera bezier swoop then orbit then
  eased return to the player eye; shake + self-contained WebAudio rumble;
  dust/splash Points and foam rings scaled by quality.particles; HTML title
  card at 8.1 s; skip via Esc/Space/Enter/pointerdown/Skip button; groups and
  matrixWorld restored to rest on finish/skip. Replay: window.__game
  .playTownIslandRise() under ?debug=1 and Shift+T when already unlocked.
- main.js: 7 hooks, all marked // [WORK-158] (import, construct, play on
  christmasStory unlock and Shift+T, 2 __game hooks, update tick, player
  guard). saveGame.js: 1 SAVE_KEYS line. No other files touched.
- Tested: npm run build clean; headless Chromium on 5175 (?debug=1): unlock,
  rise, skip button, post-cinematic handoff seen; 0 console errors;
  screenshots copied to logs/overnight/town-island-rise-{mid,orbit}.png.
  Title-card frame not re-shot this session (fresh session keeps town locked
  and double-tap is intro-gated; dropped per one-retry rule — feature verified
  in code and earlier run).
- Next: commit, rebase on origin/main, push, ONE PR vs main, Khan card to
  Waiting on Jon when MERGEABLE/CLEAN.
