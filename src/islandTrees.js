import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { detailIslandSurface } from './islandSurfaces.js';

// The four tree cells in the authored Flower Island terrain.
const TREE_CELLS = [[8, 9], [11, 22], [24, 22], [6, 17]];
const LEAF_SIZE = 0.32;
const UP = new T.Vector3(0, 1, 0);
const CUBE = new T.BoxGeometry(LEAF_SIZE, LEAF_SIZE, LEAF_SIZE);
const LEAF_COLORS = [0x24492a, 0x325a2e, 0x426b31, 0x527c38, 0x63893f].map(color => new T.Color(color));
const FIR_COLORS = [0x173934, 0x214638, 0x2a5242, 0x38634b, 0x47735a].map(color => new T.Color(color));
const SNOW_CAP = new T.Color(0xdce9ef);

// Silhouette presets for the icy-world conifers: tier count, how fast the
// branches shrink with height, vertical spacing, branch droop, arm count,
// overall girth and trunk height. Combined with per-tree size + hash jitter
// so no two firs read as the same triangle.
const FIR_VARIANTS = [
  { tiers: 6, reach0: 1.95, falloff: 0.24, gap: 0.74, droop: 0.30, arms: 6, girth: 1.00, trunkH: 6.6 },
  { tiers: 5, reach0: 2.40, falloff: 0.31, gap: 0.90, droop: 0.46, arms: 7, girth: 1.16, trunkH: 6.1 },
  { tiers: 7, reach0: 1.60, falloff: 0.19, gap: 0.60, droop: 0.22, arms: 5, girth: 0.86, trunkH: 7.1 },
  { tiers: 6, reach0: 2.15, falloff: 0.27, gap: 0.70, droop: 0.40, arms: 6, girth: 1.06, trunkH: 6.3 },
];

function hash(x, y, z) {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function limb(points, radii) {
  const sides = 9;
  const positions = [], uv = [], normals = [], indices = [];
  const axis = new T.Vector3();
  const radial = new T.Vector3();
  const rotation = new T.Quaternion();
  let length = 0;
  const circumference = 2 * Math.PI * radii[0];
  for (const [ring, center] of points.entries()) {
    const before = points[Math.max(0, ring - 1)], after = points[Math.min(points.length - 1, ring + 1)];
    axis.subVectors(after, before).normalize();
    rotation.setFromUnitVectors(UP, axis);
    if (ring) length += center.distanceTo(before);
    for (let side = 0; side <= sides; side++) {
      const angle = side / sides * 2 * Math.PI;
      radial.set(Math.cos(angle), 0, Math.sin(angle)).applyQuaternion(rotation);
      positions.push(center.x + radial.x * radii[ring], center.y + radial.y * radii[ring],
        center.z + radial.z * radii[ring]);
      normals.push(radial.x, radial.y, radial.z);
      uv.push(side / sides * circumference, length);
      if (!ring || side === sides) continue;
      const upper = ring * (sides + 1) + side;
      const lower = upper - sides - 1;
      indices.push(lower, upper, upper + 1, lower, upper + 1, lower + 1);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  return geometry;
}

function drawCrown(lobes, seed, output, snow, leaf = LEAF_SIZE) {
  const cells = new Map();
  const key = (x, y, z) => x + ',' + y + ',' + z;
  const cube = leaf / LEAF_SIZE;
  for (const { center, width, height } of lobes) {
    const [cx, cy, cz] = center.toArray().map(n => n / leaf);
    const r = width / leaf;
    const h = height / leaf;
    for (let x = Math.floor(cx - r); x <= cx + r + 1; x++) {
      for (let y = Math.floor(cy - h); y <= cy + h + 1; y++) {
        for (let z = Math.floor(cz - r); z <= cz + r + 1; z++) {
          const shape = ((x - cx) / r) ** 2 + ((y - cy) / h) ** 2 + ((z - cz) / r) ** 2;
          if (shape > 0.80 + hash(x, y + seed, z) * 0.34) continue;
          cells.set(key(x, y, z), [x, y, z]);
        }
      }
    }
  }
  const pos = CUBE.getAttribute('position');
  const normals = CUBE.getAttribute('normal');
  const index = CUBE.getIndex();
  for (const [x, y, z] of cells.values()) {
    for (let face = 0; face < 6; face++) {
      const first = index.getX(face * 6);
      const nx = normals.getX(first), ny = normals.getY(first), nz = normals.getZ(first);
      if (cells.has(key(x + nx, y + ny, z + nz))) continue;
      const green = hash(x, y, z + seed) * 0.68 + hash(Math.floor(x / 3), Math.floor(y / 3), Math.floor(z / 3)) * 0.32;
      const snowDust = hash(x, y + 77, z);
      const snowyLip = ny === 0 && !cells.has(key(x, y + 1, z)) && snowDust > 0.74;
      const covered = snow && ((ny > 0 && snowDust > 0.12) || snowyLip);
      const palette = snow ? FIR_COLORS : LEAF_COLORS;
      const color = covered ? SNOW_CAP : palette[Math.min(palette.length - 1, Math.floor(green * palette.length))];
      const shade = ny < 0 ? 0.71 : ny === 0 ? 0.92 : 1.12;
      for (let i = face * 6; i < face * 6 + 6; i++) {
        const v = index.getX(i);
        output.position.push(x * leaf + pos.getX(v) * cube, y * leaf + pos.getY(v) * cube, z * leaf + pos.getZ(v) * cube);
        output.normal.push(nx, ny, nz);
        output.color.push(color.r * shade, color.g * shade, color.b * shade);
      }
    }
  }
}

function buildFir(root, tree, trunks, crowns, leaf = LEAF_SIZE) {
  const v = FIR_VARIANTS[tree % FIR_VARIANTS.length];
  const size = [1, 0.94, 1.10, 0.86, 1.04][tree % 5] * v.girth;
  const twist = tree * 1.43;
  const lobes = [];
  const at = (x, y, z) => root.clone().add(new T.Vector3(x * size, y * size, z * size));
  const lobe = (x, y, z, width, height) =>
    lobes.push({ center: at(x, y, z), width: width * size, height: height * size });

  const trunkH = v.trunkH;
  trunks.push(limb([at(0, -0.20, 0), at(0.04, trunkH * 0.22, 0), at(-0.04, trunkH * 0.55, 0.04),
    at(0.08, trunkH * 0.82, -0.08), at(0.12, trunkH, -0.10)],
  [0.30, 0.22, 0.13, 0.07, 0.022].map(r => r * size)));

  const firstTier = 1.9;
  for (let tier = 0; tier < v.tiers; tier++) {
    const y = firstTier + tier * v.gap + (hash(tier, tree, 7) - 0.5) * 0.18;
    const reach = Math.max(0.55, v.reach0 - tier * v.falloff) * (0.88 + 0.24 * hash(tier, tree, 3));
    // Dense core so the crown reads as a solid mass, not separate spikes.
    lobe(0, y + 0.24, 0, reach * 0.78, 0.52);
    for (let j = 0; j < v.arms; j++) {
      const angle = twist + j * (Math.PI * 2 / v.arms) + tier * 0.5 + (hash(j, tier, tree) - 0.5) * 0.34;
      const x = Math.cos(angle), z = Math.sin(angle);
      const length = reach * (0.88 + 0.24 * hash(j, tier, tree + 1));
      const drop = v.droop * (0.8 + 0.4 * hash(j, tier, tree + 2));
      trunks.push(limb([at(0, y + 0.05, 0), at(x * length * 0.55, y - drop * 0.5, z * length * 0.55),
        at(x * length, y - drop, z * length)], [0.105, 0.055, 0.018].map(r => r * size)));
      // Three overlapping lobes down each branch fill it out into a fuller bough.
      lobe(x * length * 0.42, y + 0.12, z * length * 0.42, reach * 0.44, 0.36);
      lobe(x * length * 0.74, y - drop * 0.28, z * length * 0.74, reach * 0.38, 0.32);
      lobe(x * length * 0.99, y - drop * 0.72, z * length * 0.99, reach * 0.27, 0.26);
    }
  }
  const spire = firstTier + (v.tiers - 1) * v.gap;
  lobe(0.05, spire + 0.62, -0.05, 0.56, 0.68);
  lobe(0.09, spire + 1.10, -0.07, 0.37, 0.50);
  lobe(0.12, spire + 1.52, -0.10, 0.21, 0.32);
  drawCrown(lobes, tree * 13, crowns, true, leaf);
}

function keepOtherWood(geometry, roots) {
  const position = geometry.getAttribute('position');
  const index = geometry.getIndex();
  const indices = [];
  for (let i = 0; i < index.count; i += 3) {
    const triangle = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    const atTree = roots.some(root => triangle.every(v =>
      Math.abs(position.getX(v) - root.x) <= 0.501
      && Math.abs(position.getZ(v) - root.z) <= 0.501
      && position.getY(v) >= root.y - 0.001));
    if (!atTree) indices.push(...triangle);
  }
  geometry.setIndex(indices);
}

function restoreGround(geometry, roots) {
  const positions = Array.from(geometry.getAttribute('position').array);
  const normals = Array.from(geometry.getAttribute('normal').array);
  const indices = Array.from(geometry.getIndex().array);
  for (const { x, y, z } of roots) {
    const i = positions.length / 3;
    positions.push(x - 0.5, y, z - 0.5, x - 0.5, y, z + 0.5,
      x + 0.5, y, z + 0.5, x + 0.5, y, z - 0.5);
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
}

export function refineIslandTrees(model) {
  const wood = model.getObjectByName('world_wood');
  const leaves = model.getObjectByName('world_leaves');
  const grass = model.getObjectByName('world_grass');
  if (!wood?.geometry.index || !leaves || !grass?.geometry.index) return;
  const woodPositions = wood.geometry.getAttribute('position');
  const roots = TREE_CELLS.map(([x, z]) => {
    let minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < woodPositions.count; i++) {
      const px = woodPositions.getX(i), pz = woodPositions.getZ(i);
      if (px < x || px > x + 1 || pz < z || pz > z + 1) continue;
      const y = woodPositions.getY(i);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    return maxY - minY >= 3 ? new T.Vector3(x + 0.5, minY, z + 0.5) : null;
  });
  if (roots.some(root => !root)) return;

  const { branches, canopy } = buildBranchedTrees(roots);
  model.add(branches);
  keepOtherWood(wood.geometry, roots);
  restoreGround(grass.geometry, roots);
  leaves.geometry.dispose();
  leaves.geometry = canopy;
  leaves.material.color.setHex(0xffffff);
  leaves.material.vertexColors = true;
}

export function buildBranchedTrees(roots, { snow = false, leaf = LEAF_SIZE } = {}) {
  const trunks = [];
  const crowns = { position: [], normal: [], color: [] };
  for (const [tree, root] of roots.entries()) {
    if (snow) {
      buildFir(root, tree, trunks, crowns, leaf);
      continue;
    }
    const twist = tree * 1.43;
    const at = (dx, dy, dz) => root.clone().add(new T.Vector3(dx, dy, dz));
    const tall = tree % 2 === 1;
    const rise = [4.25, 5.75, 4.1, 5.4][tree % 4];
    const knee = at(Math.cos(twist) * 0.16, 1.68, Math.sin(twist) * 0.16);
    const fork = at(Math.cos(twist + 1) * 0.25, 3.13, Math.sin(twist + 1) * 0.25);
    const tip = at(Math.cos(twist + 1) * 0.42, rise, Math.sin(twist + 1) * 0.42);
    trunks.push(limb([at(0, -0.14, 0), at(0.035, 0.44, 0), knee, fork, tip],
      [0.43, 0.34, 0.25, 0.18, 0.046]));
    for (let i = 0; i < 4; i++) {
      const angle = twist + i * Math.PI * 0.5 + 0.2;
      const x = Math.cos(angle), z = Math.sin(angle);
      trunks.push(limb([at(x * 0.61, -0.1, z * 0.61), at(x * 0.36, 0.12, z * 0.36),
        at(x * 0.1, 0.44, z * 0.1)], [0.028, 0.11, 0.16]));
    }
    const lobes = [{ center: tip.clone().addScaledVector(UP, 0.38),
      width: tall ? 0.64 : 1.02, height: tall ? 0.98 : 1.05 }];
    if (tall) {
      lobes.push({ center: tip.clone().addScaledVector(UP, -0.62), width: 0.97, height: 0.87 });
    }
    const branchCount = tall ? 7 : 4;
    for (let i = 0; i < branchCount; i++) {
      const angle = twist + i * 1.57 + (i % 2) * 0.18;
      const x = Math.cos(angle), z = Math.sin(angle);
      const height = tall ? 2.14 + i * 0.34 : 2.01 + i * 0.25;
      const spread = tall ? 1.57 - i * 0.115 : 1.48;
      const start = at(x * 0.1, height, z * 0.1);
      const elbow = at(x * spread * 0.57, height + 0.45, z * spread * 0.57);
      const end = at(x * spread, height + (tall ? 0.88 : 1.31), z * spread);
      trunks.push(limb([start, elbow, end], [0.17 - i * 0.015, 0.1 - i * 0.006, 0.028]));
      lobes.push({ center: end.clone().addScaledVector(UP, 0.28),
        width: tall ? 0.91 - i * 0.055 : 0.86 + (i % 2) * 0.13, height: tall ? 0.69 : 0.74 });
      lobes.push({ center: end.clone().add(new T.Vector3(x * 0.32, 0.57, z * 0.30)), width: 0.58, height: 0.62 });
    }
    drawCrown(lobes, tree * 13, crowns, false, leaf);
  }
  const branches = new T.Mesh(
    mergeGeometries(trunks), new T.MeshStandardMaterial({ color: 0x876345, roughness: 0.95 }),
  );
  for (const geometry of trunks) geometry.dispose();
  branches.name = 'island-tree-trunks-and-branches';
  branches.geometry.computeBoundingBox();
  detailIslandSurface(branches.material, 'branchBark');
  const canopy = new T.BufferGeometry();
  for (const [attribute, values] of Object.entries(crowns)) {
    canopy.setAttribute(attribute, new T.Float32BufferAttribute(values, 3));
  }
  canopy.computeBoundingBox();
  return { branches, canopy };
}
