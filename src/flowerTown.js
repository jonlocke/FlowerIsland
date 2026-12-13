import * as THREE from 'three';
import { expansionHeight } from './islandExpansion.js';

export const TOWN = { x: 16, z: -91, y: 5 };
export const SHOPS = [
  { name: 'The Little Bakery', x: 7, z: -91, color: 0xd8a46e },
  { name: 'Toy Shop', x: 25, z: -91, color: 0x8cafd5 },
  { name: 'Post Office', x: 16, z: -101, color: 0xe0b2ab },
  { name: 'Flower Shop', x: 25, z: -101, color: 0xb1c68c },
];
export const POST_COUNTER = { x: 16, y: TOWN.y, z: -101.8 };

export function townSign(text, width = 3.6) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#573d30';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#ffe4a8';
  ctx.fillRect(8, 8, 496, 112);
  ctx.fillStyle = '#47322a';
  ctx.font = 'bold 49px Georgia';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 65, 475);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(width, width / 4),
    new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }));
}

export function makeBox(group, x, y, z, w, h, d, color) {
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
    new THREE.MeshLambertMaterial({ color }));
  box.position.set(x, y, z);
  box.receiveShadow = true;
  group.add(box);
  return box;
}

export function createFlowerTown() {
  const group = new THREE.Group();
  group.name = 'Flower Town';
  const base = expansionHeight(TOWN.x, TOWN.z);
  makeBox(group, TOWN.x, base - 0.07, -95, 26, 0.2, 24, 0xb6a28c);
  for (const shop of SHOPS) {
    const { x, z, color, name } = shop;
    makeBox(group, x, base + 1.6, z - 2, 6, 3.2, 0.3, color);
    for (const offset of [-2.85, 2.85]) {
      makeBox(group, x + offset, base + 1.6, z, 0.3, 3.2, 4, color);
      makeBox(group, x + offset * 0.62, base + 1.55, z + 2, 1.8, 3.1, 0.25, color);
      makeBox(group, x + offset * 0.62, base + 1.65, z + 2.15, 1.1, 0.9, 0.08, 0x9cc7d1);
    }
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(3.45, 3.45, 4.7, 3),
      new THREE.MeshLambertMaterial({ color: 0x744c51 }));
    roof.rotation.x = -Math.PI / 2;
    roof.scale.z = 0.43;
    roof.position.set(x, base + 3.93, z);
    group.add(roof);
    const sign = townSign(name);
    sign.position.set(x, base + 2.83, z + 2.19);
    group.add(sign);
    makeBox(group, x, base + 0.48, z - 0.62, 2.7, 0.94, 0.62, 0x936948);
  }
  return group;
}

export function createTownSigns() {
  const group = new THREE.Group();
  for (const [x, z, label, facing] of [
    [18.8, 4, 'To Town', 0],
    [19, -21, 'To the Hut', Math.PI],
    [12, -32, 'Poppy Meadow', 0],
    [20, -43, 'Bluebell Wood', 0],
    [12, -61, 'Sunflower Field', 0],
    [20, -73, 'Daisy Lawn', 0],
    [20, -83, 'Flower Town', 0],
  ]) {
    const y = z > 0 ? 3.15 : expansionHeight(x, z);
    makeBox(group, x, y + 0.74, z, 0.14, 1.48, 0.14, 0x765138);
    const sign = townSign(label, 2.6);
    sign.position.set(x, y + 1.56, z + 0.1);
    sign.rotation.y = facing;
    group.add(sign);
  }
  return group;
}
