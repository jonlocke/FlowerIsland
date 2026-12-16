# Voxel Starter

[Flower Island visual style guide](docs/STYLE.md)

A small three.js starter for a voxel world you can walk around in, first-person.
Plain JavaScript (ES modules) with [Vite](https://vitejs.dev/), no framework.

It shows **two ways of making a voxel world**, and you switch between them with **C**:

| | Blender-exported world | Code-generated chunk |
|---|---|---|
| File | `public/models/world.glb` | `src/voxelChunk.js` |
| Made by | Modelled as cubes in Blender (or by `scripts/make_world.mjs` if Blender isn't installed), merged into one mesh per material | A 3D array in JavaScript, drawn with `InstancedMesh`, only exposed faces |
| Good for | Scenery, levels, props and characters designed by hand | Worlds you dig, build in or generate procedurally (Minecraft-style) |

The Blender world: a 32x32 voxel island with grass, dirt and stone layers, a sand
beach, water, four blocky trees and a little hut with a door and a window.

The current `world.glb` is generated
by the Node script `scripts/make_world.mjs`, which builds the same scene. The
Blender script `blender/make_world.py` builds the same scene in Blender (portable Blender 4.5 is at `C:\Users\jonlo\Apps\blender`).

## Run in Docker

Start Docker Desktop in Linux container mode. From this repository in PowerShell:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\game-container.ps1 Build
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\game-container.ps1 Start
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\game-container.ps1 Verify
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\game-container.ps1 Stop
```

`Start` also builds the image and waits for the game. Open **http://localhost:5173** after it starts. `Verify` compiles the production bundle inside Docker. Run `Start` again after source changes to rebuild the image. The container runs the Vite game server with the same-origin multiplayer relay and feedback endpoint.

The default binding is local. To host on a trusted LAN, set `$env:GAME_BIND_ADDRESS = '0.0.0.0'` before starting and share `http://<host-ip>:5173` with players. Set `$env:GAME_PORT = '15173'` before starting to use a different host port. For multiplayer, open **Play with friends** at the same game URL and share the join code.

Feedback persists in the Compose `feedback` volume across stops and rebuilds. Read it while the game is running with `docker compose exec game npm run feedback`. Player saves stay in the browser under the game's URL.

## Run with Node locally

Double-click the **AI Game Lab** desktop shortcut: it loads qwen4, starts Vite on
http://localhost:5173 and opens Qwen Code here. Or by hand, in Windows PowerShell:

```powershell
npm.cmd install      # first time only
npm.cmd run dev      # dev server on http://127.0.0.1:5173
```

Then open **http://localhost:5173** in Chrome or Edge.

Production build check: `npm run build` (output in `dist/`).

## Controls

| Input | Action |
|---|---|
| Click | Start (locks the mouse for looking) |
| Mouse | Look around |
| W A S D | Walk |
| Shift | Walk faster |
| Space | Jump |
| C | Switch between the Blender world and the code-generated chunk |
| Esc | Release the mouse (shows the start screen again) |

You automatically step up 1-block ledges.

## Change the world

### Regenerate with a script

```powershell
npm.cmd run world    # rebuilds public/models/world.glb with scripts/make_world.mjs (no Blender needed)
```

The same scene can be built by Blender:

```powershell
& "C:\Users\jonlo\Apps\blender\blender.exe" -b --python blender\make_world.py
```

Both scripts are commented: where the trees and hut go, the colours, and the
island shape. Running either one **overwrites** `public/models/world.glb`.

### Edit by hand in Blender

1. Blender: **File -> Import -> glTF 2.0** -> `public/models/world.glb`. Each
   material is one merged mesh (`world_grass`, `world_water`, `world_roof`, ...).
2. Edit Mode: hover a cube and press **L** to select that cube's faces, then
   **G** move / **X** delete. Add new cubes with **Add -> Mesh -> Cube** (size 1)
   and hold **Ctrl** to snap to the grid.
3. **File -> Export -> glTF 2.0**, Format **glTF Binary (.glb)**, save over
   `public/models/world.glb`. Reload the browser.

Keep 1 voxel = 1 unit and Y-up (Blender's glTF exporter handles Z-up -> Y-up).

## Use Qwen Code on it

Use the **AI Game Lab** desktop shortcut, or from this folder in Windows PowerShell:

```powershell
qwen -m qwen4 --yolo
```

`QWEN.md` gives Qwen Code the project layout and conventions.

## Files

```
index.html              page, start overlay, HUD
vite.config.js          dev server on 127.0.0.1:5173
src/main.js             renderer, lights, shadows, loading world.glb, walk controls, physics
src/voxelChunk.js       code-generated voxel chunk (3D array -> InstancedMesh)
src/style.css           overlay / HUD styles
public/models/world.glb the voxel island
blender/make_world.py   Blender script that builds and exports the island
scripts/make_world.mjs  Node script that builds and exports the island (no Blender)
scripts/mpRelay.mjs     join-code multiplayer relay, shared by dev server and standalone
scripts/multiplayer-server.mjs  standalone relay for built games (`npm run multiplayer`, port 8790)
src/multiplayer.js      optional presence-only multiplayer client (join codes, friends' cats)
QWEN.md                 notes for Qwen Code
```
