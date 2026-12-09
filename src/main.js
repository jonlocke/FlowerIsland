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
import { createHouse } from './house.js';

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
// ?debug=1 enables the extra window.__game test hooks (teleport/lookAt).
const DEBUG = new URLSearchParams(window.location.search).has('debug');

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

// Hut furniture (safe now, crafting table and bed later), placed at runtime
// from the `hut` entry of world-info.json.
const house = createHouse();
scene.add(house.group);
playerCat.group.visible = false; // only shown in third person
let thirdPerson = false;

let stallPos = null;
let worldLoaded = false;
const STALL_CAT_FORWARD = 3; // "3 cat lengths": stand clear of the stall posts

/**
 * Put the shopkeeper cat in front of the stall (toward the player's approach
 * side, the way it faces) so it is clearly outside the posts/counter instead
 * of sitting inside the stall structure. Needs world-info + the loaded world
 * (for the ground raycast), so both call sites run it.
 */
const stallCatDir = new THREE.Vector3();
function placeStallCat() {
  if (!stallPos || !worldLoaded) return;
  stallCatDir.set(SPAWN.x - stallPos.x, 0, SPAWN.z - stallPos.z).normalize();
  const x = stallPos.x + stallCatDir.x * STALL_CAT_FORWARD;
  const z = stallPos.z + stallCatDir.z * STALL_CAT_FORWARD;
  const g = groundBelow(x, z, 30, 60);
  // stall.y is the ground block index; the walkable surface is one up
  stallCat.group.position.set(x, g ?? stallPos.y + 1, z);
  stallCat.group.rotation.y = Math.atan2(SPAWN.x - x, SPAWN.z - z);
}

fetch('/models/world-info.json')
  .then((r) => (r.ok ? r.json() : null))
  .then((info) => {
    if (info && info.hut) house.place(info.hut);
    if (info && info.stall) {
      stallPos = new THREE.Vector3(info.stall.x, info.stall.y, info.stall.z);
      placeStallCat();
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
    worldLoaded = true;
    placeStallCat();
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
const flowerCountEl = document.getElementById('flower-count');
const bundleCountEl = document.getElementById('bundle-count');
const coinCountEl = document.getElementById('coin-count');
const backpackChip = document.getElementById('chip-backpack');
const messageLabel = document.getElementById('message');
const hintLabel = document.getElementById('hint');

overlay.addEventListener('click', () => controls.lock());
controls.addEventListener('lock', () => overlay.classList.add('hidden'));
controls.addEventListener('unlock', () => overlay.classList.remove('hidden'));

// ---------------------------------------------------------------- flowers UI
const SELL_RANGE = 3; // how close to the stall counts as "at the stall"
let messageTimer = 0;
const aimOrigin = new THREE.Vector3(); // player's eyes, for flower raycasts
const viewDir = new THREE.Vector3();

function showMessage(text, seconds = 2.5) {
  messageLabel.textContent = text;
  messageTimer = seconds;
}

function nearStall() {
  return activeWorld === 'blender' && stallPos !== null &&
    Math.hypot(player.x - stallPos.x, player.z - stallPos.z) < SELL_RANGE;
}

// ---------------------------------------------------------------- hut safe
// Savings account: deposit/withdraw coins at the safe inside the hut.
// While the panel is open, 1 deposits and 2 withdraws; E closes it.
let savings = 0;
let safeOpen = false;
const savingsCountEl = document.getElementById('savings-count');
const safePanel = document.getElementById('safe-panel');
const spDeposit = document.getElementById('sp-deposit');
const spWithdraw = document.getElementById('sp-withdraw');

function updateSafePanel() {
  spDeposit.textContent = `1 - deposit all ${flowers.inventory.coins} coins`;
  spWithdraw.textContent = `2 - withdraw all ${savings} coins`;
}

function setSafeOpen(v) {
  safeOpen = v;
  safePanel.classList.toggle('hidden', !v);
  if (v) updateSafePanel();
}

function depositAll() {
  const n = flowers.inventory.coins;
  if (n <= 0) { showMessage('No coins to deposit'); return; }
  flowers.inventory.coins = 0;
  savings += n;
  showMessage(`Deposited ${n} coins into the safe`);
}

function withdrawAll() {
  if (savings <= 0) { showMessage('The safe holds no coins'); return; }
  flowers.inventory.coins += savings;
  showMessage(`Withdrew ${savings} coins from the safe`);
  savings = 0;
}

function atSafe() {
  return activeWorld === 'blender' && house.nearSafe(player);
}

function atTable() {
  return activeWorld === 'blender' && house.nearTable(player);
}

function tryInteract() {
  if (atSafe()) {
    setSafeOpen(true);
    return;
  }
  if (atTable()) {
    tryCraft(); // same bundle rule as the B key
    return;
  }
  if (nearStall()) {
    const sold = flowers.sellAtStall();
    if (!sold) { showMessage('Nothing to sell - pick some flowers first'); return; }
    showMessage(sold.kind === 'bundle'
      ? `Sold a bundle for ${sold.coins} coins!`
      : `Sold a ${sold.color} flower for ${sold.coins} coins!`);
    return;
  }
  camera.getWorldDirection(viewDir);
  const color = flowers.pick(aimOrigin.set(player.x, player.y + EYE_HEIGHT, player.z), viewDir);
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
  if (e.code === 'KeyE') {
    if (safeOpen) setSafeOpen(false);
    else tryInteract();
  }
  if (e.code === 'Digit1' && safeOpen) { depositAll(); updateSafePanel(); }
  if (e.code === 'Digit2' && safeOpen) { withdrawAll(); updateSafePanel(); }
  if (e.code === 'KeyB') tryCraft();
  if (e.code === 'KeyV') setThirdPerson(!thirdPerson);
  keys.add(e.code);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

// Idle tracking: seconds since the last movement or mouse input. Drives the
// player cat's sit-and-lick idle and (in third person) the slow camera orbit.
let idleTime = 0;
window.addEventListener('mousemove', (e) => {
  if (e.movementX || e.movementY) idleTime = 0;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function setThirdPerson(v) {
  thirdPerson = v;
  // first person hides the avatar: standing under the camera it would clip
  // through the near plane and into walls
  playerCat.group.visible = v;
  if (!v) { orbitWeight = 0; orbitAccum = 0; }
}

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
// player is the logical feet position; camera.position is derived from it
// every frame (first person: at the eyes; third person: pulled back behind).
const player = new THREE.Vector3(SPAWN.x, 0, SPAWN.z);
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
  const g = groundBelow(SPAWN.x, SPAWN.z, 100) ?? 0;
  player.set(SPAWN.x, g, SPAWN.z);
  camera.position.set(SPAWN.x, g + EYE_HEIGHT, SPAWN.z);
  camera.lookAt(LOOK_AT.x, g + EYE_HEIGHT - 1.0, LOOK_AT.z);
  velocity.set(0, 0, 0);
}

/**
 * Would the player body hit something moving along horizontal unit vector dir?
 * `pos` is the feet position. Casts rays at knee, waist and head height, from
 * the centre and from both sides of the body (PLAYER_RADIUS), so you can't
 * slip past wall edges/corners.
 */
const SIDE_OFFSETS = [0, -PLAYER_RADIUS * 0.8, PLAYER_RADIUS * 0.8];
const sideOrigin = new THREE.Vector3();
function blocked(pos, dir, dist) {
  const perpX = -dir.z, perpZ = dir.x;
  for (const off of SIDE_OFFSETS) {
    for (const h of [0.35, 0.95, 1.6]) {
      sideOrigin.set(pos.x + perpX * off, pos.y + h, pos.z + perpZ * off);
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
    if (!blocked(player, dir, Math.abs(delta))) {
      player[axis] += delta;
      continue;
    }

    // blocked: try stepping up onto a 1-block ledge
    if (onGround) {
      const stepped = player.clone();
      stepped.y += STEP_HEIGHT;
      // reach far enough forward to land on top of the ledge (past the body radius)
      const reach = Math.max(Math.abs(delta), PLAYER_RADIUS + 0.1);
      if (!blocked(stepped, dir, reach)) {
        stepped.addScaledVector(dir, reach);
        const g = groundBelow(stepped.x, stepped.z, stepped.y + 0.1, STEP_HEIGHT + 0.2);
        const rise = g === null ? Infinity : g - player.y;
        if (rise > 0.01 && rise <= STEP_HEIGHT) {
          player.copy(stepped);
          player.y = g;
        }
      }
    }
  }

  // jump + gravity
  if (keys.has('Space') && onGround) { velocity.y = JUMP_SPEED; onGround = false; }
  velocity.y -= GRAVITY * dt;
  player.y += velocity.y * dt;

  // ground collision: cast down from just above the feet
  // start the ray STEP_HEIGHT above the feet so fast falls can't tunnel through a block
  const g = groundBelow(player.x, player.z, player.y + STEP_HEIGHT, 60);
  if (g !== null && player.y <= g + 0.001 && velocity.y <= 0) {
    player.y = g;
    velocity.y = 0;
    onGround = true;
  } else {
    onGround = false;
  }

  // fell off the world
  if (player.y < -30) respawn();
}

// ---------------------------------------------------------------- camera
const THIRD_DIST = 4.5;   // how far behind the player the camera sits
const THIRD_HEIGHT = 1.6; // how far above the feet
const ORBIT_AFTER = 2.0;  // idle seconds before the camera starts orbiting
const ORBIT_SPEED = 0.22; // orbit rate, rad/s
const camTarget = new THREE.Vector3();
const camDesired = new THREE.Vector3();
const camDir = new THREE.Vector3();

// Idle orbit: while the player stands still in third person the camera slowly
// circles the cat; any input fades it back out to normal control.
let orbitWeight = 0;
let orbitAccum = 0;
let orbitBaseYaw = 0;
let orbitRadius = THIRD_DIST;
const orbitQuat = new THREE.Quaternion();
const baseQuat = new THREE.Quaternion();
const orbitM = new THREE.Matrix4();
const orbitPos = new THREE.Vector3();
const orbitPivot = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const smooth = (w) => w * w * (3 - 2 * w);

/** Pull a desired camera position in to the first terrain hit. */
function clipCamera(desired, pivot) {
  camDir.subVectors(desired, pivot);
  const len = camDir.length();
  ray.set(pivot, camDir.normalize());
  ray.far = len;
  const hits = ray.intersectObject(activeRoot(), true);
  if (hits.length) desired.copy(pivot).addScaledVector(camDir, Math.max(hits[0].distance - 0.3, 0.5));
}

function updateCamera(dt) {
  if (!thirdPerson) {
    orbitWeight = 0;
    orbitAccum = 0;
    camera.position.set(player.x, player.y + EYE_HEIGHT, player.z);
    return;
  }
  // behind and above the player, along the current look direction
  camera.getWorldDirection(camDir);
  camTarget.set(player.x, player.y + EYE_HEIGHT, player.z);
  camDesired.set(
    player.x - camDir.x * THIRD_DIST,
    player.y + THIRD_HEIGHT,
    player.z - camDir.z * THIRD_DIST,
  );
  clipCamera(camDesired, camTarget);

  // fade the orbit in once the player has been idle, out on any input
  const target = idleTime > ORBIT_AFTER && onGround ? 1 : 0;
  const prev = orbitWeight;
  orbitWeight += (target - orbitWeight) * Math.min(1, dt * 2.5);
  if (orbitWeight < 0.001) orbitWeight = 0;
  if (prev === 0 && orbitWeight > 0) {
    // capture the orbit frame from where the camera currently is
    orbitBaseYaw = Math.atan2(camera.position.x - player.x, camera.position.z - player.z);
    orbitRadius = THREE.MathUtils.clamp(
      Math.hypot(camera.position.x - player.x, camera.position.z - player.z), 2.5, 7);
    orbitAccum = 0;
    baseQuat.copy(camera.quaternion);
  }
  if (orbitWeight > 0) {
    orbitAccum += dt * ORBIT_SPEED * orbitWeight;
    const a = orbitBaseYaw + orbitAccum;
    orbitPivot.set(player.x, player.y + 0.9, player.z);
    orbitPos.set(
      orbitPivot.x + Math.sin(a) * orbitRadius,
      orbitPivot.y + 0.8,
      orbitPivot.z + Math.cos(a) * orbitRadius,
    );
    clipCamera(orbitPos, orbitPivot);
    camera.position.lerpVectors(camDesired, orbitPos, orbitWeight);
    orbitM.lookAt(orbitPos, orbitPivot, UP);
    orbitQuat.setFromRotationMatrix(orbitM);
    camera.quaternion.copy(baseQuat).slerp(orbitQuat, smooth(orbitWeight));
  }
}

// ---------------------------------------------------------------- loop
// Debug handle for headless testing (Playwright browser_evaluate).
window.__game = {
  camera, scene, player, playerCat, stallCat, flowers, house,
  debug: () => ({ idleTime, orbitWeight, thirdPerson, sit: playerCat.sit, safeOpen, savings }),
  setHours: (h) => dayNight.setHours(h),
  teleport: (x, y, z) => { player.set(x, y, z); velocity.set(0, 0, 0); },
  lookAt: (x, y, z) => camera.lookAt(x, y, z),
  interact: tryInteract,
  deposit: () => { depositAll(); updateSafePanel(); },
  withdraw: () => { withdrawAll(); updateSafePanel(); },
  closeSafe: () => setSafeOpen(false),
};

const clock = new THREE.Clock();
let frames = 0, fpsTime = 0;

/** Set textContent only when it changed (avoid per-frame DOM churn). */
function setLabel(el, text) {
  if (el.__last !== text) { el.__last = text; el.textContent = text; }
}

function updateHud(dt) {
  const inv = flowers.inventory;
  setLabel(flowerCountEl, String(inv.red + inv.yellow + inv.blue));
  setLabel(bundleCountEl, `${inv.bundles} bdl`);
  setLabel(coinCountEl, String(inv.coins));
  setLabel(savingsCountEl, String(savings));
  const tip = `Red ${inv.red} · Yellow ${inv.yellow} · Blue ${inv.blue}`;
  if (backpackChip.__lastTip !== tip) { backpackChip.__lastTip = tip; backpackChip.title = tip; }

  // walking away from the safe closes the panel
  if (safeOpen && !atSafe()) setSafeOpen(false);

  if (messageTimer > 0) {
    messageTimer -= dt;
    if (messageTimer <= 0) messageLabel.textContent = '';
  }

  let hint = '';
  if (safeOpen) hint = '1 deposit - 2 withdraw - E close';
  else if (activeWorld === 'blender') {
    if (atSafe()) hint = 'E - use the safe';
    else if (atTable()) hint = 'E - craft a bundle at the table';
    else if (nearStall()) hint = 'E - sell at the stall';
    else {
      camera.getWorldDirection(viewDir);
      if (flowers.aimFlower(aimOrigin.set(player.x, player.y + EYE_HEIGHT, player.z), viewDir)) {
        hint = 'E - pick flower';
      }
    }
  }
  hintLabel.textContent = hint;
}

const catDir = new THREE.Vector3();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05); // avoid big jumps after tab switches
  updatePlayer(dt);
  const running = keys.has('ShiftLeft') || keys.has('ShiftRight');
  const moving = keys.has('KeyW') || keys.has('KeyS') || keys.has('KeyA') || keys.has('KeyD');
  idleTime = moving || !onGround ? 0 : idleTime + dt;
  updateCamera(dt);
  dayNight.update(dt);
  updateHud(dt);
  if (playerCat.group.visible) {
    camera.getWorldDirection(catDir);
    playerCat.update(dt, {
      x: player.x, z: player.z,
      feetY: player.y,
      yaw: Math.atan2(catDir.x, catDir.z),
      speed: moving ? (running ? RUN_SPEED : WALK_SPEED) : 0,
      running,
      onGround,
      idleTime,
    });
  }
  stallCat.update(dt, player);
  renderer.render(scene, camera);
  frames++; fpsTime += dt;
  if (fpsTime >= 0.5) {
    const { hours, minutes } = dayNight.getTime();
    clockLabel.textContent = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    fpsLabel.textContent = `${Math.round(frames / fpsTime)} fps`;
    frames = 0; fpsTime = 0;
  }
});
