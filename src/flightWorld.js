// Flight islands are loaded through the gateway and disposed on return.
//
// Mesh naming contract with main.js:
//   - terrain meshes are named flight_<theme> so groundIn() counts them as
//     ground (the regex is /^(world|chunk|flight)_/);
//   - the ocean is named flight-water so isWaterHit() (/water/i) treats it
//     as sea and the cat bounces back to land instead of standing on water;
//   - the return monolith meshes use hyphens, so they are never "ground".

import * as THREE from 'three';
import { createControlTower } from './airportArchitecture.js';
import { detailIslandSurface } from './islandSurfaces.js';
import { buildBranchedTrees } from './islandTrees.js';
import { attachPierDeck, createWeatheredPier } from './islandPier.js';

const PLATEAU_Y = 3;
export const FLIGHT_BOUNDARY = 690;
const HALF_LENGTH = 220;
const HALF_WIDTH = 105;
const RUNWAY_VALLEY = 9;
const COAST_PROGRESS = 0.54;
const SKIRT_DEPTH = PLATEAU_Y / THREE.MathUtils.smoothstep(COAST_PROGRESS, 0, 1);
const CRATER = { x: 12, z: -44, rim: 7, lavaY: 36.15 };
export const VOLCANIC_HANGAR = { x: 20, z: -19, y: PLATEAU_Y };
export const VOLCANO_TRAIL = [
  [23, -10, 3], [36, -14, 4.2], [44, -23, 8.6], [35, -29, 14],
  [20, -26, 19], [7, -28, 24.2], [2, -35, 28.4], [13, -35.5, 33.2],
  [22, -38, 38], [21, -45, 41], [18.6, -47.1, 43.5],
];

const ISLAND_SPACING = 310;
export const FLIGHT_ISLANDS = [
  { x: 0, z: 0, name: 'volcanic', color: 0x8b4513 },
  { x: ISLAND_SPACING, z: ISLAND_SPACING, name: 'icy', color: 0xdcecff },
  { x: -ISLAND_SPACING, z: ISLAND_SPACING, name: 'coastal', color: 0x7ec850 },
];
const SURFACES = {
  volcanic: { seed: 0.5, ridge: 0x51423c, coast: 0x958073, seabed: 0x554940, summit: 0x4c3832,
    // West headland, broad lava coast and a hooked eastern tip.
    banks: [[-181, 3, 0, 0], [-157, -8, 22, 26], [-115, -6, 37, 53], [-76, 4, 64, 44],
      [-36, 0, 62, 65], [6, 0, 62, 53], [57, 0, 50, 67], [99, 11, 43, 51], [136, 13, 27, 34],
      [165, 18, 24, 11], [190, 15, 0, 0]], pierX: 28,
    peaks: [[-27, -46, 32, 35], [48, -39, 27, 30], [36, 53, 39, 35], [-42, 54, 28, 30]],
    lakes: [[-46, 33, 16, 12, 6.2]], lakeColor: 0x446f65 },
  icy: { seed: 1.8, ridge: 0x7e929e, coast: 0xb5d0d1, seabed: 0x527c8d, summit: 0xe7eef2,
    // Two deep northern inlets and a long tongue of ice to the east.
    banks: [[-180, -5, 0, 0], [-155, -7, 28, 26], [-125, -6, 51, 35], [-102, 1, 17, 47],
      [-75, 0, 60, 52], [-35, 0, 69, 60], [15, 0, 66, 70], [61, 0, 58, 63], [87, 0, 15, 45],
      [112, 0, 54, 48], [144, -5, 40, 34], [176, -4, 21, 19], [205, -5, 0, 0]], pierX: -93,
    peaks: [[-53, -39, 47, 31], [-17, -51, 61, 37], [39, -48, 51, 43], [42, 48, 53, 34], [-37, 50, 40, 39]],
    lakes: [[-44, 30, 16, 11, 5.2], [42, 26, 14, 9, 5.5]], lakeColor: 0x559db9 },
  coastal: { seed: 3.1, ridge: 0x69734f, coast: 0xdfc58b, seabed: 0x8f9274, summit: 0x7a8171,
    // Scalloped southern bays and a narrow western sand spit.
    banks: [[-208, 8, 0, 0], [-181, 8, 13, 9], [-150, 4, 28, 42], [-115, -4, 46, 24], [-84, 0, 48, 60],
      [-50, 2, 60, 67], [-11, 0, 68, 52], [27, 0, 63, 60], [64, -2, 60, 20], [94, 3, 53, 52],
      [126, 2, 34, 29], [157, -3, 21, 37], [182, 5, 0, 0]], pierX: 64,
    peaks: [[-41, -39, 34, 35], [-8, -48, 48, 39], [34, -49, 40, 38], [-46, 49, 37, 37], [39, 51, 43, 39]],
    lakes: [[-32, 28, 19, 12, 5.8], [38, 25, 12, 8, 5.4]], lakeColor: 0x408b8e },
};

function shoreBanks(x, profile) {
  const { banks, seed } = profile;
  let i = 1;
  while (i < banks.length - 1 && x > banks[i][0]) i++;
  const [start, centerA, northA, southA] = banks[i - 1];
  const [end, centerB, northB, southB] = banks[i];
  const t = THREE.MathUtils.smoothstep(x, start, end);
  const center = THREE.MathUtils.lerp(centerA, centerB, t);
  const north = THREE.MathUtils.lerp(northA, northB, t);
  const south = THREE.MathUtils.lerp(southA, southB, t);
  const scale = THREE.MathUtils.smoothstep(Math.min(north, south), 0, 14);
  return {
    north: center - north + scale * (Math.sin(x * 0.156 + seed) * 2.1 + Math.sin(x * 0.37) * 0.75),
    south: center + south + scale * (Math.cos(x * 0.14 + seed) * 2.6 + Math.sin(x * 0.32 - seed) * 0.86),
  };
}

// Positive inland, negative at sea. The heightfield and wave mask share this outline.
function coastDistance(x, z, profile) {
  const { north, south } = shoreBanks(x, profile);
  return Math.min(x - profile.banks[0][0], profile.banks.at(-1)[0] - x, z - north, south - z);
}

const trail = new THREE.CatmullRomCurve3(VOLCANO_TRAIL.map(([x, z, y]) => new THREE.Vector3(x, y, z)))
  .getPoints(72);

function trailGrade(x, z) {
  let closest = 36, height = 0;
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1], b = trail[i];
    const dx = b.x - a.x, dz = b.z - a.z;
    const t = THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
    const d2 = (x - a.x - dx * t) ** 2 + (z - a.z - dz * t) ** 2;
    if (d2 >= closest) continue;
    closest = d2;
    height = THREE.MathUtils.lerp(a.y, b.y, t);
  }
  return { distance: Math.sqrt(closest), height };
}

function southApronDistance(x, z) {
  const yard = Math.max(0 - x, x - 11, -17 - z, z + 8, 0);
  const hangar = Math.max(VOLCANIC_HANGAR.x - 11 - x, x - VOLCANIC_HANGAR.x - 10,
    VOLCANIC_HANGAR.z - 6 - z, z - VOLCANIC_HANGAR.z - 9, 0);
  return Math.min(yard, hangar);
}

function terrainHeight(x, z, name) {
  const radius = Math.hypot(x, z);
  const profile = SURFACES[name];
  const inland = coastDistance(x, z, profile);
  const progress = THREE.MathUtils.smoothstep(-inland, -16.2, 13.8);
  const base = PLATEAU_Y - SKIRT_DEPTH * progress;
  if (inland <= 0 || Math.abs(z) <= RUNWAY_VALLEY || (Math.abs(x) <= 17 && Math.abs(z) <= 17)) return base;
  const inlet = THREE.MathUtils.smoothstep(Math.abs(z), RUNWAY_VALLEY, 28);
  const apron = THREE.MathUtils.smoothstep(radius, 18, 26);
  const shoreFade = THREE.MathUtils.smoothstep(inland, 3, 22);
  let uplift = 0;
  for (const [px, pz, height, width] of profile.peaks) {
    const warp = 2.5 * Math.sin(z * 0.19 + px) + 1.6 * Math.cos(x * 0.24 + pz);
    const r = Math.hypot(x - px + warp, (z - pz) * 0.87) / width;
    uplift = Math.max(uplift, height * Math.max(0, 1 - r) ** 1.12);
  }
  const folds = Math.sin(x * 0.32 + z * 0.27) * Math.cos(z * 0.19 - x * 0.12) * 3.1
    + Math.sin(x * 0.71 + z * 0.55) * 0.9;
  let height = base + Math.max(0, uplift + folds + 1.2) * inlet * apron * shoreFade;
  if (name === 'volcanic') {
    const r = Math.hypot(x - CRATER.x, z - CRATER.z);
    const cone = r < CRATER.rim
      ? 32 + 9 * THREE.MathUtils.smoothstep(r, 3.4, CRATER.rim)
      : 41 * Math.max(0, (33 - r) / (33 - CRATER.rim)) ** 1.13;
    height = THREE.MathUtils.lerp(Math.max(height, base + cone * inlet * shoreFade),
      base + cone, 1 - THREE.MathUtils.smoothstep(r, 9, 15));
    if (x > -5 && x < 51 && z < -9 && z > -54) {
      const grade = trailGrade(x, z);
      height = THREE.MathUtils.lerp(grade.height, height, THREE.MathUtils.smoothstep(grade.distance, 1.6, 5.8));
    }
  }
  for (const [lx, lz, width, depth, level] of profile.lakes) {
    const r = Math.hypot((x - lx) / width, (z - lz) / depth);
    if (r >= 1.55) continue;
    const bowl = level + (r - 1) * 5.6;
    const rim = THREE.MathUtils.lerp(bowl, height, THREE.MathUtils.smoothstep(r, 1.10, 1.55));
    height = r <= 1 ? bowl : Math.max(rim, Math.min(height + 4, level + (r - 1) * 2));
  }
  return name === 'volcanic'
    ? THREE.MathUtils.lerp(base, height, THREE.MathUtils.smoothstep(southApronDistance(x, z), 0, 7))
    : height;
}

// Boat docking spots: open water just past each pier tip (the deck runs
// from landing to landing+4, so landing+9 is ~5 units offshore). Used by
// src/foxBoats.js so the fox speed boats can visit the piers.
for (const island of FLIGHT_ISLANDS) {
  const profile = SURFACES[island.name];
  const landing = shoreBanks(profile.pierX, profile).south - 1.65;
  island.pier = { x: island.x + profile.pierX + 0.455, z: island.z + landing + 9 };
}

export function flightSurfaceAt(x, z) {
  for (const island of FLIGHT_ISLANDS) {
    const dx = x - island.x, dz = z - island.z;
    if (Math.abs(dx) > HALF_LENGTH || Math.abs(dz) > HALF_WIDTH) continue;
    const height = terrainHeight(dx, dz, island.name);
    const water = SURFACES[island.name].lakes.find(([lx, lz, w, d]) => Math.hypot((dx - lx) / w, (dz - lz) / d) < 1);
    if (water && height < water[4]) return { height: water[4], water: true };
    if (height > 0) return { height, water: false };
  }
  return { height: 0, water: true };
}

function bakeFlightShore() {
  const resolution = 640, size = 1090, left = -545, back = -125, maxDistance = 7;
  const data = new Uint8Array(resolution * resolution);
  for (let z = 0; z < resolution; z++) {
    for (let x = 0; x < resolution; x++) {
      const worldX = left + (x + 0.5) * size / resolution;
      const worldZ = back + (z + 0.5) * size / resolution;
      let distance = maxDistance;
      for (const island of FLIGHT_ISLANDS) {
        const dx = worldX - island.x, dz = worldZ - island.z;
        if (Math.abs(dx) > HALF_LENGTH || Math.abs(dz) > HALF_WIDTH) continue;
        distance = Math.min(distance, -coastDistance(dx, dz, SURFACES[island.name]));
      }
      data[z * resolution + x] = Math.round(255 * THREE.MathUtils.clamp(distance / maxDistance, 0, 1));
    }
  }
  const texture = new THREE.DataTexture(data, resolution, resolution, THREE.RedFormat);
  texture.name = 'flight-islands-shore-distance';
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return { texture, extent: new THREE.Vector4(left, back, size, maxDistance), waterLevel: 0 };
}

/**
 * Create the flight world: three themed islands, one ocean plane, and the
 * return monolith on the volcanic island (visible from the arrival point).
 */
export function createFlightWorld() {
  const group = new THREE.Group();
  group.name = 'flight-world';

  for (const pos of FLIGHT_ISLANDS) {
    const island = createIsland(pos);
    island.position.set(pos.x, 0, pos.z);
    group.add(island);
  }

  const ocean = new THREE.Mesh(
    new THREE.PlaneGeometry(FLIGHT_BOUNDARY * 2 + 100, FLIGHT_BOUNDARY * 2 + 100),
    new THREE.MeshLambertMaterial({ color: 0x1e90ff, transparent: true, opacity: 0.7 }),
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.name = 'flight-water';
  group.add(ocean);

  // Return monolith: on the volcanic plateau, in front of the runway, facing
  // it. main.js registers it as the flight world's gateway stone: walking
  // into it carries the cat back to Flower Island, to the entry gateway.
  const returnStone = createReturnMonolith();
  returnStone.position.set(0, PLATEAU_Y, -7);
  group.add(returnStone);

  return { group, islands: FLIGHT_ISLANDS, returnStone, shore: bakeFlightShore() };
}

/**
 * One island: plateau terrain + runway + a few theme props so the regions
 * read as volcanic / icy / green coastal from a distance.
 */
function createIsland({ name, color }) {
  const group = new THREE.Group();
  group.name = `island-${name}`;

  const terrain = new THREE.Group();
  terrain.name = `flight_terrain_${name}`;
  group.add(terrain);
  const surface = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93 });
  detailIslandSurface(surface, { icy: 'flightSnow', volcanic: 'volcanicGround', coastal: 'coastalGround' }[name]);
  const columns = 8, rows = 4;
  const width = HALF_LENGTH * 2 / columns, depth = HALF_WIDTH * 2 / rows;
  for (let i = 0; i < columns; i++) {
    for (let j = 0; j < rows; j++) {
      const x = -HALF_LENGTH + (i + 0.5) * width;
      const z = -HALF_WIDTH + (j + 0.5) * depth;
      const tile = new THREE.Mesh(makeTerrainTile(name, color, width, depth, x, z), surface);
      tile.name = `flight_${name}_terrain_tile`;
      terrain.add(tile);
    }
  }

  const runway = createRunway();
  runway.position.set(0, PLATEAU_Y + 0.05, 0);
  group.add(runway, createControlTower(name));

  decorate(name, group);
  if (name === 'volcanic') addVolcano(group);
  decorateShore(name, group);
  dressTerrain(name, group, terrain);
  addLakes(name, group);
  const profile = SURFACES[name];
  const landing = shoreBanks(profile.pierX, profile).south - 1.65;
  const jetty = { x: profile.pierX - 0.455, y: terrainHeight(profile.pierX, landing, name) + 0.025, z: landing + 3 };
  const pier = createWeatheredPier(jetty);
  pier.name = 'flight-shore-pier-' + name;
  group.add(pier);
  attachPierDeck(group, jetty, 'flight_pier_deck');
  return group;
}

function makeTerrainTile(name, color, width, depth, centerX, centerZ) {
  const resolution = name === 'volcanic' ? 28 : 16;
  const geo = new THREE.PlaneGeometry(width, depth, resolution, resolution).rotateX(-Math.PI / 2)
    .translate(centerX, 0, centerZ);
  const pos = geo.attributes.position, normals = geo.attributes.normal;
  const colors = [];
  const { ridge, coast, seabed, summit } = SURFACES[name];
  const topColor = new THREE.Color(color), slopeColor = new THREE.Color(ridge);
  const coastColor = new THREE.Color(coast), bottomColor = new THREE.Color(seabed);
  const summitColor = new THREE.Color(summit), tint = new THREE.Color();
  const normal = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = terrainHeight(x, z, name);
    pos.setY(i, y);
    const dx = terrainHeight(x - 0.35, z, name) - terrainHeight(x + 0.35, z, name);
    const dz = terrainHeight(x, z - 0.35, name) - terrainHeight(x, z + 0.35, name);
    normal.set(dx, 0.70, dz).normalize();
    normals.setXYZ(i, normal.x, normal.y, normal.z);
    const band = Math.sin(x * 0.27 + z * 0.25) * 0.30 + Math.sin(z * 0.41 - x * 0.24) * 0.23
      + Math.sin(x * 0.73 - z * 0.37) * 0.11;
    tint.lerpColors(bottomColor, coastColor, THREE.MathUtils.smoothstep(y, -1.6, 0.16));
    tint.lerp(slopeColor, THREE.MathUtils.smoothstep(y + band, 0.05, 1.85));
    tint.lerp(topColor, THREE.MathUtils.smoothstep(y + band, 1.32, 3.12));
    const rock = (1 - THREE.MathUtils.smoothstep(normal.y, 0.46, 0.83)) * THREE.MathUtils.smoothstep(y, 4, 14);
    tint.lerp(slopeColor, rock * 0.92);
    const peak = THREE.MathUtils.smoothstep(y + band * 7, name === 'icy' ? 25 : 14, name === 'icy' ? 44 : 34);
    tint.lerp(summitColor, peak * (name === 'icy' ? normal.y * 0.9 + 0.10 : 0.92));
    if (name === 'volcanic' && x > -5 && x < 51 && z < -9 && z > -54) {
      const track = trailGrade(x, z).distance;
      tint.lerp(trailColor, 1 - THREE.MathUtils.smoothstep(track, 0.9, 2.45));
    }
    colors.push(tint.r, tint.g, tint.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeBoundingBox();
  return geo;
}

const trailColor = new THREE.Color(0xb19573);

function grassTuft() {
  const points = [];
  for (let blade = 0; blade < 8; blade++) {
    const angle = blade * 2.399;
    const x = Math.cos(angle), z = Math.sin(angle);
    points.push(x * 0.065 - z * 0.028, 0, z * 0.065 + x * 0.028,
      x * 0.065 + z * 0.028, 0, z * 0.065 - x * 0.028,
      x * (0.20 + blade * 0.019), 0.33 + blade % 3 * 0.12, z * (0.20 + blade * 0.019));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function dressTerrain(name, group, terrain) {
  const profile = SURFACES[name];
  const coast = name === 'coastal';
  const colors = {
    volcanic: [0x403d3b, 0x62554c, 0x83624f, 0x302c2c],
    icy: [0x688191, 0xa2b7c3, 0xc8dce5, 0xe4eaed],
    coastal: [0x626755, 0x7d8067, 0xa19471, 0xb0a686],
  }[name].map(c => new THREE.Color(c));
  const stems = [0x527041, 0x6c8538, 0xb0ad55].map(c => new THREE.Color(c));
  const clusters = coast ? 120 : 90;
  const capacity = clusters * 6;
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1),
    new THREE.MeshStandardMaterial({ roughness: name === 'icy' ? 0.71 : 0.96 }), capacity);
  rocks.name = name + '-terrain-stone';
  const grass = coast ? new THREE.InstancedMesh(grassTuft(),
    new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), capacity) : null;
  if (grass) grass.name = 'coastal-dune-grass';
  const probe = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
  const placement = new THREE.Object3D();
  let rockCount = 0, grassCount = 0;
  terrain.updateMatrixWorld(true);
  let seed = Math.round(profile.seed * 1987);
  const next = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let cluster = 0; cluster < clusters; cluster++) {
    let centerX = (next() - 0.5) * 365;
    let centerZ = (next() - 0.5) * 132;
    if (cluster >= 90) {
      const [x, z, width, depth] = profile.lakes[cluster % profile.lakes.length];
      const angle = next() * Math.PI * 2;
      centerX = x + Math.cos(angle) * (width + 4 + next() * 6);
      centerZ = z + Math.sin(angle) * (depth + 4 + next() * 6);
    }
    const scatter = 2.2 + next() * 6.5;
    for (let j = 0; j < 6; j++) {
      const x = centerX + (next() - 0.5) * scatter;
      const z = centerZ + (next() - 0.5) * scatter;
      if (Math.abs(z) < 12 || (Math.abs(x) < 14 && Math.abs(z) < 17)) continue;
      if (name === 'volcanic' && southApronDistance(x, z) < 2) continue;
      if (coastDistance(x, z, profile) < 1.2) continue;
      if (Math.abs(x - profile.pierX) < 4 && z > shoreBanks(x, profile).south - 8) continue;
      if (profile.lakes.some(([lx, lz, w, d]) => Math.hypot((x - lx) / w, (z - lz) / d) < 1.14)) continue;
      if (name === 'volcanic' && x > -6 && x < 52 && z > -55 && z < -9
        && (trailGrade(x, z).distance < 3.4 || Math.hypot(x - CRATER.x, z - CRATER.z) < 9)) continue;
      probe.ray.origin.set(x, 100, z);
      const hit = probe.intersectObject(terrain, true)[0];
      if (!hit || hit.point.y < 0.25 || hit.face.normal.y < 0.53) continue;
      const clump = grass && hit.face.normal.y > 0.77 && j % 3 !== 0;
      const size = clump ? 0.85 + next() * 1.05 : 0.18 + next() ** 2 * (j % 5 ? 0.88 : 1.55);
      placement.position.copy(hit.point);
      placement.position.y += clump ? -0.025 : size * 0.10;
      placement.rotation.set(clump ? 0 : next() * 1.1, next() * Math.PI * 2, clump ? 0 : next() * 1.24);
      placement.scale.set(size * 1.24, size * (clump ? 1 : 0.58), size * 0.87);
      placement.updateMatrix();
      if (clump) {
        grass.setMatrixAt(grassCount, placement.matrix);
        grass.setColorAt(grassCount++, stems[Math.floor(next() * stems.length)]);
      } else {
        rocks.setMatrixAt(rockCount, placement.matrix);
        rocks.setColorAt(rockCount++, colors[Math.floor(next() * colors.length)]);
      }
    }
  }
  rocks.count = rockCount;
  rocks.raycast = () => {};
  group.add(rocks);
  if (grass) {
    grass.count = grassCount;
    grass.raycast = () => {};
    group.add(grass);
  }
}

function addVolcano(group) {
  const rockPool = new THREE.Mesh(new THREE.CircleGeometry(4.75, 44).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xd64413, emissive: 0xef3e08, emissiveIntensity: 0.72, roughness: 0.74 }));
  detailIslandSurface(rockPool.material, 'volcanoLava');
  rockPool.name = 'volcanic-summit-crater';
  rockPool.position.set(CRATER.x, CRATER.lavaY, CRATER.z);
  group.add(rockPool);
  const terrain = group.getObjectByName('flight_terrain_volcanic');
  terrain.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
  const material = new THREE.MeshStandardMaterial({ color: 0x776d61, roughness: 0.9 });
  for (const i of [0, 12, 24, 36, 48, 60, 70]) {
    const p = trail[i];
    const next = trail[Math.min(i + 1, trail.length - 1)];
    const sideways = new THREE.Vector2(next.z - p.z, p.x - next.x).normalize().multiplyScalar(2.3);
    ray.ray.origin.set(p.x + sideways.x, 90, p.z + sideways.y);
    const hit = ray.intersectObject(terrain, true)[0];
    if (!hit) continue;
    const marker = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.57, 0.28), material);
    marker.position.copy(hit.point);
    marker.position.y += 0.27;
    marker.name = 'summit-trail-marker';
    group.add(marker);
  }
}

function addLakes(name, group) {
  const { lakes, lakeColor } = SURFACES[name];
  for (const [i, [x, z, width, depth, y]] of lakes.entries()) {
    const geometry = new THREE.CircleGeometry(1, 56).rotateX(-Math.PI / 2).scale(width * 1.035, 1, depth * 1.035);
    const material = new THREE.MeshStandardMaterial({ color: lakeColor, roughness: 0.20, metalness: 0.16 });
    detailIslandSurface(material, 'flightLake');
    const lake = new THREE.Mesh(geometry, material);
    lake.name = 'flight-lake-water-' + name + '-' + (i + 1);
    lake.position.set(x, y, z);
    group.add(lake);
  }
}

function decorateShore(name, group) {
  const profile = SURFACES[name];
  const { seed, ridge, coast, banks, pierX } = profile;
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1), new THREE.MeshStandardMaterial({
    roughness: name === 'icy' ? 0.61 : 0.96,
  }), 21);
  rocks.name = 'shore-outcrops-' + name;
  const stone = new THREE.Color(ridge), pale = new THREE.Color(coast), tint = new THREE.Color();
  const placement = new THREE.Object3D();
  let count = 0;
  for (let i = 0; i < 21; i++) {
    const angle = i * 2.399 + seed;
    const x = THREE.MathUtils.lerp(banks[0][0] + 14, banks.at(-1)[0] - 14,
      (i * 0.618 + seed * 0.19) % 1);
    const { north, south } = shoreBanks(x, profile);
    const inset = 0.8 + (i % 4) * 0.78;
    const z = i % 2 ? south - inset : north + inset;
    if (i % 2 && Math.abs(x - pierX) < 3.5) continue;
    const scale = 0.20 + (i % 5) * 0.10;
    placement.position.set(x, terrainHeight(x, z, name) + scale * 0.11, z);
    placement.scale.set(scale * (1.2 + i % 3 * 0.28), scale * (name === 'icy' ? 1.24 : 0.66), scale);
    placement.rotation.set(i * 0.82, angle, i * 0.48);
    placement.updateMatrix();
    rocks.setMatrixAt(count, placement.matrix);
    rocks.setColorAt(count++, tint.lerpColors(stone, pale, (i % 6) / 7));
  }
  rocks.count = count;
  group.add(rocks);
}

/**
 * Simple runway on the plateau (kept inside the plateau radius so no end
 * floats over the skirt).
 */
function createRunway() {
  const group = new THREE.Group();
  group.name = 'flight_runway';

  const surface = new THREE.Mesh(
    new THREE.BoxGeometry(26, 0.2, 3.2),
    new THREE.MeshLambertMaterial({ color: 0x333333 }),
  );
  surface.name = 'flight_runway_surface';
  group.add(surface);

  const markMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  for (let i = -10; i <= 10; i += 4) {
    const mark = new THREE.Mesh(new THREE.BoxGeometry(2, 0.012, 0.16), markMat);
    mark.position.set(i, 0.107, 0);
    group.add(mark);
  }
  return group;
}

function decorate(theme, group) {
  addForest(group, theme, planForest(theme));
}

// WORK-130 fix 4: procedural forest placement. planForest() lays candidates
// on a jittered grid, drops the keep-outs (runway corridor and apron,
// terminal, control tower, return monolith, pier, lakes, steep slopes,
// beach, volcanic trail and crater) and seeded-thins to FOREST_TARGET so
// the measured canopy coverage (the __game.treeCoverage() metric) lands
// inside the 20-35% band on every island.
const FOREST_LEAF = 0.5;
// Per-island thinning targets: fir canopies overlap more than the 9-point
// isolated estimate, so icy gets a lower target to stay mid-band.
const FOREST_TARGET = { volcanic: 0.24, icy: 0.2, coastal: 0.24 };
const FOREST_STEP = { volcanic: 6.75, icy: 8, coastal: 6.5 };
// 2-unit-grid land points one isolated canopy covers: fir radius 4.0 keeps
// 9 grid points, broadleaf radius 2.6 keeps 5 (strict <, as in treeCoverage).
const FOREST_GRID_POINTS = { fir: 9, broad: 5 };

function forestRng(seed) {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

function forestLandPoints(name) {
  const island = FLIGHT_ISLANDS.find((i) => i.name === name);
  let land = 0;
  for (let lx = -220; lx <= 220; lx += 2) {
    for (let lz = -105; lz <= 105; lz += 2) {
      if (!flightSurfaceAt(island.x + lx, island.z + lz).water) land++;
    }
  }
  return land;
}

function forestSpotOk(name, x, z, profile) {
  if (coastDistance(x, z, profile) < 3) return false;
  if (Math.abs(z) <= 10 || (Math.abs(x) <= 17 && Math.abs(z) <= 17)) return false;
  if (name === 'volcanic' && southApronDistance(x, z) < 4) return false;
  if (Math.hypot(x + 1.5, z - 9) < 6) return false;
  if (Math.hypot(x - 6.6, z - 13.8) < 4) return false;
  if (Math.hypot(x, z + 7) < 5) return false;
  if (Math.abs(x - profile.pierX) < 4.5 && z > shoreBanks(x, profile).south - 9) return false;
  if (profile.lakes.some(([lx, lz, w, d]) => Math.hypot((x - lx) / w, (z - lz) / d) < 1.15)) return false;
  const height = terrainHeight(x, z, name);
  if (height < 0.6) return false;
  const dx = terrainHeight(x - 0.35, z, name) - terrainHeight(x + 0.35, z, name);
  const dz = terrainHeight(x, z - 0.35, name) - terrainHeight(x, z + 0.35, name);
  if (0.7 / Math.hypot(dx, 0.7, dz) < 0.66) return false;
  if (name === 'volcanic' && x > -6 && x < 52 && z > -55 && z < -9
    && (trailGrade(x, z).distance < 3.4 || Math.hypot(x - CRATER.x, z - CRATER.z) < 9)) return false;
  return true;
}

export function planForest(name) {
  const profile = SURFACES[name];
  const fir = name === 'icy';
  const next = forestRng(Math.round(profile.seed * 1987) + 7);
  const step = FOREST_STEP[name];
  const candidates = [];
  for (let gx = -HALF_LENGTH + 4; gx <= HALF_LENGTH - 4; gx += step) {
    for (let gz = -HALF_WIDTH + 4; gz <= HALF_WIDTH - 4; gz += step) {
      const x = gx + (next() - 0.5) * step * 0.44;
      const z = gz + (next() - 0.5) * step * 0.44;
      if (!forestSpotOk(name, x, z, profile)) continue;
      candidates.push([x, z]);
    }
  }
  const land = forestLandPoints(name);
  const perTree = fir ? FOREST_GRID_POINTS.fir : FOREST_GRID_POINTS.broad;
  const needed = Math.ceil(FOREST_TARGET[name] * land / perTree);
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  return candidates.slice(0, Math.min(needed, candidates.length));
}

function addForest(group, theme, positions) {
  const snow = theme === 'icy';
  const terrain = group.getObjectByName('flight_terrain_' + theme);
  terrain.updateMatrixWorld(true);
  const probe = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
  const roots = [];
  const nudges = [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2], [2, 2], [-2, -2]];
  for (const [x, z] of positions) {
    for (const [dx, dz] of nudges) {
      if (roots.some(root => Math.hypot(root.x - x - dx, root.z - z - dz) < 2.8)) continue;
      const lake = SURFACES[theme].lakes.some(([lx, lz, w, d]) => Math.hypot((x + dx - lx) / w, (z + dz - lz) / d) < 1.08);
      if (lake || (Math.abs(z) > 10 && Math.abs(z + dz) < 11)) continue;
      if (theme === 'volcanic' && southApronDistance(x + dx, z + dz) < 3) continue;
      probe.ray.origin.set(x + dx, 90, z + dz);
      const hit = probe.intersectObject(terrain, true)[0];
      if (!hit || hit.face.normal.y < 0.66) continue;
      roots.push(hit.point.add(new THREE.Vector3(0, -0.10, 0)));
      break;
    }
  }
  // Trunk positions (island-local) for the __game.treeCoverage() measurement.
  group.userData.treeSpots = roots.map((p) => ({ x: p.x, z: p.z, fir: snow }));
  if (!roots.length) return;
  // One branches + canopy mesh per 110x105 cell: forests are big enough now
  // that frustum culling has to be able to drop whole chunks, not the island.
  const cells = new Map();
  for (const root of roots) {
    const key = Math.floor((root.x + HALF_LENGTH) / 110) + ':' + Math.floor((root.z + HALF_WIDTH) / 105);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(root);
  }
  group.userData.forestCells = group.userData.forestCells || [];
  for (const [key, cellRoots] of cells) {
    const [cx, cz] = key.split(':').map(Number);
    const { branches, canopy } = buildBranchedTrees(cellRoots, { snow, leaf: FOREST_LEAF });
    const leaves = new THREE.Mesh(canopy, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.91 }));
    leaves.name = `forest-${theme}-${cx}-${cz}-crowns`;
    detailIslandSurface(leaves.material, snow ? 'snowCanopy' : 'canopy');
    branches.name = `forest-${theme}-${cx}-${cz}-branches`;
    group.add(branches, leaves);
    group.userData.forestCells.push(branches, leaves);
  }
}

// Forest cells on islands far from the camera are tiny, fog-shrouded dots;
// dropping them keeps the ~900-tree forest off the frame without a visible pop.
export function updateForestCulling(group, camera, maxDist = 380) {
  if (!group) return;
  let cellGroups = group.userData.forestCellGroups;
  if (!cellGroups) {
    cellGroups = group.userData.forestCellGroups = group.children.filter((c) => c.userData.forestCells);
  }
  for (const island of cellGroups) {
    const visible = camera.position.distanceTo(island.position) < maxDist;
    for (const mesh of island.userData.forestCells) mesh.visible = visible;
  }
}

/**
 * The return monolith: same black stone + violet seam as the Flower Island
 * Gateway (gateway.js), so the two ends of the trip look like a pair.
 */
function createReturnMonolith() {
  const group = new THREE.Group();
  group.name = 'flight-return-monolith';

  const stone = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 4.2, 0.6),
    new THREE.MeshLambertMaterial({ color: 0x0c0c12 }),
  );
  stone.name = 'flight-return-stone';
  stone.position.y = 2.1;
  group.add(stone);

  const seamMat = new THREE.MeshLambertMaterial({
    color: 0x0c0c12,
    emissive: 0x6a3fd0,
    emissiveIntensity: 0.4,
  });
  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.3, 0.64), seamMat);
  seam.name = 'flight-return-seam';
  seam.position.y = 2.0;
  group.add(seam);

  group.userData.pulse = (t) => {
    seamMat.emissiveIntensity = 0.45 + 0.3 * Math.sin(t * 2.2);
  };
  return group;
}
