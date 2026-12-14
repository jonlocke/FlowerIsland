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
//   createClanCat()    - a clan friend NPC: stands on the island in its own
//                        coat colour and greets the player when they get close.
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
function buildCat({ sitting = false, fur = FUR, belly = BELLY, eye = EYE } = {}) {
  const group = new THREE.Group();
  const parts = {};

  // Body: standing is a horizontal box, sitting is upright.
  const body = new THREE.Group();
  group.add(body);
  parts.body = body;
  if (sitting) {
    part(body, fur, 0.42, 0.5, 0.42, 0, 0.25, -0.05);       // torso
    part(body, belly, 0.3, 0.36, 0.1, 0, 0.24, 0.17);        // chest
    // hind legs: folded - thigh flat on the ground, shin forward
    for (const side of [-1, 1]) {
      part(body, fur, 0.14, 0.14, 0.34, side * 0.16, 0.07, 0.06);
      part(body, belly, 0.12, 0.1, 0.12, side * 0.16, 0.05, 0.26);
    }
    // front legs: straight down
    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.13, 0.42, 0.12);
      part(leg, fur, 0.12, 0.36, 0.12, 0, -0.18, 0);
      part(leg, belly, 0.13, 0.09, 0.13, 0, -0.38, 0.01);
      body.add(leg);
    }
  } else {
    parts.torso = part(body, fur, 0.4, 0.36, 0.86, 0, 0.42, 0);   // torso
    parts.belly = part(body, belly, 0.34, 0.1, 0.7, 0, 0.26, 0.02); // belly
    // legs: pivot groups at the hip so they can swing while walking
    for (const [name, side, fz] of [['FL', -1, 1], ['FR', 1, 1], ['BL', -1, -1], ['BR', 1, -1]]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.14, 0.34, fz * 0.28);
      part(leg, fur, 0.12, 0.3, 0.12, 0, -0.15, 0);
      part(leg, belly, 0.13, 0.08, 0.13, 0, -0.3, 0.01);
      body.add(leg);
      parts[`leg${name}`] = leg;
    }
  }

  // Tail: pivot at the base so it can wag / curl.
  const tail = new THREE.Group();
  if (sitting) {
    tail.position.set(0, 0.1, -0.28);
    part(tail, fur, 0.12, 0.12, 0.4, 0, 0.02, -0.18);
    part(tail, belly, 0.11, 0.11, 0.1, 0, 0.02, -0.4);
  } else {
    tail.position.set(0, 0.56, -0.42);
    part(tail, fur, 0.11, 0.11, 0.36, 0, 0.08, -0.16);
    part(tail, fur, 0.1, 0.1, 0.14, 0, 0.2, -0.3); // raised tip
  }
  body.add(tail);
  parts.tail = tail;

  // Head: pivot at the neck so it can look around.
  const head = new THREE.Group();
  head.position.set(0, sitting ? 0.56 : 0.56, sitting ? 0.12 : 0.46);
  part(head, fur, 0.38, 0.34, 0.34, 0, 0.14, 0);             // skull
  part(head, belly, 0.2, 0.14, 0.1, 0, 0.06, 0.2);           // muzzle
  part(head, PINK, 0.07, 0.05, 0.03, 0, 0.12, 0.26);         // nose
  for (const side of [-1, 1]) {
    part(head, eye, 0.06, 0.06, 0.02, side * 0.1, 0.18, 0.175);
    part(head, fur, 0.1, 0.12, 0.06, side * 0.12, 0.36, 0);  // ear
    part(head, PINK, 0.05, 0.07, 0.02, side * 0.12, 0.35, 0.035);
  }
  const tongue = part(head, PINK, 0.05, 0.02, 0.09, 0, 0.01, 0.24);
  tongue.visible = false; // only the player's idle lick shows it
  parts.tongue = tongue;
  body.add(head);
  parts.head = head;

  group.userData.parts = parts;
  group.userData.sitting = sitting;
  return group;
}

// Idle sitting: after this many seconds of no movement the cat morphs from
// the standing rig into a sit and starts licking its paws.
const SIT_AFTER = 3;
const LICK_PERIOD = 2.6; // seconds per lick cycle
const LICK_TIME = 1.5;   // seconds of licking inside each cycle

/**
 * The player's cat avatar. update(dt, ctx) where ctx is
 * { x, z, feetY, yaw, speed, running, onGround, idleTime } - the cat walks to
 * (x,z), stands on feetY, faces yaw, animates with speed / airborne state and,
 * once ctx.idleTime passes SIT_AFTER, sits down and licks its paws.
 */
export function createPlayerCat(palette = {}) {
  const group = buildCat(palette);
  group.name = 'player-cat';
  const { parts } = group.userData;
  let cycle = 0; // leg swing phase, advances with movement
  let stride = 0;
  let motionTime = 0;
  let sit = 0;   // 0 = standing, 1 = fully sat

  // Rest transforms of the standing rig; the sit pose morphs these.
  const rest = {
    torso: parts.torso.position.clone(),
    belly: parts.belly.position.clone(),
    head: parts.head.position.clone(),
    tail: parts.tail.position.clone(),
    legs: [parts.legFL, parts.legFR, parts.legBL, parts.legBR].map((l) => l.position.clone()),
  };
  // Sit pose on the same rig: upright (shortened) torso, head on top, front
  // legs vertical under the chest, hind legs folded back, tail flat behind.
  const SIT = {
    torsoPos: new THREE.Vector3(0, 0.42, -0.08),
    torsoRotX: -1.35,
    torsoScaleZ: 0.64,
    bellyPos: new THREE.Vector3(0, 0.4, 0.13),
    bellyScale: new THREE.Vector3(0.3, 0.08, 0.5),
    headPos: new THREE.Vector3(0, 0.76, 0.02),
    tailPos: new THREE.Vector3(0, 0.14, -0.24),
    tailRotX: -0.6,
    legPos: [
      new THREE.Vector3(-0.13, 0.38, 0.12),
      new THREE.Vector3(0.13, 0.38, 0.12),
      new THREE.Vector3(-0.16, 0.14, -0.12),
      new THREE.Vector3(0.16, 0.14, -0.12),
    ],
    legRotX: [0, 0, 1.57, 1.57],
  };
  const legs = [parts.legFL, parts.legFR, parts.legBL, parts.legBR];
  const _scale = new THREE.Vector3();

  // Flower-bundle backpack: rides on the back while ctx.bundle is set and
  // morphs with the sit pose (on the spine standing, on the back sitting).
  const pack = new THREE.Group();
  part(pack, 0x8a5a2b, 0.3, 0.24, 0.36, 0, 0, 0);          // main pack
  part(pack, 0x6b4420, 0.32, 0.06, 0.38, 0, 0.13, 0);      // flap
  part(pack, 0xd9a55a, 0.06, 0.1, 0.03, 0, 0.02, 0.19);    // buckle strap
  part(pack, 0x3f8f2f, 0.03, 0.14, 0.03, -0.07, 0.22, -0.1); // stems
  part(pack, 0x3f8f2f, 0.03, 0.14, 0.03, 0.06, 0.22, -0.04);
  part(pack, 0xd94040, 0.08, 0.08, 0.08, -0.07, 0.31, -0.1);  // blooms
  part(pack, 0xf2c53d, 0.08, 0.08, 0.08, 0.06, 0.31, -0.04);
  part(pack, 0x4a7de0, 0.07, 0.07, 0.07, 0, 0.26, -0.16);
  pack.visible = false;
  parts.body.add(pack);
  const PACK_STAND = new THREE.Vector3(0, 0.68, -0.1);
  const PACK_SIT = new THREE.Vector3(0, 0.49, -0.37);

  function update(dt, ctx) {
    group.position.set(ctx.x, ctx.feetY, ctx.z);
    group.rotation.y = ctx.yaw;
    motionTime += dt;
    const t = motionTime;

    const moving = ctx.speed > 0.1;
    const idleTime = ctx.idleTime ?? 0;
    const sliding = ctx.sliding && ctx.onGround;
    const sitTarget = sliding || (!moving && ctx.onGround && idleTime > SIT_AFTER) ? 1 : 0;
    sit += (sitTarget - sit) * Math.min(1, (sliding ? 8 : 4) * dt);
    if (sit < 0.001) sit = 0;
    const standing = 1 - sit;

    stride = THREE.MathUtils.damp(stride, moving && ctx.onGround && !sliding ? 1 : 0, 12, dt);
    if (ctx.onGround && (moving || stride > 0.01)) {
      cycle = (cycle + dt * (ctx.running ? 14 : 9)) % (2 * Math.PI);
    }

    // ---- standing <-> sitting morph
    parts.torso.position.lerpVectors(rest.torso, SIT.torsoPos, sit);
    parts.torso.rotation.x = SIT.torsoRotX * sit;
    parts.torso.scale.z = THREE.MathUtils.lerp(1, SIT.torsoScaleZ, sit);
    parts.belly.position.lerpVectors(rest.belly, SIT.bellyPos, sit);
    parts.belly.rotation.x = SIT.torsoRotX * sit;
    _scale.copy(parts.belly.scale).lerp(SIT.bellyScale, sit);
    parts.belly.scale.copy(_scale);
    parts.head.position.lerpVectors(rest.head, SIT.headPos, sit);
    parts.tail.position.lerpVectors(rest.tail, SIT.tailPos, sit);
    pack.position.lerpVectors(PACK_STAND, PACK_SIT, sit);
    pack.rotation.x = SIT.torsoRotX * sit;
    pack.visible = !!ctx.bundle;

    // ---- legs: walk swing / jump tuck, blended into the folded sit pose
    const swing = Math.sin(cycle) * (ctx.running ? 0.78 : 0.62) * stride;
    let legTarget;
    if (!ctx.onGround) legTarget = ctx.pounce ? [-1.2, -1.2, 0.9, 0.9] : [-0.9, -0.9, 0.9, 0.9];
    else legTarget = [swing, -swing, -swing, swing];
    for (let i = 0; i < 4; i++) {
      const leg = legs[i];
      leg.position.lerpVectors(rest.legs[i], SIT.legPos[i], sit);
      const target = THREE.MathUtils.lerp(legTarget[i] * standing, SIT.legRotX[i], sit);
      leg.rotation.x = THREE.MathUtils.lerp(leg.rotation.x, target, Math.min(1, dt * 12));
    }

    // ---- body, tail, head
    if (ctx.onGround) {
      // subtle bob while walking so running feels bouncier
      const bob = Math.abs(Math.sin(cycle)) * (ctx.running ? 0.05 : 0.02) * stride;
      const breathe = (1 + Math.sin(t * 2.4)) * 0.006 * (1 - stride);
      parts.body.position.y = bob * standing + breathe;
      // tail: gentle sway when idle, excited fast sway when running
      const rate = ctx.running ? 10 : 3;
      const amp = moving ? 0.35 : 0.18;
      parts.tail.rotation.y = Math.sin(t * rate) * amp * (1 - sit * 0.6);
      parts.tail.rotation.x = SIT.tailRotX * sit;
    } else {
      // jump pose: tail up
      parts.body.position.y = THREE.MathUtils.damp(parts.body.position.y, 0, 14, dt);
      parts.tail.rotation.x = THREE.MathUtils.lerp(SIT.tailRotX * sit, -0.6, standing);
    }
    let pitch = 0;
    if (ctx.pounce && !ctx.onGround) pitch = -0.3;
    else if (sliding) pitch = -0.3;
    else if (ctx.onGround) pitch = (ctx.slopePitch ?? 0) * standing;
    parts.body.rotation.x = THREE.MathUtils.lerp(parts.body.rotation.x, pitch, Math.min(1, dt * 10));

    // ---- paw licking once fully sat: head dips to the front paws, tongue out
    let headX = 0;
    let licking = false;
    if (sit > 0.95 && !sliding) {
      const p = idleTime % LICK_PERIOD;
      if (p < LICK_TIME) {
        const k = Math.sin((p / LICK_TIME) * Math.PI); // dip down and back up
        headX = 0.55 * k + Math.sin(t * 26) * 0.02 * k;
        licking = k > 0.25;
      }
      parts.tail.rotation.y = Math.sin(t * 1.3) * 0.15; // slow contented swish
    }

    // ---- swipe: the front-right paw swing and a body twist into it
    const sw = ctx.swipe ?? 0;
    const k = sw > 0 ? Math.sin(Math.min(1, sw) * Math.PI) : 0;
    if (k > 0) {
      parts.legFR.rotation.x = -1.4 * k;
      headX = Math.max(headX, 0.25 * k);
    }
    parts.body.rotation.y = 0.3 * k;

    parts.head.rotation.x = headX;
    parts.tongue.visible = licking;
  }

  return { group, update, get sit() { return sit; } };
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

// The player cat's clan friends, each with its own coat (names are
// placeholders until the novel is at hand).
export const CLAN_CATS = [
  { name: 'Brambleclaw', fur: 0x6b4a2f, belly: 0xd9c6a8, eye: 0xc9a227 },
  { name: 'Cloudtail', fur: 0xf2efe6, belly: 0xffffff, eye: 0x4f8fd0 },
  { name: 'Greystripe', fur: 0x8a8f98, belly: 0xd8dce2, eye: 0x2f7d32 },
  { name: 'Thistlepaw', fur: 0xb0693a, belly: 0xf0e2cc, eye: 0x7a4f9e },
  { name: 'Squirrelpaw', fur: 0xc96a2e, belly: 0xf6ead8, eye: 0x3f9e4f },
];

/**
 * A clan friend: stands around the island in its own coat colour. Idles with
 * a slow tail sway and the occasional glance; when the player comes within
 * ~5 units it turns to face them and wags faster, like a friendly greeting.
 * update(dt, playerPos).
 */
export function createClanCat({ name = 'clan cat', fur = FUR, belly = BELLY, eye = EYE, sitting = false, stripe } = {}) {
  const group = buildCat({ fur, belly, eye, sitting });
  group.name = `clan-cat-${name}`;
  const { parts } = group.userData;
  if (stripe) {
    for (const side of [-1, 1]) {
      part(parts.head, stripe, 0.032, 0.036, 0.008, side * 0.06, 0.265, 0.174).rotation.z = side * 0.26;
      part(parts.head, stripe, 0.007, 0.037, 0.11, side * 0.193, 0.15, 0.044);
    }
    part(parts.head, stripe, 0.026, 0.048, 0.008, 0, 0.266, 0.174);
  }
  let glanceYaw = 0;
  let glanceAt = 2;

  function update(dt, playerPos) {
    const t = performance.now() * 0.001;
    const dist = playerPos
      ? Math.hypot(playerPos.x - group.position.x, playerPos.z - group.position.z)
      : Infinity;
    const near = dist < 5;

    // friendly tail wag: slow when alone, quicker when the player is near
    const rate = near ? 5 : 1.6;
    const amp = near ? 0.4 : 0.15;
    parts.tail.rotation.y = Math.sin(t * rate + group.position.x) * amp;

    // head: watch the player up close, otherwise glance around slowly
    let targetYaw = glanceYaw;
    if (near && playerPos) {
      const local = group.worldToLocal(_v.copy(playerPos));
      const yaw = Math.atan2(local.x, local.z);
      if (Math.abs(yaw) < 1.4) targetYaw = THREE.MathUtils.clamp(yaw, -0.9, 0.9);
    } else if (t > glanceAt) {
      glanceYaw = (Math.random() * 2 - 1) * 0.5;
      glanceAt = t + 2 + Math.random() * 3;
    }
    parts.head.rotation.y = THREE.MathUtils.lerp(parts.head.rotation.y, targetYaw, dt * 3);
  }

  return { group, update, name };
}

const _v = new THREE.Vector3();
