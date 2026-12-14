import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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
  sign.traverse(part => {
    if (part.isMesh) part.material.userData.signMaterial = true;
  });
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

export function batch(group, material, castShadow = true) {
  const parts = [];
  const transform = new THREE.Object3D();
  const tint = new THREE.Color();
  function add(geometry, color, x, y, z, tilt = 0, placement) {
    const part = geometry.index ? geometry.toNonIndexed() : geometry;
    if (part !== geometry) geometry.dispose();
    transform.position.set(x, y, z);
    transform.rotation.set(0, 0, tilt);
    transform.updateMatrix();
    part.applyMatrix4(transform.matrix);
    if (placement) part.applyMatrix4(placement);
    tint.setHex(color);
    const colors = new Float32Array(part.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
    part.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(part);
  }
  function box(x, y, z, w, h, d, color, tilt, placement) {
    add(new THREE.BoxGeometry(w, h, d), color, x, y, z, tilt, placement);
  }
  return { add, box, finish() {
    if (!parts.length) return;
    const mesh = new THREE.Mesh(mergeGeometries(parts), material);
    parts.forEach(part => part.dispose());
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  } };
}

export function buildingMaterials() {
  const solid = new THREE.MeshLambertMaterial({ vertexColors: true });
  const panes = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xffaf56 });
  const festive = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xffffff });
  festive.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb;');
  };
  return { solid, panes, festive };
}

export function addTownBuilding(group, building, glass, bulbs, shop, w, d, eaves, rise, slate, accent, base,
  { cottage = false, post = false, toyShop = false, foundation = 0.4, detailScale = 1, doorSign = false, mill = false } = {}) {
  const stone = 0x897c70;
  const wood = 0x78533b;
  const cream = 0xf6deb3;
  const snow = 0xe8eef4;
  const timber = 0x50372b;
  const ornament = (x, y, z, size, color) =>
    bulbs.add(new THREE.IcosahedronGeometry(size, 0), color, x, y, z);
  const { x, z, color, name } = shop;
  const front = d / 2;
  const doorWidth = post ? 1.95 : 1.6;
  const trim = timber;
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

  box(0, 0.07 - foundation / 2, 0, w + 0.1, foundation, d + 0.12, stone);
  if (doorSign) box(0, 1.14, front, doorWidth, 2.28, 0.16, timber);
  if (mill) {
    const wheelX = w * 0.35;
    building.add(new THREE.TorusGeometry(0.99, 0.13, 6, 16), timber,
      x + wheelX, base + 1.32, z + front + 0.45);
    for (let spoke = 0; spoke < 8; spoke++) {
      box(wheelX, 1.32, front + 0.45, 2, 0.12, 0.28, wood, spoke * Math.PI / 8);
    }
  }
  box(0, eaves / 2, -front, w, eaves, 0.24, color);
  box(0, eaves / 2 + 1.22, front, w, eaves - 2.44, 0.23, color);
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
    for (let i = 0; i < (detailScale < 0.8 ? 3 : 6); i++) {
      const u = run * (0.07 + i * 0.034);
      box(side * u, eaves + rise - u * Math.tan(angle) + 0.078, 0,
        0.085, 0.05, d + 0.73, i % 2 ? 0xbf6851 : 0x904638, tilt);
    }
    for (let i = 0; i < 7; i += detailScale < 0.8 ? 2 : 1) {
      ornament(x + side * (0.18 + i * (run - 0.28) / 6),
        base + eaves + rise - (0.18 + i * (run - 0.28) / 6) * Math.tan(angle) - 0.09,
        z + front + 0.48, 0.074, [0xffae54, 0xe47269, 0x6dcbc2][i % 3]);
    }
  }
  box(-w * 0.28, eaves + rise * 0.68, -0.85, 0.66, rise * 0.85 + 0.64, 0.72, 0x965e50);
  box(-w * 0.28, eaves + rise * 1.105 + 0.36, -0.85, 0.81, 0.19, 0.87, stone);

  if (eaves >= 3.7) {
    window(0, eaves + rise * 0.27, front + 0.10, 0.74, 0.72);
    if (cottage || post || toyShop) {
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

  if (name) {
    const sign = townSign(name, post ? 2.8 : 2.25);
    sign.position.set(x, base + (post ? 3.68 : 2.81), z + front + 0.19);
    group.add(sign);
  }
}
