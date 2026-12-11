// Flight World (List 3 Phase 1): three low-poly island regions for the
// flight simulation world. Loaded on-demand when the player enters the
// Gateway, unloaded (and disposed) when returning to Flower Island.
//
// Mesh naming contract with main.js:
//   - terrain meshes are named flight_<theme> so groundIn() counts them as
//     ground (the regex is /^(world|chunk|flight)_/);
//   - the ocean is named flight-water so isWaterHit() (/water/i) treats it
//     as sea and the cat bounces back to land instead of standing on water;
//   - the return monolith meshes use hyphens, so they are never "ground".

import * as THREE from 'three';

// Island geometry: a flat walkable plateau (world y = PLATEAU_Y, above the
// sea plane at y = 0) with a skirt that slopes down below sea level, so each
// island meets the ocean instead of floating over it.
const PLATEAU_Y = 3;
export const ISLAND_RADIUS = 24; // List 4 item 3: islands enlarged (was 15)
const PLATEAU_T = 0.6; // plateau covers the inner 60% of the radius

// Island positions (spread out for later flight legs; each leg < 5 min).
const ISLAND_SPACING = 80;
export const FLIGHT_ISLANDS = [
  { x: 0, z: 0, name: 'volcanic', color: 0x8b4513 },
  { x: ISLAND_SPACING, z: ISLAND_SPACING, name: 'icy', color: 0xdcecff },
  { x: -ISLAND_SPACING, z: ISLAND_SPACING, name: 'coastal', color: 0x7ec850 },
];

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
    new THREE.PlaneGeometry(400, 400),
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

  return { group, islands: FLIGHT_ISLANDS, returnStone };
}

/**
 * One island: plateau terrain + runway + a few theme props so the regions
 * read as volcanic / icy / green coastal from a distance.
 */
function createIsland({ name, color }) {
  const group = new THREE.Group();
  group.name = `island-${name}`;

  const size = ISLAND_RADIUS * 2 + 6; // skirt reaches past the waterline
  const geo = new THREE.PlaneGeometry(size, size, 12, 12);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i); // PlaneGeometry: local y is world z after rotation
    const t = Math.sqrt(x * x + y * y) / ISLAND_RADIUS;
    let h;
    if (t <= PLATEAU_T) h = 1;                        // flat plateau
    else if (t < 1) h = 1 - 4 * ((t - PLATEAU_T) / (1 - PLATEAU_T)); // skirt
    else h = -3;                                      // below the sea plane
    pos.setZ(i, h);
  }
  geo.computeVertexNormals();

  const terrain = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, flatShading: true }));
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.y = PLATEAU_Y - 1; // vertex h=1 -> world y = PLATEAU_Y
  terrain.name = `flight_terrain_${name}`;
  group.add(terrain);

  const runway = createRunway();
  runway.position.set(0, PLATEAU_Y + 0.05, 0);
  group.add(runway);

  decorate(name, group);
  return group;
}

/**
 * Simple runway on the plateau (kept inside the plateau radius so no end
 * floats over the skirt).
 */
function createRunway() {
  const group = new THREE.Group();
  group.name = 'flight_runway';

  const surface = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.2, 3),
    new THREE.MeshLambertMaterial({ color: 0x333333 }),
  );
  surface.name = 'flight_runway_surface';
  group.add(surface);

  const markMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  for (let i = -6; i <= 6; i += 4) {
    const mark = new THREE.Mesh(new THREE.BoxGeometry(2, 0.25, 0.3), markMat);
    mark.position.set(i, 0.15, 0);
    group.add(mark);
  }
  return group;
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
  } else {
    // green coastal: simple round-crown trees
    for (const [x, z] of [[5, 5], [-6, 3], [4, -4]]) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 2, 6), lambert(0x6b4a2b));
      trunk.position.y = PLATEAU_Y + 1;
      add(trunk, x, z);
      const crown = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3, 7), lambert(0x2e8b3a));
      crown.position.y = PLATEAU_Y + 3.2;
      add(crown, x, z);
    }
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