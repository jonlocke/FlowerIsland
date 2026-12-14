import * as THREE from 'three';
import { makeBox, townSign } from './flowerTown.js';

export function createClanNursery() {
  const group = new THREE.Group();
  group.name = "Sandstorm's nursery";
  group.position.set(12.15, 4, 11.45);
  const x = group.position.x;
  const z = group.position.z;
  const wood = 0x71523d;
  const bark = 0x5d4939;
  const honey = 0xa37c54;
  const roof = 0x4e6650;
  const wool = 0xd99872;
  const blanket = 0x9d6570;
  const box = (...shape) => makeBox(group, ...shape);

  const floor = box(0, 0.02, 0, 3.2, 0.18, 2.53, honey);
  floor.name = 'Nursery floor';
  const footing = box(0, -0.36, 0, 3.12, 0.62, 2.45, 0x96816b);
  const approach = box(0, -0.12, 1.85, 1.35, 0.2, 0.55, 0x9b866e);
  for (const side of [-1, 1]) {
    box(side * 1.43, 0.86, 0.07, 0.16, 1.6, 2.53, wood);
    box(side * 1.43, 0.91, 1.27, 0.21, 1.82, 0.22, bark);
    box(side * 1.43, 0.91, -1.26, 0.21, 1.82, 0.22, bark);
    for (let i = 0; i < 4; i++) box(side * 1.51, 0.22 + i * 0.38, 0, 0.10, 0.06, 2.7, bark);
    const panel = box(side * 0.85, 2.08, 0, 1.91, 0.18, 2.94, roof);
    panel.rotation.z = side * -0.34;
    for (let i = 0; i < 4; i++) {
      const dx = side * (0.26 + i * 0.40);
      box(dx, 2.46 - Math.abs(dx) * 0.352, 0, 0.085, 0.08, 2.94, bark).rotation.z = side * -0.34;
    }
    box(side * 0.89, 1.54, 1.39, 0.84, 0.26, 0.10, wood);
    box(side * 1.25, 0.19, 1.52, 0.38, 0.28, 0.42, 0x978066);
    for (let i = 0; i < 3; i++) box(side * 1.25 + (i - 1) * 0.09, 0.45 + i % 2 * 0.095, 1.53, 0.06, 0.26, 0.06, 0x577446)
      .rotation.z = (i - 1) * 0.27;
  }
  box(0, 0.86, -1.23, 2.84, 1.57, 0.15, wood);
  box(0, 1.82, 1.38, 2.99, 0.17, 0.17, bark);
  box(0, 2.40, 0, 0.19, 0.14, 3.05, bark);
  box(0, 0.013, 1.40, 1.23, 0.13, 0.51, 0x9b866e);

  for (const [bx, bz, color] of [[-0.57, 0.36, wool], [0.55, 0.18, blanket]]) {
    box(bx, 0.16, bz, 0.91, 0.13, 0.91, 0x7b5a42);
    box(bx, 0.24, bz, 0.83, 0.11, 0.83, color);
    box(bx, 0.32, bz - 0.25, 0.63, 0.12, 0.29, 0xf1dbb6);
    for (const off of [-0.28, 0.28]) box(bx + off, 0.297, bz + 0.14, 0.036, 0.013, 0.47, 0xe8bd93);
  }
  box(0, 0.12, 0.99, 1.16, 0.018, 0.36, 0xbe896c);
  box(-0.92, 0.67, -0.99, 0.73, 0.10, 0.38, honey);
  for (const bx of [-1.12, -0.89, -0.67]) box(bx, 0.8, -1.01, 0.13, 0.16, 0.16, 0xc49969);
  box(0.89, 1.41, -0.86, 0.21, 0.28, 0.21, 0x785744);
  const lens = box(0.89, 1.40, -0.735, 0.155, 0.17, 0.04, 0xffd58e);
  lens.material.emissive.setHex(0xe7a14c);
  const light = new THREE.PointLight(0xffc27e, 0, 3.7, 2);
  light.position.set(0.91, 1.40, 0.63);
  group.add(light);
  const sign = townSign('Nursery', 1.0);
  sign.position.set(0, 1.87, 1.49);
  group.add(sign);

  const queen = new THREE.Vector3();
  const kitBed = new THREE.Vector3();
  const sister = new THREE.Vector3();
  return {
    group, queen, kitBed, sister,
    place(ground) {
      const heights = [[0,0], [-1.27,0.65], [1.27,0.65], [-1.27,-0.9], [1.27,-0.9]]
        .map(([dx,dz]) => ground(x + dx, z + dz) ?? 4);
      group.position.y = Math.max(...heights) + 0.05;
      const depth = group.position.y - Math.min(...heights) + 0.1;
      footing.scale.y = depth / 0.62;
      footing.position.y = -depth / 2;
      const entrance = ground(x, z + 1.85) ?? group.position.y;
      approach.position.y = (entrance - group.position.y) / 2 - 0.02;
      queen.set(x - 0.57, group.position.y + 0.30, z + 0.41);
      kitBed.set(x + 0.55, group.position.y + 0.30, z + 0.25);
      sister.set(x + 1.03, group.position.y + 0.12, z + 0.69);
    },
    update(night, player) {
      light.visible = night > 0.04 && Math.hypot(player.x - x, player.z - z) < 12;
      light.intensity = night * 11;
      lens.material.emissiveIntensity = 0.26 + night * 0.75;
    },
  };
}
