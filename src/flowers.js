// Flowers on the island: red, yellow and blue, scattered on grass after
// world.glb loads. They are runtime objects (NOT baked into world.glb) so each
// one can be picked individually with E. The group lives outside worlds.blender
// so physics raycasts never hit them.
//
// Inventory: loose flowers per colour, bundles (1 red + 1 yellow + 1 blue via
// B) and coins earned by selling at the stall (handled in main.js).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { expansionSurfaceHeight } from './islandExpansion.js';
import { MEADOWS } from './islandMeadows.js';

const COLORS = { red: 0xd94040, yellow: 0xf2c53d, blue: 0x4a7de0, purple: 0xb04dff };
const COLOR_ORDER = ['red', 'yellow', 'blue'];
const MAX_FLOWERS = 42;
const PICK_RANGE = 3.5;
const CLOSE_PICK_DISTANCE = 1.15;
const CLOSE_PICK_LATERAL = 0.48;

function inFront(dx, dz, dir, minCosine) {
  const length = Math.hypot(dir.x, dir.z);
  return dx * dir.x + dz * dir.z > minCosine * Math.hypot(dx, dz) * length;
}

const SPECIES = {
  poppy: { color: 'red', petals: 5, height: 0.52, hex: 0xc93239, center: 0x342329 },
  bluebell: { color: 'blue', petals: 4, height: 0.64, hex: 0x7165c6, center: 0x5043a8 },
  sunflower: { color: 'yellow', petals: 13, height: 0.93, hex: 0xffd24e, center: 0x653921 },
  daisy: { color: 'yellow', petals: 10, height: 0.40, hex: 0xfff6df, center: 0xe9b525 },
  rose: { color: 'yellow', petals: 8, height: 0.58, hex: 0xffb533, center: 0xe5811d },
  purple: { color: 'purple', petals: 6, height: 0.54, hex: COLORS.purple, center: 0xf2adff },
};
const SWAY = { value: 0 };
const WIND = { value: 0.04 };
const commonMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
const glowMaterial = commonMaterial.clone();
for (const material of [commonMaterial, glowMaterial]) {
  material.onBeforeCompile = shader => {
    shader.uniforms.flowerTime = SWAY;
    shader.uniforms.flowerWind = WIND;
    shader.vertexShader = 'uniform float flowerTime, flowerWind;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      transformed.x += transformed.y * sin(flowerTime * 1.6 + instanceMatrix[3].z * 0.7) * flowerWind;
      transformed.z += transformed.y * cos(flowerTime * 1.25 + instanceMatrix[3].x * 0.51) * flowerWind;
    `);
  };
}

const SUNFLOWER_HEADS = [
  { x: 0.23, y: 0.91, nod: -1.82 },
  { x: 0.30, y: 0.85, nod: -2.10 },
  { x: 0.35, y: 0.80, nod: -2.32 },
];

function flowerGeometry(species, head) {
  const { petals, height, hex, center } = SPECIES[species];
  const parts = [];
  let orientBloom = false;
  function add(geometry, color) {
    if (orientBloom) geometry.translate(0, -height, 0).rotateZ(head.nod).translate(head.x, head.y, 0);
    const rgb = new THREE.Color(color);
    const data = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < data.length; i += 3) rgb.toArray(data, i);
    geometry.setAttribute('color', new THREE.BufferAttribute(data, 3));
    if (geometry.index) {
      parts.push(geometry.toNonIndexed());
      geometry.dispose();
    } else parts.push(geometry);
  }
  if (head) {
    const stem = new THREE.CubicBezierCurve3(new THREE.Vector3(), new THREE.Vector3(-0.035, height * 0.62, 0),
      new THREE.Vector3(head.x * 0.40, head.y + 0.20, 0), new THREE.Vector3(head.x, head.y, 0));
    add(new THREE.TubeGeometry(stem, 8, 0.018, 5), 0x477637);
  } else {
    add(new THREE.CylinderGeometry(0.015, 0.022, height, 5).translate(0, height / 2, 0), 0x477637);
  }
  for (const direction of [-1, 1]) {
    add(new THREE.SphereGeometry(1, 5, 3).scale(0.115, 0.018, 0.046)
      .rotateZ(direction * 0.35).translate(direction * 0.09, height * (0.48 + direction * 0.1), 0), 0x598943);
  }
  if (species === 'bluebell') {
    for (let i = 0; i < 4; i++) {
      const x = i * 0.065;
      const y = height - i * i * 0.014;
      add(new THREE.SphereGeometry(1, 6, 4).scale(0.075, 0.022, 0.022).translate(x, y, 0), 0x477637);
      const bell = new THREE.LatheGeometry([
        [0, 0.055], [0.026, 0.045], [0.039, 0.012], [0.044, -0.025],
        [0.064, -0.051], [0.049, -0.052], [0.03, -0.017], [0, 0.017],
      ].map(([r, h]) => new THREE.Vector2(r, h)).reverse(), 9);
      add(bell.rotateZ(i * 0.19).translate(x, y - 0.052, 0), hex);
    }
  } else {
    orientBloom = !!head;
    if (head) {
      add(new THREE.SphereGeometry(1, 9, 4).scale(0.116, 0.035, 0.116).translate(0, height - 0.025, 0), 0x62833e);
    }
    const rings = species === 'rose' ? 3 : 1;
    for (let ring = 0; ring < rings; ring++) {
      for (let i = 0; i < petals; i++) {
        const angle = (i + ring * 0.4) / petals * Math.PI * 2;
        const radius = species === 'sunflower' ? 0.145 : 0.105 - ring * 0.022;
        const shade = new THREE.Color(hex).multiplyScalar(0.87 + 0.13 * (i % 3) / 2);
        const length = species === 'sunflower' ? 0.105 : 0.093;
        const width = species === 'poppy' ? 0.095 : species === 'daisy' ? 0.031 : 0.048;
        add(new THREE.SphereGeometry(1, 6, 4).scale(length, 0.022, width)
          .rotateZ(species === 'poppy' ? 0.6 : ring * 0.3).translate(radius, height + ring * 0.026, 0)
          .rotateY(angle), shade);
      }
    }
    const disk = species === 'sunflower' ? 0.116 : 0.069;
    add(new THREE.SphereGeometry(1, 12, 6).scale(disk, 0.042, disk).translate(0, height + 0.027, 0), center);
    if (species === 'daisy' || species === 'sunflower' || species === 'poppy') {
      for (let i = 0; i < 5; i++) {
        const angle = i * 2.39996;
        const radius = disk * 0.86 * Math.sqrt(i / 5);
        add(new THREE.IcosahedronGeometry(0.012, 0).translate(Math.cos(angle) * radius,
          height + 0.068 - radius * 0.22, Math.sin(angle) * radius), species === 'poppy' ? 0x776851 : hex);
      }
    }
  }
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return geometry;
}
// Deterministic scatter (same numbers every run), same style as make_world.mjs.
function hash(ix, iz) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function createFlowers() {
  let expansionUnlocked = false;
  const group = new THREE.Group();
  group.name = 'flowers';
  const inventory = { red: 0, yellow: 0, blue: 0, purple: 0, bundles: 0, coins: 0 };
  const slots = [];
  const transform = new THREE.Object3D();
  const downRay = new THREE.Raycaster();
  downRay.far = 200;
  const DOWN = new THREE.Vector3(0, -1, 0);
  const probe = new THREE.Vector3();
  let lastPicked = null;

  function plant(x, y, z, species) {
    const size = 0.8 + hash(Math.round(x * 13), Math.round(z * 17)) * 0.42;
    const rotation = hash(Math.round(z * 17), Math.round(x * 13)) * Math.PI * 2;
    const variant = species === 'sunflower' ? Math.floor(hash(Math.round(x * 33), Math.round(z * 27)) * 3) % 3 : -1;
    const head = SUNFLOWER_HEADS[variant];
    const tilt = (hash(Math.round(x * 53), Math.round(z * 47)) - 0.5) * 0.34;
    const orientation = new THREE.Euler(0, rotation, tilt, 'YXZ');
    const slot = {
      variant,
      pickOffset: new THREE.Vector3(head?.x ?? 0, head?.y ?? SPECIES[species].height, 0)
        .applyEuler(orientation).multiplyScalar(size),
      position: new THREE.Vector3(x, y, z),
      userData: { color: SPECIES[species].color, species },
      size, orientation,
      picked: false,
    };
    slots.push(slot);
  }

  function updateInstance(slot) {
    transform.position.copy(slot.position);
    transform.scale.setScalar(slot.picked ? 0 : slot.size);
    transform.rotation.copy(slot.orientation);
    transform.updateMatrix();
    slot.mesh.setMatrixAt(slot.index, transform.matrix);
    slot.mesh.instanceMatrix.needsUpdate = true;
  }

  function clumpSize(index, seed, remaining) {
    const weight = hash(index * 17 + 2, seed);
    return Math.min(remaining, weight < 0.4 ? 1 : weight < 0.7 ? 2 : weight < 0.9 ? 3 : 4);
  }

  function clump(positions, heightAt) {
    const anchor = positions[0];
    const rotation = hash(Math.round(anchor.x * 137), Math.round(anchor.z * 113)) * Math.PI * 2;
    for (const [i, stem] of positions.entries()) {
      const angle = rotation + i * 2.39996;
      const radius = i === 0 ? 0 : 0.2 + 0.12 * hash(i * 51, Math.round(anchor.x * 33));
      let x = anchor.x + Math.cos(angle) * radius;
      let z = anchor.z + Math.sin(angle) * radius;
      let y = heightAt(x, z);
      if (y == null || Math.abs(y - anchor.y) > 0.42) {
        x = anchor.x - Math.cos(angle) * radius;
        z = anchor.z - Math.sin(angle) * radius;
        y = heightAt(x, z);
      }
      if (y == null || Math.abs(y - anchor.y) > 0.42) {
        ({ x, y, z } = stem);
      }
      plant(x, y, z, stem.species);
    }
  }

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
    const grassSeeds = new Map();
    const grassHeight = (x, z) => {
      downRay.set(probe.set(x, 60, z), DOWN);
      return downRay.intersectObject(grass, false)[0]?.point.y;
    };
    for (let x = 2; x < 30 && placed < MAX_FLOWERS; x++) {
      for (let z = 2; z < 30 && placed < MAX_FLOWERS; z++) {
        const r = hash(x, z);
        if (r > 0.16) continue;
        const fx = x + 0.2 + hash(x * 7 + 1, z * 3 + 5) * 0.6;
        const fz = z + 0.2 + hash(x * 5 + 3, z * 11 + 7) * 0.6;
        // Only cells whose topmost grass face is exposed get a flower (faces
        // under the hut floor / jetty were culled by the mesher).
        const y = grassHeight(fx, fz);
        if (y == null) continue;
        const species = placed === 12 ? 'purple' : ['poppy', 'sunflower', 'bluebell'][placed % 3];
        if (!grassSeeds.has(species)) grassSeeds.set(species, []);
        grassSeeds.get(species).push({ x: fx, y, z: fz, species });
        placed++;
      }
    }
    const groups = [];
    for (const [seed, positions] of [...grassSeeds.values()].entries()) {
      for (let offset = 0; offset < positions.length;) {
        const size = clumpSize(offset, seed + 29, positions.length - offset);
        groups.push(positions.slice(offset, offset + size));
        offset += size;
      }
    }
    // Swap a stem between two nearby groups for colour variation without changing stock.
    for (const [i, stems] of groups.entries()) {
      if (stems.length < 2 || hash(i + 2, 79) > 0.22) continue;
      const partner = groups.find(other => other.length > 1 && other[0].species !== stems[0].species
        && Math.hypot(other[0].x - stems[0].x, other[0].z - stems[0].z) < 8);
      if (!partner) continue;
      [stems[1].species, partner[1].species] = [partner[1].species, stems[1].species];
    }
    for (const stems of groups) clump(stems, grassHeight);
    const patches = [slots.slice()];
    const meadowHeight = (x, z) => expansionSurfaceHeight(x, z) - 0.015;
    for (const [seed, meadow] of MEADOWS.entries()) {
      const first = slots.length;
      const count = meadow.id === 'rose' ? 1 : 105;
      const sizes = [];
      for (let remaining = count; remaining > 0;) {
        const size = clumpSize(sizes.length, seed + 73, remaining);
        sizes.push(size);
        remaining -= size;
      }
      for (const [i, size] of sizes.entries()) {
        const angle = i * 2.39996;
        const radius = meadow.radius * Math.sqrt(i / sizes.length) * 0.86;
        const x = meadow.x + Math.cos(angle) * radius;
        const z = meadow.z + Math.sin(angle) * radius;
        const stem = { x, y: meadowHeight(x, z), z, species: meadow.id };
        clump(Array(size).fill(stem), meadowHeight);
      }
      patches.push(slots.slice(first));
    }
    for (const patch of patches) {
      const batches = new Map();
      for (const slot of patch) {
        const key = slot.variant < 0 ? slot.userData.species : `sunflower-${slot.variant}`;
        if (!batches.has(key)) batches.set(key, []);
        batches.get(key).push(slot);
      }
      for (const [key, blooms] of batches) {
        const { species } = blooms[0].userData;
        const mesh = new THREE.InstancedMesh(flowerGeometry(species, SUNFLOWER_HEADS[blooms[0].variant]),
          species === 'purple' ? glowMaterial : commonMaterial, blooms.length);
        mesh.name = key;
        mesh.userData.expansion = blooms[0].position.z < -15;
        mesh.visible = !mesh.userData.expansion || expansionUnlocked;
        group.add(mesh);
        blooms.forEach((slot, index) => {
          Object.assign(slot, { mesh, index });
          updateInstance(slot);
        });
        mesh.computeBoundingSphere();
      }
    }
  }

  function aimFlower(origin, dir) {
    if (!group.visible) return null;
    let nearestHit = PICK_RANGE;
    let best = null;
    for (const slot of slots) {
      if (slot.picked || !slot.mesh.visible) continue;
      probe.copy(slot.position).add(slot.pickOffset);
      probe.sub(origin);
      const along = probe.dot(dir);
      if (along < 0 || along >= nearestHit || probe.lengthSq() - along * along > 0.34 ** 2) continue;
      nearestHit = along;
      best = slot;
    }
    return best ?? nearest(origin, PICK_RANGE, dir, true);
  }

  function take(slot) {
    if (!slot) return null;
    slot.picked = true;
    lastPicked = slot;
    updateInstance(slot);
    inventory[slot.userData.color]++;
    return slot.userData.color;
  }

  function nearest(origin, maxDist = PICK_RANGE, dir, closeOnly = false) {
    if (!group.visible) return null;
    let best = null;
    let distance = maxDist * maxDist;
    for (const slot of slots) {
      if (slot.picked || !slot.mesh.visible) continue;
      probe.copy(slot.position).add(slot.pickOffset);
      if (dir) {
        const dx = probe.x - origin.x, dz = probe.z - origin.z;
        if (!inFront(dx, dz, dir, closeOnly ? 0.65 : 0.35)) continue;
        if (closeOnly) {
          const lateral = Math.abs(dx * dir.z - dz * dir.x) / Math.hypot(dir.x, dir.z);
          if (Math.hypot(dx, dz) > CLOSE_PICK_DISTANCE || lateral > CLOSE_PICK_LATERAL) continue;
        }
      }
      const squared = probe.distanceToSquared(origin);
      if (squared >= distance) continue;
      best = slot;
      distance = squared;
    }
    return best;
  }

  function respawn() {
    let grown = 0;
    for (const slot of slots) {
      if (!slot.picked) continue;
      slot.picked = false;
      updateInstance(slot);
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

  function setNight(night, dt = 0) {
    glowMaterial.emissive.setHex(0xa138ff);
    glowMaterial.emissiveIntensity = night * 0.94;
    SWAY.value += dt;
    WIND.value = 0.05 + 0.035 * Math.sin(SWAY.value * 0.65);
  }

  return {
    group, inventory, populate, aimFlower, nearest, respawn, craftBundle, sellAtStall, setVisible, setNight,
    setExpansionUnlocked(unlocked) {
      expansionUnlocked = unlocked;
      for (const patch of group.children) {
        if (patch.userData.expansion) patch.visible = unlocked;
      }
    },
    get lastPicked() { return lastPicked; },
    take,
    pick: (origin, dir) => take(aimFlower(origin, dir)),
    pickNearest: origin => take(nearest(origin)),
  };
}
