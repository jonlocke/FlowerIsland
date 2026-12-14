import * as THREE from 'three';
import { meadowAt } from './islandMeadows.js';

// WORK-144: satellite villages west and south of Flower Town, orchard rows
// lining the avenue, and extra greenery on the bare north-shore plains.
// Everything is per-chunk InstancedMesh content (townWood.js pattern) so it
// loads and unloads with the terrain chunks.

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
const ROOFS = [0xa45342, 0x755343, 0xa34939, 0x893d35];
const SNOW = 0xe8eef4;
const DOOR = 0x56382a;
const PANE = 0x91bed0;
const CHIMNEY = 0x965e50;
const BARK = 0x684d38;
const ORCHARD_LEAF = [0x5f7a3a, 0x6d8a42, 0x556f36];
const GREENS = [0x24453b, 0x345344, 0x3f6049, 0x4c6548];
const SHRUBS = [0x526d3e, 0x65764a, 0x6b6250, 0x526b58];
const APPLE = 0xbf4a3e;

const box = new THREE.BoxGeometry(1, 1, 1);
const roof = new THREE.ConeGeometry(1, 1, 4).rotateY(Math.PI / 4);
const trunk = new THREE.CylinderGeometry(0.14, 0.2, 1, 6);
const blob = new THREE.IcosahedronGeometry(1, 0);
const material = new THREE.MeshLambertMaterial();

// Fixed house layout per village, decided once at load.
const HOUSES = VILLAGES.flatMap((village, vi) => {
  const count = 4 + Math.floor(scatter(vi, 7, 3) * 3);
  return Array.from({ length: count }, (_, j) => {
    const angle = (j / count) * Math.PI * 2 + scatter(vi, j, 11) * 0.7;
    const radius = 5.5 + scatter(vi, j, 12) * 3.5;
    return {
      x: village.x + Math.cos(angle) * radius,
      z: village.z + Math.sin(angle) * radius,
      yaw: Math.atan2(-Math.cos(angle), -Math.sin(angle)) + (scatter(vi, j, 13) - 0.5) * 0.35,
      w: 3.1 + scatter(vi, j, 14) * 1.1,
      d: 2.9 + scatter(vi, j, 15) * 1.0,
      eaves: 1.7 + scatter(vi, j, 16) * 0.5,
      rise: 1.3 + scatter(vi, j, 17) * 0.5,
      wall: WALLS[(vi + j) % WALLS.length],
      roof: ROOFS[(vi * 2 + j) % ROOFS.length],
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

export function createLifeChunk(cx, cz, size, heightAt, detailScale = 1) {
  const minX = cx * size;
  const minZ = cz * size;
  const maxX = minX + size;
  const maxZ = minZ + size;
  const inChunk = (x, z) => x >= minX && x < maxX && z >= minZ && z < maxZ;

  const instances = new Map([[box, []], [roof, []], [trunk, []], [blob, []]]);
  const add = (geometry, color, x, y, z, w, h, d, yaw = 0) => {
    instances.get(geometry).push({ color, x, y, z, w, h, d, yaw });
  };

  for (const house of HOUSES) {
    if (!inChunk(house.x, house.z)) continue;
    const y = heightAt(house.x, house.z);
    if (y < 3.0 || flatAt(house.x, house.z, heightAt) > 1.8) continue;
    const { x, z, yaw, w, d, eaves, rise } = house;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const local = (lx, lz) => [x + lx * cos + lz * sin, z - lx * sin + lz * cos];
    add(box, house.wall, x, y + eaves / 2 - 0.25, z, w, eaves, d, yaw);
    add(roof, house.roof, x, y + eaves - 0.25 + rise / 2, z, w * 0.8, rise, d * 0.8, yaw);
    add(roof, SNOW, x, y + eaves - 0.25 + rise * 0.7, z, w * 0.52, rise * 0.7, d * 0.52, yaw);
    const [dx, dz] = local(0, d / 2 + 0.03);
    add(box, DOOR, dx, y + 0.35, dz, 0.72, 1.2, 0.09, yaw);
    const [wx, wz] = local(w * 0.28, d / 2 + 0.03);
    add(box, PANE, wx, y + 1.0, wz, 0.6, 0.55, 0.07, yaw);
    if (detailScale >= 0.8) {
      const [sx, sz] = local(-w * 0.28, d / 2 + 0.03);
      add(box, PANE, sx, y + 1.0, sz, 0.6, 0.55, 0.07, yaw);
    }
    const [cx2, cz2] = local(w * 0.26, -d * 0.18);
    add(box, CHIMNEY, cx2, y + eaves + rise * 0.5, cz2, 0.42, 1.15, 0.42, yaw);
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
      add(trunk, BARK, x, y + 0.6, z, 1, 1.5, 1, turn);
      add(blob, leaf, x, y + 1.95, z, 1.45, 1.2, 1.45, turn);
      const [bx, bz] = [x + Math.cos(turn) * 0.55, z - Math.sin(turn) * 0.55];
      add(blob, leaf, bx, y + 1.55, bz, 0.95, 0.8, 0.95, turn);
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
        add(trunk, BARK, x, y + 0.4, z, 0.7, 1.0, 0.7, turn);
        add(blob, GREENS[shade], x, y + 1.35, z, 1.05 + r, 0.95 + r, 1.05 + r, turn);
        const [bx, bz] = [x + Math.cos(turn) * 0.6, z - Math.sin(turn) * 0.6];
        add(blob, GREENS[(shade + 1) % 4], bx, y + 1.05, bz, 0.7, 0.6, 0.7, turn);
      } else {
        add(blob, SHRUBS[shade], x, y + 0.32, z, 0.62 + r * 0.5, 0.4 + r * 0.3, 0.7 + r * 0.5, turn);
        add(blob, SHRUBS[(shade + 2) % 4], x + 0.5, y + 0.26, z - 0.35, 0.42, 0.3, 0.45, turn + 1);
      }
    }
  }

  const group = new THREE.Group();
  group.name = 'Villages and orchards';
  const pose = new THREE.Object3D();
  const tint = new THREE.Color();
  for (const [geometry, entries] of instances) {
    if (!entries.length) continue;
    const mesh = new THREE.InstancedMesh(geometry, material, entries.length);
    mesh.name = geometry === box ? 'Village cottages'
      : geometry === roof ? 'Cottage roofs'
        : geometry === trunk ? 'Orchard and grove trunks' : 'Leaves and fruit';
    mesh.receiveShadow = true;
    entries.forEach(({ color, x, y, z, w, h, d, yaw }, i) => {
      pose.position.set(x, y, z);
      pose.scale.set(w, h, d);
      pose.rotation.y = yaw;
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
      mesh.setColorAt(i, tint.set(color));
    });
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  return group.children.length ? group : null;
}