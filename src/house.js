// Runtime-placed hut furniture (safe, crafting table, bed, food + water bowls).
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
const FRAME = 0x8a5a34; // bed frame, mid wood
const MATTRESS = 0xd8d2c2; // bed mattress, undyed linen
const BLANKET = 0x4f74c9; // bed blanket, clan blue
const PILLOW = 0xf2efe4; // bed pillow
const BOWL = 0xb8b0a2; // food / water bowl, glazed ceramic
const FISH = 0xe07856; // the fish dinner
const WATER = 0x5aa7d8; // water in the bowl

export function createHouse() {
  const group = new THREE.Group();
  group.name = 'house-furniture';
  const safePos = new THREE.Vector3(); // floor-level centre, for proximity checks
  const tablePos = new THREE.Vector3();
  const bedPos = new THREE.Vector3();
  const foodPos = new THREE.Vector3();
  const waterPos = new THREE.Vector3();
  let placed = false;

  const bodyMat = new THREE.MeshLambertMaterial({ color: BODY });
  const faceMat = new THREE.MeshLambertMaterial({ color: FACE });
  const trimMat = new THREE.MeshLambertMaterial({ color: TRIM });
  const legMat = new THREE.MeshLambertMaterial({ color: LEG });
  const topMat = new THREE.MeshLambertMaterial({ color: TOP });
  const boardMat = new THREE.MeshLambertMaterial({ color: BOARD });
  const frameMat = new THREE.MeshLambertMaterial({ color: FRAME });
  const mattressMat = new THREE.MeshLambertMaterial({ color: MATTRESS });
  const blanketMat = new THREE.MeshLambertMaterial({ color: BLANKET });
  const pillowMat = new THREE.MeshLambertMaterial({ color: PILLOW });
  const bowlMat = new THREE.MeshLambertMaterial({ color: BOWL });
  const fishMat = new THREE.MeshLambertMaterial({ color: FISH });
  const waterMat = new THREE.MeshLambertMaterial({ color: WATER });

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

    // Bed: back-left interior cell, head against the +z wall. One cell wide,
    // two long (rows z0+3..z0+4), so it clears the table (row z0+1), the
    // doorway column and the safe in the opposite corner.
    const bx = hut.x0 + 1.5;
    const bz = hut.z0 + hut.d - 2.0; // centre of a 2-long bed against +z wall
    bedPos.set(bx, fy, bz);
    box(0.96, 0.24, 1.96, frameMat, bx, fy + 0.12, bz); // frame
    box(0.96, 0.55, 0.08, frameMat, bx, fy + 0.35, bz + 0.96); // headboard
    box(0.88, 0.16, 1.84, mattressMat, bx, fy + 0.3, bz); // mattress
    box(0.92, 0.1, 1.1, blanketMat, bx, fy + 0.4, bz - 0.45); // blanket, foot half
    box(0.62, 0.12, 0.4, pillowMat, bx, fy + 0.42, bz + 0.3); // pillow at the head

    // Feeding corner: food and water bowls in the +x column by the door, so
    // eat / drink are one step inside the hut and never block the doorway.
    const fx = hut.x0 + hut.w - 1.5;
    const fz = hut.z0 + 1.5;
    foodPos.set(fx, fy, fz);
    box(0.46, 0.06, 0.46, bowlMat, fx, fy + 0.03, fz); // plate
    box(0.28, 0.08, 0.13, fishMat, fx - 0.02, fy + 0.09, fz); // fish body
    box(0.09, 0.06, 0.1, fishMat, fx + 0.16, fy + 0.09, fz); // tail fin
    const wz = hut.z0 + 2.5;
    waterPos.set(fx, fy, wz);
    box(0.5, 0.12, 0.5, bowlMat, fx, fy + 0.06, wz); // bowl
    box(0.4, 0.04, 0.4, waterMat, fx, fy + 0.12, wz); // water surface
  }

  return { group, place, safePos, tablePos, bedPos, foodPos, waterPos,
    get placed() { return placed; } };
}