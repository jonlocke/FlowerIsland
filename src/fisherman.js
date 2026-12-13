// Voxel old fisherman NPC and the player cat's little rod rig, both built
// from boxes in code like the cats in cat.js (flat MeshLambert, no textures,
// a couple of dozen small meshes at most).
//
//   createFisherman() - the old man: stands at the jetty with his own line
//                       in the water; sways idly and bobs his bobber.
//   createCatRod()    - the rod the player cat holds when fishing: a line
//                       and bobber that drop into the sea on cast() and dip
//                       on dip() when a fish bites.
//
// Local axes: +Z is forward, Y is up, origin on the ground (feet). The water
// surface sits one unit below the jetty deck the cat and the old man stand
// on, so the lines/bobbers hang at local y ~= -0.95.

import * as THREE from 'three';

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

const SKIN = 0xd9a878;
const COAT = 0x5b4632;    // waxed oilskin coat
const PANTS = 0x403a33;
const BOOTS = 0x2e2620;
const BEARD = 0xe3e3dc;
const HAT = 0x8a2f23;     // knitted cap
const UNIFORM = 0x263853;
const UNIFORM_GOLD = 0xd8af51;
const ROD_WOOD = 0x7a5a34;
const LINE = 0xf0f0e8;
const WATER_Y = -0.95;    // sea surface, one unit below the jetty deck

/** The fisherman and his alternate co-pilot uniform share a rig. */
export function createFisherman() {
  const group = new THREE.Group();
  const parts = {};

  // Legs: hip-pivoted groups so the seated cockpit pose can bend them
  for (const [name, side] of [['L', -1], ['R', 1]]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.11, 0.72, 0);
    part(leg, PANTS, 0.16, 0.55, 0.16, 0, -0.24, 0);
    part(leg, BOOTS, 0.17, 0.22, 0.26, 0, -0.61, 0.04);
    group.add(leg);
    parts[`leg${name}`] = leg;
  }
  const torso = part(group, COAT, 0.46, 0.55, 0.3, 0, 1.02, 0);
  const leftSleeve = part(group, COAT, 0.13, 0.42, 0.13, -0.3, 1.02, 0);

  const armR = new THREE.Group();                          // right arm, raised
  armR.position.set(0.28, 1.24, 0.02);
  const rightSleeve = part(armR, COAT, 0.13, 0.42, 0.13, 0, -0.2, 0);
  part(armR, SKIN, 0.11, 0.11, 0.11, 0, -0.42, 0);
  armR.rotation.x = -0.7;
  group.add(armR);
  parts.armR = armR;

  const head = new THREE.Group();
  head.position.set(0, 1.44, 0);
  part(head, SKIN, 0.3, 0.3, 0.28, 0, 0.15, 0);
  part(head, BEARD, 0.28, 0.24, 0.12, 0, 0.04, 0.13);     // beard on the chin
  part(head, 0x2f2a26, 0.05, 0.05, 0.02, -0.08, 0.2, 0.145);
  part(head, 0x2f2a26, 0.05, 0.05, 0.02, 0.08, 0.2, 0.145);
  const knitCap = new THREE.Group();
  part(knitCap, HAT, 0.34, 0.18, 0.32, 0, 0.38, 0);
  part(knitCap, HAT, 0.36, 0.07, 0.34, 0, 0.29, 0);
  const pilotCap = new THREE.Group();
  part(pilotCap, UNIFORM, 0.37, 0.13, 0.34, 0, 0.35, 0);
  part(pilotCap, 0x162035, 0.35, 0.055, 0.32, 0, 0.27, 0.02);
  part(pilotCap, 0x162035, 0.31, 0.045, 0.16, 0, 0.25, 0.18);
  part(pilotCap, UNIFORM_GOLD, 0.09, 0.055, 0.026, 0, 0.32, 0.177);
  pilotCap.visible = false;
  head.add(knitCap, pilotCap);
  const insignia = new THREE.Group();
  part(insignia, UNIFORM_GOLD, 0.11, 0.035, 0.18, -0.3, 1.24, 0);
  part(insignia, UNIFORM_GOLD, 0.11, 0.035, 0.18, 0.3, 1.265, 0);
  part(insignia, UNIFORM_GOLD, 0.1, 0.035, 0.022, -0.12, 1.16, 0.158);
  insignia.visible = false;
  group.add(insignia);
  parts.kit = { knitCap, pilotCap, insignia, jacket: [torso, leftSleeve, rightSleeve] };
  group.add(head);
  parts.head = head;

  const rod = new THREE.Group();                          // held over the water
  rod.position.set(0.28, 1.06, 0.12);
  rod.rotation.x = 0.42;
  part(rod, ROD_WOOD, 0.05, 0.05, 1.5, 0, 0, 0.75);
  group.add(rod);
  parts.rod = rod;

  const tipY = 1.06 - 1.5 * Math.sin(0.42);
  const tipZ = 0.12 + 1.5 * Math.cos(0.42);
  const line = part(group, LINE, 0.02, tipY - WATER_Y, 0.02, 0.28, (tipY + WATER_Y) / 2, tipZ);
  const bobber = part(group, 0xd84f4f, 0.09, 0.09, 0.09, 0.28, WATER_Y, tipZ);
  part(bobber, 0xf4f4f0, 0.1, 0.04, 0.1, 0, 0.05, 0);
  parts.bobber = bobber;
  parts.line = line;

  group.userData.parts = parts;
  return group;
}

function updateFishingGear(parts) {
  parts.rod.visible = parts.line.visible = parts.bobber.visible = !parts.copilot && !parts.seated;
}

export function dressFishermanForFlight(fisherman, copilot) {
  const parts = fisherman.userData.parts;
  const { knitCap, pilotCap, insignia, jacket } = parts.kit;
  parts.copilot = copilot;
  knitCap.visible = !copilot;
  pilotCap.visible = insignia.visible = copilot;
  for (const piece of jacket) piece.material.color.setHex(copilot ? UNIFORM : COAT);
  updateFishingGear(parts);
}
/** Idle sway + bobber bob; t is seconds of game time. */
export function updateFisherman(f, t) {
  const p = f.userData.parts;
  p.armR.rotation.x = -0.7 + Math.sin(t * 1.1) * 0.06;
  p.head.rotation.y = Math.sin(t * 0.6) * 0.25;
  p.bobber.position.y = WATER_Y + Math.sin(t * 2.2) * 0.03;
}

/** Co-pilot animation for flight world: pointing at destinations, looking around.
 *  Returns animation state for the update loop to call.
 */
export function updateCopilotAnimation(parts, t, flightActive, destinationName) {
  if (!parts) return;
  
  // Base idle motion
  const headTurn = Math.sin(t * 0.8) * 0.4;
  const headTilt = Math.sin(t * 0.5) * 0.1;
  
  if (flightActive && destinationName) {
    // During flight: point forward occasionally, look around more
    const pointCycle = (t * 0.3) % 1; // 3.3 second cycle
    if (pointCycle < 0.2) {
      // Pointing forward (arm raised)
      parts.armR.rotation.x = -1.2 + Math.sin(t * 2) * 0.1;
      parts.head.rotation.y = 0; // look forward
    } else {
      // Looking around
      parts.armR.rotation.x = -0.7 + Math.sin(t * 1.1) * 0.06;
      parts.head.rotation.y = headTurn;
    }
    parts.head.rotation.x = headTilt;
  } else {
    // On ground: casual looking around, occasional point
    parts.armR.rotation.x = (flightActive ? -0.7 : -0.12) + Math.sin(t * 1.1) * 0.06;
    parts.head.rotation.y = headTurn;
    parts.head.rotation.x = headTilt;
  }
}

/** Seated / standing pose for the cockpit (List 4 item 10). The jetty gear
 *  (rod, line, bobber) is hidden while he is aboard; the caller positions
 *  the group. updateCopilotAnimation() still owns armR and head in flight. */
export function seatFisherman(f, seated) {
  const p = f.userData.parts;
  p.seated = seated;
  updateFishingGear(p);
  p.legL.rotation.x = seated ? -1.2 : 0;
  p.legR.rotation.x = seated ? -1.2 : 0;
  p.armR.rotation.x = seated ? -0.9 : -0.7;
}

/**
 * The cat's rod rig. group (the rod) rides on the player cat; world (the
 * line + bobber) is added to the SCENE and parked by cast(x, y, z) in open
 * water past the jetty end - parenting it to the cat would drop the bobber
 * into the deck planks whenever the cat faces the wrong way.
 */
export function createCatRod() {
  const group = new THREE.Group();
  group.visible = false;

  const rod = new THREE.Group();
  rod.position.set(0.14, 0.5, 0.06);
  rod.rotation.x = 0.5;
  part(rod, ROD_WOOD, 0.04, 0.04, 0.9, 0, 0, 0.45);
  group.add(rod);

  const world = new THREE.Group(); // origin sits at the bobber, on the sea
  world.visible = false;
  part(world, LINE, 0.02, 1.0, 0.02, 0, 0.55, 0); // line up to the rod tip
  const bobber = part(world, 0xd84f4f, 0.08, 0.08, 0.08, 0, 0, 0);
  part(bobber, 0xf4f4f0, 0.09, 0.035, 0.09, 0, 0.045, 0);

  let dipT = 0;
  return {
    group,
    world,
    cast(x, y, z) {
      group.visible = true;
      world.visible = true;
      world.position.set(x, y, z);
      dipT = 0;
      bobber.position.y = 0;
    },
    dip() { dipT = 0.35; },
    hide() {
      group.visible = false;
      world.visible = false;
    },
    /** Bob the bobber; dipping sinks it for a moment after a bite. */
    update(dt, t) {
      if (!group.visible) return;
      bobber.position.y = Math.sin(t * 2.4) * 0.025 - (dipT > 0 ? 0.22 : 0);
      if (dipT > 0) dipT -= dt;
    },
  };
}
