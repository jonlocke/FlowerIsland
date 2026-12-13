import * as THREE from 'three';
import { makeBox, townSign } from './flowerTown.js';
import { makeTownPerson } from './christmasStory.js';
import { VOLCANIC_HANGAR } from './flightWorld.js';

export function createHangar() {
  const group = new THREE.Group();
  group.name = 'Volcanic flight hangar';
  group.position.set(VOLCANIC_HANGAR.x, VOLCANIC_HANGAR.y, VOLCANIC_HANGAR.z);
  const box = (...shape) => makeBox(group, ...shape);
  const wall = 0x7698b0;
  const steel = 0x394b51;
  const concrete = 0x666d6e;
  const safety = 0xe8ba65;

  box(0, 0.02, 0, 16.6, 0.13, 8.6, concrete);
  box(-3.5, 0.012, 6.7, 9.6, 0.09, 4.9, concrete);
  box(-5.5, 0.01, 12.7, 3.1, 0.08, 7.4, concrete);
  box(-11.9, 0.01, 8.9, 9.7, 0.08, 1.7, concrete);
  for (let i = 0; i < 8; i++) {
    box(-5.5, 0.057, 6.2 + i * 1.4, 0.085, 0.014, 0.68, safety);
  }

  const cladding = [
    box(0, 1.84, -4.15, 16.5, 3.6, 0.25, wall),
    ...[-8.18, 8.18].map(x => box(x, 1.84, 0, 0.23, 3.6, 8.3, wall)),
  ];
  box(0, 0.32, -4.01, 16.45, 0.5, 0.13, steel);
  for (const x of [-8.02, 8.02]) {
    box(x, 0.32, 0, 0.13, 0.5, 8.26, steel);
    for (let i = 0; i < 12; i++) box(x, 1.89, -3.9 + i * 0.68, 0.11, 3.4, 0.065, steel);
  }
  for (const z of [-2.3, 2.3]) {
    const roof = box(0, 3.95, z, 17.24, 0.19, 4.75, steel);
    roof.rotation.x = Math.sign(z) * 0.14;
    for (let i = -4; i <= 4; i++) {
      const seam = box(i * 1.75, 4.06, z, 0.08, 0.07, 4.75, 0x647275);
      seam.rotation.x = roof.rotation.x;
    }
  }
  box(0, 4.33, 0, 17.3, 0.16, 0.34, steel);
  box(0, 3.69, 4.17, 17.22, 0.26, 0.66, steel);
  box(0, 3.5, 4.15, 16.5, 0.09, 0.15, safety);

  const fixtureMaterial = new THREE.MeshBasicMaterial({ color: 0xffdfa6 });
  for (let i = 0; i < 3; i++) {
    const x = -5.47 + i * 5.47;
    box(x, 3.45, 0, 2.2, 0.11, 0.23, steel);
    const fixture = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.035, 0.15), fixtureMaterial);
    fixture.position.set(x, 3.375, 0);
    group.add(fixture);
    const light = new THREE.PointLight(0xffdfb1, 18, 7, 2);
    light.position.set(x, 3.22, 0);
    group.add(light);
    for (const offset of [-1.95, 1.95]) box(x + offset, 0.096, -0.2, 0.075, 0.015, 7.55, safety);
  }

  for (const x of [-8.15, -2.73, 2.73, 8.15]) {
    box(x, 1.8, 4.15, 0.27, 3.58, 0.35, steel);
    // Sliding doors are parked open against the steel posts.
    const doorX = x > 0 ? x - 0.37 : x + 0.37;
    cladding.push(box(doorX, 1.71, 4.17, 0.6, 3.28, 0.16, wall));
    for (const y of [0.5, 1.65, 2.82]) box(doorX, y, 4.27, 0.6, 0.07, 0.07, steel);
  }
  const sign = townSign('Volcanic Flight Hangar', 6.4);
  sign.position.set(0, 3.69, 4.94);
  group.add(sign);

  const apronSign = townSign('Hangar & Mia →', 3.15);
  apronSign.position.set(-13, 1.76, 12.1);
  box(-13, 0.83, 12, 0.14, 1.66, 0.14, steel);
  group.add(apronSign);

  const bays = new Map();
  for (const [index, id, name] of [[0, 'citation', 'Citation'], [1, 'harrier', 'Harrier'], [2, 'a320', 'Airbus A320']]) {
    const bay = new THREE.Group();
    bay.position.set(-5.47 + index * 5.47, 0.89, -0.73);
    group.add(bay);
    const placard = townSign(name, 2.75);
    placard.position.set(bay.position.x, 2.67, -3.98);
    group.add(placard);
    bays.set(id, bay);
  }
  const mechanic = makeTownPerson('Mia the Mechanic', 0x416c8e, 0x563a2d);
  mechanic.group.position.set(-6.75, 0.08, 3.19);
  box(-7.1, 0.53, 2.31, 1.26, 0.92, 0.48, 0x9e493c);
  box(-7.1, 1.02, 2.31, 1.31, 0.12, 0.52, steel);
  for (const y of [0.37, 0.6, 0.83]) box(-7.1, y, 2.57, 0.53, 0.05, 0.045, 0xc4cbd0);
  group.add(mechanic.group);
  return { group, mechanic, bays, paint: color => cladding.forEach(mesh => mesh.material.color.setHex(color)) };
}
