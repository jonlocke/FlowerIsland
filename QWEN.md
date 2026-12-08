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

- `npm run dev`: dev server at http://localhost:5173 (from Windows too)
- `npm run build`: production build, must pass
- `npm run world`: regenerate `public/models/world.glb` (Node, no Blender)

## Ideas to try

- Make the code chunk editable: left click remove / right click place a block
  (raycast, use `hit.face.normal` to find the neighbouring cell), then `chunk.rebuild()`.
- Add block breaking/placing sounds, a hotbar, day/night cycle.
