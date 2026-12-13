// Flight islands are loaded through the gateway and disposed on return.
//
// Mesh naming contract with main.js:
//   - terrain meshes are named flight_<theme> so groundIn() counts them as
//     ground (the regex is /^(world|chunk|flight)_/);
//   - the ocean is named flight-water so isWaterHit() (/water/i) treats it
//     as sea and the cat bounces back to land instead of standing on water;
//   - the return monolith meshes use hyphens, so they are never "ground".

import * as THREE from 'three';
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
    peaks: [[-27, -46, 32, 35], [12, -44, 48, 33], [48, -39, 27, 30], [36, 53, 39, 35], [-42, 54, 28, 30]],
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
  for (const [lx, lz, width, depth, level] of profile.lakes) {
    const r = Math.hypot((x - lx) / width, (z - lz) / depth);
    if (r >= 1.55) continue;
    const bowl = level + (r - 1) * 5.6;
    const rim = THREE.MathUtils.lerp(bowl, height, THREE.MathUtils.smoothstep(r, 1.10, 1.55));
    height = r <= 1 ? bowl : Math.max(rim, Math.min(height + 4, level + (r - 1) * 2));
  }
  return height;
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
  detailIslandSurface(surface, name === 'icy' ? 'flightSnow' : 'islandTerrain');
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
  decorateShore(name, group);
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
  const geo = new THREE.PlaneGeometry(width, depth, 16, 16).rotateX(-Math.PI / 2)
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
    const band = Math.sin(x * 0.27 + z * 0.25) * 0.25 + Math.sin(z * 0.41 - x * 0.24) * 0.2;
    tint.lerpColors(bottomColor, coastColor, THREE.MathUtils.smoothstep(y, -1.6, 0.16));
    tint.lerp(slopeColor, THREE.MathUtils.smoothstep(y + band, 0.25, 1.55));
    tint.lerp(topColor, THREE.MathUtils.smoothstep(y + band, 1.6, 2.95));
    const rock = (1 - THREE.MathUtils.smoothstep(normal.y, 0.46, 0.83)) * THREE.MathUtils.smoothstep(y, 4, 14);
    tint.lerp(slopeColor, rock * 0.92);
    const peak = THREE.MathUtils.smoothstep(y + band * 7, name === 'icy' ? 25 : 14, name === 'icy' ? 44 : 34);
    tint.lerp(summitColor, peak * (name === 'icy' ? normal.y * 0.9 + 0.10 : 0.92));
    colors.push(tint.r, tint.g, tint.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeBoundingBox();
  return geo;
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

function createControlTower(name) {
  const tower = new THREE.Group();
  tower.name = 'air-traffic-control-tower-' + name;
  tower.position.set(6.6, PLATEAU_Y, 13.8);
  const body = new THREE.MeshStandardMaterial({ color: 0x88847a, roughness: 0.9 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x424b50, roughness: 0.86 });
  const window = new THREE.MeshStandardMaterial({
    color: 0x6c9ba9, roughness: 0.23, metalness: 0.22, emissive: 0x335864, emissiveIntensity: 0.40,
  });
  const beacon = new THREE.MeshStandardMaterial({ color: 0xff9a61, emissive: 0xff5d28, emissiveIntensity: 0.85 });
  const part = (geometry, material, y) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = y;
    tower.add(mesh);
    return mesh;
  };
  part(new THREE.BoxGeometry(2.45, 0.26, 2.25), body, 0.13);
  part(new THREE.BoxGeometry(1.55, 4.84, 1.52), body, 2.63);
  part(new THREE.BoxGeometry(0.49, 1.12, 0.045), trim, 0.78).position.z = 0.78;
  part(new THREE.CylinderGeometry(1.69, 1.14, 0.62, 8).rotateY(Math.PI / 8), trim, 5.25);
  part(new THREE.CylinderGeometry(1.71, 1.48, 1.24, 8).rotateY(Math.PI / 8), window, 6.12);
  part(new THREE.CylinderGeometry(1.81, 1.84, 0.21, 8).rotateY(Math.PI / 8), trim, 6.85);
  part(new THREE.CylinderGeometry(0.045, 0.065, 0.65, 6), trim, 7.25);
  part(new THREE.SphereGeometry(0.10, 8, 6), beacon, 7.60);
  for (let i = 0; i < 8; i++) {
    const angle = Math.PI * 2 * i / 8 + Math.PI / 8;
    const x = Math.sin(angle), z = Math.cos(angle);
    const mullion = part(new THREE.BoxGeometry(0.085, 1.30, 0.085), trim, 6.12);
    mullion.position.set(x * 1.62, 6.12, z * 1.62);
    mullion.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(x * 0.23, 1.24, z * 0.23).normalize());
  }
  return tower;
}

/** A few low-poly props per theme (all on the plateau, clear of runway/stone). */
function decorate(theme, group) {
  const add = (mesh, x, z) => {
    mesh.position.x = x;
    mesh.position.z = z;
    group.add(mesh);
  };
  const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });

  if (theme === 'volcanic') {
    // dark cone with a glowing crater, east of the runway
    const cone = new THREE.Mesh(new THREE.ConeGeometry(4, 5, 7), lambert(0x3a2a20));
    cone.position.y = PLATEAU_Y + 2.5;
    add(cone, 6, 6);
    const crater = new THREE.Mesh(
      new THREE.ConeGeometry(1.4, 1.2, 7),
      lambert(0x2a1a10, { emissive: 0xff5a1f, emissiveIntensity: 0.8 }),
    );
    crater.position.y = PLATEAU_Y + 4.8;
    add(crater, 6, 6);
  } else if (theme === 'icy') {
    // pale ice spikes
    for (const [x, z, r, h] of [[5, 5, 1.4, 5], [-5, 4, 1.1, 3.6], [3, -4.5, 0.9, 2.8]]) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), lambert(0xeaf6ff));
      spike.position.y = PLATEAU_Y + h / 2;
      add(spike, x, z);
    }
    addForest(group, theme, [[-54, 21], [-57, 27], [-63, 23], [-30, 18], [-26, 20],
      [-27, 33], [-22, 36], [22, 19], [25, 34], [28, 36], [48, 39],
      [51, -24], [43, -22], [39, -24], [-26, -26], [-32, -28]]);
  } else {
    addForest(group, theme, [[5, 5], [-6.3, 3.2], [4, -4], [19, 17], [22, 20],
      [20, 31], [18, 37], [-49, 30], [-51, 25], [-42, 42], [-21, 41], [-19, 45],
      [39, -21], [42, -22], [46, -26], [51, -24], [-40, -18], [-44, -20]]);
  }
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
      probe.ray.origin.set(x + dx, 90, z + dz);
      const hit = probe.intersectObject(terrain, true)[0];
      if (!hit || hit.face.normal.y < 0.66) continue;
      roots.push(hit.point.add(new THREE.Vector3(0, -0.10, 0)));
      break;
    }
  }
  if (!roots.length) return;
  const { branches, canopy } = buildBranchedTrees(roots, { snow });
  const leaves = new THREE.Mesh(canopy, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.91 }));
  leaves.name = snow ? 'snow-laden-winter-conifers' : 'coastal-airport-tree-crowns';
  detailIslandSurface(leaves.material, snow ? 'snowCanopy' : 'canopy');
  group.add(branches, leaves);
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
