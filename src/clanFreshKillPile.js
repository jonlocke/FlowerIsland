import * as THREE from 'three';
import { townSign } from './buildingKit.js';

const SLOTS = 12;

export function createFreshKillPile(prey) {
  const group = new THREE.Group();
  group.name = 'Camp fresh-kill pile';
  const geometry = new THREE.BoxGeometry();
  const bedding = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: 0x786845 }));
  bedding.scale.set(1.28, 0.07, 0.94);
  group.add(bedding);
  const sign = townSign('Fresh-kill pile', 1.45, 0.7);
  sign.position.set(0, 0.75, -0.6);
  group.add(sign);

  const species = Object.entries(prey);
  const partsPerPrey = Math.max(...species.map(([, animal]) => animal.model.length));
  const pieces = new THREE.InstancedMesh(geometry, new THREE.MeshLambertMaterial(), SLOTS * partsPerPrey);
  pieces.frustumCulled = false;
  pieces.count = 0;
  group.add(pieces);
  group.traverse(object => {
    object.raycast = () => {};
    object.castShadow = false;
  });

  const placement = new THREE.Object3D();
  const tint = new THREE.Color();
  let previous = '';

  return {
    group,
    update(food) {
      const counts = species.map(([id]) => food[id] ?? 0);
      const key = counts.join(',');
      if (key === previous) return;
      previous = key;

      let slot = 0;
      let part = 0;
      for (const [index, [, animal]] of species.entries()) {
        for (let i = 0; i < counts[index] && slot < SLOTS; i++, slot++) {
          const tier = slot < 8 ? 0 : 1;
          const row = (slot % 8) >> 2;
          const angle = slot * 1.9;
          const x = tier ? (slot % 4 - 1.5) * 0.22 : (slot % 4 - 1.5) * 0.28;
          const z = tier ? 0 : (row - 0.5) * 0.43;
          for (const [color, dx, dy, dz, sx, sy, sz] of animal.model) {
            placement.position.set(
              x + dx * Math.cos(angle) + dz * Math.sin(angle),
              0.14 + tier * 0.23 + dy,
              z - dx * Math.sin(angle) + dz * Math.cos(angle),
            );
            placement.rotation.y = angle;
            placement.scale.set(sx, sy, sz);
            placement.updateMatrix();
            pieces.setMatrixAt(part, placement.matrix);
            pieces.setColorAt(part++, tint.setHex(color));
          }
        }
      }
      const total = counts.reduce((sum, count) => sum + count, 0);
      pieces.scale.y = 1 + Math.log2(Math.max(1, total / SLOTS)) * 0.12;
      pieces.count = part;
      pieces.instanceMatrix.needsUpdate = true;
      if (pieces.instanceColor) pieces.instanceColor.needsUpdate = true;
    },
  };
}
