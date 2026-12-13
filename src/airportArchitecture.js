import * as T from 'three';
import { detailIslandSurface } from './islandSurfaces.js';

const FINISHES = {
  volcanic: { wall: 0xa39a8e, skirt: 0x5e5650, trim: 0x343a3c, accent: 0xd48d4b, title: 'VOLCANIC' },
  icy: { wall: 0xd4e2e9, skirt: 0x7d97a7, trim: 0x3b576b, accent: 0x78b7c9, title: 'NORTH POLE' },
  coastal: { wall: 0xd7cbb6, skirt: 0x8e8476, trim: 0x3e5c60, accent: 0x6b9c95, title: 'COASTAL' },
};

function exterior(color, metalness, roughness, pattern) {
  const material = new T.MeshStandardMaterial({ color, metalness, roughness });
  if (pattern) detailIslandSurface(material, pattern);
  return material;
}

function box(parent, material, w, h, d, x, y, z) {
  const part = new T.Mesh(new T.BoxGeometry(w, h, d), material);
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

function sign(parent, label, width, height, x, y, z, rotation) {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 92;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#25343a';
  ctx.fillRect(0, 0, 512, 92);
  ctx.fillStyle = '#e6f0ed';
  ctx.font = 'bold 49px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 48, 478);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshBasicMaterial({ map });
  const placard = new T.Mesh(new T.PlaneGeometry(width, height), material);
  placard.name = 'airport-placard';
  placard.position.set(x, y, z);
  placard.rotation.y = rotation;
  placard.userData.noShadow = true;
  parent.add(placard);
}

export function createTerminalShell(name) {
  const group = new T.Group();
  group.name = 'airport-terminal-shell';
  const finish = FINISHES[name];
  const cladding = exterior(finish.wall, 0.18, 0.75, 'airportPanels');
  const skirt = exterior(finish.skirt, 0, 0.89, 'airportStone');
  const frame = exterior(finish.trim, 0.35, 0.48);
  const roof = exterior(finish.trim, 0.42, 0.55, 'airportPanels');
  const accent = exterior(finish.accent, 0.25, 0.57);
  const terrazzo = exterior(0xc4c7c4, 0, 0.75, 'airportStone');
  const glass = new T.MeshStandardMaterial({
    color: 0x85abbc, roughness: 0.22, metalness: 0.13, transparent: true, opacity: 0.56,
    depthWrite: false,
  });

  box(group, terrazzo, 7, 0.2, 6, 0, 0.1, 0).name = 'flight_terminal_floor';
  const threshold = box(group, terrazzo, Math.hypot(1, 0.2), 0.1, 2.2, -4, 0.05, 0);
  threshold.rotation.z = Math.atan2(0.2, 1);
  threshold.name = 'flight_terminal_threshold';
  box(group, terrazzo, 0.88, 0.045, 2.1, -4.92, 0.018, 0);

  for (const side of [-1, 1]) {
    const z = side * 2.05;
    box(group, skirt, 0.20, 0.69, 1.9, -3.4, 0.545, z);
    box(group, cladding, 0.20, 0.69, 1.9, -3.4, 2.255, z);
    box(group, glass, 0.10, 1.02, 1.72, -3.42, 1.4, z).userData.noShadow = true;
    for (const zc of [side * 1.15, z, side * 2.94]) {
      box(group, frame, 0.24, 1.06, 0.06, -3.41, 1.40, zc);
    }
    box(group, frame, 0.29, 0.07, 1.9, -3.42, 0.885, z);
    box(group, accent, 0.26, 0.08, 1.9, -3.41, 1.93, z);
    box(group, frame, 0.28, 2.20, 0.12, -3.43, 1.30, side * 1.16);
  }
  box(group, cladding, 0.20, 0.22, 2.2, -3.4, 2.51, 0);
  box(group, frame, 0.37, 0.10, 2.37, -3.47, 2.45, 0);
  box(group, cladding, 0.20, 2.4, 6, 3.4, 1.4, 0);

  for (const z of [-2.9, 2.9]) {
    box(group, cladding, 2, 2.4, 0.2, -2.5, 1.4, z);
    box(group, cladding, 2, 2.4, 0.2, 2.5, 1.4, z);
    box(group, skirt, 3, 0.87, 0.2, 0, 0.635, z);
    box(group, cladding, 3, 0.50, 0.2, 0, 2.35, z);
    box(group, glass, 3, 1.03, 0.085, 0, 1.585, z).userData.noShadow = true;
    for (const x of [-1.5, -0.75, 0, 0.75, 1.5]) {
      box(group, frame, 0.056, 1.07, 0.24, x, 1.585, z);
    }
    box(group, frame, 3.07, 0.06, 0.25, 0, 1.06, z);
    box(group, accent, 6.94, 0.075, 0.23, 0, 2.47, z);
  }

  box(group, frame, 7.65, 0.16, 6.66, 0, 2.68, 0);
  box(group, roof, 7.36, 0.19, 6.43, 0, 2.81, 0);
  for (const side of [-1, 1]) {
    const canopy = box(group, roof, 7.49, 0.10, 3.31, 0, 2.96, side * 1.62);
    canopy.rotation.x = side * 0.075;
    for (let i = 0; i < 10; i++) {
      box(group, frame, 0.034, 0.034, 3.31, -3.46 + i * 0.77, 3.02, side * 1.62).rotation.x = side * 0.075;
    }
  }
  box(group, frame, 7.55, 0.10, 0.16, 0, 3.10, 0);
  const awning = box(group, roof, 1.17, 0.115, 2.89, -3.98, 2.82, 0);
  awning.rotation.z = 0.045;
  box(group, accent, 0.14, 0.125, 2.91, -4.55, 2.79, 0);
  box(group, frame, 0.11, 0.45, 2.99, -3.7, 3.145, 0);
  sign(group, finish.title + ' TERMINAL', 2.85, 0.39, -3.76, 3.15, 0, -Math.PI / 2);
  const lamp = new T.MeshStandardMaterial({ color: 0xe9e2cc, emissive: 0xffc888, emissiveIntensity: 0.52 });
  box(group, lamp, 0.11, 0.03, 1.85, -3.92, 2.743, 0);
  return group;
}

export function createControlTower(name) {
  const tower = new T.Group();
  tower.name = 'air-traffic-control-tower-' + name;
  tower.position.set(6.6, 3, 13.8);
  const finish = FINISHES[name];
  const body = exterior(finish.wall, 0.11, 0.81, 'airportPanels');
  const frame = exterior(finish.trim, 0.35, 0.49);
  const skirt = exterior(finish.skirt, 0, 0.87, 'airportStone');
  const accent = exterior(finish.accent, 0.24, 0.63);
  const glass = new T.MeshStandardMaterial({
    color: 0x638b9e, roughness: 0.19, metalness: 0.25, emissive: 0x345766, emissiveIntensity: 0.40,
  });
  const beacon = new T.MeshStandardMaterial({ color: 0xffb078, emissive: 0xe94421, emissiveIntensity: 1.05 });
  const ring = (top, bottom, height, y, material) => {
    const part = new T.Mesh(new T.CylinderGeometry(top, bottom, height, 8).rotateY(Math.PI / 8), material);
    part.position.y = y;
    tower.add(part);
    return part;
  };
  box(tower, skirt, 2.46, 0.25, 2.31, 0, 0.125, 0);
  box(tower, body, 1.48, 4.77, 1.51, 0, 2.59, 0);
  box(tower, frame, 0.58, 1.15, 0.075, 0, 0.815, 0.786);
  box(tower, skirt, 0.76, 0.13, 0.33, 0, 0.20, 0.96);
  for (const x of [-0.74, 0.74]) for (const z of [-0.75, 0.75]) {
    box(tower, frame, 0.09, 4.78, 0.09, x, 2.61, z);
  }
  for (const y of [1.8, 2.82, 3.87]) box(tower, glass, 0.30, 0.58, 0.04, 0, y, -0.773);
  ring(1.82, 1.10, 0.64, 5.20, frame);
  ring(1.48, 1.48, 0.21, 5.57, accent);
  ring(1.73, 1.46, 1.17, 6.20, glass);
  ring(1.95, 1.96, 0.18, 6.88, frame);
  ring(1.80, 1.86, 0.10, 7.02, accent);
  for (let i = 0; i < 8; i++) {
    const angle = Math.PI * 2 * i / 8 + Math.PI / 8;
    const x = Math.sin(angle), z = Math.cos(angle);
    const mullion = box(tower, frame, 0.08, 1.23, 0.08, x * 1.62, 6.20, z * 1.62);
    mullion.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(x * 0.26, 1.18, z * 0.26).normalize());
  }
  box(tower, frame, 0.12, 0.58, 0.12, 0, 7.31, 0);
  box(tower, frame, 1.21, 0.075, 0.13, 0, 7.58, 0);
  box(tower, beacon, 0.17, 0.16, 0.18, 0, 7.73, 0);
  box(tower, frame, 0.045, 0.52, 0.045, -0.88, 7.34, -0.79);
  return tower;
}
