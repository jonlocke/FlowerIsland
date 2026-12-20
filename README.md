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

## Run with Docker

Start Docker Desktop in Linux container mode, then from this repository:

```powershell
npm.cmd run docker:up    # build the image and start the game
npm.cmd run docker:down  # stop and remove the container
```

The image is built in two stages: `npm ci` and `npm run build` compile the
production bundle, and a small dependency-free Node server
(`scripts/staticServer.mjs`) serves `dist/` on port **5176**. Inside the
container the server always listens on every interface so Docker can forward
to it; `GAME_BIND_ADDRESS` picks the host-side interface the published port
binds to (default `0.0.0.0`, every interface), so after `npm.cmd run docker:up`
the game is at **http://localhost:5176**, and on a trusted network other
devices can use `http://<host-ip>:5176`. Set `$env:GAME_BIND_ADDRESS =
'127.0.0.1'` before `docker:up` for a local-only deployment, and
`$env:GAME_PORT = '15176'` to publish a different host port. The container uses
5176 because 5173 is usually taken by the dev play server; if 5176 is busy too,
`GAME_PORT` moves the published port. Running the image outside Compose
(`docker run`) still lets `GAME_BIND_ADDRESS` restrict the server's own
binding.

The same workflow through the helper script, whose `Verify` step compiles the
production bundle:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\game-container.ps1 Build
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\game-container.ps1 Start
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\game-container.ps1 Verify
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\game-container.ps1 Stop
```

`Start` publishes port 5176 on all interfaces by default. On Windows, run this
once from an **Administrator PowerShell** to allow connections to port 5176
from the local subnet on the Private firewall profile:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\game-container.ps1 AllowLan
```

Then run `Start` normally and share `http://<host-ip>:5176` on the trusted LAN.
Use `Start -BindAddress 127.0.0.1` to keep the container local to this PC. If
`GAME_PORT` is changed, set it before running both `AllowLan` and `Start`.

`Start` builds the image, waits for the health check and serves the game. Run
it (or `docker:up`) again after source changes to rebuild. The container serves the production build and hosts the multiplayer relay on the same origin, so hosting and joining use the game URL without an extra relay process or port. The dev-only feedback button is not part of the production build. Player saves stay in the browser under the game's URL.

### Multiplayer connection logs

Run `docker compose logs -f game` to see JSON connect and disconnect events with
the client IP, in-game display name, and an internal room and player ID. Join
codes, relay secrets, URL queries, and multiplayer payloads are excluded.
Docker rotates the log at 10 MB and keeps three files per container. Restrict
log access to operators because IPs and display names can identify players.

The relay uses the TCP peer address by default. Set `GAME_TRUSTED_PROXY_IPS`
to the exact IPs of trusted reverse proxies, separated by commas, only when
they append the connecting address to `X-Forwarded-For` or overwrite that
header. The relay reads only the last address, and only from those TCP peers.
Docker networking may report a gateway address when it rewrites the peer IP.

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
