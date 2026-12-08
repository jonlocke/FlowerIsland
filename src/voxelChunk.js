// Code-generated voxel chunk ("code voxels").
//
// Unlike public/models/world.glb (a fixed mesh exported from Blender), this
// world lives in a 3D array in JavaScript. Change a value in the array and call
// rebuild() and the mesh updates, so this is the approach to use for a world
// you can dig, build in or generate procedurally (Minecraft-style).
//
// All the cubes are drawn with ONE InstancedMesh (one GPU draw call), and faces
// are only added where a cube touches air, so hidden inside faces cost nothing.
//
// Toggle between this chunk and the Blender world with the C key (see main.js).

import * as THREE from 'three';

export const AIR = 0;
export const BLOCKS = {
  1: { name: 'grass', color: 0x5fa83a },
  2: { name: 'dirt', color: 0x8a5a34 },
  3: { name: 'stone', color: 0x8c8c8c },
  4: { name: 'sand', color: 0xdccb8c },
  5: { name: 'wood', color: 0x6b4423 },
  6: { name: 'leaves', color: 0x2f7d2a },
};

const FACES = [
  { d: [1, 0, 0], n: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { d: [-1, 0, 0], n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { d: [0, 1, 0], n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { d: [0, -1, 0], n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { d: [0, 0, 1], n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { d: [0, 0, -1], n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
];

export class VoxelChunk {
  constructor(sx = 32, sy = 16, sz = 32) {
    this.sx = sx; this.sy = sy; this.sz = sz;
    this.data = new Uint8Array(sx * sy * sz); // index = x + sx * (z + sz * y)
    this.mesh = null;
  }

  index(x, y, z) { return x + this.sx * (z + this.sz * y); }
  inside(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.sx && y < this.sy && z < this.sz; }
  get(x, y, z) { return this.inside(x, y, z) ? this.data[this.index(x, y, z)] : AIR; }
  set(x, y, z, v) { if (this.inside(x, y, z)) this.data[this.index(x, y, z)] = v; }

  /** Fill the chunk with rolling hills, a stone core and a few trees. */
  generate() {
    const heights = [];
    for (let x = 0; x < this.sx; x++) {
      heights[x] = [];
      for (let z = 0; z < this.sz; z++) {
        const h = 3 + Math.round(
          2.0 * Math.sin(x * 0.25) * Math.cos(z * 0.2) +
          1.2 * Math.sin((x + z) * 0.35) + 1.5);
        heights[x][z] = Math.max(1, Math.min(this.sy - 5, h));
        for (let y = 0; y <= heights[x][z]; y++) {
          const top = y === heights[x][z];
          this.set(x, y, z, top ? (heights[x][z] <= 2 ? 4 : 1) : y > heights[x][z] - 3 ? 2 : 3);
        }
      }
    }
    for (const [tx, tz] of [[6, 6], [24, 9], [23, 22]]) {
      const base = this.groundTop(tx, tz);
      for (let i = 1; i <= 4; i++) this.set(tx, base + 1 + i, tz, 5);
      for (let dx = -2; dx <= 2; dx++)
        for (let dz = -2; dz <= 2; dz++)
          for (let dy = 0; dy <= 2; dy++) {
            if (Math.abs(dx) + Math.abs(dz) + dy > 3) continue;
            if (this.get(tx + dx, base + 5 + dy, tz + dz) === AIR) this.set(tx + dx, base + 5 + dy, tz + dz, 6);
          }
    }
    return this;
  }

  /** Highest solid, non-leaf block in a column (the ground you stand on). */
  groundTop(x, z) {
    for (let y = this.sy - 1; y >= 0; y--) {
      const v = this.get(x, y, z);
      if (v !== AIR && v !== 6) return y;
    }
    return -1;
  }

  /** Example edit: dig a 3x3 hole. Call rebuild() afterwards to see it. */
  digHole(cx, cz, radius = 1, depth = 3) {
    for (let x = cx - radius; x <= cx + radius; x++)
      for (let z = cz - radius; z <= cz + radius; z++) {
        let topY = this.sy - 1;
        while (topY >= 0 && this.get(x, topY, z) === AIR) topY--;
        for (let y = topY; y > topY - depth; y--) this.set(x, y, z, AIR);
      }
  }

  /** (Re)build the InstancedMesh from the 3D array. */
  rebuild() {
    if (this.mesh) {
      this.mesh.traverse((o) => {
        if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); o.dispose(); }
      });
      this.mesh.removeFromParent();
    }
    // Count exposed faces per block type to size the instance buffers.
    const facesByType = {};
    for (let y = 0; y < this.sy; y++)
      for (let z = 0; z < this.sz; z++)
        for (let x = 0; x < this.sx; x++) {
          const v = this.get(x, y, z);
          if (v === AIR) continue;
          for (const f of FACES) {
            if (this.get(x + f.d[0], y + f.d[1], z + f.d[2]) !== AIR) continue;
            (facesByType[v] ||= []).push([x, y, z, f]);
          }
        }

    const group = new THREE.Group();
    group.name = 'code-chunk';
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3(1, 1, 1);
    const up = new THREE.Vector3(0, 0, 1);
    for (const [type, faces] of Object.entries(facesByType)) {
      // Each instance is a single 1x1 quad (a cube face), rotated to face outwards.
      const geo = new THREE.PlaneGeometry(1, 1);
      const mat = new THREE.MeshLambertMaterial({ color: BLOCKS[type].color });
      const inst = new THREE.InstancedMesh(geo, mat, faces.length);
      inst.castShadow = true;
      inst.receiveShadow = true;
      faces.forEach(([x, y, z, f], i) => {
        const n = new THREE.Vector3(...f.n);
        q.setFromUnitVectors(up, n);
        const p = new THREE.Vector3(x + 0.5 + n.x * 0.5, y + 0.5 + n.y * 0.5, z + 0.5 + n.z * 0.5);
        m.compose(p, q, s);
        inst.setMatrixAt(i, m);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.name = `chunk_${BLOCKS[type].name}`;
      group.add(inst);
    }
    this.mesh = group;
    return group;
  }
}
