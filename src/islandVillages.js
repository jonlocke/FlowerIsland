import * as THREE from 'three';
import { addTownBuilding, batch, buildingMaterials, townSign } from './buildingKit.js';
import { meadowAt } from './islandMeadows.js';

// WORK-144: satellite villages west and south of Flower Town, orchard rows
// lining the avenue, and extra greenery on the bare north-shore plains.
// Houses share Flower Town's kit and are batched by material per chunk.

const roadX = z => 16 + Math.sin(z * 0.16) * 0.39;

const VILLAGES = [
  { name: 'Willow Hollow', x: -66, z: -96 },
  { name: 'Millbrook', x: -56, z: -70 },
  { name: 'Stonefield', x: -46, z: -56 },
  { name: 'Longmoor', x: -62, z: -132 },
];

// Dirt tracks from each village to the town road (Longmoor links via Willow Hollow).
const VILLAGE_PATHS = [
  [[-66, -96], [-48, -95], [-30, -94], [-12, -95], [-2, -95]],
  [[-56, -70], [-38, -75], [-20, -80], [-2, -84], [12, -86], [15.7, -86]],
  [[-46, -56], [-34, -64], [-24, -74], [-8, -80], [8, -84], [15, -86]],
  [[-62, -132], [-63, -120], [-65, -108], [-66, -96]],
];
const pathSegments = VILLAGE_PATHS.flatMap(points => points.slice(1).map(([x, z], i) => {
  const [ax, az] = points[i];
  const dx = x - ax;
  const dz = z - az;
  return { ax, az, dx, dz, lengthSquared: dx * dx + dz * dz };
}));

export function villageTrailDistance(x, z) {
  if (x < -72 || x > 22 || z > -50 || z < -138) return Infinity;
  let nearest = Infinity;
  for (const { ax, az, dx, dz, lengthSquared } of pathSegments) {
    const t = THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / lengthSquared, 0, 1);
    nearest = Math.min(nearest, (x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2);
  }
  return Math.sqrt(nearest);
}

const inWoodland = (x, z) => x >= 37 && x <= 78 && z >= -140 && z <= -86;
const inTownCore = (x, z) => Math.hypot(x - 16, z + 95) < 26;

function scatter(x, z, salt) {
  const seed = Math.imul(x + salt, 374761393) ^ Math.imul(z - salt, 668265263);
  return ((Math.imul(seed ^ (seed >>> 13), 1274126177) >>> 0) / 4294967296);
}

const WALLS = [0xe7d2ad, 0xf1d9b0, 0xeed3ad, 0xe1c9a4, 0xba5851, 0xcd765f, 0xcc7959, 0xba6454];
const ROOFS = [0x60734d, 0xa34939, 0x695b55, 0x893d35];
const SIGNATURES = ['Willow Cottage', 'Millbrook Mill', 'Stonefield Hall', 'Longmoor Barn'];
const buildings = buildingMaterials();
const BARK = 0x684d38;
const ORCHARD_LEAF = [0x5f7a3a, 0x6d8a42, 0x556f36];
const GREENS = [0x24453b, 0x345344, 0x3f6049, 0x4c6548];
const SHRUBS = [0x526d3e, 0x65764a, 0x6b6250, 0x526b58];
const APPLE = 0xbf4a3e;

const trunk = new THREE.CylinderGeometry(0.14, 0.2, 1, 6);
const branch = new THREE.CylinderGeometry(0.05, 0.105, 1, 6);
const blob = new THREE.IcosahedronGeometry(1, 0);
const material = new THREE.MeshLambertMaterial();

// Fixed house layout per village, decided once at load.
const HOUSES = VILLAGES.flatMap((village, vi) => {
  const count = 4 + Math.floor(scatter(vi, 7, 3) * 3);
  return Array.from({ length: count }, (_, j) => {
    const angle = (j / count) * Math.PI * 2 + vi * 0.45 + scatter(vi, j, 11) * 0.4;
    const radius = 6 + scatter(vi, j, 12) * 2.5;
    return {
      x: village.x + Math.cos(angle) * radius * (vi === 3 ? 1.25 : 1),
      z: village.z + Math.sin(angle) * radius,
      yaw: Math.atan2(-Math.cos(angle), -Math.sin(angle)) + (scatter(vi, j, 13) - 0.5) * 0.35,
      w: j === 0 && vi === 3 ? 6.8 : 3.8 + scatter(vi, j, 14) * 0.75,
      d: j === 0 && vi === 2 ? 4.7 : 3.2 + scatter(vi, j, 15) * 0.8,
      eaves: (j === 0 && vi === 1 ? 3.8 : 2.8) + scatter(vi, j, 16) * 0.6,
      rise: 1.3 + scatter(vi, j, 17) * 0.5,
      wall: vi === 2 && j === 0 ? 0x99918a : WALLS[(vi + j) % WALLS.length],
      roof: ROOFS[vi],
      name: j === 0 ? SIGNATURES[vi] : undefined,
      mill: j === 0 && vi === 1,
    };
  });
});

function flatAt(x, z, heightAt) {
  let min = Infinity;
  let max = -Infinity;
  for (const [dx, dz] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, -2], [2, -2], [-2, 2]]) {
    const y = heightAt(x + dx, z + dz);
    min = Math.min(min, y);
    max = Math.max(max, y);
  }
  return max - min;
}

export function createLifeChunk(cx, cz, size, heightAt, detailScale = 1, recordBase) {
  const minX = cx * size;
  const minZ = cz * size;
  const maxX = minX + size;
  const maxZ = minZ + size;
  const inChunk = (x, z) => x >= minX && x < maxX && z >= minZ && z < maxZ;

  const instances = new Map([[trunk, []], [branch, []], [blob, []]]);
  const add = (geometry, color, x, y, z, w, h, d, yaw = 0, lean = 0) => {
    instances.get(geometry).push({ color, x, y, z, w, h, d, yaw, lean });
  };

  const group = new THREE.Group();
  group.name = 'Villages and orchards';
  const walls = batch(group, buildings.solid, false);
  const panes = batch(group, buildings.panes, false);
  const bulbs = batch(group, buildings.festive, false);
  const placement = new THREE.Matrix4();
  const placed = target => ({
    box: (x, y, z, w, h, d, color, tilt) => target.box(x, y, z, w, h, d, color, tilt, placement),
    add: (geometry, color, x, y, z) => target.add(geometry, color, x, y, z, 0, placement),
  });

  for (const { x, z, yaw, w, d, eaves, rise, wall, roof, name, mill } of HOUSES) {
    if (!inChunk(x, z)) continue;
    const halfW = w / 2 + 0.05;
    const halfD = d / 2 + 0.06;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const samples = [];
    for (const lx of [-halfW, -halfW / 2, 0, halfW / 2, halfW]) {
      for (const lz of [-halfD, -halfD / 2, 0, halfD / 2, halfD]) {
        const sx = x + lx * cos + lz * sin;
        const sz = z - lx * sin + lz * cos;
        samples.push(heightAt(sx, sz));
      }
    }
    const floor = Math.max(...samples) + 0.05;
    const foundation = floor - Math.min(...samples) + 0.15;
    placement.makeRotationY(yaw).setPosition(x, floor, z);
    recordBase?.('building', x, floor, z);
    const signs = new THREE.Group();
    addTownBuilding(signs, placed(walls), placed(panes), placed(bulbs), { x: 0, z: 0, color: wall, name },
      w, d, eaves, rise, roof, roof, 0, { detailScale, doorSign: !!name, mill, foundation });
    if (signs.children.length) {
      signs.applyMatrix4(placement);
      group.add(signs);
    }
  }
  for (const { name, x, z } of VILLAGES) {
    if (!inChunk(x, z)) continue;
    const sign = townSign(name, 2.8, 1.9);
    const base = heightAt(x, z - 0.12) - 0.04;
    sign.position.set(x, base + 1.9, z);
    recordBase?.('signpost', x, base, z - 0.12);
    group.add(sign);
  }
  group.userData.villageCollision = walls.finish();
  panes.finish();
  bulbs.finish();

  function broadleaf(x, y, z, turn, leaf, size, willow = false) {
    recordBase?.(willow ? 'willow' : 'broadleaf', x, y - 0.05, z);
    add(trunk, BARK, x, y + size * 0.78 - 0.05, z, size, size * 1.56, size, turn);
    add(blob, leaf, x, y + size * 1.98, z, size * 0.93, size * 0.85, size * 0.93, turn);
    const limbs = detailScale >= 0.8 ? 4 : 3;
    for (let limb = 0; limb < limbs; limb++) {
      const angle = turn + limb * 2.4;
      const reach = size * (willow ? 0.93 : 0.68);
      const dx = Math.cos(angle) * reach;
      const dz = -Math.sin(angle) * reach;
      const rise = size * 0.58;
      add(branch, BARK, x + dx / 2, y + size * 1.27 + rise / 2, z + dz / 2,
        size, Math.hypot(reach, rise), size, angle, -Math.atan2(reach, rise));
      add(blob, leaf, x + dx, y + size * (willow ? 1.62 : 1.88), z + dz,
        size * 0.67, size * (willow ? 0.96 : 0.61), size * 0.67, angle);
    }
  }

  for (const [x, z, turn] of [[-70, -94, 0.8], [-64, -93, 2.4]]) {
    if (inChunk(x, z)) broadleaf(x, heightAt(x, z), z, turn, 0x78834a, 1.37, true);
  }

  // Orchard rows flanking the avenue, north of the town square.
  for (let iz = Math.floor(-78 / 2.6); iz <= Math.floor(-22 / 2.6); iz++) {
    const z = iz * 2.6 + scatter(iz, 0, 21) * 1.4;
    if (z < minZ || z >= maxZ) continue;
    for (const side of [-1, 1]) {
      const x = roadX(z) + side * (5.2 + scatter(iz, side, 22) * 0.9);
      if (!inChunk(x, z)) continue;
      if (meadowAt(x, z) || inTownCore(x, z)) continue;
      const y = heightAt(x, z);
      if (y < 3.05) continue;
      const turn = scatter(iz, side, 23) * Math.PI * 2;
      const leaf = ORCHARD_LEAF[Math.floor(scatter(iz, side, 24) * 3)];
      broadleaf(x, y, z, turn, leaf, 1);
      for (let f = 0; f < Math.ceil(4 * detailScale); f++) {
        const fa = turn + f * 1.7;
        add(blob, APPLE, x + Math.cos(fa) * 1.05, y + 1.75 + (f % 2) * 0.45,
          z + Math.sin(fa) * 1.05, 0.16, 0.16, 0.16);
      }
    }
  }

  // Extra greenery on the bare plains, keeping roads, meadows and villages clear.
  for (let iz = Math.floor(minZ / 4); iz < maxZ / 4; iz++) {
    for (let ix = Math.floor(minX / 4); ix < maxX / 4; ix++) {
      const x = ix * 4 + scatter(ix, iz, 31) * 3.6;
      const z = iz * 4 + scatter(ix, iz, 32) * 3.6;
      if (!inChunk(x, z)) continue;
      const y = heightAt(x, z);
      if (y < 3.05 || inTownCore(x, z) || meadowAt(x, z) || inWoodland(x, z)) continue;
      const dRoad = Math.abs(x - roadX(z));
      if (z > -90 && dRoad < (z > -86 && z < -18 ? 8.5 : 5)) continue;
      if (VILLAGES.some(v => Math.hypot(x - v.x, z - v.z) < 11)) continue;
      if (flatAt(x, z, heightAt) > 2.4) continue;
      const r = scatter(ix, iz, 33);
      if (r > 0.6 * detailScale) continue;
      const turn = scatter(ix, iz, 34) * Math.PI * 2;
      const shade = Math.floor(scatter(ix, iz, 35) * 4);
      if (r < 0.3) {
        broadleaf(x, y, z, turn, GREENS[shade], 0.67 + r);
      } else {
        const secondaryY = heightAt(x + 0.5, z - 0.35);
        recordBase?.('shrub', x, y, z);
        recordBase?.('shrub', x + 0.5, secondaryY, z - 0.35);
        add(blob, SHRUBS[shade], x, y + 0.4 + r * 0.3, z, 0.62 + r * 0.5, 0.4 + r * 0.3, 0.7 + r * 0.5, turn);
        add(blob, SHRUBS[(shade + 2) % 4], x + 0.5, secondaryY + 0.26, z - 0.35, 0.42, 0.3, 0.45, turn + 1);
      }
    }
  }

  const pose = new THREE.Object3D();
  const tint = new THREE.Color();
  for (const [geometry, entries] of instances) {
    if (!entries.length) continue;
    const mesh = new THREE.InstancedMesh(geometry, material, entries.length);
    mesh.name = geometry === trunk ? 'Orchard and grove trunks' : 'Leaves and fruit';
    mesh.receiveShadow = true;
    entries.forEach(({ color, x, y, z, w, h, d, yaw, lean }, i) => {
      pose.position.set(x, y, z);
      pose.scale.set(w, h, d);
      pose.rotation.set(0, yaw, lean);
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
      mesh.setColorAt(i, tint.set(color));
    });
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  return group.children.length ? group : null;
}