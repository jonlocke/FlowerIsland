// Walking passengers (List 4 items 12 + 23): when the player boards at an
// airport, three box-built figures walk out of the terminal doorway and
// across the island to the parked aircraft; each arrival reveals one seated
// passenger in the fuselage. After landing at a destination the same three
// figures walk back from the plane into the terminal doorway. World-space
// actors updated per frame from main.js. After three successful deliveries
// (List 5 item 26) Darth Vader joins as the fourth walker.

import * as THREE from 'three';

const COATS = [0x4a6fa5, 0x8b4513, 0x2e8b3a]; // same coats as the seated figures
const SKIN = 0xf5d0b0;
const PANTS = 0x2f3540;
const HAIR = [0x332211, 0x663311, 0x222222];

const SPEED = 2.6; // walk speed, units per second
const STAGGER = 0.8; // seconds between walkers leaving the door
const SWING = 0.5; // leg/arm swing amplitude, radians

const boxGeo = new THREE.BoxGeometry(1, 1, 1);

function part(parent, color, w, h, d, x, y, z) {
  const m = new THREE.Mesh(boxGeo, new THREE.MeshLambertMaterial({ color }));
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function shortAngle(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

function makeWalker(i, parent) {
  const group = new THREE.Group();
  group.name = `walking-passenger-${i}`;
  group.visible = false;
  // List 5 item 26: walker 3 is Darth Vader - black suit, helmet with a grey
  // faceplate and a cape; he walks last and only joins when unlocked.
  const vader = i === 3;
  const coat = vader ? 0x111111 : COATS[i];
  part(group, coat, 0.3, 0.45, 0.24, 0, 0.68, 0); // torso
  part(group, vader ? 0x0a0a0a : SKIN, 0.24, 0.24, 0.24, 0, 1.05, 0); // head / helmet
  if (vader) {
    part(group, 0x0a0a0a, 0.26, 0.1, 0.26, 0, 1.19, 0); // helmet crown
    part(group, 0x666666, 0.14, 0.14, 0.05, 0, 1.03, 0.14); // faceplate
    part(group, 0x1a1a1a, 0.32, 0.5, 0.04, 0, 0.62, -0.15); // cape
  } else {
    part(group, HAIR[i], 0.26, 0.08, 0.26, 0, 1.19, 0); // hair
  }
  const legL = new THREE.Group();
  legL.position.set(-0.09, 0.45, 0);
  part(legL, PANTS, 0.1, 0.42, 0.12, 0, -0.21, 0);
  const legR = new THREE.Group();
  legR.position.set(0.09, 0.45, 0);
  part(legR, PANTS, 0.1, 0.42, 0.12, 0, -0.21, 0);
  const armL = new THREE.Group();
  armL.position.set(-0.21, 0.86, 0);
  part(armL, coat, 0.08, 0.36, 0.1, 0, -0.18, 0);
  const armR = new THREE.Group();
  armR.position.set(0.21, 0.86, 0);
  part(armR, coat, 0.08, 0.36, 0.1, 0, -0.18, 0);
  group.add(legL, legR, armL, armR);
  parent.add(group);
  return { i, group, legL, legR, armL, armR, path: null, wp: 0, delay: 0, phase: 0, yaw: 0, boarded: false };
}

export function createPassengerWalkers(parent) {
  const walkers = [0, 1, 2, 3].map((i) => makeWalker(i, parent));
  let active = false;
  let onBoard = null;
  // List 5 item 26: how many walkers take part in the current walk. The
  // fourth (Darth Vader) only joins once he is unlocked; start() sets it per
  // flight so the exit walk matches the boarding walk.
  let activeCount = 3;

  /** Waypoints from the terminal doorway to the parked aircraft (world space).
   *  The terminal sits abeam the runway (List 4 item 14): the doorway faces
   *  south at airport.x - 1.5, airport.z + 5.6; the plane parks at
   *  airport.x - 7 with its nose east. The route leaves the door, crosses the
   *  runway, passes the south wing tip and steps up beside the cockpit, clear
   *  of the wing. */
  function waypoints(a) {
    const y = a.runwayY;
    return [
      new THREE.Vector3(a.x - 1.5, y + 0.15, a.z + 5.6), // inside the doorway
      new THREE.Vector3(a.x - 1.5, y, a.z + 4.2), // out onto the apron
      new THREE.Vector3(a.x - 6.2, y, a.z - 2.8), // south of the wing
      new THREE.Vector3(a.x - 6.2, y, a.z - 0.9), // beside the cockpit
    ];
  }

  /** Waypoints from the parked aircraft into the terminal doorway (List 4
   *  item 23): autoland always touches down at the runway centre, so the
   *  route steps down south of the wing tip, back along the south side,
   *  across the runway to the apron and into the door — the boarding
   *  route reversed. The last point is inside the doorway: walkers
   *  disappear there, as if they went back inside the terminal. */
  function exitWaypoints(a) {
    const y = a.runwayY;
    return [
      new THREE.Vector3(a.x, y, a.z - 3.1), // step down, south of the wing tip
      new THREE.Vector3(a.x - 6.2, y, a.z - 2.8), // along the south side
      new THREE.Vector3(a.x - 1.5, y, a.z + 4.2), // out onto the apron
      new THREE.Vector3(a.x - 1.5, y + 0.15, a.z + 5.6), // into the doorway
    ];
  }

  function launch(path) {
    active = true;
    for (const w of walkers.slice(0, activeCount)) {
      w.path = path;
      w.wp = 0;
      w.delay = w.i * STAGGER;
      w.phase = 0;
      w.boarded = false;
      w.group.visible = true;
      w.group.position.copy(w.path[0]);
      w.group.rotation.set(0, 0, 0);
      const dx = w.path[1].x - w.path[0].x;
      const dz = w.path[1].z - w.path[0].z;
      w.yaw = Math.atan2(dx, dz);
      w.legL.rotation.x = w.legR.rotation.x = 0;
      w.armL.rotation.set(0, 0, 0);
      w.armR.rotation.set(0, 0, 0);
    }
  }

  /** Send the walkers from the airport door to the plane; boardCallback(i)
   *  fires when walker i arrives (used to reveal the seated figures).
   *  `count` is how many take part (4 once Darth Vader is unlocked). */
  function start(airport, boardCallback, count = 3) {
    onBoard = boardCallback;
    activeCount = count;
    launch(waypoints(airport));
  }

  /** Send the walkers from the landed plane into the terminal doorway
   *  (List 4 item 23); each walker hides on arrival, as if it went inside. */
  function startExit(airport) {
    onBoard = null;
    launch(exitWaypoints(airport));
  }

  function update(dt) {
    if (!active) return;
    let allDone = true;
    for (const w of walkers.slice(0, activeCount)) {
      if (w.boarded) continue;
      allDone = false;
      if (w.delay > 0) {
        w.delay -= dt;
        continue;
      }
      const g = w.group;
      const t = w.path[w.wp];
      const dx = t.x - g.position.x;
      const dz = t.z - g.position.z;
      const dist = Math.hypot(dx, dz);
      const step = SPEED * dt;
      if (dist <= step || dist < 1e-4) {
        g.position.x = t.x;
        g.position.z = t.z;
        w.wp += 1;
        if (w.wp >= w.path.length) {
          w.boarded = true;
          g.visible = false;
          if (onBoard) onBoard(w.i);
          continue;
        }
      } else {
        g.position.x += (dx / dist) * step;
        g.position.z += (dz / dist) * step;
        const target = Math.atan2(dx, dz);
        w.yaw += shortAngle(target - w.yaw) * Math.min(1, dt * 10);
        g.rotation.y = w.yaw;
      }
      // Swing limbs while walking and ease over the terminal step.
      w.phase += dt * 9;
      const swing = Math.sin(w.phase) * SWING;
      w.legL.rotation.x = swing;
      w.legR.rotation.x = -swing;
      w.armL.rotation.x = -swing * 0.8;
      w.armR.rotation.x = swing * 0.8;
      g.position.y += (t.y - g.position.y) * Math.min(1, dt * 6);
    }
    if (allDone) active = false;
  }

  /** Hide any walkers mid-walk (takeoff, unboard, world switch). */
  function cancel() {
    active = false;
    for (const w of walkers) {
      w.boarded = false;
      w.group.visible = false;
      w.legL.rotation.x = w.legR.rotation.x = w.armL.rotation.x = w.armR.rotation.x = 0;
    }
  }

  function debug() {
    return walkers.map((w) => ({
      i: w.i,
      x: +w.group.position.x.toFixed(2),
      y: +w.group.position.y.toFixed(2),
      z: +w.group.position.z.toFixed(2),
      visible: w.group.visible,
      boarded: w.boarded,
      delay: +w.delay.toFixed(2),
    }));
  }

  function poseVader(x, y, z, yaw, raised, gesture, shake = 0) {
    const vader = walkers[3];
    vader.group.visible = true;
    vader.group.position.set(x, y, z);
    vader.group.rotation.y = yaw;
    vader.legL.rotation.x = vader.legR.rotation.x = 0;
    vader.armL.rotation.set(-0.2 * gesture + 0.14 * shake, 0, -0.18 - 2.25 * raised + 0.16 * shake);
    vader.armR.rotation.set(-0.65 * gesture - 0.18 * shake, 0, 0.18 + 2.25 * raised + 0.11 * shake);
  }

  return { get active() { return active; }, start, startExit, update, cancel, debug, poseVader };
}
