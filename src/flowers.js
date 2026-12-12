// Flowers on the island: red, yellow and blue, scattered on grass after
// world.glb loads. They are runtime objects (NOT baked into world.glb) so each
// one can be picked individually with E. The group lives outside worlds.blender
// so physics raycasts never hit them.
//
// Inventory: loose flowers per colour, bundles (1 red + 1 yellow + 1 blue via
// B) and coins earned by selling at the stall (handled in main.js).

import * as THREE from 'three';

const COLORS = { red: 0xd94040, yellow: 0xf2c53d, blue: 0x4a7de0, purple: 0xb04dff };
const COLOR_ORDER = ['red', 'yellow', 'blue'];
const MAX_FLOWERS = 42;
const PICK_RANGE = 3.5;

// Shared geometry + one material per colour (FPS-friendly, no per-flower allocs).
const stemGeo = new THREE.BoxGeometry(0.08, 0.5, 0.08);
const stemMat = new THREE.MeshLambertMaterial({ color: 0x3f8f2f });
const headGeo = new THREE.BoxGeometry(0.2, 0.12, 0.2);
const petalGeo = new THREE.PlaneGeometry(0.5, 0.28);
const headMats = {}, petalMats = {};
for (const [name, hex] of Object.entries(COLORS)) {
  headMats[name] = new THREE.MeshLambertMaterial({ color: hex });
  petalMats[name] = new THREE.MeshLambertMaterial({ color: hex, side: THREE.DoubleSide });
}

function makeFlower(color) {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(stemGeo, stemMat);
  stem.position.y = 0.25;
  const head = new THREE.Mesh(headGeo, headMats[color]);
  head.position.y = 0.56;
  const p1 = new THREE.Mesh(petalGeo, petalMats[color]);
  p1.position.y = 0.32;
  p1.rotation.y = Math.PI / 4;
  const p2 = new THREE.Mesh(petalGeo, petalMats[color]);
  p2.position.y = 0.32;
  p2.rotation.y = -Math.PI / 4;
  g.add(stem, head, p1, p2);
  g.userData.color = color;
  return g;
}

// Deterministic scatter (same numbers every run), same style as make_world.mjs.
function hash(ix, iz) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function createFlowers() {
  const group = new THREE.Group();
  group.name = 'flowers';
  const inventory = { red: 0, yellow: 0, blue: 0, purple: 0, bundles: 0, coins: 0 };
  let flowers = [];
  // Spawn points remembered from populate() so picked flowers can regrow at
  // dawn (item 12). slots[i] holds the flower currently on point i, or null.
  const spawnPoints = [];
  const slots = [];

  const downRay = new THREE.Raycaster();
  downRay.far = 200;
  const aimRay = new THREE.Raycaster();
  aimRay.far = PICK_RANGE;
  const DOWN = new THREE.Vector3(0, -1, 0);
  const probe = new THREE.Vector3();

  /** Scatter flowers on the grass of the loaded world.glb scene. */
  function populate(worldRoot) {
    let grass = null;
    worldRoot.traverse((o) => { if (o.name === 'world_grass') grass = o; });
    if (!grass) {
      console.warn('world_grass mesh not found - no flowers spawned');
      return;
    }
    worldRoot.updateMatrixWorld(true);
    let placed = 0;
    for (let x = 2; x < 30 && placed < MAX_FLOWERS; x++) {
      for (let z = 2; z < 30 && placed < MAX_FLOWERS; z++) {
        const r = hash(x, z);
        if (r > 0.16) continue;
        const fx = x + 0.2 + hash(x * 7 + 1, z * 3 + 5) * 0.6;
        const fz = z + 0.2 + hash(x * 5 + 3, z * 11 + 7) * 0.6;
        // Only cells whose topmost grass face is exposed get a flower (faces
        // under the hut floor / jetty were culled by the mesher).
        downRay.set(probe.set(fx, 60, fz), DOWN);
        const hit = downRay.intersectObject(grass, false)[0];
        if (!hit) continue;
        const color = placed === 12 ? 'purple' : COLOR_ORDER[placed % 3];
        const rotY = hash(z, x) * Math.PI * 2;
        const f = makeFlower(color);
        f.position.set(fx, hit.point.y, fz);
        f.rotation.y = rotY;
        f.userData.slot = placed;
        spawnPoints.push({ x: fx, y: hit.point.y, z: fz, color, rotY });
        slots.push(f);
        group.add(f);
        flowers.push(f);
        placed++;
      }
    }
  }

  /**
   * The flower aimed at within pick range, or null. `origin` is the player's
   * eye position and `dir` the view direction (not the camera object, so it
   * works from both first and third person).
   */
  function aimFlower(origin, dir) {
    if (!group.visible) return null;
    aimRay.set(origin, dir);
    const hits = aimRay.intersectObjects(group.children, true);
    if (!hits.length) return null;
    let o = hits[0].object;
    while (o.parent && o.parent !== group) o = o.parent;
    return flowers.includes(o) ? o : null;
  }

  /** Remove a flower from the world and add its colour to the inventory. */
  function take(f) {
    group.remove(f);
    flowers = flowers.filter((x) => x !== f);
    if (f.userData.slot !== undefined) slots[f.userData.slot] = null; // free the point for dawn regrowth
    inventory[f.userData.color]++;
    return f.userData.color;
  }

  /** Pick the aimed flower. Returns its colour, or null if nothing aimed. */
  function pick(origin, dir) {
    const f = aimFlower(origin, dir);
    return f ? take(f) : null;
  }

  /**
   * Nearest bloom to `origin` within reach (3D distance to the flower head),
   * any direction. Third-person picking uses this: the camera looks down at
   * the cat from above, so no eye-level ray reaches same-level blooms, and
   * the cat just grabs the closest one (Codex review item 13).
   */
  function nearest(origin, maxDist = PICK_RANGE) {
    if (!group.visible) return null;
    let best = null, bestD = maxDist;
    for (const f of flowers) {
      const d = Math.hypot(
        f.position.x - origin.x,
        f.position.y + 0.5 - origin.y,
        f.position.z - origin.z,
      );
      if (d < bestD) { bestD = d; best = f; }
    }
    return best;
  }

  /** Pick the nearest flower in reach. Returns its colour, or null. */
  function pickNearest(origin) {
    const f = nearest(origin);
    return f ? take(f) : null;
  }

  /**
   * Item 12: dawn regrowth. Re-create picked flowers at their remembered
   * spawn points; points that still have a flower are skipped (never stack),
   * total capped at MAX_FLOWERS. Returns how many grew back.
   */
  function respawn() {
    let grown = 0;
    for (let i = 0; i < slots.length && flowers.length < MAX_FLOWERS; i++) {
      if (slots[i]) continue;
      const p = spawnPoints[i];
      const f = makeFlower(p.color);
      f.position.set(p.x, p.y, p.z);
      f.rotation.y = p.rotY;
      f.userData.slot = i;
      slots[i] = f;
      group.add(f);
      flowers.push(f);
      grown++;
    }
    return grown;
  }

  /** Craft 1 bundle from 1 red + 1 yellow + 1 blue. */
  function craftBundle() {
    if (inventory.red < 1 || inventory.yellow < 1 || inventory.blue < 1) return false;
    inventory.red--; inventory.yellow--; inventory.blue--;
    inventory.bundles++;
    return true;
  }

  /** Sell one bundle or loose bloom. The special purple bloom is worth 8. */
  function sellAtStall() {
    if (inventory.bundles > 0) {
      inventory.bundles--;
      inventory.coins += 12;
      return { kind: 'bundle', coins: 12 };
    }
    if (inventory.purple > 0) {
      inventory.purple--;
      inventory.coins += 8;
      return { kind: 'flower', color: 'purple', coins: 8 };
    }
    let best = null;
    for (const c of COLOR_ORDER) {
      if (inventory[c] > 0 && (best === null || inventory[c] > inventory[best])) best = c;
    }
    if (best === null) return null;
    inventory[best]--;
    inventory.coins += 4;
    return { kind: 'flower', color: best, coins: 4 };
  }

  function setVisible(v) { group.visible = v; }

  function setNight(night) {
    headMats.purple.emissive.setHex(0xa138ff);
    petalMats.purple.emissive.setHex(0x801adc);
    headMats.purple.emissiveIntensity = night * 1.75;
    petalMats.purple.emissiveIntensity = night * 0.85;
  }

  return { group, inventory, populate, aimFlower, pick, nearest, pickNearest, respawn, craftBundle, sellAtStall, setVisible, setNight };
}
