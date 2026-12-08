# Changelog

All notable changes to this project are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/).

## [Unreleased]

### Changed
- Daytime sky recoloured to a warm orange (`DAY_SKY` 0xff9f6b in `src/skyCycle.js`).

### Added
- Day/night cycle (`src/skyCycle.js`): the sun orbits the island over a
  120-second day (`CYCLE_SECONDS`), with soft dawn/dusk fades.
- Night sky: stars (`THREE.Points`, fog-exempt) and a moon disc fade in after
  sunset; the directional light flips to dim blue moonlight so shadows keep
  working at night. Sky background and fog colour blend between day and night.
- In-game clock in the HUD (`index.html`, `src/main.js`); t = 0 is 06:00
  (sunrise), the world starts mid-morning.

## [0.1.0] - Initial commit

### Added
- three.js + Vite first-person voxel starter (plain ES modules, no framework).
- Two switchable worlds (C key): the Blender-exported island
  (`public/models/world.glb`) and a code-generated `InstancedMesh` chunk
  (`src/voxelChunk.js`).
- First-person controls: mouse look (`PointerLockControls`), WASD, Shift run,
  Space jump; gravity, ground/wall raycasts, 1-block step-up.
- World generators: `scripts/make_world.mjs` (Node, `npm run world`) and
  `blender/make_world.py` (Blender).