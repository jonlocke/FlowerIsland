import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { detailBuildingMaterial } from './house.js';
import { discardFaces } from './islandBuildings.js';

export function rebuildPier(model, jetty) {
  if (!jetty) return null;
  const { x, y, z } = jetty;
  const deckStart = z - 3;
  const deckEnd = z + 1;
  const planks = model.getObjectByName('world_planks');
  if (!planks?.geometry.index) return null;
  const pierFootprint = (px, pz) => px >= x - 0.001 && px <= x + 1.001
    && pz >= deckStart - 0.001 && pz <= deckEnd + 0.001;
  discardFaces(planks, (px, py, pz) => pierFootprint(px, pz) && py <= y + 0.01);
  discardFaces(model.getObjectByName('world_wood'), (px, py, pz) =>
    pierFootprint(px, pz) && py < y - 0.01);

  restoreSeabed(model, x, deckStart, deckEnd, y);
  attachPierDeck(model, jetty, 'world_pier_deck');
  return createWeatheredPier(jetty);
}

function restoreSeabed(model, x, start, end, deckY) {
  const sand = model.getObjectByName('world_sand');
  if (!sand?.geometry.index) return;
  const geometry = sand.geometry;
  const positions = Array.from(geometry.getAttribute('position').array);
  const normals = Array.from(geometry.getAttribute('normal').array);
  const indices = Array.from(geometry.index.array);
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0));
  model.updateMatrixWorld(true);
  for (let z = start; z < end; z++) {
    ray.ray.origin.set(x + 0.5, deckY, z + 0.5);
    if (ray.intersectObject(sand).length) continue;
    const i = positions.length / 3;
    positions.push(x, 0, z, x, 0, z + 1, x + 1, 0, z + 1, x + 1, 0, z);
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
}

export function attachPierDeck(model, { x, y, z }, name) {
  // A continuous surface keeps the fishing route walkable despite the uneven boards.
  const collision = new T.Mesh(new T.PlaneGeometry(1.27, 4),
    new T.MeshBasicMaterial({ visible: false, side: T.DoubleSide }));
  collision.name = name;
  collision.position.set(x + 0.455, y, z - 1);
  collision.rotation.x = -Math.PI / 2;
  model.add(collision);
}

export function createWeatheredPier({ x, y, z }) {
  const deckStart = z - 3;
  const deckEnd = z + 1;
  const pier = new T.Group();
  pier.name = 'weathered-fishing-pier';
  const { plankMaterials, piling, rope, iron } = pierMaterials();

  const box = (material, width, height, depth, px, py, pz) => {
    const mesh = new T.Mesh(new T.BoxGeometry(width, height, depth), material);
    mesh.position.set(px, py, pz);
    pier.add(mesh);
    return mesh;
  };
  const beam = (material, start, end, width) => {
    const center = start.clone().lerp(end, 0.5);
    const direction = end.clone().sub(start);
    const mesh = box(material, width, direction.length(), width, center.x, center.y, center.z);
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), direction.normalize());
    return mesh;
  };
  const count = 17;
  const pitch = (deckEnd - deckStart) / count;
  for (let i = 0; i < count; i++) {
    const offset = Math.sin(i * 2.84);
    const px = x + 0.455 + offset * 0.048;
    const pz = deckStart + (i + 0.5) * pitch;
    const board = box(plankMaterials[(i * 7 + 2) % plankMaterials.length],
      1.37 + Math.sin(i * 0.83) * 0.11, 0.094, pitch - 0.009, px, y - 0.044 + offset * 0.012, pz);
    board.rotation.set(offset * 0.026, Math.sin(i * 1.7) * 0.036, offset * 0.013);
    for (const side of [-1, 1]) {
      box(iron, 0.026, 0.009, 0.023, px + side * 0.51, y + 0.009 + offset * 0.012, pz);
    }
  }
  for (const side of [-1, 1]) {
    const px = x + 0.455 + side * 0.44;
    box(piling, 0.12, 0.135, 4.02, px, y - 0.152, (deckStart + deckEnd) / 2);
    for (const [i, depth] of [0.42, 1.61, 2.76, 3.66].entries()) {
      const pz = deckStart + depth;
      const high = side === 1 && i > 1 ? 0.58 : i === 0 ? 0.15 : 0.10;
      beam(piling, new T.Vector3(px + side * (0.13 - 0.035 * i), y - 2.32, pz + 0.075 * (i - 1)),
        new T.Vector3(px + side * 0.13, y + high, pz), 0.16 + (i % 2) * 0.025);
      if (i === 0) continue;
      beam(piling, new T.Vector3(px, y - 0.81, pz - 0.95),
        new T.Vector3(px + side * 0.115, y - 0.19, pz), 0.072);
    }
  }
  const ropeX = x + 1.025;
  const tieA = new T.Vector3(ropeX, y + 0.47, deckStart + 2.76);
  const tieB = new T.Vector3(ropeX, y + 0.47, deckStart + 3.66);
  const sag = tieA.clone().lerp(tieB, 0.5);
  sag.y -= 0.18;
  pier.add(new T.Mesh(new T.TubeGeometry(new T.QuadraticBezierCurve3(tieA, sag, tieB), 10, 0.017, 5), rope));
  for (const post of [tieA, tieB]) {
    for (let i = 0; i < 3; i++) box(rope, 0.195, 0.018, 0.196, post.x, post.y - 0.032 + i * 0.022, post.z);
  }
  pier.traverse(mesh => {
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });
  return pier;
}

function pierMaterials() {
  const plankMaterials = [0x8e775b, 0x968266, 0x76624c, 0xa58d70, 0x7a7568]
    .map(color => detailBuildingMaterial(new T.MeshStandardMaterial({ color, roughness: 0.92 })));
  const piling = detailBuildingMaterial(new T.MeshStandardMaterial({ color: 0x605140, roughness: 0.98 }));
  const rope = new T.MeshStandardMaterial({ color: 0x9f855d, roughness: 1 });
  const iron = new T.MeshStandardMaterial({ color: 0x403c35, roughness: 0.81 });

  return { plankMaterials, piling, rope, iron };
}

export function createWeatheredBridge(x, y, start, end, width) {
  const bridge = new T.Group();
  bridge.name = 'Weathered bridge deck and rope rails';
  const { plankMaterials, piling, rope, iron } = pierMaterials();
  const parts = new Map();
  function add(material, geometry) {
    if (!parts.has(material)) parts.set(material, []);
    parts.get(material).push(geometry);
  }
  function box(material, w, h, d, px, py, pz, yaw = 0) {
    add(material, new T.BoxGeometry(w, h, d).rotateY(yaw).translate(px, py, pz));
  }
  const length = end - start;
  const count = Math.round(length / 0.235);
  const pitch = length / count;
  for (let i = 0; i < count; i++) {
    const z = start + (i + 0.5) * pitch;
    const offset = Math.sin(i * 2.84) * 0.035;
    const top = y + offset * 0.12;
    box(plankMaterials[i % plankMaterials.length], width + 0.14 + offset, 0.095,
      pitch - 0.01, x + offset, top - 0.0475, z, offset * 0.13);
    for (const side of [-1, 1]) {
      box(iron, 0.032, 0.009, 0.03, x + side * (width / 2 - 0.24), top, z);
    }
  }
  const spans = Math.ceil(length / 2.4);
  for (const side of [-1, 1]) {
    const railX = x + side * (width / 2 + 0.025);
    box(piling, 0.17, 0.20, length, x + side * (width / 2 - 0.24), y - 0.18, (start + end) / 2);
    let previous;
    for (let i = 0; i <= spans; i++) {
      const z = start + 0.28 + (length - 0.56) * i / spans;
      const height = 0.88 + Math.sin(i * 1.8) * 0.035;
      const bottom = i % 2 === 0 ? 0.9 : y - 0.35;
      const top = y + height;
      box(piling, 0.16, top - bottom, 0.18, railX, (top + bottom) / 2, z, Math.sin(i) * 0.05);
      const tie = new T.Vector3(railX, top - 0.14, z);
      for (let wrap = -1; wrap <= 1; wrap++) {
        box(rope, 0.181, 0.018, 0.201, railX, tie.y + wrap * 0.023, z);
      }
      if (previous) {
        const sag = previous.clone().lerp(tie, 0.5);
        sag.y -= 0.37;
        add(rope, new T.TubeGeometry(new T.QuadraticBezierCurve3(previous, sag, tie), 8, 0.024, 5));
      }
      if (i % 2 === 0 && side === 1) box(piling, width + 0.34, 0.2, 0.24, x, y - 0.31, z);
      previous = tie;
    }
  }
  for (const [material, geometries] of parts) {
    const mesh = new T.Mesh(mergeGeometries(geometries), material);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    bridge.add(mesh);
    for (const geometry of geometries) geometry.dispose();
  }
  return bridge;
}
