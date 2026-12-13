import * as THREE from 'three';
import { makeBox, townSign } from './flowerTown.js';
import { makeTownPerson } from './christmasStory.js';

function cone(group, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.52, 8), new THREE.MeshLambertMaterial({ color: 0xe58c36 }));
  mesh.position.set(x, y + 0.26, z);
  group.add(mesh);
  return mesh;
}

function makeMixer() {
  const group = new THREE.Group();
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.48, 0.75, 10),
    new THREE.MeshLambertMaterial({ color: 0xf3ab37 }));
  drum.position.y = 0.64;
  drum.rotation.z = -0.48;
  makeBox(group, 0, 0.17, 0, 0.84, 0.28, 0.55, 0x515765);
  group.add(drum);
  return { group, drum };
}

export function createBuildersYard() {
  const group = new THREE.Group();
  group.name = "Bruno's Runway Yard";
  makeBox(group, 5, 3.02, -12.5, 8, 0.12, 6, 0x9d9383);
  makeBox(group, 5, 4.36, -15.5, 8, 2.6, 0.2, 0x87756d);
  makeBox(group, 5, 5.75, -12.5, 8.4, 0.2, 6.3, 0x73574b);
  for (const x of [1, 9]) makeBox(group, x, 4.39, -9.6, 0.19, 2.65, 0.19, 0x886750);
  const sign = townSign("Bruno's Runway Yard", 5.3);
  sign.position.set(5, 5.23, -9.38);
  group.add(sign);
  for (let i = 0; i < 3; i++) makeBox(group, 8, 3.21 + i * 0.16, -13.8, 1.48, 0.14, 2.1, 0xa6acb2);
  cone(group, 2.1, 3.1, -10.35);
  cone(group, 8.5, 3.1, -10.35);
  makeBox(group, 5.7, 3.53, -12.5, 2.2, 0.88, 0.55, 0x92684c);
  const bruno = makeTownPerson('Bruno', 0xda752b, 0xe8c148);
  makeBox(bruno.group, 0, 1.61, 0.085, 0.52, 0.055, 0.48, 0xe8c148);
  makeBox(bruno.group, 0, 0.95, 0.314, 0.41, 0.44, 0.035, 0xe8d453);
  bruno.group.position.set(5.7, 3.08, -13.0);
  const marker = townSign('!', 0.64);
  marker.scale.y = 3;
  marker.position.set(0, 2.03, 0);
  bruno.group.add(marker);
  const mixer = makeMixer();
  mixer.group.position.set(2.45, 3.09, -13.45);
  group.add(bruno.group, mixer.group);
  return { group, bruno, marker, mixer };
}
