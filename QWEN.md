# Qwen Code notes: voxel-starter

A three.js + Vite first-person voxel world starter. Plain JavaScript with ES
modules, no framework, no TypeScript.

## Layout

- `src/main.js`: scene setup (renderer with shadows, sky + fog, hemisphere and
  sun lights), loads `/models/world.glb` with `GLTFLoader`, first-person controls
  (`PointerLockControls`, WASD, Space jump, Shift run), gravity and ground
  collision by downward raycast, wall checks by sideways raycasts, C toggles worlds.
- `src/voxelChunk.js`: `VoxelChunk` class. Holds a `Uint8Array` 3D grid
  (`get`/`set`), `generate()`, `digHole()` example edit, `rebuild()` which makes
  one `InstancedMesh` per block type of exposed cube faces only.
- `public/models/world.glb`: the Blender-style voxel island (one mesh per material,
  names `world_grass`, `world_dirt`, `world_stone`, `world_sand`, `world_water`,
  `world_wood`, `world_leaves`, `world_planks`, `world_roof`).
- `blender/make_world.py` and `scripts/make_world.mjs`: generators for world.glb.
  Keep them in sync if you change the island.
- `index.html`, `src/style.css`: start overlay and HUD.

## Conventions

- 1 voxel = 1 three.js unit. Y is up. Voxel `(x, y, z)` occupies the cube from
  `(x, y, z)` to `(x+1, y+1, z+1)`. The island spans x 0..32, z 0..32; sea surface y = 2.
- Flat-coloured `MeshLambertMaterial` / glTF PBR materials, no textures.
- Keep it FPS-friendly: merge geometry or use `InstancedMesh`, don't create one
  Mesh per cube. Cap pixel ratio (`renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))`).
- Don't add npm packages unless needed.

## Commands

- `npm run dev`: dev server at http://localhost:5173 (loopback only; AI Game Lab normally has it running already)
- `npm run build`: production build, must pass
- `npm run world`: regenerate `public/models/world.glb` (Node, no Blender)

## Environment: everything runs on WINDOWS (not WSL)

This project lives at `C:\Users\jonlo\projects\voxel-starter` and Qwen Code, Node, npm, git, Vite,
Blender and the headless browser all run on Windows (PowerShell). Do not use `wsl` or Linux paths.
If your shell is bash/Linux (paths like /mnt/c or /home), stop and tell Jon to restart Qwen Code from the "AI Game Lab" desktop shortcut.
Run npm as `npm.cmd` (plain `npm` hits the PowerShell execution policy), e.g. `npm.cmd run build`.
Use PowerShell syntax (`;` not `&&` on older shells, backslash paths). Vite listens on 127.0.0.1 only.

## Tools you have and when to use them

MCP tools are loaded lazily: they are NOT in your tool list until you load them. Call `tool_search`
(for example `select:mcp__playwright__browser_navigate,mcp__playwright__browser_take_screenshot`), then
call them with `tool_call`. Load a tool once, then reuse it.

| Tool | Use it for |
| --- | --- |
| `read_file`, `edit`, `write_file`, `grep_search`, `glob` | Reading and changing project source. Prefer small `edit`s. |
| `run_shell_command` (PowerShell) | `npm run build` (must pass), `git status/diff/commit`, `npm run world`. Do not run `npm run dev`: Vite is already running. |
| Vite at http://localhost:5173 | Hot-reloads on every save. Use this URL for the game. |
| Playwright MCP (`mcp__playwright__*`) | Headless Chromium (software WebGL, no GPU). Open the game and check your change with your own eyes: `browser_navigate` to http://localhost:5173, `browser_wait_for` (about 3 s so the world loads), `browser_take_screenshot` WITHOUT a `filename` (comes back as a real image you can see; if you do pass a `filename` it is only saved to disk, so open it afterwards with `read_file`), `browser_console_messages` for errors, `browser_evaluate` to read game state, `browser_press_key` / `browser_click` to play. Pointer lock may not work headless, so the world is usually visible behind the start overlay; to test movement use key presses or `browser_evaluate`. Software rendering is slow, so keep screenshots small and few. |
| Blender MCP (`mcp__blender__*`) | Modelling and editing the world or props in Blender (opens by itself, about 12 s). `execute_blender_code` runs Python (`bpy`), `get_scene_info` lists objects, and `look` returns a screenshot of the Blender viewport as an image. Export with `bpy.ops.export_scene.gltf` to `public/models/*.glb`. Use it only for 3D assets, not for game code. |

Working loop: edit the code, check the console with Playwright for errors, take a screenshot and look at it,
run `npm run build`, then commit. If a screenshot says only `[image: image/png]` you are not receiving
images: say so instead of describing it. Make one small change at a time and verify it before the next.

## Git

- Commit small, clear changes with `git add <files>` then `git commit -m "..."`. Never commit `node_modules`, `dist` or logs.
- Add a line to `CHANGELOG.md` for user-visible changes.
- Always do a PR at the end of each list (when all items in a Features-and-fixes list are complete).
- Always move the To Do list items to done in the features and fixes file, when completed.
## Ideas to try

- Make the code chunk editable: left click remove / right click place a block
  (raycast, use `hit.face.normal` to find the neighbouring cell), then `chunk.rebuild()`.
- Add block breaking/placing sounds, a hotbar, day/night cycle.

## Progress file (always)
- At the start of every session, read progress.md before doing anything else.
- Keep progress.md up to date as you go: after each step you finish, and before any long tool call, update it with the current goal, what is done, what is in progress, the next steps, and any decisions or gotchas.
- Keep it short (under about 60 lines); replace stale lines rather than appending forever.
- Context is limited, so prefer small screenshots and start a new session per feature; progress.md is how work carries over.

## Browser tests (Playwright)
- Don't steer the camera with simulated mouse moves to reach or aim at things; it is slow and fiddly.
- Instead expose a small test-only debug hook on `window.__game` (only when the URL has `?debug=1`), e.g. `teleport(x, y, z)`, `lookAt(x, y, z)`, `state()`, and drive tests through `browser_evaluate`.
- Keep checks short: one screenshot per feature, read console errors, and assert on `state()` rather than on pixels.
- If a Playwright tool is refused as "deferred", run `tool_search` with `select:<tool name>` first, then call it.
