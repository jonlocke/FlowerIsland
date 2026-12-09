// Voxel Starter - three.js first-person walk-around.
//
// Two worlds, switched with the C key:
//   1. public/models/world.glb  - a voxel island modelled as cubes and merged
//      per material (made by blender/make_world.py in Blender, or by
//      scripts/make_world.mjs when Blender isn't installed). Fixed scenery.
//   2. src/voxelChunk.js        - a chunk generated in code from a 3D array,
//      drawn with InstancedMesh. This is the one you can make editable.
//
// Player: PointerLockControls for mouse look, WASD to walk, Space to jump.
// Gravity pulls the player down; a ray cast straight down from the feet finds
// the ground (works on both worlds). Sideways movement is blocked by rays at
// knee and chest height, with a small automatic step-up for 1-block steps.

import * as THREE from 'three';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VoxelChunk } from './voxelChunk.js';
import { createDayNight, DAY_SKY } from './skyCycle.js';
import { createFlowers } from './flowers.js';
import { createPlayerCat, createStallCat } from './cat.js';

// ---------------------------------------------------------------- settings
const EYE_HEIGHT = 1.7;      // camera height above the feet
const PLAYER_RADIUS = 0.3;
const WALK_SPEED = 5;        // units (blocks) per second
const RUN_SPEED = 9;
const JUMP_SPEED = 7.5;
const GRAVITY = 22;
const STEP_HEIGHT = 1.05;    // can walk up steps up to this high
const SPAWN = new THREE.Vector3(14.5, 0, 21.5); // x,z on the island; y found by raycast
const LOOK_AT = new THREE.Vector3(23.5, 0, 3);  // spawn faces this point (the hut)

// ---------------------------------------------------------------- renderer
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5)); // cap for FPS on big screens
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(DAY_SKY);
scene.fog = new THREE.Fog(DAY_SKY, 40, 110);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 300);
camera.position.set(SPAWN.x, 20, SPAWN.z);

// ---------------------------------------------------------------- lights
const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x6b5a3e, 1.2);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2d6, 2.2);
sun.position.set(30, 45, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 120 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.02;
sun.target.position.set(16, 0, 16);
scene.add(sun, sun.target);

// Day/night cycle: sun/moon orbit, sky + fog colour, stars, moon disc.
const dayNight = createDayNight({ scene, sun, hemi });

// ---------------------------------------------------------------- worlds
const worlds = { blender: new THREE.Group(), code: new THREE.Group() };
worlds.blender.name = 'blender-world';
worlds.code.name = 'code-chunk-world';
scene.add(worlds.blender, worlds.code);
let activeWorld = 'blender';

function prepareMeshes(root) {
  root.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
}

// Flowers: runtime objects scattered on the island grass, outside worlds.blender
// so physics raycasts never hit them. Sold at the stall (position from the
// generator's world-info.json sidecar).
const flowers = createFlowers();
scene.add(flowers.group);

// Cats: added directly to the scene, outside worlds.blender/code, so the
// physics raycasts never hit them.
const playerCat = createPlayerCat();
const stallCat = createStallCat();
scene.add(playerCat.group, stallCat.group);
playerCat.group.visible = false; // V toggles

let stallPos = null;
fetch('/models/world-info.json')
  .then((r) => (r.ok ? r.json() : null))
  .then((info) => {
    if (info && info.stall) {
      stallPos = new THREE.Vector3(info.stall.x, info.stall.y, info.stall.z);
      // stall.y is the ground block index; the walkable surface is one up
      stallCat.group.position.set(info.stall.x, info.stall.y + 1, info.stall.z);
      stallCat.group.rotation.y = Math.atan2(SPAWN.x - info.stall.x, SPAWN.z - info.stall.z);
    }
  })
  .catch(() => {}); // graceful: selling just won't be available

const loader = new GLTFLoader();
loader.load(
  '/models/world.glb',
  (gltf) => {
    prepareMeshes(gltf.scene);
    worlds.blender.add(gltf.scene);
    flowers.populate(gltf.scene);
    respawn();
  },
  undefined,
  (err) => console.error('Could not load /models/world.glb', err),
);

// Code-generated chunk (same 0..32 footprint as the island).
const chunk = new VoxelChunk(32, 16, 32).generate();
chunk.digHole(20, 16, 1, 2); // shows the array is editable: a small hole
worlds.code.add(chunk.rebuild());
worlds.code.visible = false;

// ---------------------------------------------------------------- controls
const controls = new PointerLockControls(camera, renderer.domElement);
const overlay = document.getElementById('overlay');
const worldLabel = document.getElementById('world-label');
const clockLabel = document.getElementById('clock');
const fpsLabel = document.getElementById('fps');
const inventoryLabel = document.getElementById('inventory');
const messageLabel = document.getElementById('message');
const hintLabel = document.getElementById('hint');

overlay.addEventListener('click', () => controls.lock());
controls.addEventListener('lock', () => overlay.classList.add('hidden'));
controls.addEventListener('unlock', () => overlay.classList.remove('hidden'));

// ---------------------------------------------------------------- flowers UI
const SELL_RANGE = 3; // how close to the stall counts as "at the stall"
let messageTimer = 0;

function showMessage(text, seconds = 2.5) {
  messageLabel.textContent = text;
  messageTimer = seconds;
}

function nearStall() {
  return activeWorld === 'blender' && stallPos !== null &&
    Math.hypot(camera.position.x - stallPos.x, camera.position.z - stallPos.z) < SELL_RANGE;
}

function tryInteract() {
  if (nearStall()) {
    const sold = flowers.sellAtStall();
    if (!sold) { showMessage('Nothing to sell - pick some flowers first'); return; }
    showMessage(sold.kind === 'bundle'
      ? `Sold a bundle for ${sold.coins} coins!`
      : `Sold a ${sold.color} flower for ${sold.coins} coins!`);
    return;
  }
  const color = flowers.pick(camera);
  if (color) showMessage(`Picked a ${color} flower`);
}

function tryCraft() {
  if (flowers.craftBundle()) showMessage('Crafted a flower bundle!');
  else showMessage('Bundle needs 1 red + 1 yellow + 1 blue flower');
}

const keys = new Set();
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') e.preventDefault();
  if (e.repeat) { keys.add(e.code); return; }
  if (e.code === 'KeyC') toggleWorld();
  if (e.code === 'KeyE') tryInteract();
  if (e.code === 'KeyB') tryCraft();
  if (e.code === 'KeyV') playerCat.group.visible = !playerCat.group.visible;
  keys.add(e.code);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function toggleWorld() {
  activeWorld = activeWorld === 'blender' ? 'code' : 'blender';
  worlds.blender.visible = activeWorld === 'blender';
  worlds.code.visible = activeWorld === 'code';
  flowers.setVisible(activeWorld === 'blender');
  worldLabel.textContent = activeWorld === 'blender'
    ? 'World: Blender export (world.glb)'
    : 'World: code-generated chunk (voxelChunk.js)';
  respawn();
}

// ---------------------------------------------------------------- physics
const velocity = new THREE.Vector3();
let onGround = false;
const ray = new THREE.Raycaster();
const DOWN = new THREE.Vector3(0, -1, 0);

function activeRoot() { return worlds[activeWorld]; }

/** Highest surface below (or slightly above) `fromY` at x,z, or null. */
function groundBelow(x, z, fromY, maxDist = 200) {
  ray.set(new THREE.Vector3(x, fromY, z), DOWN);
  ray.far = maxDist;
  const hits = ray.intersectObject(activeRoot(), true);
  return hits.length ? hits[0].point.y : null;
}

function respawn() {
  const g = groundBelow(SPAWN.x, SPAWN.z, 100);
  camera.position.set(SPAWN.x, (g ?? 0) + EYE_HEIGHT, SPAWN.z);
  camera.lookAt(LOOK_AT.x, camera.position.y - 1.0, LOOK_AT.z);
  velocity.set(0, 0, 0);
}

/**
 * Would the player body hit something moving along horizontal unit vector dir?
 * Casts rays at knee, waist and head height, from the centre and from both
 * sides of the body (PLAYER_RADIUS), so you can't slip past wall edges/corners.
 */
const SIDE_OFFSETS = [0, -PLAYER_RADIUS * 0.8, PLAYER_RADIUS * 0.8];
const sideOrigin = new THREE.Vector3();
function blocked(pos, dir, dist) {
  const feet = pos.y - EYE_HEIGHT;
  const perpX = -dir.z, perpZ = dir.x;
  for (const off of SIDE_OFFSETS) {
    for (const h of [0.35, 0.95, 1.6]) {
      sideOrigin.set(pos.x + perpX * off, feet + h, pos.z + perpZ * off);
      ray.set(sideOrigin, dir);
      ray.far = dist + PLAYER_RADIUS;
      if (ray.intersectObject(activeRoot(), true).length) return true;
    }
  }
  return false;
}

const sideDirs = [new THREE.Vector3()];
const forward = new THREE.Vector3();
const right = new THREE.Vector3();
function updatePlayer(dt) {
  // input direction in the camera's horizontal plane
  const f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
  const r = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
  camera.getWorldDirection(forward); forward.y = 0; forward.normalize();
  right.crossVectors(forward, camera.up).normalize();
  const move = new THREE.Vector3().addScaledVector(forward, f).addScaledVector(right, r);
  if (move.lengthSq() > 0) move.normalize();
  const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? RUN_SPEED : WALK_SPEED;

  // horizontal movement one axis at a time (lets you slide along walls)
  for (const axis of ['x', 'z']) {
    const delta = move[axis] * speed * dt;
    if (delta === 0) continue;
    sideDirs[0].set(axis === 'x' ? Math.sign(delta) : 0, 0, axis === 'z' ? Math.sign(delta) : 0);
    const dir = sideDirs[0];
    if (!blocked(camera.position, dir, Math.abs(delta))) {
      camera.position[axis] += delta;
      continue;
    }

    // blocked: try stepping up onto a 1-block ledge
    if (onGround) {
      const stepped = camera.position.clone();
      stepped.y += STEP_HEIGHT;
      // reach far enough forward to land on top of the ledge (past the body radius)
      const reach = Math.max(Math.abs(delta), PLAYER_RADIUS + 0.1);
      if (!blocked(stepped, dir, reach)) {
        stepped.addScaledVector(dir, reach);
        const g = groundBelow(stepped.x, stepped.z, stepped.y - EYE_HEIGHT + 0.1, STEP_HEIGHT + 0.2);
        const rise = g === null ? Infinity : g - (camera.position.y - EYE_HEIGHT);
        if (rise > 0.01 && rise <= STEP_HEIGHT) {
          camera.position.copy(stepped);
          camera.position.y = g + EYE_HEIGHT;
        }
      }
    }
  }

  // jump + gravity
  if (keys.has('Space') && onGround) { velocity.y = JUMP_SPEED; onGround = false; }
  velocity.y -= GRAVITY * dt;
  camera.position.y += velocity.y * dt;

  // ground collision: cast down from just above the feet
  const feet = camera.position.y - EYE_HEIGHT;
  // start the ray STEP_HEIGHT above the feet so fast falls can't tunnel through a block
  const g = groundBelow(camera.position.x, camera.position.z, feet + STEP_HEIGHT, 60);
  if (g !== null && feet <= g + 0.001 && velocity.y <= 0) {
    camera.position.y = g + EYE_HEIGHT;
    velocity.y = 0;
    onGround = true;
  } else {
    onGround = false;
  }

  // fell off the world
  if (camera.position.y < -30) respawn();
}

// ---------------------------------------------------------------- loop
// Debug handle for headless testing (Playwright browser_evaluate).
window.__game = { camera, scene, playerCat, stallCat, flowers };

const clock = new THREE.Clock();
let frames = 0, fpsTime = 0;
let lastInvText = '';

function updateHud(dt) {
  const inv = flowers.inventory;
  const text = `R:${inv.red}  Y:${inv.yellow}  B:${inv.blue}   Bundles: ${inv.bundles}   Coins: ${inv.coins}`;
  if (text !== lastInvText) { inventoryLabel.textContent = text; lastInvText = text; }

  if (messageTimer > 0) {
    messageTimer -= dt;
    if (messageTimer <= 0) messageLabel.textContent = '';
  }

  let hint = '';
  if (activeWorld === 'blender') {
    if (nearStall()) hint = 'E - sell at the stall';
    else if (flowers.aimFlower(camera)) hint = 'E - pick flower';
  }
  hintLabel.textContent = hint;
}

const catDir = new THREE.Vector3();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05); // avoid big jumps after tab switches
  updatePlayer(dt);
  dayNight.update(dt);
  updateHud(dt);
  if (playerCat.group.visible) {
    camera.getWorldDirection(catDir);
    const running = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const moving = keys.has('KeyW') || keys.has('KeyS') || keys.has('KeyA') || keys.has('KeyD');
    playerCat.update(dt, {
      x: camera.position.x, z: camera.position.z,
      feetY: camera.position.y - EYE_HEIGHT,
      yaw: Math.atan2(catDir.x, catDir.z),
      speed: moving ? (running ? RUN_SPEED : WALK_SPEED) : 0,
      running,
      onGround,
    });
  }
  stallCat.update(dt, camera.position);
  renderer.render(scene, camera);
  frames++; fpsTime += dt;
  if (fpsTime >= 0.5) {
    const { hours, minutes } = dayNight.getTime();
    clockLabel.textContent = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    fpsLabel.textContent = `${Math.round(frames / fpsTime)} fps`;
    frames = 0; fpsTime = 0;
  }
});
