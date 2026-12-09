# PROGRESS

Working log so sessions don't redo work. Keep this detailed and up to date.

## Current goal

Feature (user request, 2026-12-09) — **DONE, committed**:
1. Voxel cat player avatar (`src/cat.js`): box-built orange tabby under the
   camera; leg-swing walk/run, jump pose, tail wag; toggle with V.
2. Shopkeeper cat at the stall (position from world-info.json): sitting idle,
   lazy tail wag, head tracks the player within 6 units.

Both cats are added directly to the scene, outside `worlds.blender`/`worlds.code`,
so physics raycasts never hit them.

Previous feature (flowers/stall/jetty) — DONE, committed 275b381.

## Environment notes

- Environment: **Windows only**, project root `C:\Users\jonlo\projects\voxel-starter`.
  No WSL/bash paths. Run npm as `npm.cmd`. Vite runs on 127.0.0.1:5173.
- Blender portable 4.5 at `C:\Users\jonlo\Apps\blender` (Blender MCP available).
- `npm run world` regenerates `public/models/world.glb` + `world-info.json`.

## Done (all steps)

- Steps 1–5 (previous session): mjs generator with shore search + jetty +
  stall + `world-info.json` sidecar; `src/flowers.js`; wiring in `src/main.js`
  (E pick/sell, B bundle, HUD inventory/message/hint); `index.html` +
  `style.css`; build verified.
- Step 6: `blender/make_world.py` synced with the mjs generator (find_shore,
  jetty, stall, world-info.json write). **Verified**: exec'd the pure-logic
  part with stubbed bpy — finds the same shore (stall x16 y3 z25.5, jetty
  x16 z31) as the mjs sidecar. Full headless Blender export still untested.
- Step 7: CHANGELOG [Unreleased] updated; commits made.
- Step 8: Playwright spot-check PASSED end-to-end. Picked yellow/blue/red
  flowers with E (R:0→1 Y:0→1 B:0→1), crafted a bundle with B (Bundles:1),
  walked to the stall (hint "E - sell at the stall" appeared at dist ~3),
  sold with E (Coins:12, Bundles:0). Console clean (0 errors). Pointer lock
  DID work headless; synthetic mousemove/keyboard events drive the game fine.

## Cat feature verification (done)

- Playwright: 0 console errors; `window.__game` debug handle exposed in
  main.js for headless tests. Both bugs found and fixed: missing
  `parts.body = body` in buildCat(), and negated yaw in main.js
  (correct: `Math.atan2(catDir.x, catDir.z)` — cat forward is +Z).
- Screenshot confirmed the player cat renders correctly (orange tabby,
  tail + legs visible) after repositioning it in front of the camera.
- `npm.cmd run build` passes.

## Next steps

- Optional: actually run `blender/make_world.py` via Blender MCP once and
  compare the export (WARNING: overwrites world.glb — back it up first).
- Ideas: cat meow sounds, pet the stall cat (E near stall cat), third-person
  camera mode to see the avatar properly.

## Notes / decisions

- Flowers are runtime objects, not baked into world.glb; stall location comes
  from world-info.json, never hardcoded in main.js.
- Feature targets the Blender island world only, not the code-chunk world.
- Water is walkable (pre-existing physics behaviour) — out of scope.
- Python `round()` is banker's rounding; generator uses `js_round`
  (floor(v+0.5)) to stay in sync with JS `Math.round`.