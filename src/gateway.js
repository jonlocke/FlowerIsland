// Gateway monolith (To do 10): a pair of black stones, one per world, that
// carry the cat between the Blender-export island and the code-generated
// chunk. The shopkeeper raises them once the rod is owned and 1000 lifetime
// credits are earned; walking into a stone steps through to the other world's
// stone. The "tt" combo raises or travels in dev mode (see main.js).

import * as THREE from 'three';

export const GATEWAY_CREDITS = 1000;

/**
 * One black monolith with a faint violet seam. Group origin sits on the
 * ground; userData.pulse(t) animates the seam glow (call each frame while
 * the stone is visible).
 */
export function createGatewayStone() {
  const group = new THREE.Group();
  const stone = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 4.2, 0.6),
    new THREE.MeshLambertMaterial({ color: 0x0c0c12 }),
  );
  stone.name = 'gateway-stone'; // ground probes only count terrain (world_*/chunk_*)
  stone.position.y = 2.1;
  stone.castShadow = true;
  stone.receiveShadow = true;
  const seamMat = new THREE.MeshLambertMaterial({
    color: 0x0c0c12, emissive: 0x6a3fd0, emissiveIntensity: 0.4,
  });
  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.36, 3.3, 0.64), seamMat);
  seam.name = 'gateway-seam';
  seam.position.y = 2.0;
  group.add(stone, seam);
  group.userData.pulse = (t) => {
    seamMat.emissiveIntensity = 0.45 + 0.3 * Math.sin(t * 2.2);
  };
  return group;
}