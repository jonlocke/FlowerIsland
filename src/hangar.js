import * as THREE from 'three';
import { makeBox, townSign } from './flowerTown.js';
import { makeTownPerson } from './christmasStory.js';

export function createHangar() {
  const group = new THREE.Group();
  group.name = 'Flight hangar';
  const wall = 0x7698b0;
  const trim = 0x435c72;
  makeBox(group, -17, 3.01, -15, 19, 0.12, 11, 0x686f73);
  makeBox(group, -12, 3.02, -4.8, 4, 0.08, 8, 0x686f73);
  const cladding = [
    makeBox(group, -17, 5.15, -20.5, 19, 4.2, 0.28, wall),
    makeBox(group, -26.5, 5.15, -15, 0.28, 4.2, 11, wall),
    makeBox(group, -7.5, 5.15, -15, 0.28, 4.2, 11, wall),
  ];
  makeBox(group, -17, 7.3, -15, 19.5, 0.3, 11.4, trim);
  for (const x of [-26.5, -20.1, -13.75, -7.5]) {
    makeBox(group, x, 5.1, -9.5, 0.28, 4.1, 0.28, trim);
  }
  const sign = townSign('Flight Hangar', 5);
  sign.position.set(-17, 6.7, -9.29);
  group.add(sign);
  const bays = new Map();
  for (const [index, id, name] of [[0, 'citation', 'Citation'], [1, 'harrier', 'Harrier'], [2, 'a320', 'Airbus A320']]) {
    const bay = new THREE.Group();
    bay.position.set(-23.3 + index * 6.3, 3.9, -15.5);
    group.add(bay);
    const placard = townSign(name, 2.75);
    placard.position.set(bay.position.x, 4.9, -20.25);
    group.add(placard);
    bays.set(id, bay);
  }
  const mechanic = makeTownPerson('Mia the Mechanic', 0x416c8e, 0x563a2d);
  mechanic.group.position.set(-10, 3.08, -11);
  group.add(mechanic.group);
  return { group, mechanic, bays, paint: color => cladding.forEach(mesh => mesh.material.color.setHex(color)) };
}
