import * as THREE from 'three';
import { meadowAt } from './islandMeadows.js';

const CHUNK_SIZE = 32;
const GRID_STEP = 2;
const LOAD_DISTANCE = 96;
const EVICT_DISTANCE = 110;

export function expansionHeight(x, z) {
  const edge = 1 - Math.hypot((x - 16) / 114, (z + 115) / 111);
  const shore = THREE.MathUtils.smoothstep(edge, -0.025, 0.14);
  const hills = 3.6 + 1.1 * Math.sin(x * 0.05 + z * 0.035)
    + 0.8 * Math.cos(z * 0.083) + 0.45 * Math.sin(x * 0.15 - z * 0.09);
  const townBlend = 1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(x - 16), Math.abs(z + 95)), 16, 23);
  return THREE.MathUtils.lerp(1.4 + shore * hills, 5, townBlend);
}

export function createIslandExpansion() {
  const group = new THREE.Group();
  group.name = 'Flower Island north shore';
  const chunks = new Map();
  const terrain = new THREE.MeshLambertMaterial({ vertexColors: true });
  const coast = new THREE.Color(0xc7b883);
  const grass = new THREE.Color(0x778c47);
  const path = new THREE.Color(0xb99c70);
  const color = new THREE.Color();
  const connector = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 24),
    new THREE.MeshLambertMaterial({ color: 0xa28358, side: THREE.DoubleSide }),
  );
  connector.rotation.x = -Math.PI / 2;
  connector.position.set(16, 3.18, -4);
  connector.receiveShadow = true;
  group.add(connector);

  function build(cx, cz) {
    const segments = CHUNK_SIZE / GRID_STEP;
    const geometry = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, segments, segments);
    geometry.rotateX(-Math.PI / 2);
    geometry.translate((cx + 0.5) * CHUNK_SIZE, 0, (cz + 0.5) * CHUNK_SIZE);
    const positions = geometry.attributes.position;
    const colors = [];
    let land = false;
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const z = positions.getZ(i);
      const y = expansionHeight(x, z);
      positions.setY(i, y);
      land ||= y > 2;
      color.copy(coast).lerp(grass, THREE.MathUtils.smoothstep(y, 2.2, 3.25));
      if (meadowAt(x, z)) color.lerp(grass, 0.15).multiplyScalar(1.10);
      if (z >= -89 && y > 2.4) color.lerp(path, 1 - THREE.MathUtils.smoothstep(Math.abs(x - 16), 1.5, 3));
      color.multiplyScalar(0.95 + 0.05 * Math.sin(x * 0.67 + z * 0.43));
      colors.push(color.r, color.g, color.b);
    }
    if (!land) {
      geometry.dispose();
      return null;
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, terrain);
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  function update(x, z) {
    let next;
    let nearest = LOAD_DISTANCE;
    for (let cz = -8; cz < 0; cz++) {
      for (let cx = -4; cx < 5; cx++) {
        const distance = Math.hypot(x - (cx + 0.5) * CHUNK_SIZE, z - (cz + 0.5) * CHUNK_SIZE);
        const key = `${cx},${cz}`;
        if (chunks.has(key)) {
          if (distance > EVICT_DISTANCE) {
            const mesh = chunks.get(key);
            mesh?.removeFromParent();
            mesh?.geometry.dispose();
            chunks.delete(key);
          }
        } else if (distance < nearest) {
          nearest = distance;
          next = { cx, cz, key };
        }
      }
    }
    if (next) chunks.set(next.key, build(next.cx, next.cz));
  }

  function collisionMeshes(x, z, reach = 0) {
    const nearby = [connector];
    for (let cz = Math.floor((z - reach) / CHUNK_SIZE); cz <= Math.floor((z + reach) / CHUNK_SIZE); cz++) {
      for (let cx = Math.floor((x - reach) / CHUNK_SIZE); cx <= Math.floor((x + reach) / CHUNK_SIZE); cx++) {
        const mesh = chunks.get(`${cx},${cz}`);
        if (mesh) nearby.push(mesh);
      }
    }
    return nearby;
  }

  return { group, update, collisionMeshes, get loadedChunks() { return [...chunks.values()].filter(Boolean).length; } };
}
