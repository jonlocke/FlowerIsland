// Girl pilot character: a 10-year-old girl built from boxes in code,
// low-poly style matching the cat and fisherman. She replaces the cat
// avatar in the flight world and has the same movement/interaction abilities.
//
// Local axes: +Z is forward (the direction she faces), Y is up.
// The group's origin is on the ground between the feet.

import * as THREE from 'three';

const SKIN = 0xf5d0b0;
const HAIR = 0x8b4513;
const JACKET = 0x2c5aa0;
const EPAULETTE = 0x172843;
const CAPTAIN_GOLD = 0xecc452;
const PANTS = 0x3a3a3a;
const SHOES = 0x1a1a1a;
const EYE = 0x4a6fa5;
const HAT = 0x6b4423; // leather brown pilot cap
const HAT_BAND = 0x4a2f17;
const HAT_PEAK = 0x26221e;
const HAT_BADGE = 0xd9b64a;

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
 * Build the girl pilot rig. Returns { group, parts } where parts are the
 * joints animations move: head, armL/R, legL/R, torso.
 */
function buildGirl() {
  const group = new THREE.Group();
  const parts = {};

  // Torso: upright box
  const torso = new THREE.Group();
  group.add(torso);
  parts.torso = torso;
  part(torso, JACKET, 0.36, 0.44, 0.22, 0, 0.62, 0); // jacket body

  // Head: pivot at the neck
  const head = new THREE.Group();
  head.position.set(0, 0.92, 0);
  part(head, SKIN, 0.28, 0.3, 0.28, 0, 0.12, 0); // face
  part(head, HAIR, 0.3, 0.18, 0.3, 0, 0.22, -0.02); // hair top
  part(head, HAIR, 0.08, 0.2, 0.12, -0.14, 0.1, 0.08); // hair side L
  part(head, HAIR, 0.08, 0.2, 0.12, 0.14, 0.1, 0.08); // hair side R
  part(head, HAIR, 0.26, 0.06, 0.08, 0, 0.21, 0.14); // bangs at the hairline (List 4 item 24: at mouth height they read as a moustache)
  part(head, HAIR, 0.26, 0.5, 0.08, 0, -0.06, -0.15); // long hair down the back
  part(head, HAIR, 0.07, 0.42, 0.1, -0.15, 0.0, -0.06); // long side lock L
  part(head, HAIR, 0.07, 0.42, 0.1, 0.15, 0.0, -0.06); // long side lock R
  for (const side of [-1, 1]) {
    part(head, EYE, 0.05, 0.05, 0.02, side * 0.07, 0.14, 0.15); // eyes
  }
  part(head, SKIN, 0.06, 0.04, 0.04, 0, 0.06, 0.16); // nose
  // Pilot cap: leather crown, dark band, black peak, gold badge
  part(head, HAT, 0.32, 0.1, 0.32, 0, 0.34, -0.01); // crown
  part(head, HAT_BAND, 0.33, 0.05, 0.33, 0, 0.285, -0.01); // band
  part(head, HAT_PEAK, 0.2, 0.03, 0.12, 0, 0.27, 0.19); // peak
  part(head, HAT_BADGE, 0.06, 0.06, 0.02, 0, 0.3, 0.16); // badge
  torso.add(head);
  parts.head = head;

  // Arms: pivot at the shoulder
  for (const [name, side] of [['L', -1], ['R', 1]]) {
    const epaulette = new THREE.Group();
    epaulette.name = `captain-epaulette-${name}`;
    epaulette.position.set(side * 0.197, 0.836, 0.026);
    part(torso, EPAULETTE, 0.144, 0.018, 0.11, side * 0.197, 0.827, 0.026);
    for (let stripe = 0; stripe < 4; stripe++) {
      part(epaulette, CAPTAIN_GOLD, 0.017, 0.008, 0.093, (stripe - 1.5) * 0.029, 0.004, 0);
    }
    torso.add(epaulette);

    const arm = new THREE.Group();
    arm.position.set(side * 0.24, 0.78, 0);
    part(arm, JACKET, 0.1, 0.32, 0.1, 0, -0.16, 0); // upper arm
    part(arm, SKIN, 0.09, 0.14, 0.09, 0, -0.38, 0); // forearm/hand
    torso.add(arm);
    parts[`arm${name}`] = arm;
  }

  // Legs: pivot at the hip
  for (const [name, side] of [['L', -1], ['R', 1]]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.1, 0.4, 0);
    part(leg, PANTS, 0.12, 0.32, 0.12, 0, -0.16, 0); // thigh
    part(leg, SHOES, 0.13, 0.08, 0.16, 0, -0.36, 0.02); // shoe
    torso.add(leg);
    parts[`leg${name}`] = leg;
  }

  group.userData.parts = parts;
  return group;
}

/**
 * The player's girl pilot avatar. update(dt, ctx) where ctx is
 * { x, z, feetY, yaw, speed, running, onGround, idleTime } - same interface
 * as the cat so main.js can swap between them seamlessly.
 */
export function createGirlPilot() {
  const group = buildGirl();
  group.name = 'girl-pilot';
  const { parts } = group.userData;
  let cycle = 0; // leg swing phase
  let stride = 0;
  let motionTime = 0;

  let saluteT = 0; // List 4 item 17: salute animation timer

  return {
    group,
    sit: 0, // girl doesn't sit like the cat, but keep the property for compatibility
    seated: false,

    /** Cockpit seating pose (List 4 item 10): legs bent forward at the hips,
     *  hands resting on the controls. While seated main.js skips update()
     *  and calls updateSeated() instead, so the group transform main.js set
     *  for the seat is never overwritten. */
    setSeated(on) {
      this.seated = on;
      stride = 0;
      if (on) {
        parts.legL.rotation.x = -1.35;
        parts.legR.rotation.x = -1.35;
        parts.armL.rotation.x = -0.45;
        parts.armR.rotation.x = -0.45;
        parts.torso.position.y = 0;
      } else {
        parts.legL.rotation.x = 0;
        parts.legR.rotation.x = 0;
        parts.armL.rotation.x = 0;
        parts.armR.rotation.x = 0;
        parts.head.rotation.x = 0;
        parts.head.rotation.y = 0;
      }
    },

    /** Seated idle: breathing and glancing around. */
    updateSeated() {
      if (!this.seated) return;
      const t = Date.now() * 0.001;
      const breathe = Math.sin(t * 2) * 0.012;
      parts.armL.rotation.x = -0.45 + breathe;
      parts.armR.rotation.x = -0.45 - breathe;
      parts.head.rotation.y = Math.sin(t * 0.7) * 0.25;
    },

    /** List 4 item 17: pilot salute — raises the right hand to the cap peak. */
    salute() {
      saluteT = 0.8; // hold for 0.8 seconds
    },

    update(dt, ctx) {
      group.position.set(ctx.x, ctx.feetY, ctx.z);
      group.rotation.y = ctx.yaw;

      const speed = ctx.speed || 0;
      const moving = speed > 0.1;
      motionTime += dt;

      // List 4 item 17: salute animation overrides arm pose
      if (saluteT > 0) {
        saluteT -= dt;
        // Raise right arm to cap peak: rotate up and slightly forward
        parts.armR.rotation.x = -2.4; // arm points up toward the head
        parts.armR.rotation.z = 0.3;  // slight outward angle
        parts.armL.rotation.x = 0;    // left arm stays at rest
        // No leg swing or body bob while saluting
        parts.legL.rotation.x = 0;
        parts.legR.rotation.x = 0;
        parts.torso.position.y = 0;
        return;
      } else if (parts.armR.rotation.z !== 0) {
        // Reset the salute's z rotation when it ends
        parts.armR.rotation.z = 0;
      }

      stride = THREE.MathUtils.damp(stride, moving && ctx.onGround ? 1 : 0, 12, dt);
      if (ctx.onGround && (moving || stride > 0.01)) {
        cycle = (cycle + dt * (ctx.running ? 12 : 8)) % (2 * Math.PI);
      }
      const swing = Math.sin(cycle) * (ctx.running ? 0.53 : 0.4) * stride;
      const armSwing = -swing * 0.65 + Math.sin(motionTime * 2) * 0.014 * (1 - stride);
      const bob = Math.abs(Math.sin(cycle)) * 0.035 * stride;
      const damp = (from, to) => THREE.MathUtils.damp(from, to, 18, dt);
      parts.legL.rotation.x = damp(parts.legL.rotation.x, ctx.onGround ? swing : 0.3);
      parts.legR.rotation.x = damp(parts.legR.rotation.x, ctx.onGround ? -swing : -0.3);
      parts.armL.rotation.x = damp(parts.armL.rotation.x, ctx.onGround ? armSwing : -0.5);
      parts.armR.rotation.x = damp(parts.armR.rotation.x, ctx.onGround ? -armSwing : -0.5);
      parts.torso.position.y = damp(parts.torso.position.y, ctx.onGround ? bob : 0);
    },
  };
}
