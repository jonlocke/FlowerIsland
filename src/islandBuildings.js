import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { detailBuildingMaterial } from './house.js';
import { detailIslandSurface } from './islandSurfaces.js';

function box(parent, material, x, y, z, w, h, d) {
  const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function trim(parent, material, a, b, width) {
  const start = new T.Vector3(...a), end = new T.Vector3(...b);
  const center = start.clone().lerp(end, 0.5);
  const length = start.distanceTo(end);
  const beam = box(parent, material, center.x, center.y, center.z, width, length, width);
  beam.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), end.sub(start).normalize());
  return beam;
}

export function discardFaces(mesh, predicate) {
  if (!mesh?.geometry.index) return;
  const geometry = mesh.geometry;
  const vertices = geometry.getAttribute('position');
  const index = geometry.getIndex();
  const remaining = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
    const x = (vertices.getX(a) + vertices.getX(b) + vertices.getX(c)) / 3;
    const y = (vertices.getY(a) + vertices.getY(b) + vertices.getY(c)) / 3;
    const z = (vertices.getZ(a) + vertices.getZ(b) + vertices.getZ(c)) / 3;
    if (!predicate(x, y, z)) remaining.push(a, b, c);
  }
  geometry.setIndex(remaining);
}

function gable(parent, timber, x, y, z, span, rise) {
  const wall = new T.BufferGeometry();
  wall.setAttribute('position', new T.Float32BufferAttribute([
    x - span, y, z, x + span, y, z, x, y + rise, z,
  ], 3));
  wall.computeVertexNormals();
  parent.add(new T.Mesh(wall, timber));
}

function flowerBox(parent, wood, earth, palette, x, y, z, size) {
  box(parent, wood, x, y + 0.08, z, size, 0.16, 0.29);
  box(parent, earth, x, y + 0.165, z, size - 0.07, 0.025, 0.24);
  for (let i = 0; i < 5; i++) {
    const dx = (i - 2) * size / 5;
    const dz = (i % 2 ? 1 : -1) * 0.06;
    const stalk = 0.10 + (i * 3 % 5) * 0.026;
    box(parent, palette.leaf, x + dx, y + 0.17 + stalk / 2, z + dz, 0.034, stalk, 0.034);
    const bloom = box(parent, palette.blooms[i % palette.blooms.length],
      x + dx, y + 0.17 + stalk, z + dz, 0.105, 0.072, 0.10);
    bloom.rotation.y = i * 0.8;
  }
}

function slateRoof(parent, x, eaves, z, halfWidth, length, rise) {
  const angle = Math.atan2(rise, halfWidth);
  const slope = Math.hypot(halfWidth, rise);
  const rows = 9, columns = 12;
  const matrix = new T.Object3D();
  const tiles = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1),
    new T.MeshStandardMaterial({ roughness: 0.92 }), rows * (columns + 1) * 2);
  tiles.name = 'slate-shingle-roof';
  const tints = [0x444953, 0x555e65, 0x646875, 0x5c6168, 0x73747a].map(c => new T.Color(c));
  let count = 0;
  for (const side of [-1, 1]) {
    box(parent, new T.MeshStandardMaterial({ color: 0x363b44, roughness: 0.91 }),
      x + side * halfWidth / 2, eaves + rise / 2, z, slope + 0.08, 0.14, length).rotation.z = -side * angle;
    for (let row = 0; row < rows; row++) {
      const f = (row + 0.50) / rows;
      for (let col = -1; col < columns; col++) {
        const start = Math.max(0, col + (row % 2) * 0.5);
        const end = Math.min(columns, col + 1 + (row % 2) * 0.5);
        if (end <= start) continue;
        matrix.position.set(x + side * halfWidth * f, eaves + rise * (1 - f) + 0.10,
          z - length / 2 + (start + end) * length / (2 * columns));
        matrix.rotation.z = -side * angle;
        matrix.scale.set(slope / rows + 0.065, 0.061, (end - start) * length / columns - 0.018);
        matrix.updateMatrix();
        tiles.setMatrixAt(count, matrix.matrix);
        tiles.setColorAt(count++, tints[(row * 7 + col * 13 + 34 + side) % tints.length]);
      }
    }
  }
  tiles.count = count;
  parent.add(tiles);
}

function cabinLogs(hut, material, x, z, w, d, floorY) {
  const pieces = [];
  const log = (from, to, cross, y, alongZ) => {
    const geometry = new T.CylinderGeometry(0.16, 0.16, to - from, 8);
    const middle = (from + to) / 2;
    if (alongZ) geometry.rotateX(Math.PI / 2).translate(cross, y, middle);
    else geometry.rotateZ(Math.PI / 2).translate(middle, y, cross);
    pieces.push(geometry);
  };
  for (let row = 0; row < 10; row++) {
    const y = floorY + 0.155 + row * 0.304;
    const windowRow = y > floorY + 0.94 && y < floorY + 2.06;
    const l = x - w / 2 + 0.11, r = x + w / 2 - 0.11;
    const f = z - d / 2 - 0.027, b = z + d / 2 + 0.027;
    if (y > floorY + 2.07) log(l, r, f, y, false);
    else {
      const inside = windowRow ? 1.5 : 0.51;
      log(l, x - inside, f, y, false);
      log(x + inside, r, f, y, false);
    }
    if (windowRow) {
      log(l, x - 0.5, b, y, false);
      log(x + 0.5, r, b, y, false);
    } else log(l, r, b, y, false);
    for (const side of [-1, 1]) {
      const wall = x + side * (w / 2 + 0.025);
      if (windowRow) {
        log(f + 0.18, z, wall, y, true);
        log(z + 1.0, b - 0.17, wall, y, true);
      } else log(f + 0.18, b - 0.17, wall, y, true);
    }
  }
  const siding = new T.Mesh(mergeGeometries(pieces), material);
  siding.name = 'rounded-cabin-logs';
  hut.add(siding);
  for (const piece of pieces) piece.dispose();
}

export function refineIslandBuildings(model, info) {
  if (!info?.hut || !info.stall || !info.jetty) return null;
  const { x0, z0, w, d, floorY } = info.hut;
  const x = x0 + w / 2, z = z0 + d / 2;
  const eaves = floorY + 3.01, halfWidth = w / 2 + 0.48, rise = 2.55, length = d + 1.08;
  const stand = info.stall;
  const pitched = new T.Group();
  pitched.name = 'flower-island-buildings';
  model.add(pitched);
  const hut = new T.Group(), market = new T.Group();
  hut.name = 'timber-hut-exterior';
  market.name = 'flower-stand-exterior';
  pitched.add(hut, market);
  const finish = (color, roughness = 0.94) => new T.MeshStandardMaterial({ color, roughness });
  const honey = detailBuildingMaterial(finish(0xa87c51));
  const timber = detailBuildingMaterial(finish(0x704c34));
  const lightWood = detailBuildingMaterial(finish(0xc19969));
  const cap = finish(0xa18570);
  const earth = finish(0x4b3226);
  const palette = {
    leaf: finish(0x50723a), blooms: [0xe9a750, 0xae62a8, 0xe67e73, 0xf3db9e].map(c => finish(c)),
  };
  const stallRoof = (px, py, pz) => px >= stand.x - 1.2 && px <= stand.x + 2.2
    && pz >= stand.z - 0.65 && pz <= stand.z + 2.6 && py >= stand.y + 4;
  discardFaces(model.getObjectByName('world_roof'), (px, py, pz) => stallRoof(px, py, pz)
    || (px >= x0 - 1 && px <= x0 + w + 1 && pz >= z0 - 1 && pz <= z0 + d + 1 && py >= floorY + 3));
  discardFaces(model.getObjectByName('world_planks'), stallRoof);
  discardFaces(model.getObjectByName('world_wood'), (px, py, pz) =>
    px >= stand.x - 1.01 && px <= stand.x + 2.01 && pz >= stand.z - 0.51
    && pz <= stand.z + 1.51 && py >= stand.y + 1);

  slateRoof(hut, x, eaves, z, halfWidth, length, rise);
  cabinLogs(hut, honey, x, z, w, d, floorY);
  box(hut, timber, x, eaves + rise + 0.11, z, 0.18, 0.16, length + 0.07);
  const doubleTimber = honey.clone();
  doubleTimber.side = T.DoubleSide;
  detailBuildingMaterial(doubleTimber);
  for (const end of [-1, 1]) {
    const facade = z + end * (d / 2 + 0.026);
    const rake = z + end * (length / 2 + 0.025);
    gable(hut, doubleTimber, x, eaves, facade, w / 2, rise - 0.30);
    trim(hut, timber, [x - halfWidth, eaves, rake], [x, eaves + rise + 0.04, rake], 0.19);
    trim(hut, timber, [x + halfWidth, eaves, rake], [x, eaves + rise + 0.04, rake], 0.19);
    box(hut, timber, x, eaves + 0.025, facade, w + 0.08, 0.15, 0.17);
    const glass = finish(0x415c61, 0.28);
    box(hut, timber, x, eaves + 0.82, facade + end * 0.03, 0.87, 0.95, 0.16);
    box(hut, glass, x, eaves + 0.82, facade + end * 0.126, 0.66, 0.73, 0.032);
    box(hut, lightWood, x, eaves + 0.82, facade + end * 0.15, 0.062, 0.73, 0.035);
    box(hut, lightWood, x, eaves + 0.82, facade + end * 0.15, 0.66, 0.063, 0.035);
  }
  for (const side of [-1, 1]) {
    const corner = x + side * (w / 2 - 0.05);
    for (let row = 0; row < 9; row++) {
      const cy = floorY + 0.15 + row * 0.33;
      const log = new T.Mesh(new T.CylinderGeometry(0.149, 0.149, 0.39, 10), row % 3 ? honey : lightWood);
      log.rotation.x = Math.PI / 2;
      log.position.set(corner, cy, z0 + 0.035 + (row % 2) * 0.055);
      hut.add(log);
    }
    box(hut, timber, corner, floorY + 1.53, z0 - 0.13, 0.16, 3.02, 0.14);
    const windowX = x + side;
    box(hut, timber, windowX, floorY + 0.92, z0 - 0.21, 1.20, 0.11, 0.44);
    flowerBox(hut, lightWood, earth, palette, windowX, floorY + 1.0, z0 - 0.31, 0.83);
  }
  // The original door and glass remain the gameplay entry points.
  for (const side of [-1, 1]) {
    box(hut, timber, x + side * 0.56, floorY + 1.04, z0 - 0.046, 0.12, 2.12, 0.13);
  }
  box(hut, timber, x, floorY + 2.15, z0 - 0.047, 1.24, 0.17, 0.19);
  const porchTop = floorY + 0.024;
  for (let i = 0; i < 8; i++) {
    box(hut, i % 3 ? honey : lightWood, x - 0.50, porchTop, z0 - 1.86 + i * 0.241, 1.98, 0.04, 0.225);
  }
  const chimney = finish(0xad9a81);
  detailIslandSurface(chimney, 'stone');
  const chimneyX = x + 1.78, chimneyZ = z0 + 1.16;
  box(hut, chimney, chimneyX, eaves + 1.44, chimneyZ, 0.68, 2.93, 0.72);
  box(hut, cap, chimneyX, eaves + 2.99, chimneyZ, 0.86, 0.17, 0.90);
  box(hut, earth, chimneyX, eaves + 3.08, chimneyZ, 0.54, 0.03, 0.56);

  const msx = stand.x + 0.5, msz = stand.z + 0.45;
  const marketFloor = stand.y + 1, marketEaves = stand.y + 3.28;
  const deck = box(market, timber, msx, marketFloor - 0.067, stand.z + 0.5, 3.02, 0.15, 2.05);
  deck.name = 'world_market_deck';
  for (let i = 0; i < 9; i++) {
    box(market, i % 3 ? honey : lightWood, msx, marketFloor + 0.008,
      msz - 0.88 + i * 0.22, 2.96, 0.042, 0.21);
  }
  for (const dx of [-1.28, 1.28]) {
    for (const dz of [-0.76, 0.86]) {
      box(market, timber, msx + dx, (marketFloor + marketEaves) / 2, msz + dz, 0.21,
        marketEaves - marketFloor, 0.23);
      trim(market, honey, [msx + dx, marketEaves - 0.42, msz + dz],
        [msx + dx * 0.70, marketEaves - 0.08, msz + dz], 0.11);
    }
  }
  const canvas = [finish(0xd4b77f), finish(0xa45049)];
  const stripCount = 11;
  for (let i = 0; i < stripCount; i++) {
    const stripX = msx + (i - (stripCount - 1) / 2) * 0.315;
    const material = canvas[i % 2];
    for (const side of [-1, 1]) {
      const panel = box(market, material, stripX, marketEaves + 0.30, msz + side * 0.64, 0.319, 0.075, 1.44);
      panel.rotation.x = side * 0.44;
      box(market, material, stripX, marketEaves - 0.083, msz + side * 1.27, 0.317,
        i % 2 ? 0.17 : 0.23, 0.055);
    }
  }
  box(market, timber, msx, marketFloor + 1.015, stand.z + 1.02, 2.97, 0.15, 0.82);
  box(market, lightWood, msx, marketFloor + 1.12, stand.z + 1.03, 3.08, 0.10, 0.92);
  flowerBox(market, timber, earth, palette, msx - 0.84, marketFloor + 1.18, stand.z + 1.15, 0.83);
  flowerBox(market, timber, earth, palette, msx + 0.84, marketFloor + 1.18, stand.z + 1.15, 0.83);
  const sign = box(market, timber, msx, marketEaves - 0.22, msz + 1.29, 0.63, 0.34, 0.09);
  sign.name = 'flower-stand-sign';
  const emblem = finish(0xecc77c);
  for (const [dx, dy] of [[0, 0], [-0.085, 0], [0.085, 0], [0, 0.08], [0, -0.08]]) {
    box(market, emblem, msx + dx, marketEaves - 0.22 + dy, msz + 1.351, 0.080, 0.072, 0.024);
  }

  const brass = finish(0x42372b);
  const glass = new T.MeshStandardMaterial({ color: 0xca9b50, emissive: 0xff9652, emissiveIntensity: 0 });
  const lightX = x + 0.72, lightY = floorY + 1.88, lightZ = z0 - 0.25;
  box(hut, glass, lightX, lightY, lightZ, 0.15, 0.22, 0.16);
  box(hut, brass, lightX, lightY + 0.14, lightZ, 0.22, 0.055, 0.23);
  box(hut, brass, lightX, lightY - 0.14, lightZ, 0.20, 0.052, 0.22);
  const lantern = new T.PointLight(0xffb469, 0, 5, 2);
  lantern.name = 'hut-porch-lantern';
  lantern.position.set(lightX, lightY - 0.02, lightZ - 0.10);
  hut.add(lantern);
  return night => {
    glass.emissiveIntensity = night * 1.45;
    lantern.intensity = night * 9.5;
  };
}
