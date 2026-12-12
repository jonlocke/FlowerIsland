// Foxes riding speed boats around Flower Island (List 4 item 1): box-built
// foxes in little motor boats that cruise the sea, randomly burst at full
// throttle toward the pier, then circle the island before settling back into
// a lazy wander. Built from boxes like the cats and the fisherman (flat
// MeshLambert, no textures).
//
//   createFoxBoats(count) - { group, boats, update(dt, elapsed) }
//
// Local axes: +Z is the boat's forward, Y is up, origin at the water line.
// The boats live in scene space (added to the scene directly, like the
// cats) so the player's ground/wall raycasts never hit them; main.js hides
// the whole group outside the Blender world, where the sea actually is.
//
// Navigation is a small state machine per boat (cruise -> rush -> circle)
// plus one shared steering pass: a keep-out ring around the island (its
// land never reaches past ~14.4 units from the centre, so 16 is safe), an
// outer boundary, and a box keep-out around the jetty. The target
// direction is normalised and the keep-out pushes are added on top with a
// larger weight, so a boat can never steer itself aground - no raycasts.

import * as THREE from 'three';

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

const HULL_WHITE = 0xf2f0e6;
const HULL_RED = 0xc0392b;
const GLASS = 0xaad4e8;
const MOTOR = 0x555a60;
const FOAM = 0xeef6f8;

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

// A sitting fox, facing +Z, origin at the boat's seat height.
function buildFox(coat) {
  const g = new THREE.Group();
  const bodyMat = mat(coat.body);
  const bellyMat = mat(coat.belly);
  const darkMat = mat(coat.dark);

  part(g, bodyMat, 0.4, 0.36, 0.5, 0, 0.2, -0.05);          // body
  part(g, bellyMat, 0.26, 0.22, 0.1, 0, 0.14, 0.22);        // chest
  for (const side of [-1, 1])                               // front paws on the gunwale
    part(g, darkMat, 0.09, 0.09, 0.16, side * 0.13, 0.06, 0.26);

  const head = new THREE.Group();
  head.position.set(0, 0.5, 0.16);
  part(head, bodyMat, 0.3, 0.28, 0.28, 0, 0, 0);
  part(head, bellyMat, 0.14, 0.12, 0.1, 0, -0.06, 0.17);    // muzzle
  part(head, darkMat, 0.05, 0.05, 0.04, 0, -0.04, 0.23);    // nose
  for (const side of [-1, 1]) {
    part(head, darkMat, 0.09, 0.12, 0.05, side * 0.1, 0.18, 0); // ears
    part(head, darkMat, 0.05, 0.05, 0.03, side * 0.08, 0.02, 0.15); // eyes
  }
  g.add(head);

  const tail = new THREE.Group();
  tail.position.set(0, 0.16, -0.28);
  tail.rotation.x = 0.6;
  part(tail, bodyMat, 0.14, 0.14, 0.42, 0, 0, -0.2);
  part(tail, bellyMat, 0.13, 0.13, 0.12, 0, 0, -0.44);      // white tip
  g.add(tail);

  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { group: g, head, tail };
}

// A little speed boat, forward is +Z, origin at the water line.
function buildBoat(i, coat) {
  const group = new THREE.Group();
  group.name = `fox-boat-${i}`;

  part(group, mat(HULL_RED), 1.05, 0.3, 2.3, 0, 0, 0);      // lower hull, drafted
  part(group, mat(HULL_WHITE), 0.95, 0.32, 2.1, 0, 0.3, 0); // upper hull / gunwale
  part(group, mat(HULL_WHITE), 0.7, 0.32, 0.5, 0, 0.3, 1.25);  // bow
  part(group, mat(HULL_WHITE), 0.4, 0.3, 0.35, 0, 0.28, 1.6);  // bow tip
  part(group, mat(GLASS, { transparent: true, opacity: 0.45 }), 0.8, 0.3, 0.06, 0, 0.62, 0.45)
    .rotation.x = -0.25;                                     // windscreen
  part(group, mat(MOTOR), 0.3, 0.4, 0.45, 0, 0.42, -1.2);   // outboard motor
  part(group, mat(coat.dark), 0.06, 0.06, 0.3, 0, 0.14, -1.35); // prop shaft
  part(group, mat(coat.dark), 0.5, 0.12, 0.4, 0, 0.5, -0.15);   // seat

  const fox = buildFox(coat);
  fox.group.position.set(0, 0.56, -0.15);
  group.add(fox.group);

  const foamMat = new THREE.MeshBasicMaterial({ color: FOAM, transparent: true, opacity: 0, depthWrite: false });
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.4), foamMat);
  foam.rotation.x = -Math.PI / 2;
  foam.position.set(0, 0.06, -2.3);
  group.add(foam);

  group.traverse((o) => { if (o.isMesh && o !== foam) o.castShadow = true; });
  return { group, fox, foam, foamMat };
}

export function createFoxBoats(count = 3) {
  const group = new THREE.Group();
  group.name = 'fox-boats';
  const boats = [];

  for (let i = 0; i < count; i++) {
    const { group: boatGroup, fox, foam, foamMat } = buildBoat(i, COATS[i % COATS.length]);
    const a = rand(0, Math.PI * 2);
    const r = rand(18, R_FAR);
    boatGroup.position.set(CENTER_X + Math.cos(a) * r, WATER_Y, CENTER_Z + Math.sin(a) * r);
    group.add(boatGroup);
    boats.push({
      group: boatGroup, fox, foam, foamMat,
      state: 'cruise',
      target: wanderTarget(),
      timer: rand(3, 12) + i * 4, // staggered, so they don't all rush at once
      circleTimer: 0, circleR: 20, circleDir: 1,
      speed: CRUISE_SPEED,
      heading: a + Math.PI / 2, // start travelling along the coast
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
      p.x += Math.sin(b.heading) * b.speed * dt;
      p.z += Math.cos(b.heading) * b.speed * dt;
      // A fast boat can overshoot while banking. Keep its wake on the sea.
      const radius = Math.hypot(p.x - CENTER_X, p.z - CENTER_Z);
      if (radius > R_EDGE) {
        p.x = CENTER_X + (p.x - CENTER_X) * R_EDGE / radius;
        p.z = CENTER_Z + (p.z - CENTER_Z) * R_EDGE / radius;
      }

      // --- animation: bob, bank into the turn, foam wake, fox reactions
      const t = elapsed + b.phase;
      p.y = WATER_Y + Math.sin(t * 1.8) * 0.07;
      b.group.rotation.y = b.heading;
      b.group.rotation.z = Math.sin(t * 1.5) * 0.035 - (turn / Math.max(dt, 0.001)) * 0.12;
      b.group.rotation.x = -b.speed * 0.006 + Math.sin(t * 2.2) * 0.02;
      b.foamMat.opacity = Math.min(0.5, Math.max(0, (b.speed - 2) * 0.07));
      b.foam.scale.y = 0.6 + b.speed * 0.1;
      b.fox.group.rotation.z = Math.sin(t * 2.1) * 0.05;
      const lean = b.state === 'rush' ? 0.28 : 0;
      b.fox.group.rotation.x += (lean - b.fox.group.rotation.x) * Math.min(1, dt * 4);
      b.fox.tail.rotation.y = Math.sin(t * (b.state === 'rush' ? 9 : 4)) * 0.25;
      b.fox.head.rotation.y = Math.sin(t * 0.7) * 0.3;
    }
  }

  return { group, boats, update };
}
