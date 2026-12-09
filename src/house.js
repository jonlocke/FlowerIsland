// Runtime-placed hut furniture (safe, and later the crafting table and bed).
// The hut shell comes from world.glb; its interior coordinates come from the
// generator's world-info.json sidecar (`hut` entry), so nothing terrain-derived
// is hardcoded here. Furniture lives outside worlds.blender/code like the cats
// and flowers, so physics raycasts never hit it.
import * as THREE from 'three';

const BODY = 0x4a4f57; // safe body, gunmetal
const FACE = 0x33373d; // recessed door panel
const TRIM = 0xc9b26a; // brass dial + handle
const LEG = 0x6b4423; // crafting table legs, dark wood
const TOP = 0xc9a066; // crafting table work surface, light planks
const BOARD = 0x8a5a34; // inlaid cutting board on the work surface

export function createHouse() {
  const group = new THREE.Group();
  group.name = 'house-furniture';
  const safePos = new THREE.Vector3(); // floor-level centre, for proximity checks
  const tablePos = new THREE.Vector3();
  let placed = false;

  const bodyMat = new THREE.MeshLambertMaterial({ color: BODY });
  const faceMat = new THREE.MeshLambertMaterial({ color: FACE });
  const trimMat = new THREE.MeshLambertMaterial({ color: TRIM });
  const legMat = new THREE.MeshLambertMaterial({ color: LEG });
  const topMat = new THREE.MeshLambertMaterial({ color: TOP });
  const boardMat = new THREE.MeshLambertMaterial({ color: BOARD });

  function box(w, h, d, mat, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    return m;
  }

  /** Place the furniture inside the hut. `hut` = world-info.json hut entry. */
  function place(hut) {
    if (!hut || placed) return;
    placed = true;
    const fy = hut.floorY; // walkable interior surface
    // Back-right corner of the interior, against the +z wall: interior columns
    // are x0+1..x0+w-2 and rows z0+1..z0+d-2, so the last cell centres here.
    const cx = hut.x0 + hut.w - 1.5;
    const cz = hut.z0 + hut.d - 1.5;
    safePos.set(cx, fy, cz);
    const h = 0.85;
    box(0.9, h, 0.75, bodyMat, cx, fy + h / 2, cz);
    box(0.94, 0.06, 0.79, trimMat, cx, fy + h + 0.03, cz); // top trim
    const faceZ = cz - 0.375 - 0.03; // door faces the interior (-z)
    box(0.7, 0.62, 0.06, faceMat, cx, fy + h / 2, faceZ);
    box(0.16, 0.16, 0.06, trimMat, cx, fy + h / 2 + 0.1, faceZ - 0.05); // dial
    box(0.06, 0.22, 0.06, trimMat, cx + 0.24, fy + h / 2, faceZ - 0.04); // handle

    // Crafting table: front-left interior cell, in from the -z door wall so
    // it is the first thing seen on entering but never blocks the doorway.
    const tx = hut.x0 + 1.5;
    const tz = hut.z0 + 1.5;
    tablePos.set(tx, fy, tz);
    const th = 0.78; // work surface height
    box(0.95, 0.12, 0.8, topMat, tx, fy + th, tz);
    const lw = 0.1;
    for (const [ox, oz] of [[-0.4, -0.32], [0.4, -0.32], [-0.4, 0.32], [0.4, 0.32]]) {
      box(lw, th - 0.06, lw, legMat, tx + ox, fy + (th - 0.06) / 2, tz + oz);
    }
    box(0.55, 0.05, 0.45, boardMat, tx, fy + th + 0.085, tz); // cutting board
  }

  function nearSafe(player, range = 2.0) {
    return placed && Math.hypot(player.x - safePos.x, player.z - safePos.z) < range;
  }

  function nearTable(player, range = 2.0) {
    return placed && Math.hypot(player.x - tablePos.x, player.z - tablePos.z) < range;
  }

  return { group, place, nearSafe, safePos, nearTable, tablePos };
}