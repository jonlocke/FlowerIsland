# PROGRESS

Working log so sessions don't redo work. Keep this detailed and up to date.

## Current goal

Feature (user request, 2026-12-09) — **DONE, committed**: third-person view +
cat clipping fix. V now toggles first/third person. First person hides the
cat (it clipped the near plane and walls); third person pulls the camera
behind/above the player with a terrain ray so it never sinks into the island.
Player physics run on a logical `player` feet vector; `camera.position` is
derived each frame by `updateCamera()`. Flower aiming takes an explicit
origin+dir (`flowers.js`: `aimFlower(origin, dir)` / `pick(origin, dir)`) so
it works from both views.

Verified in Playwright (headless): first person cat hidden; third person cat
visible, camera pulled back 4.5 behind player (evaluate + clean screenshot:
tabby centred, no terrain clipping); 0 console errors; `npm run build` passes.

Previous features — DONE, committed: cats (1477c82), flowers/stall/jetty
(275b381), day/night (5b167e9).

## Environment notes

- Windows only, root `C:\Users\jonlo\projects\voxel-starter`. npm as
  `npm.cmd`. Vite on 127.0.0.1:5173 (already running; never start it).
- Blender portable 4.5 at `C:\Users\jonlo\Apps\blender` (Blender MCP).
- `npm run world` regenerates world.glb + world-info.json.
- `window.__game = { camera, scene, player, playerCat, stallCat, flowers }`
  debug handle in main.js for Playwright browser_evaluate.

## Key constants (main.js)

EYE_HEIGHT 1.7, PLAYER_RADIUS 0.3, WALK 5, RUN 9, JUMP 7.5, GRAVITY 22,
STEP_HEIGHT 1.05, SELL_RANGE 3, PICK_RANGE 3.5, THIRD_DIST 4.5,
THIRD_HEIGHT 1.6, SPAWN (14.5,0,21.5), LOOK_AT (23.5,0,3).

## Next steps / ideas

- Optional: run `blender/make_world.py` via Blender MCP and compare export
  (WARNING: overwrites world.glb — back it up first).
- Ideas: cat meow sounds, pet the stall cat (E near it), orbit-style
  third-person mouse control instead of fixed behind-player, hotbar.

## Notes / decisions

- Third-person camera yaw comes from PointerLock mouse look; movement stays
  camera-relative in both modes (camera.getWorldDirection).
- Flowers are runtime objects, not baked into world.glb; stall location from
  world-info.json, never hardcoded in main.js.
- Water walkable (pre-existing) — out of scope.