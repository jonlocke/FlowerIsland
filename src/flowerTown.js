import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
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

const COTTAGE = { name: "Grandma's Cottage", x: 7, z: -102, color: 0xddc5a2 };

const BUILDINGS = [
  [SHOPS[0], 6.5, 4.9, 2.8, 1.25, 0x884a3b, 0x9b473b],
  [SHOPS[1], 5.7, 4.7, 3.0, 1.7, 0x455877, 0x4c587e],
  [SHOPS[2], 7.2, 5.9, 3.65, 1.15, 0x673e46, 0x8a4245],
  [SHOPS[3], 5.6, 4.5, 2.65, 0.95, 0x426152, 0x597c50],
  [COTTAGE, 6.8, 6.4, 3.15, 2.1, 0x6e4b38, 0x7e654f],
];

function batch(group, material, castShadow = true) {
  const parts = [];
  const transform = new THREE.Object3D();
  const tint = new THREE.Color();
  function add(geometry, color, x, y, z, tilt = 0) {
    const part = geometry.index ? geometry.toNonIndexed() : geometry;
    if (part !== geometry) geometry.dispose();
    transform.position.set(x, y, z);
    transform.rotation.set(0, 0, tilt);
    transform.updateMatrix();
    part.applyMatrix4(transform.matrix);
    tint.setHex(color);
    const colors = new Float32Array(part.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
    part.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(part);
  }
  function box(x, y, z, w, h, d, color, tilt) {
    add(new THREE.BoxGeometry(w, h, d), color, x, y, z, tilt);
  }
  return { add, box, finish() {
    const mesh = new THREE.Mesh(mergeGeometries(parts), material);
    parts.forEach(part => part.dispose());
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
  } };
}

export function createFlowerTown() {
  const group = new THREE.Group();
  group.name = 'Flower Town';
  const base = expansionHeight(TOWN.x, TOWN.z);
  const stone = 0x897c70;
  const wood = 0x78533b;
  const cream = 0xf6deb3;
  const snow = 0xe8eef4;
  const solid = new THREE.MeshLambertMaterial({ vertexColors: true });
  const panes = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xffaf56 });
  const festive = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xffffff });
  festive.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb;');
  };
  const glass = batch(group, panes, false);
  const bulbs = batch(group, festive, false);
  const ornament = (x, y, z, size, color) =>
    bulbs.add(new THREE.IcosahedronGeometry(size, 0), color, x, y, z);

  for (const [shop, w, d, eaves, rise, slate, accent] of BUILDINGS) {
    const { x, z, color, name } = shop;
    const front = d / 2;
    const cottage = shop === COTTAGE;
    const post = shop === SHOPS[2];
    const trim = post ? accent : cream;
    const building = batch(group, solid);
    const box = (dx, dy, dz, ...shape) => building.box(x + dx, base + dy, z + dz, ...shape);
    const window = (dx, dy, dz, width, height) => {
      box(dx, dy, dz, width + 0.18, height + 0.18, 0.14, trim);
      glass.box(x + dx, base + dy, z + dz + 0.08, width, height, 0.045, 0x91bed0);
      box(dx, dy, dz + 0.12, 0.065, height, 0.065, trim);
      box(dx, dy, dz + 0.12, width, 0.065, 0.065, trim);
      box(dx, dy - height / 2 - 0.12, dz + 0.11, width + 0.29, 0.095, 0.28, wood);
    };

    box(0, 0.02, 0, w, 0.11, d, stone);
    box(0, eaves / 2, -front, w, eaves, 0.24, color);
    box(0, eaves / 2 + 1.22, front, w, eaves - 2.44, 0.23, color);
    const doorWidth = post ? 1.95 : 1.6;
    for (const side of [-1, 1]) {
      box(side * (w / 2 - 0.11), eaves / 2, 0, 0.22, eaves, d, color);
      box(side * (w + doorWidth) / 4, 1.22, front, (w - doorWidth) / 2, 2.44, 0.23, color);
      for (const end of [-1, 1]) {
        box(side * (w / 2 - 0.12), eaves / 2, end * front, 0.25, eaves, 0.32, trim);
      }
      box(side * (w + doorWidth) / 4, 0.17, front + 0.03, (w - doorWidth) / 2, 0.34, 0.3, stone);
      box(side * doorWidth / 2, 1.22, front + 0.11, 0.14, 2.44, 0.15, trim);
      window(side * (w + doorWidth) / 4, 1.55, front + 0.13, 1.05, 0.9);
      for (let i = 1; i < eaves / 0.35; i++) {
        box(side * w / 2, i * 0.35, 0, 0.055, 0.034, d - 0.26, trim);
      }
    }
    box(0, 2.45, front + 0.11, doorWidth + 0.18, 0.16, 0.16, trim);
    box(0, 0.035, front + 0.43, doorWidth + 0.52, 0.15, 1.06, stone);
    box(0, 0.075, front + 0.14, doorWidth + 0.22, 0.14, 0.57, cream);

    const gable = new THREE.Shape();
    gable.moveTo(-w / 2, 0);
    gable.lineTo(w / 2, 0);
    gable.lineTo(0, rise);
    gable.closePath();
    building.add(new THREE.ExtrudeGeometry(gable, { depth: d + 0.05, bevelEnabled: false }),
      color, x, base + eaves, z - front);
    const run = w / 2 + 0.31;
    const angle = Math.atan2(rise, w / 2);
    const roofLength = run / Math.cos(angle);
    for (const side of [-1, 1]) {
      const tilt = -side * angle;
      const mid = eaves + rise - run * Math.tan(angle) / 2;
      box(side * run / 2, mid, 0, roofLength, 0.15, d + 0.76, slate, tilt);
      box(side * run / 2, mid + 0.14, -0.12, roofLength * 0.91, 0.13, d + 0.46, snow, tilt);
      box(side * run / 2, mid, front + 0.4, roofLength, 0.2, 0.1, wood, tilt);
      for (let i = 0; i < 7; i++) {
        ornament(x + side * (0.18 + i * (run - 0.28) / 6),
          base + eaves + rise - (0.18 + i * (run - 0.28) / 6) * Math.tan(angle) - 0.09,
          z + front + 0.48, 0.074, [0xffae54, 0xe47269, 0x6dcbc2][i % 3]);
      }
    }
    box(-w * 0.28, eaves + rise * 0.68, -0.85, 0.66, rise * 0.85 + 0.64, 0.72, 0x965e50);
    box(-w * 0.28, eaves + rise * 1.105 + 0.36, -0.85, 0.81, 0.19, 0.87, stone);

    if (cottage || post) {
      window(0, eaves + rise * 0.32, front + 0.08, post ? 0.87 : 0.75, post ? 0.53 : 0.72);
      for (const side of [-1, 1]) box(side * 1.18, 1.23, front + 0.87, 0.14, 2.37, 0.14, wood);
    }
    for (let i = 0; i < 9; i++) {
      box((i - 4) * 0.29, 2.51, front + 0.44, 0.294, 0.11, 0.99, i % 2 ? cream : accent);
    }
    if (cottage) {
      box(-0.65, 1.22, front - 0.35, 0.13, 2.36, 1.24, accent);
      box(-0.54, 1.15, front - 0.02, 0.1, 0.1, 0.1, cream);
    } else {
      box(0, 0.47, -0.62, 2.7, 0.82, 0.58, wood);
      box(0, 0.92, -0.62, 2.8, 0.12, 0.72, cream);
      for (const side of [-1, 1]) box(side * 0.9, 1, -front + 0.34, 0.95, 1.85, 0.45, accent);
    }

    const wreath = new THREE.TorusGeometry(0.29, 0.085, 6, 12);
    building.add(wreath, 0x446642, x + w / 2 - 0.63, base + 2.12, z + front + 0.19);
    ornament(x + w / 2 - 0.63, base + 1.88, z + front + 0.28, 0.1, 0xc44444);
    building.finish();
    const sign = townSign(name, post ? 3.7 : 3.05);
    sign.position.set(x, base + (post ? 3.24 : 2.81), z + front + 0.16);
    group.add(sign);
  }

  const square = batch(group, solid, false);
  const slab = (x, z, w, d, color) => square.box(x, base - 0.018, z, w, 0.078, d, color);
  slab(16, -94.6, 5, 16.4, stone);
  slab(16, -94.5, 23, 3.4, stone);
  for (let row = 0; row < 17; row++) {
    for (let col = 0; col < 5; col++) {
      square.box(14.02 + col * 0.99, base + 0.009, -86.75 - row * 0.97, 0.94, 0.04, 0.92,
        [0xc4ad96, 0xd0bca5, 0xbba491][(row * 2 + col) % 3]);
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
  for (const z of [-87.1, -104.3]) {
    for (const x of [4, 5, 6, 7, 8, 24, 25, 26, 27, 28]) {
      if (z > -90 && (x === 7 || x === 25)) continue;
      square.box(x, base + 0.35, z, 0.14, 0.69, 0.15, cream);
      if ((x < 8 || (x >= 24 && x < 28)) && (z < -90 || ![6, 24].includes(x))) {
        for (const y of [0.22, 0.46]) square.box(x + 0.5, base + y, z, 1, 0.11, 0.1, wood);
      }
    }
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
  square.finish();
  glass.finish();
  bulbs.finish();
  const lamps = [[11.4, -89], [20.6, -97.6]].map(([x, z]) => {
    const light = new THREE.PointLight(0xffbe78, 0, 5.5, 2);
    light.position.set(x, base + 2.39, z);
    group.add(light);
    return light;
  });

  return { group, setNight(night, player) {
    const distance = Math.hypot(player.x - TOWN.x, player.z - TOWN.z);
    group.visible = distance < 110;
    panes.emissiveIntensity = 0.025 + night * 0.85;
    festive.emissiveIntensity = 0.1 + night * 0.73;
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
    makeBox(group, x, y + 0.74, z, 0.14, 1.48, 0.14, 0x765138);
    const sign = townSign(label, 2.6);
    sign.position.set(x, y + 1.56, z + 0.1);
    sign.rotation.y = facing;
    group.add(sign);
  }
  return group;
}
