// Foxes riding speed boats: box-built foxes in little motor boats.
//
// Two navigation modes share the same boat + fox models:
//   createFoxBoats(count)      - Flower Island: cruise the ring around the
//                                island, randomly rush the pier, then circle.
//   createFlightFoxBoats(count)- flight world: the boats hop island to island
//                                (dock at a pier -> circle -> high-speed
//                                passage to the next pier), probed against
//                                flightSurfaceAt() so they never steer aground.
//
// Both return { group, boats, update(dt, elapsed) }. The groups live in
// scene space (like the cats) so the player's physics raycasts never hit
// them; main.js shows the right set per world.
//
// Local axes: +Z is the boat's forward, Y is up, origin at the water line.
// The hulls are extruded shapes (pointed bow, rounded bilge, bevelled edges)
// so they read as speed boats rather than a stack of boxes; the foxes get
// cone ears, a tapered snout, a curled tail and a life vest.

import * as THREE from 'three';
import { FLIGHT_ISLANDS, flightSurfaceAt } from './flightWorld.js';

const boxGeo = new THREE.BoxGeometry(1, 1, 1);

function mat(color, opts) {
  return new THREE.MeshLambertMaterial({ color, ...opts });
}

function part(parent, material, w, h, d, x, y, z) {
  const m = new THREE.Mesh(boxGeo, material);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// Flower Island facts (scripts/make_world.mjs): the island is a dome centred
// on (16, 16) whose land never reaches past ~14.4 units, the sea surface is
// y = 2, and the jetty runs from the shore near (16, 27) out to (16, 31).
const CENTER_X = 16, CENTER_Z = 16;
const WATER_Y = 2;
const R_SAFE = 16; // keep-out ring around the island
const R_FAR = 21.5; // begin turning before the edge
const R_EDGE = 21.7; // ocean extends 26 blocks from centre; reserve room for the wake
const PIER_X = 16, PIER_Z = 34; // rush target: the water just past the pier end
const JETTY = { x0: 14.8, x1: 17.2, z0: 25.5, z1: 32.3 }; // jetty + hull margin

const HULL_RED = 0xc0392b;
const HULL_WHITE = 0xf2f0e6;
const GLASS = 0xaad4e8;
const MOTOR = 0x555a60;
const FOAM = 0xeef6f8;
const VEST = 0xffa726; // safety orange, clearly lighter than any coat

// One coat per boat: red fox, arctic fox, silver fox.
const COATS = [
  { body: 0xc4632a, belly: 0xf2e8d8, dark: 0x2e2018 },
  { body: 0xe9e4d8, belly: 0xffffff, dark: 0x4a4438 },
  { body: 0x4a4a55, belly: 0x9a9aa6, dark: 0x1e1e26 },
];

const CRUISE_SPEED = 3.2;
const RUSH_SPEED = 9;
const CIRCLE_SPEED = 5.5;
const TURN_RATE = 1.6; // rad/s, how fast a boat can change heading

// Flight-world numbers: the ocean is at y = 0, the islands are ~440 units
// long and 438 units apart, so passages run much faster than the flower
// island's lazy cruise.
const FLIGHT_WATER_Y = 0;
const PASSAGE_SPEED = 14;
const FLOW_CIRCLE_SPEED = 8;
const FLOW_TURN_RATE = 1.15;
const FLOW_RING_R = 250; // circle radius around an island centre: all water
const FLOW_BOUNDARY = 620; // soft leash around the archipelago

const rand = (a, b) => a + Math.random() * (b - a);

function wanderTarget() {
  const a = Math.random() * Math.PI * 2;
  const r = rand(17.5, R_FAR);
  return { x: CENTER_X + Math.cos(a) * r, z: CENTER_Z + Math.sin(a) * r };
}

// Smallest angular difference, so turning always takes the short way round.
function angleDiff(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// ------------------------------------------------------------------ models

// Hull plan-view outline extruded downwards: pointed bow, rounded bilge,
// transom stern. rotateX maps the shape's +Y (forward) to +Z and the
// extrusion depth to -Y, so the mesh hangs below its origin.
function hullGeometry(scale, depth) {
  const x = (v) => v * scale;
  const s = new THREE.Shape();
  s.moveTo(x(-0.5), x(-1.5));
  s.quadraticCurveTo(x(-0.66), x(-0.5), x(-0.62), x(0.3));
  s.quadraticCurveTo(x(-0.55), x(1.1), x(0), x(1.9));
  s.quadraticCurveTo(x(0.55), x(1.1), x(0.62), x(0.3));
  s.quadraticCurveTo(x(0.66), x(-0.5), x(0.5), x(-1.5));
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth, curveSegments: 10,
    bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2,
  });
  geo.rotateX(Math.PI / 2);
  return geo;
}

// A sitting fox, facing +Z, origin at the boat's seat height.
function buildFox(coat) {
  const g = new THREE.Group();
  const bodyMat = mat(coat.body);
  const bellyMat = mat(coat.belly);
  const darkMat = mat(coat.dark);

  part(g, bodyMat, 0.4, 0.38, 0.36, 0, 0.19, -0.16);        // haunches
  part(g, bodyMat, 0.34, 0.32, 0.42, 0, 0.22, 0.12);        // torso
  part(g, bellyMat, 0.22, 0.18, 0.1, 0, 0.16, 0.32);        // chest ruff
  part(g, mat(VEST), 0.38, 0.26, 0.3, 0, 0.32, 0.0);        // life vest
  part(g, darkMat, 0.1, 0.05, 0.02, 0, 0.32, 0.16);         // vest buckle
  for (const side of [-1, 1]) {                              // front paws on the gunwale
    part(g, darkMat, 0.08, 0.08, 0.18, side * 0.12, 0.05, 0.3);
    part(g, bodyMat, 0.12, 0.18, 0.22, side * 0.15, 0.1, -0.22); // hind haunch
  }

  const head = new THREE.Group();
  head.position.set(0, 0.52, 0.2);
  part(head, bodyMat, 0.28, 0.26, 0.26, 0, 0, 0);           // skull
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 4), bodyMat);
  snout.rotation.x = Math.PI / 2;                           // taper points +Z
  snout.position.set(0, -0.05, 0.2);
  head.add(snout);
  part(head, darkMat, 0.05, 0.05, 0.04, 0, -0.05, 0.32);    // nose
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 4), bodyMat);
    ear.position.set(side * 0.1, 0.2, -0.02);
    ear.rotation.z = -side * 0.18;
    head.add(ear);
    part(head, darkMat, 0.04, 0.05, 0.03, side * 0.08, 0.02, 0.14);  // eyes
    part(head, bellyMat, 0.06, 0.09, 0.07, side * 0.12, -0.06, 0.06); // cheek ruff
  }
  g.add(head);

  // Curled tail: three chained segments lifting up and back, white tip.
  const tail = new THREE.Group();
  tail.position.set(0, 0.26, -0.34);
  tail.rotation.x = 0.5;
  part(tail, bodyMat, 0.2, 0.2, 0.26, 0, 0, -0.12);
  const mid = new THREE.Group();
  mid.position.set(0, 0.04, -0.24);
  mid.rotation.x = 0.5;
  part(mid, bodyMat, 0.22, 0.22, 0.22, 0, 0, -0.09);
  const tip = new THREE.Group();
  tip.position.set(0, 0.08, -0.2);
  tip.rotation.x = 0.6;
  part(tip, bellyMat, 0.17, 0.17, 0.15, 0, 0, -0.06);
  tail.add(mid, tip);
  g.add(tail);

  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { group: g, head, tail };
}

// A speed boat: extruded two-tone hull, raked windscreen, outboard motor.
// Forward is +Z, origin at the water line.
function buildBoat(i, coat) {
  const group = new THREE.Group();
  group.name = `fox-boat-${i}`;

  const lower = new THREE.Mesh(hullGeometry(1, 0.34), mat(HULL_RED));
  lower.position.y = 0.3;                                   // drafted hull
  group.add(lower);
  const upper = new THREE.Mesh(hullGeometry(0.88, 0.26), mat(HULL_WHITE));
  upper.position.y = 0.56;                                  // cabin hull
  group.add(upper);
  const rub = new THREE.Mesh(hullGeometry(0.84, 0.05), mat(coat.dark));
  rub.position.y = 0.6;                                     // rub rail stripe
  group.add(rub);

  part(group, GLASSmat(), 0.7, 0.3, 0.05, 0, 0.74, 0.6).rotation.x = -0.55; // windscreen
  part(group, mat(coat.dark), 0.5, 0.12, 0.42, 0, 0.6, -0.3);              // seat

  const motorBody = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.42, 10), mat(MOTOR));
  motorBody.position.set(0, 0.5, -1.62);
  group.add(motorBody);
  part(group, mat(MOTOR), 0.12, 0.4, 0.26, 0, 0.16, -1.64);                // lower unit
  part(group, mat(coat.dark), 0.06, 0.06, 0.3, 0, 0.02, -1.72);            // prop shaft

  const fox = buildFox(coat);
  fox.group.position.set(0, 0.66, -0.25);
  group.add(fox.group);

  const foamMat = new THREE.MeshBasicMaterial({ color: FOAM, transparent: true, opacity: 0, depthWrite: false });
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.4), foamMat);
  foam.rotation.x = -Math.PI / 2;
  foam.position.set(0, 0.06, -2.3);
  group.add(foam);

  // Bow spray: two horizontal foam fins flaring off the bow, faded in by
  // speed so hull speed reads as speed.
  const sprayMat = new THREE.MeshBasicMaterial({ color: FOAM, transparent: true, opacity: 0, depthWrite: false });
  const spray = new THREE.Group();
  for (const side of [-1, 1]) {
    const fin = new THREE.Group();
    fin.rotation.y = side * 0.55;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 1.2), sprayMat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.z = 0.5;
    fin.add(plane);
    fin.position.set(side * 0.42, 0.07, 1.15);
    spray.add(fin);
  }
  group.add(spray);

  group.traverse((o) => { if (o.isMesh && o !== foam) o.castShadow = true; });
  spray.traverse((o) => { o.castShadow = false; });
  return { group, fox, foam, foamMat, spray, sprayMat };
}

function GLASSmat() {
  return mat(GLASS, { transparent: true, opacity: 0.45 });
}

// Shared bob / bank / wake / fox-reaction animation for both worlds.
function animateBoat(b, dt, elapsed) {
  const p = b.group.position;
  const t = elapsed + b.phase;
  p.y = b.waterY + Math.sin(t * 1.8) * 0.07;
  b.group.rotation.y = b.heading;
  b.group.rotation.z = Math.sin(t * 1.5) * 0.035 - b.turnRate * 0.12;
  b.group.rotation.x = -b.speed * 0.006 + Math.sin(t * 2.2) * 0.02;
  b.foamMat.opacity = Math.min(0.5, Math.max(0, (b.speed - 2) * 0.07));
  b.foam.scale.y = 0.6 + b.speed * 0.1;
  b.sprayMat.opacity = Math.min(0.55, Math.max(0, (b.speed - 4.5) * 0.11));
  b.spray.scale.setScalar(0.85 + Math.min(0.5, b.speed * 0.03));
  b.fox.group.rotation.z = Math.sin(t * 2.1) * 0.05;
  const lean = b.state === 'rush' || b.state === 'passage' ? 0.28 : 0;
  b.fox.group.rotation.x += (lean - b.fox.group.rotation.x) * Math.min(1, dt * 4);
  b.fox.tail.rotation.y = Math.sin(t * (b.speed > 6 ? 9 : 4)) * 0.25;
  b.fox.head.rotation.y = Math.sin(t * 0.7) * 0.3;
}

// ------------------------------------------------- Flower Island boats

export function createFoxBoats(count = 3) {
  const group = new THREE.Group();
  group.name = 'fox-boats';
  const boats = [];

  for (let i = 0; i < count; i++) {
    const { group: boatGroup, fox, foam, foamMat, spray, sprayMat } = buildBoat(i, COATS[i % COATS.length]);
    const a = rand(0, Math.PI * 2);
    const r = rand(18, R_FAR);
    boatGroup.position.set(CENTER_X + Math.cos(a) * r, WATER_Y, CENTER_Z + Math.sin(a) * r);
    group.add(boatGroup);
    boats.push({
      group: boatGroup, fox, foam, foamMat, spray, sprayMat, waterY: WATER_Y,
      state: 'cruise',
      target: wanderTarget(),
      timer: rand(3, 12) + i * 4, // staggered, so they don't all rush at once
      circleTimer: 0, circleR: 20, circleDir: 1,
      speed: CRUISE_SPEED,
      heading: a + Math.PI / 2, // start travelling along the coast
      turnRate: 0,
      phase: rand(0, Math.PI * 2),
    });
  }

  function update(dt, elapsed) {
    for (const b of boats) {
      const p = b.group.position;
      b.timer -= dt;
      const distT = Math.hypot(b.target.x - p.x, b.target.z - p.z);

      // --- state machine: cruise -> (randomly) rush to the pier -> circle
      if (b.state === 'cruise') {
        b.speed += (CRUISE_SPEED - b.speed) * Math.min(1, dt * 2);
        if (distT < 2 || b.timer <= 0) {
          b.timer = rand(9, 16);
          if (Math.random() < 0.45) {
            b.state = 'rush';
            b.target = { x: PIER_X, z: PIER_Z };
          } else {
            b.target = wanderTarget();
          }
        }
      } else if (b.state === 'rush') {
        b.speed += (RUSH_SPEED - b.speed) * Math.min(1, dt * 1.5);
        if (distT < 2.5) {
          b.state = 'circle';
          b.circleTimer = rand(10, 18);
          const dC = Math.hypot(p.x - CENTER_X, p.z - CENTER_Z);
          b.circleR = Math.min(Math.max(dC, 17.5), R_FAR);
          b.circleDir = Math.random() < 0.5 ? 1 : -1;
        }
      } else {
        b.speed += (CIRCLE_SPEED - b.speed) * Math.min(1, dt * 2);
        b.circleTimer -= dt;
        const theta = Math.atan2(p.z - CENTER_Z, p.x - CENTER_X);
        const ahead = theta + b.circleDir * 0.5;
        b.target = {
          x: CENTER_X + Math.cos(ahead) * b.circleR,
          z: CENTER_Z + Math.sin(ahead) * b.circleR,
        };
        if (b.circleTimer <= 0) {
          b.state = 'cruise';
          b.timer = rand(6, 12);
          b.target = wanderTarget();
        }
      }

      // --- steering: normalised target direction + keep-out pushes.
      // The pushes weigh more than the target, so inside the ring the boat
      // always ends up steering outward - it can never steer itself aground.
      let dx = b.target.x - p.x, dz = b.target.z - p.z;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len; dz /= len;
      const cx = p.x - CENTER_X, cz = p.z - CENTER_Z;
      const distC = Math.hypot(cx, cz) || 0.001;
      if (distC < R_SAFE) {
        const w = 2 + ((R_SAFE - distC) / R_SAFE) * 3;
        dx += (cx / distC) * w; dz += (cz / distC) * w;
        if (distC < R_SAFE + 1) b.speed = Math.min(b.speed, 5); // turn tighter near land
      }
      if (distC > R_FAR) {
        dx -= (cx / distC) * 2; dz -= (cz / distC) * 2;
      }
      const nx = Math.min(Math.max(p.x, JETTY.x0), JETTY.x1);
      const nz = Math.min(Math.max(p.z, JETTY.z0), JETTY.z1);
      const jx = p.x - nx, jz = p.z - nz;
      const jDist = Math.hypot(jx, jz);
      if (jDist < 2) {
        const w = (2 - jDist) * 2;
        if (jDist > 0.001) { dx += (jx / jDist) * w; dz += (jz / jDist) * w; }
        else dx += p.x < CENTER_X ? -2 : 2; // dead centre of the box: pick a side
      }

      const desired = Math.atan2(dx, dz);
      const diff = angleDiff(b.heading, desired);
      const turn = Math.max(-TURN_RATE * dt, Math.min(TURN_RATE * dt, diff));
      b.heading += turn;
      b.turnRate = turn / Math.max(dt, 0.001);
      p.x += Math.sin(b.heading) * b.speed * dt;
      p.z += Math.cos(b.heading) * b.speed * dt;
      // A fast boat can overshoot while banking. Keep its wake on the sea.
      const radius = Math.hypot(p.x - CENTER_X, p.z - CENTER_Z);
      if (radius > R_EDGE) {
        p.x = CENTER_X + (p.x - CENTER_X) * R_EDGE / radius;
        p.z = CENTER_Z + (p.z - CENTER_Z) * R_EDGE / radius;
      }

      animateBoat(b, dt, elapsed);
    }
  }

  return { group, boats, update };
}

// ------------------------------------------------- flight world boats

// A wander point in open water: a ring around a random island, rejected
// until flightSurfaceAt() says water (rings can clip a neighbour's shore).
function waterTarget() {
  let island = FLIGHT_ISLANDS[0];
  for (let tries = 0; tries < 10; tries++) {
    island = FLIGHT_ISLANDS[(Math.random() * FLIGHT_ISLANDS.length) | 0];
    const a = Math.random() * Math.PI * 2;
    const r = rand(235, 285);
    const x = island.x + Math.cos(a) * r, z = island.z + Math.sin(a) * r;
    if (flightSurfaceAt(x, z).water) return { x, z };
  }
  return { x: island.pier.x, z: island.pier.z + 40 };
}

// Next point along the circle around an island; skips ahead until the spot
// is water so the boat slides along the coast instead of into it.
function circleTarget(b, island) {
  const p = b.group.position;
  const theta = Math.atan2(p.z - island.z, p.x - island.x);
  for (const dir of [b.circleDir, -b.circleDir]) {
    for (const step of [0.35, 0.7, 1.05]) {
      const t = theta + dir * step;
      const x = island.x + Math.cos(t) * b.circleR;
      const z = island.z + Math.sin(t) * b.circleR;
      if (flightSurfaceAt(x, z).water) return { x, z };
    }
  }
  return { x: island.x, z: island.z + b.circleR };
}

export function createFlightFoxBoats(count = 3) {
  const group = new THREE.Group();
  group.name = 'flight-fox-boats';
  const boats = [];

  for (let i = 0; i < count; i++) {
    const { group: boatGroup, fox, foam, foamMat, spray, sprayMat } = buildBoat(i, COATS[i % COATS.length]);
    const home = FLIGHT_ISLANDS[i % FLIGHT_ISLANDS.length];
    boatGroup.position.set(home.pier.x + rand(-2, 2), FLIGHT_WATER_Y, home.pier.z + rand(0, 5));
    group.add(boatGroup);
    boats.push({
      group: boatGroup, fox, foam, foamMat, spray, sprayMat, waterY: FLIGHT_WATER_Y,
      island: i % FLIGHT_ISLANDS.length,
      state: 'dock',
      target: { x: home.pier.x, z: home.pier.z },
      timer: rand(6, 16) + i * 5, // staggered departures
      circleTimer: 0, circleR: FLOW_RING_R + rand(-12, 12), circleDir: 1,
      speed: 0,
      heading: rand(0, Math.PI * 2),
      turnRate: 0,
      slideDir: 0,
      phase: rand(0, Math.PI * 2),
    });
  }

  function nextPassage(b) {
    let next = b.island;
    while (next === b.island) next = (Math.random() * FLIGHT_ISLANDS.length) | 0;
    b.island = next;
    const pier = FLIGHT_ISLANDS[next].pier;
    b.target = { x: pier.x + rand(-3, 3), z: pier.z + rand(0, 6) };
    b.state = 'passage';
  }

  function update(dt, elapsed) {
    for (const b of boats) {
      const p = b.group.position;
      b.timer -= dt;
      const distT = Math.hypot(b.target.x - p.x, b.target.z - p.z);

      // --- state machine: dock at a pier -> circle -> passage -> dock ...
      if (b.state === 'dock') {
        b.speed += (0.8 - b.speed) * Math.min(1, dt * 1.5);
        const pier = FLIGHT_ISLANDS[b.island].pier;
        b.target = { x: pier.x, z: pier.z };
        if (b.timer <= 0) {
          if (Math.random() < 0.5) {
            b.state = 'circle';
            b.circleTimer = rand(25, 45);
            b.circleDir = Math.random() < 0.5 ? 1 : -1;
          } else {
            nextPassage(b);
          }
        }
      } else if (b.state === 'circle') {
        b.speed += (FLOW_CIRCLE_SPEED - b.speed) * Math.min(1, dt * 2);
        b.circleTimer -= dt;
        b.target = circleTarget(b, FLIGHT_ISLANDS[b.island]);
        if (b.circleTimer <= 0) nextPassage(b);
      } else {
        b.speed += (PASSAGE_SPEED - b.speed) * Math.min(1, dt * 1.2);
        if (distT < 12) {
          b.state = 'dock';
          b.timer = rand(8, 18);
        }
      }

      // --- steering: target direction + land-avoidance probes. A fan of
      // rays ahead of the bow samples flightSurfaceAt(); any probe over
      // land pushes the boat away from that probe, so the boat turns off
      // the coast instead of motoring into it.
      let dx = b.target.x - p.x, dz = b.target.z - p.z;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len; dz /= len;
      for (const ang of [-1.1, -0.55, 0, 0.55, 1.1]) {
        const sx = Math.sin(b.heading + ang), sz = Math.cos(b.heading + ang);
        for (const dist of [10, 24, 40]) {
          if (!flightSurfaceAt(p.x + sx * dist, p.z + sz * dist).water) {
            const w = ((44 - dist) / 44) * 3.4;
            dx -= sx * w; dz -= sz * w;
          }
        }
      }
      const dc = Math.hypot(p.x, p.z);
      if (dc > FLOW_BOUNDARY) { dx -= (p.x / dc) * 3; dz -= (p.z / dc) * 3; }

      const desired = Math.atan2(dx, dz);
      const diff = angleDiff(b.heading, desired);
      const turn = Math.max(-FLOW_TURN_RATE * dt, Math.min(FLOW_TURN_RATE * dt, diff));
      b.heading += turn;
      b.turnRate = turn / Math.max(dt, 0.001);
      // Safety net: never step onto land, even if a probe missed it.
      // Shrink the step against the original vector, not the shrinking one.
      let stepX = Math.sin(b.heading) * b.speed * dt;
      let stepZ = Math.cos(b.heading) * b.speed * dt;
      if (!flightSurfaceAt(p.x + stepX, p.z + stepZ).water) {
        let moved = false;
        for (const f of [0.5, 0.25, 0.1]) {
          if (flightSurfaceAt(p.x + stepX * f, p.z + stepZ * f).water) {
            stepX *= f; stepZ *= f;
            moved = true;
            break;
          }
        }
        if (!moved) { stepX = 0; stepZ = 0; }
      }
      if (stepX === 0 && stepZ === 0) {
        // Bow hard against a shore: pivot along the coast until clear,
        // otherwise a headland between here and the target freezes the boat.
        if (!b.slideDir) b.slideDir = Math.random() < 0.5 ? 1 : -1;
        const pivot = b.slideDir * FLOW_TURN_RATE * 2.5 * dt;
        b.heading += pivot;
        b.turnRate = b.slideDir * FLOW_TURN_RATE * 2.5;
      } else if (b.slideDir) {
        b.slideDir = 0;
      }
      p.x += stepX; p.z += stepZ;

      animateBoat(b, dt, elapsed);
    }
  }

  return { group, boats, update };
}