# PROGRESS

Working log so sessions don't redo work. Keep this detailed and up to date.

## Current goal

Feature (user request, 2026-12-08) — **DONE and committed**:
1. Flowers on the island: red, yellow and blue. ✔
2. Pick them (E) and craft bundles (B). ✔
3. Stall by the sea with a jetty, sell at the stall (E). ✔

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

## Next steps

- Optional: Playwright spot-check of the game (E to pick near a flower, B to
  bundle, walk to stall ~ (16,3,25.5) and E to sell). Pointer lock may not
  work headless — use `browser_evaluate`/key presses.
- Optional: actually run `blender/make_world.py` via Blender MCP once and
  compare the export (WARNING: overwrites world.glb — back it up first).

## Notes / decisions

- Flowers are runtime objects, not baked into world.glb; stall location comes
  from world-info.json, never hardcoded in main.js.
- Feature targets the Blender island world only, not the code-chunk world.
- Water is walkable (pre-existing physics behaviour) — out of scope.
- Python `round()` is banker's rounding; generator uses `js_round`
  (floor(v+0.5)) to stay in sync with JS `Math.round`.