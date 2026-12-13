import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three';

const WHITE = 0xeae8df;
const GLASS = 0x344b65;

function part(group, geometry, color, x, y, z) {
  const object = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color }));
  object.position.set(x, y, z);
  group.add(object);
  return object;
}

const box = (group, color, x, y, z, w, h, d) =>
  part(group, new THREE.BoxGeometry(w, h, d), color, x, y, z);
const tube = (group, color, x, y, z, front, back, length) => {
  const mesh = part(group, new THREE.CylinderGeometry(front, back, length, 10), color, x, y, z);
  mesh.rotation.x = Math.PI / 2;
  return mesh;
};

export function buildCitation() {
  const group = new THREE.Group();
  const trim = 0x428596;
  tube(group, WHITE, 0, 0, 0, 0.53, 0.46, 4.8);
  tube(group, WHITE, 0, 0, 2.54, 0.12, 0.53, 0.62);
  tube(group, WHITE, 0, 0, -2.55, 0.46, 0.12, 0.7);
  box(group, GLASS, 0, 0.48, 1.88, 0.68, 0.19, 0.55);
  box(group, trim, 0, 0.62, -2.24, 0.15, 1.25, 0.68);
  box(group, WHITE, 0, 1.24, -2.45, 2.35, 0.1, 0.5);
  for (const side of [-1, 1]) {
    box(group, WHITE, side * 1.6, -0.19, -0.15, 3.3, 0.12, 0.84).rotation.y = side * 0.28;
    tube(group, WHITE, side * 0.72, 0.18, -1.61, 0.26, 0.2, 1.15);
    tube(group, GLASS, side * 0.72, 0.18, -1.015, 0.19, 0.19, 0.04);
    for (let i = 0; i < 5; i++) box(group, GLASS, side * 0.49, 0.19, 1.02 - i * 0.43, 0.055, 0.15, 0.22);
  }
  addGear(group, 1.35, 0.7);
  return group;
}

function addGear(group, nose, spread) {
  const gear = new THREE.Group();
  gear.name = 'gear';
  for (const [x, z] of [[0, nose], [-spread, -0.38], [spread, -0.38]]) {
    box(gear, 0x838b91, x, -0.52, z, 0.09, 0.46, 0.1);
    box(gear, 0x292d34, x, -0.7, z, 0.15, 0.19, 0.23);
  }
  group.add(gear);
}

export function buildHarrier() {
  const group = new THREE.Group();
  const paint = 0x7d8f87;
  tube(group, paint, 0, 0, 0, 0.54, 0.42, 4.0);
  tube(group, paint, 0, 0, 2.24, 0.10, 0.54, 0.6);
  box(group, GLASS, 0, 0.46, 1.29, 0.69, 0.25, 0.65);
  box(group, paint, 0, 0.45, -1.73, 0.12, 1.2, 0.85);
  box(group, paint, 0, -0.07, -1.74, 2.1, 0.12, 0.54);
  const nozzles = new THREE.Group();
  nozzles.name = 'nozzles';
  for (const side of [-1, 1]) {
    box(group, paint, side * 1.40, -0.06, -0.35, 2.5, 0.15, 1.12).rotation.y = side * 0.33;
    tube(group, GLASS, side * 0.56, 0.12, 0.78, 0.29, 0.19, 0.51);
    for (const z of [-0.82, 0.12]) tube(nozzles, 0x373e42, side * 0.59, -0.19, z, 0.16, 0.2, 0.28);
  }
  group.add(nozzles);
  addGear(group, 1.37, 1.18);
  return group;
}

export function buildA320() {
  const group = new THREE.Group();
  const blue = 0x3a6590;
  tube(group, WHITE, 0, 0.03, 0, 0.76, 0.68, 6.1);
  tube(group, WHITE, 0, 0.03, 3.32, 0.16, 0.76, 0.64);
  tube(group, WHITE, 0, 0.03, -3.37, 0.68, 0.14, 0.78);
  box(group, GLASS, 0, 0.7, 2.71, 0.96, 0.19, 0.4);
  box(group, blue, 0, 0.97, -2.71, 0.19, 1.83, 1.1).rotation.x = -0.29;
  box(group, WHITE, 0, 0.37, -2.87, 2.9, 0.11, 0.74);
  for (const side of [-1, 1]) {
    box(group, WHITE, side * 2.02, -0.25, -0.32, 3.74, 0.14, 1.33).rotation.y = side * 0.34;
    tube(group, blue, side * 1.45, -0.41, 0.27, 0.31, 0.25, 1.15);
    tube(group, GLASS, side * 1.45, -0.41, 0.85, 0.24, 0.24, 0.045);
    for (let i = 0; i < 10; i++) box(group, GLASS, side * 0.71, 0.28, 1.95 - i * 0.45, 0.06, 0.15, 0.22);
  }
  addGear(group, 2.16, 0.68);
  return group;
}

export const JET_BUILDERS = { citation: buildCitation, harrier: buildHarrier, a320: buildA320 };

// Available public GLBs use metres and +Z forward, with optional gear,
// nozzles, cabin and seat nodes. Missing assets keep the code-built model.
const optionalModels = import.meta.glob('../public/models/{citation,harrier,a320}.glb', { query: '?url', import: 'default' });

export function buildFleetModel(id) {
  const fallback = JET_BUILDERS[id]();
  const file = optionalModels[`../public/models/${id}.glb`];
  if (!file) return fallback;
  const model = new THREE.Group();
  model.add(fallback);
  file().then(url => new GLTFLoader().loadAsync(url)).then(({ scene }) => {
    model.remove(fallback);
    model.add(scene);
  }).catch(() => { /* Keep the primitive aircraft. */ });
  return model;
}
