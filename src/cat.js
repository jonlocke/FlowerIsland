// Voxel cats, built from boxes in code (no textures, flat MeshLambert,
// FPS-friendly - a few dozen small meshes per cat at most).
//
//   createPlayerCat()  - the player's avatar: sits under the camera, walks
//                        with the player, leg-cycle when moving, tucked-legs
//                        jump pose in the air. The cat is ALWAYS excluded from
//                        physics raycasts by main.js (cats root is separate
//                        from the world roots), so it can't block the player.
//   createStallCat()   - the shopkeeper: sits at the flower stall, idles with
//                        a tail wag and turns its head to watch the player.
//
// Local axes: +Z is forward (the direction the cat faces), Y is up. The
// group's origin is on the ground between the paws.

import * as THREE from 'three';

const FUR = 0xe8944a;       // orange tabby
const BELLY = 0xf6ead8;    // cream chest / muzzle / paws
const PINK = 0xe89aa4;     // nose / inner ears
const EYE = 0x2f7d32;      // green eyes

const boxGeo = new THREE.BoxGeometry(1, 1, 1);

function mat(color) {
  return new THREE.MeshLambertMaterial({ color });
}

function part(parent, color, w, h, d, x, y, z) {
  const m = new THREE.Mesh(boxGeo, mat(color));
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}

/**
 * Shared cat anatomy. Returns { group, parts } where parts are the joints
 * the animations move: head, tail, legFL/FR/BL/BR (each pivots at the hip).
 */
function buildCat({ sitting = false } = {}) {
  const group = new THREE.Group();
  const parts = {};

  // Body: standing is a horizontal box, sitting is upright.
  const body = new THREE.Group();
  group.add(body);
  parts.body = body;
  if (sitting) {
    part(body, FUR, 0.42, 0.5, 0.42, 0, 0.25, -0.05);       // torso
    part(body, BELLY, 0.3, 0.36, 0.1, 0, 0.24, 0.17);        // chest
    // hind legs: folded - thigh flat on the ground, shin forward
    for (const side of [-1, 1]) {
      part(body, FUR, 0.14, 0.14, 0.34, side * 0.16, 0.07, 0.06);
      part(body, BELLY, 0.12, 0.1, 0.12, side * 0.16, 0.05, 0.26);
    }
    // front legs: straight down
    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.13, 0.42, 0.12);
      part(leg, FUR, 0.12, 0.36, 0.12, 0, -0.18, 0);
      part(leg, BELLY, 0.13, 0.09, 0.13, 0, -0.38, 0.01);
      body.add(leg);
    }
  } else {
    part(body, FUR, 0.4, 0.36, 0.86, 0, 0.42, 0);            // torso
    part(body, BELLY, 0.34, 0.1, 0.7, 0, 0.26, 0.02);        // belly
    // legs: pivot groups at the hip so they can swing while walking
    for (const [name, side, fz] of [['FL', -1, 1], ['FR', 1, 1], ['BL', -1, -1], ['BR', 1, -1]]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.14, 0.34, fz * 0.28);
      part(leg, FUR, 0.12, 0.3, 0.12, 0, -0.15, 0);
      part(leg, BELLY, 0.13, 0.08, 0.13, 0, -0.3, 0.01);
      body.add(leg);
      parts[`leg${name}`] = leg;
    }
  }

  // Tail: pivot at the base so it can wag / curl.
  const tail = new THREE.Group();
  if (sitting) {
    tail.position.set(0, 0.1, -0.28);
    part(tail, FUR, 0.12, 0.12, 0.4, 0, 0.02, -0.18);
    part(tail, BELLY, 0.11, 0.11, 0.1, 0, 0.02, -0.4);
  } else {
    tail.position.set(0, 0.56, -0.42);
    part(tail, FUR, 0.11, 0.11, 0.36, 0, 0.08, -0.16);
    part(tail, FUR, 0.1, 0.1, 0.14, 0, 0.2, -0.3); // raised tip
  }
  body.add(tail);
  parts.tail = tail;

  // Head: pivot at the neck so it can look around.
  const head = new THREE.Group();
  head.position.set(0, sitting ? 0.56 : 0.56, sitting ? 0.12 : 0.46);
  part(head, FUR, 0.38, 0.34, 0.34, 0, 0.14, 0);             // skull
  part(head, BELLY, 0.2, 0.14, 0.1, 0, 0.06, 0.2);           // muzzle
  part(head, PINK, 0.07, 0.05, 0.03, 0, 0.12, 0.26);         // nose
  for (const side of [-1, 1]) {
    part(head, EYE, 0.06, 0.06, 0.02, side * 0.1, 0.18, 0.175);
    part(head, FUR, 0.1, 0.12, 0.06, side * 0.12, 0.36, 0);  // ear
    part(head, PINK, 0.05, 0.07, 0.02, side * 0.12, 0.35, 0.035);
  }
  body.add(head);
  parts.head = head;

  group.userData.parts = parts;
  group.userData.sitting = sitting;
  return group;
}

/**
 * The player's cat avatar. update(dt, ctx) where ctx is
 * { x, z, feetY, yaw, speed, running, onGround } - the cat walks to (x,z),
 * stands on feetY, faces yaw, and animates with speed / airborne state.
 */
export function createPlayerCat() {
  const group = buildCat();
  group.name = 'player-cat';
  const { parts } = group.userData;
  let cycle = 0; // leg swing phase, advances with movement

  function update(dt, ctx) {
    group.position.set(ctx.x, ctx.feetY, ctx.z);
    group.rotation.y = ctx.yaw;

    const moving = ctx.speed > 0.1;
    if (moving && ctx.onGround) {
      // stride rate scales with speed; running is a faster cycle
      cycle += dt * (ctx.running ? 14 : 9);
    } else if (ctx.onGround) {
      // settle legs back to neutral when standing still
      cycle *= Math.max(0, 1 - dt * 10);
    }

    const swing = moving && ctx.onGround ? Math.sin(cycle) * 0.7 : 0;
    if (!group.userData.sitting) {
      parts.legFL.rotation.x = swing;
      parts.legBR.rotation.x = swing;
      parts.legFR.rotation.x = -swing;
      parts.legBL.rotation.x = -swing;
    }

    if (ctx.onGround) {
      // subtle bob while walking so running feels bouncier
      const bob = moving ? Math.abs(Math.sin(cycle)) * (ctx.running ? 0.05 : 0.02) : 0;
      parts.body.position.y = bob;
      // tail: gentle sway when idle, excited fast sway when running
      const rate = ctx.running ? 10 : 3;
      const amp = moving ? 0.35 : 0.18;
      parts.tail.rotation.y = Math.sin(performance.now() * 0.001 * rate) * amp;
      parts.tail.rotation.x = 0;
    } else {
      // jump pose: front legs tuck forward, back legs trail back, tail up
      parts.legFL.rotation.x = THREE.MathUtils.lerp(parts.legFL.rotation.x, -0.9, dt * 10);
      parts.legFR.rotation.x = THREE.MathUtils.lerp(parts.legFR.rotation.x, -0.9, dt * 10);
      parts.legBL.rotation.x = THREE.MathUtils.lerp(parts.legBL.rotation.x, 0.9, dt * 10);
      parts.legBR.rotation.x = THREE.MathUtils.lerp(parts.legBR.rotation.x, 0.9, dt * 10);
      parts.tail.rotation.x = -0.6;
    }
  }

  return { group, update };
}

/**
 * The shopkeeper cat: sits at the stall, wags its tail, and turns its head
 * to watch the player when they're close enough to matter (within 6 units).
 */
export function createStallCat() {
  const group = buildCat({ sitting: true });
  group.name = 'stall-cat';
  const { parts } = group.userData;

  function update(dt, playerPos) {
    const t = performance.now() * 0.001;
    // constant lazy tail wag along the ground
    parts.tail.rotation.y = Math.sin(t * 2.2) * 0.3;

    // head watches the player when they're nearby
    let targetYaw = Math.sin(t * 0.5) * 0.2; // idle glance around
    if (playerPos) {
      const local = group.worldToLocal(_v.copy(playerPos));
      const yaw = Math.atan2(local.x, local.z);
      if (Math.hypot(playerPos.x - group.position.x, playerPos.z - group.position.z) < 6 &&
          Math.abs(yaw) < 1.2) {
        targetYaw = THREE.MathUtils.clamp(yaw, -1.0, 1.0);
      }
    }
    parts.head.rotation.y = THREE.MathUtils.lerp(parts.head.rotation.y, targetYaw, dt * 4);
  }

  return { group, update };
}

const _v = new THREE.Vector3();