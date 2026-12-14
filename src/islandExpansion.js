import * as THREE from 'three';
import { createWeatheredBridge } from './islandPier.js';
import { createWoodChunk, woodTrailDistance } from './townWood.js';
import { createLifeChunk, villageTrailDistance } from './islandVillages.js';
import { meadowAt } from './islandMeadows.js';
import { detailIslandSurface } from './islandSurfaces.js';

const CHUNK_SIZE = 32;
const GRID_STEP = 2;
const LOAD_DISTANCE = 96;
const EVICT_DISTANCE = 110;
const RIDGES = [
  [4, -36, 7.2, 21, 22], [41, -43, 10.3, 23, 25], [-13, -66, 12, 24, 26],
  [40, -75, 10.8, 23, 21], [-29, -94, 13.1, 24, 26],
  [-8, -127, 17, 29, 27], [29, -136, 20, 28, 27], [56, -112, 14, 28, 23],
];

export function expansionHeight(x, z) {
  const edge = 1 - Math.hypot((x - 16) / 114, (z + 115) / 111);
  const shore = THREE.MathUtils.smoothstep(edge, -0.025, 0.14);
  let hills = 3.6 + 1.1 * Math.sin(x * 0.05 + z * 0.035)
    + 0.8 * Math.cos(z * 0.083) + 0.45 * Math.sin(x * 0.15 - z * 0.09);
  let rise = 0;
  for (const [cx, cz, height, rx, rz] of RIDGES) {
    const t = 1 - Math.hypot((x - cx) / rx, (z - cz) / rz);
    rise += height * THREE.MathUtils.smoothstep(t, 0, 1);
  }
  hills += rise;
  const avenue = (1 - THREE.MathUtils.smoothstep(Math.abs(x - 16), 2.2, 8.5))
    * THREE.MathUtils.smoothstep(z, -92, -79);
  const track = THREE.MathUtils.lerp(3.18, 5, 1 - THREE.MathUtils.smoothstep(z, -55, -15));
  const land = THREE.MathUtils.lerp(1.4 + shore * hills, track, avenue * shore);
  const townBlend = 1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(x - 16), Math.abs(z + 95)), 16, 26);
  return THREE.MathUtils.lerp(land, 5, townBlend);
}

// PlaneGeometry splits each cell along the upper-right to lower-left diagonal.
export function expansionSurfaceHeight(x, z) {
  const left = Math.floor(x / GRID_STEP) * GRID_STEP;
  const top = Math.floor(z / GRID_STEP) * GRID_STEP;
  const u = (x - left) / GRID_STEP;
  const v = (z - top) / GRID_STEP;
  const right = expansionHeight(left + GRID_STEP, top);
  const bottom = expansionHeight(left, top + GRID_STEP);
  if (u + v <= 1) return expansionHeight(left, top) * (1 - u - v) + right * u + bottom * v;
  return expansionHeight(left + GRID_STEP, top + GRID_STEP) * (u + v - 1)
    + right * (1 - v) + bottom * (1 - u);
}

function makeHillMist(group) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(231,241,247,0.46)');
  gradient.addColorStop(0.46, 'rgba(224,239,247,0.22)');
  gradient.addColorStop(1, 'rgba(220,238,248,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map, depthWrite: false, transparent: true, opacity: 0.71 });
  const mist = new THREE.Group();
  mist.name = 'Hilltop mist';
  for (const [i, [x, z]] of RIDGES.entries()) {
    for (const side of [-1, 1]) {
      const sprite = new THREE.Sprite(material);
      const y = expansionHeight(x, z);
      sprite.position.set(x + side * (5 + i % 3), y - 1.3 + side * 0.8, z + side * 4);
      sprite.scale.set(23 + i % 3 * 3, 4.1 + i % 2, 1);
      mist.add(sprite);
    }
  }
  group.add(mist);
}

export function createIslandExpansion(distanceScale = 1, debug = false) {
  const group = new THREE.Group();
  group.name = 'Flower Island north shore';
  const chunks = new Map();
  const terrain = new THREE.MeshLambertMaterial({ vertexColors: true });
  detailIslandSurface(terrain, 'expansionGround');
  const coast = new THREE.Color(0xc7b883);
  const grass = new THREE.Color(0x778c47);
  const path = new THREE.Color(0xb99c70);
  const woodlandTrail = new THREE.Color(0x9f805c);
  const snow = new THREE.Color(0xddebf0);
  const color = new THREE.Color();
  const connector = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 24),
    new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }),
  );
  connector.rotation.x = -Math.PI / 2;
  connector.position.set(16, 3.18, -4);
  connector.name = 'Flower Town bridge';
  group.add(connector, createWeatheredBridge(16, 3.18, -16, 8, 3.4));
  makeHillMist(group);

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
      const meadow = meadowAt(x, z);
      if (meadow) color.lerp(grass, 0.52).multiplyScalar(1.14);
      const drift = Math.sin(x * 0.32 + z * 0.41) * 1.25 + Math.cos(x * 0.91 - z * 0.53) * 0.53;
      const villageSnow = 1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(x - 16), Math.abs(z + 95)) + drift, 14, 23);
      const ridgeSnow = THREE.MathUtils.smoothstep(y + drift, 10.5, 19);
      color.lerp(snow, Math.max(villageSnow, meadow ? 0 : ridgeSnow) * 0.95);
      if (z >= -86 && y > 2.4) {
        const road = 1 - THREE.MathUtils.smoothstep(Math.abs(x - 16 - Math.sin(z * 0.16) * 0.39), 1.45, 3.1);
        color.lerp(path, road * (1 - villageSnow * 0.44));
      }
      const trail = 1 - THREE.MathUtils.smoothstep(woodTrailDistance(x, z) + drift * 0.15, 0.75, 2.75);
      color.lerp(woodlandTrail, trail * 0.93);
      const villageTrack = 1 - THREE.MathUtils.smoothstep(villageTrailDistance(x, z) + drift * 0.15, 0.75, 2.75);
      color.lerp(path, villageTrack * 0.9);
      color.multiplyScalar(0.95 + 0.05 * Math.sin(x * 0.67 + z * 0.43));
      colors.push(color.r, color.g, color.b);
    }
    if (!land) {
      geometry.dispose();
      return null;
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const normals = geometry.attributes.normal;
    const normal = new THREE.Vector3();
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const z = positions.getZ(i);
      normal.set(expansionHeight(x - 0.5, z) - expansionHeight(x + 0.5, z), 1,
        expansionHeight(x, z - 0.5) - expansionHeight(x, z + 0.5)).normalize();
      normals.setXYZ(i, normal.x, normal.y, normal.z);
    }
    const mesh = new THREE.Mesh(geometry, terrain);
    mesh.receiveShadow = true;
    const bases = debug ? [] : undefined;
    const recordBase = bases && ((type, x, y, z) => bases.push({ type, x, y, z }));
    if (bases) mesh.userData.sceneryBases = bases;
    const wood = createWoodChunk(cx, cz, CHUNK_SIZE, expansionSurfaceHeight, recordBase);
    if (wood) mesh.add(wood);
    const life = createLifeChunk(cx, cz, CHUNK_SIZE, expansionSurfaceHeight, distanceScale, recordBase);
    if (life) {
      mesh.add(life);
      mesh.userData.villageCollision = life.userData.villageCollision;
    }
    group.add(mesh);
    return mesh;
  }

  function update(x, z) {
    let next;
    let nearest = LOAD_DISTANCE * distanceScale;
    for (let cz = -8; cz < 0; cz++) {
      for (let cx = -4; cx < 5; cx++) {
        const distance = Math.hypot(x - (cx + 0.5) * CHUNK_SIZE, z - (cz + 0.5) * CHUNK_SIZE);
        const key = `${cx},${cz}`;
        if (chunks.has(key)) {
          const mesh = chunks.get(key);
          if (distance > EVICT_DISTANCE * distanceScale) {
            mesh?.removeFromParent();
            mesh?.geometry.dispose();
            mesh?.children.forEach(batch => batch.traverse(part => {
              if (part.isInstancedMesh) part.dispose();
              else if (part.isMesh) {
                part.geometry.dispose();
                if (part.material.userData.signMaterial) {
                  part.material.map?.dispose();
                  part.material.dispose();
                }
              }
            }));
            chunks.delete(key);
          } else if (mesh?.children.length) {
            mesh.children.forEach(batch => { batch.visible = distance < 76 * distanceScale; });
          }
        } else if (distance < nearest) {
          nearest = distance;
          next = { cx, cz, key };
        }
      }
    }
    if (next) chunks.set(next.key, build(next.cx, next.cz));
  }

  function collisionMeshes(x, z, reach = 0, includeBridge = true, includeBuildings = false) {
    const nearby = includeBridge ? [connector] : [];
    for (let cz = Math.floor((z - reach) / CHUNK_SIZE); cz <= Math.floor((z + reach) / CHUNK_SIZE); cz++) {
      for (let cx = Math.floor((x - reach) / CHUNK_SIZE); cx <= Math.floor((x + reach) / CHUNK_SIZE); cx++) {
        const mesh = chunks.get(`${cx},${cz}`);
        if (mesh) {
          nearby.push(mesh);
          if (includeBuildings && mesh.userData.villageCollision) nearby.push(mesh.userData.villageCollision);
        }
      }
    }
    return nearby;
  }

  function sceneryAudit() {
    const counts = {};
    const examples = [];
    let checked = 0;
    let buried = 0;
    for (const mesh of chunks.values()) {
      for (const base of mesh?.userData.sceneryBases ?? []) {
        checked++;
        const depth = expansionSurfaceHeight(base.x, base.z) - base.y;
        if (depth <= 0.3) continue;
        buried++;
        counts[base.type] = (counts[base.type] ?? 0) + 1;
        if (examples.length < 5) examples.push({ ...base, depth });
      }
    }
    return { checked, buried, counts, examples };
  }

  return { group, update, collisionMeshes, ...(debug ? { sceneryAudit } : {}), get loadedChunks() { return [...chunks.values()].filter(Boolean).length; } };
}
