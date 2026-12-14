import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { expansionHeight } from './islandExpansion.js';

export const TOWN = { x: 16, z: -91, y: 5 };
export const SHOPS = [
  { name: 'The Little Bakery', x: 7, z: -91, color: 0xe7d2ad },
  { name: 'Toy Shop', x: 25, z: -91, color: 0xba5851 },
  { name: 'Post Office', x: 16, z: -101, color: 0xd68a6b },
  { name: 'Flower Shop', x: 25, z: -101, color: 0xe5d7aa },
];
export const POST_COUNTER = { x: 16, y: TOWN.y, z: -101.8 };

export function townSign(text, width = 3.6, postHeight = 0) {
  const sign = new THREE.Group();
  sign.name = text;
  const height = width / 4;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const wood = ctx.createLinearGradient(0, 0, 0, 128);
  wood.addColorStop(0, '#957657');
  wood.addColorStop(0.35, '#755639');
  wood.addColorStop(1, '#523925');
  ctx.fillStyle = wood;
  ctx.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 32; i++) {
    const x = (i * 157) % 510;
    const y = 5 + (i * 37) % 118;
    ctx.strokeStyle = i % 3 ? '#33231b32' : '#eed4ae38';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + 30, y - 4, x + 75, y + 3, x + 142, y - 1);
    ctx.stroke();
  }
  ctx.strokeStyle = '#c8a37a';
  ctx.strokeRect(5, 5, 502, 116);
  for (const x of [16, 496]) {
    ctx.fillStyle = '#423d36';
    ctx.beginPath();
    ctx.arc(x, 64, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = 'bold 51px Georgia';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#37281e';
  ctx.fillText(text, 256, 67, 448);
  ctx.fillStyle = '#ffebc4';
  ctx.fillText(text, 256, 64, 448);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const depth = Math.min(0.12, width * 0.07);
  makeBox(sign, 0, 0, 0, width, height, depth, 0x634833);
  const face = new THREE.PlaneGeometry(width, height);
  const paint = new THREE.MeshBasicMaterial({ map });
  for (const side of [-1, 1]) {
    const lettering = new THREE.Mesh(face, paint);
    lettering.position.z = side * (depth / 2 + 0.002);
    lettering.rotation.y = side < 0 ? Math.PI : 0;
    sign.add(lettering);
  }
  if (postHeight > 0) {
    const post = makeBox(sign, 0, -postHeight / 2 + height * 0.23, -depth,
      0.15, postHeight + height * 0.46, 0.16, 0x68503a);
    post.castShadow = true;
    makeBox(sign, -0.038, post.position.y, -depth + 0.081, 0.022, postHeight, 0.006, 0x9b7956);
  }
  return sign;
}

export function makeBox(group, x, y, z, w, h, d, color) {
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
    new THREE.MeshLambertMaterial({ color }));
  box.position.set(x, y, z);
  box.receiveShadow = true;
  group.add(box);
  return box;
}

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
  const timber = 0x50372b;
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
    const trim = timber;
    const building = batch(group, solid);
    const box = (dx, dy, dz, ...shape) => building.box(x + dx, base + dy, z + dz, ...shape);
    const beam = (ax, ay, bx, by, dz, depth = 0.15) =>
      box((ax + bx) / 2, (ay + by) / 2, dz, Math.hypot(bx - ax, by - ay), 0.155, depth,
        timber, Math.atan2(by - ay, bx - ax));
    const window = (dx, dy, dz, width, height) => {
      box(dx, dy, dz, width + 0.18, height + 0.18, 0.14, trim);
      glass.box(x + dx, base + dy, z + dz + 0.08, width, height, 0.045, 0x91bed0);
      box(dx, dy, dz + 0.12, 0.065, height, 0.065, trim);
      box(dx, dy, dz + 0.12, width, 0.065, 0.065, trim);
      box(dx, dy - height / 2 - 0.12, dz + 0.11, width + 0.29, 0.095, 0.28, wood);
    };

    box(0, -0.13, 0, w + 0.1, 0.40, d + 0.12, stone);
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
      for (const height of [0.46, 2.42, eaves - 0.16])
        box(side * w / 2, height, 0, 0.081, 0.15, d, timber);
      for (const offset of [-0.22, 0.22])
        box(side * w / 2, eaves / 2, offset * d, 0.08, eaves, 0.15, timber);
      beam(side * (w / 2 - 0.14), 0.49, side * (w / 2 - 0.72), 1.13, front + 0.15);
      beam(side * (w / 2 - 0.14), 2.32, side * (w / 2 - 0.72), 1.99, front + 0.15);
      if (eaves > 3.6) {
        window(side * (w / 2 - 0.8), eaves - 0.62, front + 0.13, 0.68, 0.68);
        beam(side * (w / 2 - 0.14), eaves - 0.17, side * (w / 2 - 1.5), 2.47, front + 0.15);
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
    beam(-w / 2, eaves - 0.085, w / 2, eaves - 0.085, front + 0.11);
    beam(-w / 2, eaves, 0, eaves + rise, front + 0.10);
    beam(w / 2, eaves, 0, eaves + rise, front + 0.10);
    beam(0, eaves + 0.16, 0, eaves + rise, front + 0.10);
    for (const side of [-1, 1])
      beam(side * w * 0.28, eaves + 0.05, 0, eaves + rise * 0.72, front + 0.11);
    const run = w / 2 + 0.31;
    const angle = Math.atan2(rise, w / 2);
    const roofLength = run / Math.cos(angle);
    for (const side of [-1, 1]) {
      const tilt = -side * angle;
      const mid = eaves + rise - run * Math.tan(angle) / 2;
      box(side * run / 2, mid, 0, roofLength, 0.15, d + 0.76, slate, tilt);
      box(side * run * 0.57, mid - rise * 0.081 + 0.20, -0.12,
        roofLength * 0.76, 0.22, d + 0.39, snow, tilt);
      box(side * run / 2, mid, front + 0.4, roofLength, 0.22, 0.13, timber, tilt);
      for (let i = 0; i < 6; i++) {
        const u = run * (0.07 + i * 0.034);
        box(side * u, eaves + rise - u * Math.tan(angle) + 0.078, 0,
          0.085, 0.05, d + 0.73, i % 2 ? 0xbf6851 : 0x904638, tilt);
      }
      for (let i = 0; i < 7; i++) {
        ornament(x + side * (0.18 + i * (run - 0.28) / 6),
          base + eaves + rise - (0.18 + i * (run - 0.28) / 6) * Math.tan(angle) - 0.09,
          z + front + 0.48, 0.074, [0xffae54, 0xe47269, 0x6dcbc2][i % 3]);
      }
    }
    box(-w * 0.28, eaves + rise * 0.68, -0.85, 0.66, rise * 0.85 + 0.64, 0.72, 0x965e50);
    box(-w * 0.28, eaves + rise * 1.105 + 0.36, -0.85, 0.81, 0.19, 0.87, stone);

    if (eaves >= 3.7) {
      window(0, eaves + rise * 0.27, front + 0.10, 0.74, 0.72);
      if (cottage || post || shop === SHOPS[1]) {
        const dormerX = cottage ? -1.8 : 1.75;
        const dormerY = eaves + rise * 0.34;
        box(dormerX, dormerY, front - 0.37, 1.12, 0.93, 1.12, color);
        window(dormerX, dormerY + 0.045, front + 0.20, 0.54, 0.57);
        for (const side of [-1, 1]) {
          box(dormerX + side * 0.31, dormerY + 0.62, front - 0.34,
            0.83, 0.18, 1.35, slate, -side * 0.53);
          box(dormerX + side * 0.31, dormerY + 0.75, front - 0.40,
            0.74, 0.16, 1.16, snow, -side * 0.53);
        }
        box(0, 2.81, front + 0.56, 3.2, 0.18, 0.98, timber);
        box(0, 3.34, front + 1.02, 3.21, 0.12, 0.11, timber);
        for (let i = -5; i <= 5; i++) box(i * 0.29, 3.06, front + 1.02, 0.08, 0.53, 0.09, timber);
        for (const side of [-1, 1]) {
          box(side * 1.42, 1.35, front + 0.88, 0.15, 2.61, 0.16, wood);
          box(side * 1.27, 2.89, front + 0.58, 0.38, 0.11, 0.42, snow);
        }
      }
    }
    for (let i = 0; i < 9; i++) {
      box((i - 4) * 0.29, 2.51, front + 0.44, 0.294, 0.11, 0.99, i % 2 ? cream : accent);
    }
    if (!name) {
      box(0, 1.14, front, doorWidth, 2.28, 0.16, timber);
      box(0.56, 1.13, front + 0.12, 0.075, 0.075, 0.07, 0xd7ab66);
    } else if (cottage) {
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
    if (name) {
      const sign = townSign(name, post ? 2.8 : 2.25);
      sign.position.set(x, base + (post ? 3.68 : 2.81), z + front + 0.19);
      group.add(sign);
    }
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
