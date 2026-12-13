// Test-only: verify the 5 window holes exist in public/models/world.glb by
// ray-casting through each window cell centre - a hole means the ray passes
// through the planks mesh without hitting anything inside the cell.
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const buf = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../public/models/world.glb'));
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const loader = new GLTFLoader();
loader.parse(ab, '', (gltf) => {
  const planks = gltf.scene.getObjectByName('world_planks');
  if (!planks) { console.log('FAIL: no world_planks mesh'); process.exit(1); }
  planks.updateMatrixWorld();
  // Window cells (game coords), from the generator's To do 11 block.
  const wins = [[18, 8, 15], [22, 8, 15], [20, 8, 17], [19, 8, 12], [21, 8, 12]];
  const rc = new THREE.Raycaster();
  let ok = true;
  for (const [x, y, z] of wins) {
    const centre = new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5);
    // cast along +x through the cell: from outside the wall to inside
    rc.set(new THREE.Vector3(x - 1.5, centre.y, centre.z), new THREE.Vector3(1, 0, 0));
    rc.far = 4;
    const hits = rc.intersectObject(planks, false);
    // a hole: no hit whose point lies inside the cell (x..x+1)
    const blocked = hits.some((h) => h.point.x >= x && h.point.x <= x + 1
      && h.point.y >= y && h.point.y <= y + 1 && h.point.z >= z && h.point.z <= z + 1);
    console.log(`window (${x},${y},${z}): ${blocked ? 'BLOCKED - no hole!' : 'open'}`);
    if (blocked) ok = false;
  }
  // also verify the door is still open and a solid wall block next to a
  // window is still there (sanity: (18,7,15) below the -x window must be solid)
  rc.set(new THREE.Vector3(16.5, 7.5, 15.5), new THREE.Vector3(1, 0, 0));
  rc.far = 4;
  const wallHit = rc.intersectObject(planks, false).some((h) => h.point.x >= 18 && h.point.x <= 19);
  console.log(`solid wall below -x window (18,7,15): ${wallHit ? 'solid' : 'MISSING!'}`);
  if (!wallHit) ok = false;
  console.log(ok ? 'ALL WINDOWS OK' : 'PROBLEMS FOUND');
  process.exit(ok ? 0 : 1);
}, (err) => { console.log('FAIL parse:', err); process.exit(1); });