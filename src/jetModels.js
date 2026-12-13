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

// Cross-sections ordered from tail to nose. All models use +Z forward.
export function airframeGeometry(sections) {
  return new THREE.LatheGeometry(sections.map(([z, radius]) => new THREE.Vector2(radius, z)), 24)
    .rotateX(Math.PI / 2);
}

export function wingGeometry(outline, thickness) {
  const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, z)));
  return new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false })
    .translate(0, 0, -thickness / 2).rotateX(Math.PI / 2);
}

function wing(group, color, side, x, y, root, tip, sweep, chord, thickness = 0.09) {
  const edge = [[x, root], [tip, root - sweep], [tip, root - sweep - chord * 0.44], [x, root - chord]];
  return part(group, wingGeometry(edge.map(([w, z]) => [w * side, z]), thickness), color, 0, y, 0);
}

function canopy(group, y, z, width, height, length) {
  return part(group, new THREE.SphereGeometry(1, 16, 8).scale(width, height, length), GLASS, 0, y, z);
}

function wheels(group, x, z) {
  const tire = part(group, new THREE.CylinderGeometry(0.127, 0.127, 0.105, 12),
    0x292d34, x, -0.65, z);
  tire.rotation.z = Math.PI / 2;
  const hub = part(group, new THREE.CylinderGeometry(0.069, 0.069, 0.111, 10),
    0xa5adb0, x, -0.65, z);
  hub.rotation.z = Math.PI / 2;
}

function navLight(group, side, x, y, z) {
  const color = side < 0 ? 0xea665a : 0x71d4ad;
  const lamp = part(group, new THREE.SphereGeometry(0.068, 8, 5), color, x * side, y, z);
  lamp.material.emissive.setHex(color);
  lamp.material.emissiveIntensity = 0.48;
}
const tube = (group, color, x, y, z, front, back, length) => {
  const mesh = part(group, new THREE.CylinderGeometry(front, back, length, 10), color, x, y, z);
  mesh.rotation.x = Math.PI / 2;
  return mesh;
};

export function buildCitation() {
  const group = new THREE.Group();
  const trim = 0x428596;
  part(group, airframeGeometry([[-2.86, 0], [-2.56, 0.18], [-1.83, 0.47], [1.42, 0.52],
    [2.09, 0.44], [2.52, 0.29], [2.77, 0.15], [2.87, 0]]), WHITE, 0, 0, 0);
  canopy(group, 0.39, 1.68, 0.365, 0.115, 0.51);
  const fin = part(group, wingGeometry([[0.33, -1.73], [1.24, -2.22], [1.24, -2.68], [0.33, -2.56]], 0.09), trim, 0, 0, 0);
  fin.rotation.z = Math.PI / 2;
  for (const side of [-1, 1]) {
    wing(group, WHITE, side, 0, -0.18, 0.66, 3.15, 0.93, 1.36);
    wing(group, WHITE, side, 0, 1.24, -2.14, 1.16, 0.28, 0.53);
    navLight(group, side, 3.13, -0.15, -0.36);
    box(group, trim, side * 0.499, -0.035, -0.28, 0.038, 0.08, 3.33);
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
    wheels(gear, x, z);
  }
  group.add(gear);
}

export function buildHarrier() {
  const group = new THREE.Group();
  const paint = 0x7d8f87;
  part(group, airframeGeometry([[-2.35, 0], [-2.05, 0.19], [-1.4, 0.40], [0.48, 0.54],
    [1.54, 0.43], [2.12, 0.3], [2.53, 0.09], [2.6, 0]]), paint, 0, 0, 0);
  canopy(group, 0.39, 1.1, 0.33, 0.22, 0.63);
  const fin = part(group, wingGeometry([[0.24, -1.16], [1.14, -1.85], [1.15, -2.23], [0.24, -2.16]], 0.095), paint, 0, 0, 0);
  fin.rotation.z = Math.PI / 2;
  const nozzles = new THREE.Group();
  nozzles.name = 'nozzles';
  for (const side of [-1, 1]) {
    const panel = wing(group, paint, side, 0.17, 0.08, 0.43, 2.61, 1.06, 1.59, 0.13);
    panel.rotation.z = side * -0.055;
    wing(group, paint, side, 0.06, -0.11, -1.48, 1.11, 0.36, 0.65);
    navLight(group, side, 2.55, -0.033, -0.78);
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
  part(group, airframeGeometry([[-3.76, 0], [-3.45, 0.22], [-2.66, 0.62], [-2.13, 0.76],
    [2.02, 0.76], [2.86, 0.65], [3.41, 0.4], [3.71, 0.18], [3.77, 0]]), WHITE, 0, 0.03, 0);
  canopy(group, 0.53, 2.8, 0.47, 0.104, 0.38);
  const fin = part(group, wingGeometry([[0.43, -1.92], [1.84, -2.91], [1.88, -3.56], [0.4, -3.41]], 0.13), blue, 0, 0, 0);
  fin.rotation.z = Math.PI / 2;
  for (const side of [-1, 1]) {
    wing(group, WHITE, side, 0.2, -0.22, 0.84, 3.9, 1.48, 1.96, 0.13);
    wing(group, WHITE, side, 0.12, 0.26, -2.56, 1.47, 0.51, 0.82);
    box(group, blue, side * 3.86, -0.03, -0.91, 0.08, 0.39, 0.51).rotation.z = -side * 0.32;
    navLight(group, side, 3.85, -0.19, -0.69);
    tube(group, blue, side * 1.45, -0.41, 0.27, 0.31, 0.25, 1.15);
    tube(group, GLASS, side * 1.45, -0.41, 0.85, 0.24, 0.24, 0.045);
    for (let i = 0; i < 10; i++) box(group, GLASS, side * 0.722, 0.28, 1.95 - i * 0.45, 0.055, 0.145, 0.21);
    for (const z of [-1.98, 2.15]) box(group, blue, side * 0.743, 0.02, z, 0.055, 0.49, 0.27);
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
