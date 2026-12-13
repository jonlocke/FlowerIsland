// Builds the starter voxel island and writes public/models/world.glb.
// This is the no-Blender fallback: it creates the same kind of scene that
// blender/make_world.py builds inside Blender (32x32 heightmap island, grass /
// dirt / stone layers, sand beach, water, blocky trees, a little hut), with the
// cubes merged into one mesh per material.
//
// Run:  npm run world
//
// Output is Y-up (glTF convention), 1 voxel = 1 unit. The island spans
// x = 0..32, z = 0..32; the sea extends 10 blocks beyond it at y = 2.

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SIZE = 32;
const SEA_MARGIN = 10;
const SEA_TOP = 2; // water fills y = 0..2, its surface is y = 2
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../public/models/world.glb');

// sRGB hex colours, one material per block type. Flat shaded (no textures).
const MATERIALS = {
  grass: 0x5fa83a,
  dirt:  0x8a5a34,
  stone: 0x8c8c8c,
  sand:  0xdccb8c,
  water: 0x2f6fb5,
  wood:  0x6b4423,
  leaves: 0x2f7d2a,
  planks: 0xc9a066,
  roof:  0x9e3b2e,
};

// ---------------------------------------------------------------- voxel grid
const voxels = new Map(); // "x,y,z" -> material name
const key = (x, y, z) => `${x},${y},${z}`;
const set = (x, y, z, m) => voxels.set(key(x, y, z), m);
const get = (x, y, z) => voxels.get(key(x, y, z));

// Simple deterministic value noise (same numbers every run).
function hash(ix, iz) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return (a + (b - a) * sx) * (1 - sz) + (c + (d - c) * sx) * sz;
}

// Terrain: top solid y for each (x,z) column, or null for sea.
const top = [];
for (let x = 0; x < SIZE; x++) {
  top[x] = [];
  for (let z = 0; z < SIZE; z++) {
    const dx = x + 0.5 - SIZE / 2, dz = z + 0.5 - SIZE / 2;
    const d = Math.hypot(dx, dz) / (SIZE / 2);           // 0 centre .. 1 edge
    const island = 1 - d * d * 1.15;                      // dome
    const n = noise(x / 6, z / 6) * 0.6 + noise(x / 2.5, z / 2.5) * 0.25;
    const h = Math.floor(island * 6 + n * 2.2 - 0.6);
    top[x][z] = h >= SEA_TOP ? h : null;
  }
}

// Flatten a patch for the hut so it sits level.
const HUT = { x0: 18, z0: 12, w: 5, d: 6 }; // footprint incl. walls, x..x+w-1
let hutFloor = 0;
for (let x = HUT.x0; x < HUT.x0 + HUT.w; x++)
  for (let z = HUT.z0; z < HUT.z0 + HUT.d; z++) hutFloor = Math.max(hutFloor, top[x][z] ?? SEA_TOP);
for (let x = HUT.x0; x < HUT.x0 + HUT.w; x++)
  for (let z = HUT.z0; z < HUT.z0 + HUT.d; z++) top[x][z] = hutFloor;

const isLand = (x, z) => x >= 0 && z >= 0 && x < SIZE && z < SIZE && top[x][z] !== null;
const nearSea = (x, z) =>
  !isLand(x - 1, z) || !isLand(x + 1, z) || !isLand(x, z - 1) || !isLand(x, z + 1);

// Find a shoreline for the market stall + jetty: scan outward from the island
// centre, then slide along the coast until the stall footprint (3 wide x 2
// deep, inland) fits on land with jetty room over the water. Deterministic.
const TREE_COLS = [[8, 9], [11, 22], [24, 22], [6, 17]];
const JETTY_LEN = 6;
function findShore() {
  const c = SIZE / 2 - 0.5;
  for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    const tx = -dz, tz = dx; // tangent direction along the coast
    for (let step = 0; step < SIZE; step++) {
      const sx = Math.round(c + dx * step), sz = Math.round(c + dz * step);
      if (!isLand(sx, sz) || isLand(sx + dx, sz + dz)) continue; // need land->sea
      for (const off of [0, 2, -2, 4, -4, 6, -6]) {
        const bx = sx + tx * off, bz = sz + tz * off;
        if (!isLand(bx, bz)) continue;
        // Stall footprint: front row j=1 (sea side), back row j=2, k=-1..1.
        let fits = true, f = 0;
        for (let j = 1; j <= 2 && fits; j++)
          for (let k = -1; k <= 1; k++) {
            const x = bx - dx * j + tx * k, z = bz - dz * j + tz * k;
            if (!isLand(x, z)) { fits = false; break; }
            if (x >= HUT.x0 - 1 && x <= HUT.x0 + HUT.w && z >= HUT.z0 - 1 && z <= HUT.z0 + HUT.d) { fits = false; break; }
            if (TREE_COLS.some(([tx2, tz2]) => Math.abs(x - tx2) <= 2 && Math.abs(z - tz2) <= 2)) { fits = false; break; }
            f = Math.max(f, top[x][z]);
          }
        if (!fits) continue;
        // Jetty must reach the water from (bx, bz) with a few planks.
        let len = 0;
        for (let i = 1; i <= JETTY_LEN; i++) {
          const x = bx + dx * i, z = bz + dz * i;
          if (!(x >= 0 && z >= 0 && x < SIZE && z < SIZE && top[x][z] === null)) break;
          len = i;
        }
        if (len < 4) continue;
        // Flatten the stall footprint so it sits level (like the hut).
        for (let j = 1; j <= 2; j++)
          for (let k = -1; k <= 1; k++) {
            const x = bx - dx * j + tx * k, z = bz - dz * j + tz * k;
            top[x][z] = f;
          }
        return { sx: bx, sz: bz, dx, dz, f, len };
      }
    }
  }
  return null;
}
const shore = findShore();

// Fill terrain columns + sea.
for (let x = -SEA_MARGIN; x < SIZE + SEA_MARGIN; x++) {
  for (let z = -SEA_MARGIN; z < SIZE + SEA_MARGIN; z++) {
    const t = top[x]?.[z] ?? null;
    if (t === null) {
      for (let y = 0; y < SEA_TOP; y++) set(x, y, z, 'water');
      set(x, -1, z, 'sand'); // sea bed
      continue;
    }
    const beach = nearSea(x, z) || t <= SEA_TOP;
    for (let y = -1; y <= t; y++) {
      let m;
      if (y === t) m = beach ? 'sand' : 'grass';
      else if (y >= t - 2) m = beach ? 'sand' : 'dirt';
      else m = 'stone';
      set(x, y, z, m);
    }
  }
}

// ---------------------------------------------------------------- trees
function tree(x, z) {
  const base = top[x][z];
  if (base === null) return;
  const trunkH = 4;
  for (let i = 1; i <= trunkH; i++) set(x, base + i, z, 'wood');
  const cy = base + trunkH; // canopy centre height
  for (let dx = -2; dx <= 2; dx++)
    for (let dz = -2; dz <= 2; dz++)
      for (let dy = 0; dy <= 2; dy++) {
        const r = Math.abs(dx) + Math.abs(dz) + dy;
        if (r > 3) continue;
        if (dx === 0 && dz === 0 && dy === 0) continue;
        const yy = cy + dy;
        if (get(x + dx, yy, z + dz) === 'wood') continue;
        set(x + dx, yy, z + dz, 'leaves');
      }
  set(x, cy + 1, z, 'leaves');
}
for (const [x, z] of [[8, 9], [11, 22], [24, 22], [6, 17]]) tree(x, z);

// ---------------------------------------------------------------- hut
{
  const { x0, z0, w, d } = HUT;
  const y0 = hutFloor + 1;           // floor blocks sit on the ground
  const wallH = 3;
  for (let x = x0; x < x0 + w; x++)
    for (let z = z0; z < z0 + d; z++) {
      set(x, y0, z, 'planks');       // floor
      const edge = x === x0 || x === x0 + w - 1 || z === z0 || z === z0 + d - 1;
      if (!edge) continue;
      for (let y = y0 + 1; y <= y0 + wallH; y++) set(x, y, z, 'planks');
    }
  // door on the -z side, middle
  const doorX = x0 + Math.floor(w / 2);
  voxels.delete(key(doorX, y0 + 1, z0));
  voxels.delete(key(doorX, y0 + 2, z0));
  // To do 11: windows so the hut light shows through at night - one each on
  // the -x and +x walls (middle), one on the back +z wall, and one either
  // side of the door on the front -z wall. Middle of the wall height.
  const winY = y0 + 2;
  const winZ = z0 + Math.floor(d / 2);
  for (const [wx, wz] of [
    [x0, winZ], [x0 + w - 1, winZ], [doorX, z0 + d - 1],
    [doorX - 1, z0], [doorX + 1, z0],
  ]) voxels.delete(key(wx, winY, wz));
  // List 4 item 8: front steps - a 2-wide plank landing at floor height,
  // then one step down, then the natural ground takes over. Each row never
  // rises more than one block over the row in front of it, so the step-up
  // walk (STEP_HEIGHT) climbs it without jumping.
  const topSurface = hutFloor + 2;
  for (let i = 0; i <= 4; i++) {
    const z = z0 - 1 - i;
    const ground = (top[doorX][z] ?? SEA_TOP) + 1;
    const surface = Math.max(ground, topSurface - Math.max(0, i - 1));
    for (const x of [doorX - 1, doorX]) {
      const tg = top[x][z] ?? SEA_TOP;
      for (let y = tg + 1; y < surface; y++) set(x, y, z, 'planks');
    }
  }
  // stepped roof
  const roofBase = y0 + wallH + 1;
  for (let step = 0; step < 3; step++) {
    for (let x = x0 - 1 + step; x <= x0 + w - step; x++)
      for (let z = z0 - 1 + step; z <= z0 + d - step; z++) set(x, roofBase + step, z, 'roof');
  }
}

// ---------------------------------------------------------------- jetty + stall
{
  if (!shore) {
    console.warn('no shoreline found - stall/jetty skipped');
  } else {
    const { sx, sz, dx, dz, f, len } = shore;
    const tx = -dz, tz = dx;
    // Jetty: plank deck at y = SEA_TOP (walk surface y = 3, just above the
    // water surface) on wood posts standing in the water.
    for (let i = 1; i <= len; i++) {
      const x = sx + dx * i, z = sz + dz * i;
      set(x, SEA_TOP, z, 'planks');
      if (i % 2 === 1 || i === len) { set(x, 0, z, 'wood'); set(x, 1, z, 'wood'); }
    }
    // Stall: counter row first (sea-facing), then corner posts over it, then
    // a striped roof (alternating roof/planks) with a seaward overhang.
    const y0 = f + 1; // first block above the flattened ground
    for (const k of [-1, 0, 1]) set(sx - dx + tx * k, y0, sz - dz + tz * k, 'planks');
    for (const j of [1, 2]) for (const k of [-1, 1]) {
      const x = sx - dx * j + tx * k, z = sz - dz * j + tz * k;
      for (let y = y0; y <= y0 + 2; y++) set(x, y, z, 'wood');
    }
    for (let j = 0; j <= 2; j++)
      for (let k = -1; k <= 1; k++) {
        const x = sx - dx * j + tx * k, z = sz - dz * j + tz * k;
        set(x, y0 + 3, z, (j + k) % 2 === 0 ? 'roof' : 'planks');
      }
  }
}

// ---------------------------------------------------------------- meshing
// Faces: [normal, 4 corner offsets CCW seen from outside]
const FACES = [
  { n: [1, 0, 0],  d: [1, 0, 0],  c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { n: [-1, 0, 0], d: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { n: [0, 1, 0],  d: [0, 1, 0],  c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { n: [0, -1, 0], d: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [0, 0, 1],  d: [0, 0, 1],  c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { n: [0, 0, -1], d: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
];

const buffers = {}; // material -> {pos:[], nrm:[], idx:[]}
for (const m of Object.keys(MATERIALS)) buffers[m] = { pos: [], nrm: [], idx: [] };

let faceCount = 0;
for (const [k, m] of voxels) {
  const [x, y, z] = k.split(',').map(Number);
  for (const f of FACES) {
    const nb = get(x + f.d[0], y + f.d[1], z + f.d[2]);
    // hidden if covered by a solid neighbour; water only hides water
    if (nb !== undefined && !(m !== 'water' && nb === 'water')) continue;
    const b = buffers[m];
    const base = b.pos.length / 3;
    for (const c of f.c) {
      b.pos.push(x + c[0], y + c[1], z + c[2]);
      b.nrm.push(...f.n);
    }
    b.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    faceCount++;
  }
}

// ---------------------------------------------------------------- GLB writer
function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
function hexToLinear(hex) {
  return [16, 8, 0].map((s) => srgbToLinear(((hex >> s) & 255) / 255));
}

const bin = [];
let binLength = 0;
const bufferViews = [];
const accessors = [];
function addView(typedArray, target) {
  const bytes = Buffer.from(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength);
  const pad = (4 - (binLength % 4)) % 4;
  if (pad) { bin.push(Buffer.alloc(pad)); binLength += pad; }
  bufferViews.push({ buffer: 0, byteOffset: binLength, byteLength: bytes.length, target });
  bin.push(bytes); binLength += bytes.length;
  return bufferViews.length - 1;
}

const meshes = [], nodes = [];
const materialList = [], materialIndex = {};
for (const [name, hex] of Object.entries(MATERIALS)) {
  const b = buffers[name];
  if (b.idx.length === 0) continue;
  const pos = new Float32Array(b.pos), nrm = new Float32Array(b.nrm);
  const idx = pos.length / 3 > 65535 ? new Uint32Array(b.idx) : new Uint16Array(b.idx);
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i += 3)
    for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], pos[i + a]); max[a] = Math.max(max[a], pos[i + a]); }
  const pv = addView(pos, 34962), nv = addView(nrm, 34962), iv = addView(idx, 34963);
  accessors.push({ bufferView: pv, componentType: 5126, count: pos.length / 3, type: 'VEC3', min, max });
  accessors.push({ bufferView: nv, componentType: 5126, count: nrm.length / 3, type: 'VEC3' });
  accessors.push({ bufferView: iv, componentType: idx instanceof Uint32Array ? 5125 : 5123, count: idx.length, type: 'SCALAR' });
  const a = accessors.length;
  const [r, g, bl] = hexToLinear(hex);
  const isWater = name === 'water';
  materialIndex[name] = materialList.length;
  materialList.push({
    name,
    pbrMetallicRoughness: {
      baseColorFactor: [r, g, bl, isWater ? 0.8 : 1],
      metallicFactor: 0,
      roughnessFactor: isWater ? 0.3 : 1,
    },
    ...(isWater ? { alphaMode: 'BLEND' } : {}),
  });
  meshes.push({ name: `world_${name}`, primitives: [{ attributes: { POSITION: a - 3, NORMAL: a - 2 }, indices: a - 1, material: materialIndex[name] }] });
  nodes.push({ name: `world_${name}`, mesh: meshes.length - 1 });
}

const binBuf = Buffer.concat(bin);
const gltf = {
  asset: { version: '2.0', generator: 'voxel-starter scripts/make_world.mjs' },
  scene: 0,
  scenes: [{ name: 'VoxelWorld', nodes: nodes.map((_, i) => i) }],
  nodes, meshes, materials: materialList, accessors, bufferViews,
  buffers: [{ byteLength: binBuf.length }],
};
let json = Buffer.from(JSON.stringify(gltf), 'utf8');
const jpad = (4 - (json.length % 4)) % 4;
if (jpad) json = Buffer.concat([json, Buffer.alloc(jpad, 0x20)]);
const bpad = (4 - (binBuf.length % 4)) % 4;
const binPadded = bpad ? Buffer.concat([binBuf, Buffer.alloc(bpad)]) : binBuf;

const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4);
header.writeUInt32LE(12 + 8 + json.length + 8 + binPadded.length, 8);
const jh = Buffer.alloc(8); jh.writeUInt32LE(json.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
const bh = Buffer.alloc(8); bh.writeUInt32LE(binPadded.length, 0); bh.writeUInt32LE(0x004e4942, 4);

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, Buffer.concat([header, jh, json, bh, binPadded]));

// Sidecar so the runtime (src/main.js) knows where the stall/jetty are without
// hardcoding generator output.
const worldInfo = {
  // hut interior so runtime furniture (safe/crafting table/bed) can be placed
  // without hardcoding terrain-derived values; floorY = walkable interior surface
  hut: { x0: HUT.x0, z0: HUT.z0, w: HUT.w, d: HUT.d, floorY: hutFloor + 2 },
};
if (shore) {
  worldInfo.stall = { x: shore.sx - shore.dx * 1.5, y: shore.f, z: shore.sz - shore.dz * 1.5 };
  worldInfo.jetty = { x: shore.sx + shore.dx * shore.len, y: SEA_TOP + 1, z: shore.sz + shore.dz * shore.len };
} else {
  worldInfo.stall = null;
  worldInfo.jetty = null;
}
writeFileSync(resolve(dirname(OUT), 'world-info.json'), JSON.stringify(worldInfo, null, 2) + '\n');

const landCols = top.flat().filter((t) => t !== null).length;
console.log(`voxels: ${voxels.size}, exposed faces: ${faceCount}, meshes: ${meshes.length}, land columns: ${landCols}, hut floor y=${hutFloor}`);
if (shore) console.log(`shore: (${shore.sx},${shore.sz}) dir +${shore.dx},${shore.dz} stall floor y=${shore.f} jetty len=${shore.len}`);
console.log(`wrote ${OUT} (${12 + 8 + json.length + 8 + binPadded.length} bytes)`);
