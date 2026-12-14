import * as THREE from 'three';
import { addTownBuilding, batch, buildingMaterials, makeBox, townSign } from './buildingKit.js';
export { makeBox, townSign } from './buildingKit.js';
import { expansionHeight } from './islandExpansion.js';

export const TOWN = { x: 16, z: -91, y: 5 };
export const SHOPS = [
  { name: 'The Little Bakery', x: 7, z: -91, color: 0xe7d2ad },
  { name: 'Toy Shop', x: 25, z: -91, color: 0xba5851 },
  { name: 'Post Office', x: 16, z: -101, color: 0xd68a6b },
  { name: 'Flower Shop', x: 25, z: -101, color: 0xe5d7aa },
];
export const POST_COUNTER = { x: 16, y: TOWN.y, z: -101.8 };

const COTTAGE = { name: "Grandma's Cottage", x: 7, z: -102, color: 0xf3deaf };

const BUILDINGS = [
  [SHOPS[0], 6.5, 4.9, 3.55, 2.35, 0xa34939, 0x9b473b],
  [SHOPS[1], 5.7, 4.7, 4.5, 2.5, 0x9b413b, 0x67533b],
  [SHOPS[2], 7.2, 5.9, 4.45, 3.05, 0xac5043, 0x893d35],
  [SHOPS[3], 5.6, 4.5, 3.3, 2.0, 0xa95244, 0x60734d],
  [COTTAGE, 6.8, 6.4, 4.1, 2.9, 0xb55543, 0x875641],
  ...[
    [2, -95, 3.2, 5.3, 3.7, 1.65, 0xc16d5e],
    [30, -95, 3.6, 4.1, 2.8, 1.7, 0xf1d9b0],
    [3, -109, 4.1, 4.25, 3.7, 1.8, 0xe1c9a4],
    [9, -110, 4.4, 4.0, 4.6, 2.25, 0xba6454],
    [22, -109, 4.8, 4.1, 4.1, 2.4, 0xcc7959],
    [29, -108, 4.5, 5.1, 4.85, 2.15, 0xf0d8b7],
    [5, -82, 4.5, 4.7, 3.25, 2.08, 0xeed3ad],
    [26, -82, 5.2, 4.5, 3.8, 2.2, 0xcd765f],
  ].map(([x, z, w, d, eaves, rise, color]) => [{ x, z, color }, w, d, eaves, rise, 0xa45342, 0x755343]),
];

function clockFace() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#513a2d';
  ctx.beginPath();
  ctx.arc(64, 64, 63, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f9e6b8';
  ctx.beginPath();
  ctx.arc(64, 64, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#513a2d';
  ctx.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    ctx.beginPath();
    ctx.moveTo(64 + Math.sin(a) * 42, 64 + Math.cos(a) * 42);
    ctx.lineTo(64 + Math.sin(a) * 49, 64 + Math.cos(a) * 49);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.CircleGeometry(0.83, 32), new THREE.MeshBasicMaterial({ map: texture }));
}

function addClockTower(group, solid, glass, base) {
  const tower = batch(group, solid);
  const x = 12.7;
  const z = -107;
  const wood = 0x56382a;
  tower.box(x, base + 0.54, z, 3.48, 1.15, 3.33, 0xa79684);
  tower.box(x, base + 4.36, z, 2.72, 7.25, 2.73, 0xead4a4);
  for (const dx of [-1.34, 1.34]) {
    for (const dz of [-1.34, 1.34]) tower.box(x + dx, base + 4.23, z + dz, 0.26, 7.5, 0.26, wood);
  }
  for (const height of [1.34, 3.43, 5.61, 7.91]) {
    tower.box(x, base + height, z, 2.97, 0.17, 2.95, wood);
  }
  for (const dx of [-0.66, 0.66]) {
    tower.box(x + dx, base + 4.63, z + 1.4, 0.55, 1.19, 0.15, wood);
    glass.box(x + dx, base + 4.63, z + 1.5, 0.36, 0.97, 0.09, 0xc6dae0);
    tower.box(x + dx, base + 2.49, z + 1.46, 0.14, 2.37, 0.14, wood, dx > 0 ? -0.57 : 0.57);
  }
  tower.add(new THREE.ConeGeometry(2.38, 3.6, 4).rotateY(Math.PI / 4), 0xa54838, x, base + 9.61, z);
  tower.add(new THREE.ConeGeometry(1.62, 2.67, 4).rotateY(Math.PI / 4), 0xf4f7fc, x, base + 10.25, z);
  tower.box(x, base + 11.61, z, 0.11, 0.5, 0.11, wood);
  tower.add(new THREE.IcosahedronGeometry(0.19, 0), 0xe4b253, x, base + 11.91, z);
  tower.finish();
  const face = clockFace();
  face.position.set(x, base + 6.68, z + 1.52);
  const handMaterial = new THREE.MeshBasicMaterial({ color: wood });
  const hand = length => {
    const pivot = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.055, length, 0.025), handMaterial);
    mesh.position.y = length * 0.43;
    pivot.position.z = 0.02;
    pivot.add(mesh);
    face.add(pivot);
    return pivot;
  };
  const hours = hand(0.44);
  const minutes = hand(0.62);
  group.add(face);
  return clock => {
    hours.rotation.z = -(clock.hours + clock.minutes / 60) * Math.PI / 6;
    minutes.rotation.z = -clock.minutes * Math.PI / 30;
  };
}

export function createFlowerTown() {
  const group = new THREE.Group();
  group.name = 'Flower Town';
  const base = expansionHeight(TOWN.x, TOWN.z);
  const stone = 0x897c70;
  const wood = 0x78533b;
  const cream = 0xf6deb3;
  const snow = 0xe8eef4;
  const { solid, panes, festive } = buildingMaterials();
  const glass = batch(group, panes, false);
  const bulbs = batch(group, festive, false);
  const ornament = (x, y, z, size, color) =>
    bulbs.add(new THREE.IcosahedronGeometry(size, 0), color, x, y, z);

  for (const [shop, w, d, eaves, rise, slate, accent] of BUILDINGS) {
    const building = batch(group, solid);
    const signs = new THREE.Group();
    addTownBuilding(signs, building, glass, bulbs, shop, w, d, eaves, rise, slate, accent, base,
      { cottage: shop === COTTAGE, post: shop === SHOPS[2], toyShop: shop === SHOPS[1] });
    building.finish();
    if (signs.children.length) group.add(...signs.children);
  }

  const square = batch(group, solid, false);
  const slab = (x, z, w, d, color) => square.box(x, base - 0.018, z, w, 0.078, d, color);
  for (let row = 0; row < 23; row++) {
    for (let col = 0; col < 5; col++) {
      const bend = Math.sin(row * 0.24) * 1.35;
      const shade = (row + col * 3) % 8;
      square.box(14.02 + col * 0.99 + bend, base + 0.036, -82 - row * 0.97, 0.98, 0.055, 0.96,
        shade < 2 || col === 0 || col === 4 ? snow : [0xc7b6a1, 0xcbbcac, 0xb8a896][shade % 3]);
    }
  }
  for (const x of [9, 23]) {
    for (const z of [-92.8, -95.1]) slab(x, z, 8.65, 0.81, 0xc4ad96);
    square.box(x, base + 0.46, -96.4, 2, 0.13, 0.49, wood);
    square.box(x, base + 0.78, -96.6, 2, 0.38, 0.11, wood);
    for (const side of [-1, 1]) square.box(x + side * 0.79, base + 0.22, -96.41, 0.13, 0.45, 0.48, stone);
  }
  for (const x of [11.4, 20.6]) {
    for (const z of [-89, -97.6]) {
      square.box(x, base + 0.16, z, 0.42, 0.32, 0.42, stone);
      square.box(x, base + 1.26, z, 0.14, 2.46, 0.14, wood);
      glass.box(x, base + 2.52, z, 0.29, 0.38, 0.29, 0xffd18b);
      square.box(x, base + 2.75, z, 0.43, 0.13, 0.43, wood);
    }
  }
  for (const z of [-87.1, -105]) {
    for (const x of [4, 5, 6, 7, 8, 24, 25, 26, 27, 28]) {
      if (z > -90 && (x === 7 || x === 25)) continue;
      square.box(x, base + 0.35, z, 0.14, 0.69, 0.15, cream);
      if ((x < 8 || (x >= 24 && x < 28)) && (z < -90 || ![6, 24].includes(x))) {
        for (const y of [0.22, 0.46]) square.box(x + 0.5, base + y, z, 1, 0.11, 0.1, wood);
      }
    }
  }
  for (const [x, z, height] of [[2,-87,4.3], [29,-86,4.8], [32,-100,5.2], [0,-102,4.8],
    [12,-107,4.55], [20,-104.7,4.2], [3,-79,4.3], [30,-79,3.8], [11,-83,3.45], [21,-81,4.1]]) {
    square.box(x, base + 0.55, z, 0.28, 1.1, 0.29, wood);
    for (let tier = 0; tier < 4; tier++) {
      const radius = height * (0.28 - tier * 0.05);
      const y = base + height * (0.28 + tier * 0.17);
      const depth = height * 0.45;
      square.add(new THREE.ConeGeometry(radius, depth, 7), 0x486559, x, y, z);
      square.add(new THREE.ConeGeometry(radius * 0.88, depth * 0.91, 7), snow, x, y + 0.19, z);
    }
  }
  for (const [x,z] of [[2,-98],[30,-103],[7,-106],[25,-105],[1,-83],[30,-81]]) {
    square.box(x, base + 0.26, z, 3.3, 0.66, 0.55, stone);
    square.box(x, base + 0.63, z, 3.4, 0.11, 0.62, snow);
    for (let i = -2; i <= 2; i++) square.box(x + i * 0.61, base + 0.39, z + 0.28,
      0.57, 0.17, 0.05, i % 2 ? 0xb2a493 : 0x9d8f82);
  }

  // The tree sits in a pocket beside the main path so players can pass on either side.
  const treeX = 12.3;
  const treeZ = -93.9;
  square.box(treeX, base + 0.2, treeZ, 1.45, 0.4, 1.45, stone);
  square.box(treeX, base + 0.68, treeZ, 0.35, 0.87, 0.35, wood);
  for (let tier = 0; tier < 4; tier++) {
    const r = 1.29 - tier * 0.24;
    const y = base + 1.42 + tier * 0.62;
    square.add(new THREE.ConeGeometry(r, 1.48, 10), tier % 2 ? 0x3f6b4d : 0x365e43, treeX, y, treeZ);
    for (let i = 0; i < 9; i++) {
      const angle = i * Math.PI * 2 / 9 + tier * 0.28;
      ornament(treeX + Math.sin(angle) * r * 0.86, y - 0.48, treeZ + Math.cos(angle) * r * 0.86,
        0.105, [0xd96354, 0xf4c25e, 0x7fc1c6][i % 3]);
    }
  }
  ornament(treeX, base + 4.08, treeZ, 0.26, 0xffcc55);
  const setClock = addClockTower(group, solid, glass, base);
  square.finish();
  glass.finish();
  bulbs.finish();
  const lamps = [[11.4, -89], [20.6, -97.6]].map(([x, z]) => {
    const light = new THREE.PointLight(0xffbe78, 0, 5.5, 2);
    light.position.set(x, base + 2.39, z);
    group.add(light);
    return light;
  });

  return { group, setNight(night, player, clock) {
    const distance = Math.hypot(player.x - TOWN.x, player.z - TOWN.z);
    group.visible = distance < 110;
    panes.emissiveIntensity = 0.025 + night * 0.85;
    festive.emissiveIntensity = 0.1 + night * 0.73;
    if (group.visible) setClock(clock);
    for (const light of lamps) {
      light.visible = distance < 34 && night > 0.02;
      light.intensity = night * 12;
    }
  } };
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
    const sign = townSign(label, 1.78, 1.13);
    sign.position.set(x, y + 1.13, z + 0.08);
    sign.rotation.y = facing;
    group.add(sign);
  }
  return group;
}
