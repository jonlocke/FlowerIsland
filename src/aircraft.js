import { JET_BUILDERS, airframeGeometry, buildFleetModel, wingGeometry } from './jetModels.js';
import { FLEET } from './flightBank.js';
// Low-poly aircraft for the flight world (List 3 Phase 3).
// PA-24-style prop plane with red-and-white paint scheme, registration 11P.
// Arcade flight controls: no stalling, no flipping, forgiving for casual play.
//
// Local axes: +Z is forward (the direction the plane faces), Y is up,
// +X is right. The group's origin is at the centre of the fuselage.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createTerminalShell } from './airportArchitecture.js';
import { FLIGHT_BOUNDARY, FLIGHT_ISLANDS, flightSurfaceAt } from './flightWorld.js';

const RED = 0xcc2222;
const WHITE = 0xf0f0f0;
const DARK = 0x2a2a2a;
const GLASS = 0x88ccee;
const PROP = 0x4a3a2a;

const boxGeo = new THREE.BoxGeometry(1, 1, 1);

function mat(color, opts = {}) {
  return new THREE.MeshLambertMaterial({ color, ...opts });
}

function part(parent, color, w, h, d, x, y, z, opts = {}) {
  const m = new THREE.Mesh(boxGeo, mat(color, opts));
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

/**
 * Build the low-poly aircraft. Returns { group, propeller, passengers }.
 * The propeller spins via group.userData.spinProp(dt).
 */
function buildAircraft() {
  const group = new THREE.Group();
  group.name = 'aircraft';

  // Rounded cowling and tapered tail, with space for the existing crew.
  const fuselage = new THREE.Group();
  group.add(fuselage);
  const body = new THREE.Mesh(airframeGeometry([[-1.9, 0], [-1.7, 0.16], [-1.12, 0.33],
    [-0.45, 0.43], [1.01, 0.43], [1.43, 0.36], [1.8, 0.28], [1.98, 0.14], [2, 0]]), mat(WHITE));
  body.scale.y = 0.77;
  fuselage.add(body);
  for (const side of [-1, 1]) {
    part(fuselage, RED, 0.038, 0.10, 1.83, side * 0.418, -0.06, 0.24);
    part(fuselage, WHITE, 0.045, 0.047, 1.78, side * 0.38, 0.19, 0.34);
  }

  // Cockpit: open flight deck with two seats and a windscreen (List 4 item
  // 10). The old closed glass canopy (0.4 tall) could not contain a seated
  // character, so the seats sit above the fuselage top line instead.
  const cockpit = new THREE.Group();
  cockpit.position.set(0, 0.35, 0.8);
  const windscreen = part(cockpit, GLASS, 0.62, 0.4, 0.04, 0, 0.22, 0.5, { transparent: true, opacity: 0.6 });
  windscreen.rotation.x = -0.3; // raked back
  part(cockpit, DARK, 0.28, 0.08, 0.32, -0.16, 0.05, -0.05); // left seat pan
  part(cockpit, DARK, 0.28, 0.08, 0.32, 0.16, 0.05, -0.05); // right seat pan
  part(cockpit, DARK, 0.28, 0.34, 0.08, -0.16, 0.22, -0.24); // left backrest
  part(cockpit, DARK, 0.28, 0.34, 0.08, 0.16, 0.22, -0.24); // right backrest
  fuselage.add(cockpit);

  // Tapered wings with separate enamel tips.
  const wings = new THREE.Group();
  wings.position.set(0, -0.1, 0);
  for (const side of [-1, 1]) {
    const panel = (outline, color, depth) => new THREE.Mesh(
      wingGeometry(outline.map(([x, z]) => [x * side, z]), depth), mat(color));
    wings.add(panel([[0, 0.51], [2.46, 0.27], [2.46, -0.32], [0, -0.64]], WHITE, 0.09));
    wings.add(panel([[2.46, 0.27], [2.72, 0.18], [2.75, -0.23], [2.46, -0.32]], RED, 0.085));
  }
  group.add(wings);

  // Tail: vertical stabilizer + horizontal stabilizer
  const tail = new THREE.Group();
  tail.position.set(0, 0.2, -1.4);
  const fin = new THREE.Mesh(wingGeometry([[0, 0.44], [0.77, -0.08], [0.77, -0.39],
    [0, -0.51]], 0.095), mat(RED));
  fin.rotation.z = Math.PI / 2;
  tail.add(fin);
  part(tail, WHITE, 1.8, 0.1, 0.5, 0, 0, 0); // horizontal stab
  group.add(tail);

  // Propeller: spinning disc at the nose
  const propeller = new THREE.Group();
  propeller.position.set(0, -0.1, 2.0);
  const propBlade = part(propeller, PROP, 0.08, 1.2, 0.08, 0, 0, 0);
  const propBlade2 = part(propeller, PROP, 1.2, 0.08, 0.08, 0, 0, 0);
  part(propeller, DARK, 0.2, 0.2, 0.15, 0, 0, 0); // spinner hub
  group.add(propeller);

  // Landing gear: two wheels + tail skid
  const gear = new THREE.Group();
  part(gear, DARK, 0.15, 0.4, 0.15, -0.5, -0.55, 0.3); // left strut
  part(gear, DARK, 0.15, 0.4, 0.15, 0.5, -0.55, 0.3); // right strut
  part(gear, DARK, 0.08, 0.33, 0.1, 0, -0.49, 1.31);
  for (const [x, z] of [[-0.5, 0.3], [0.5, 0.3], [0, 1.31]]) {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.112, 0.11, 12), mat(DARK));
    tire.rotation.z = Math.PI / 2;
    tire.position.set(x, -0.64, z);
    gear.add(tire);
  }
  group.add(gear);

  // Registration: "11P" on the fuselage side (simple boxes)
  const regGroup = new THREE.Group();
  regGroup.position.set(0.42, 0, -0.3);
  regGroup.rotation.y = Math.PI / 2;
  // "1"
  part(regGroup, DARK, 0.04, 0.18, 0.04, -0.15, 0, 0);
  // "1"
  part(regGroup, DARK, 0.04, 0.18, 0.04, 0, 0, 0);
  // "P"
  part(regGroup, DARK, 0.04, 0.18, 0.04, 0.15, 0, 0);
  part(regGroup, DARK, 0.04, 0.04, 0.08, 0.15, 0.07, 0.02);
  group.add(regGroup);

  // Passengers: visible through windows (simple box figures)
  const passengers = new THREE.Group();
  passengers.name = 'passengers';
  const paxColors = [0x4a6fa5, 0x8b4513, 0x2e8b3a]; // varied coat colors
  for (let i = 0; i < 3; i++) {
    const pax = new THREE.Group();
    pax.position.set(0, 0.15, 0.2 - i * 0.5);
    part(pax, paxColors[i], 0.2, 0.25, 0.15, 0, 0, 0); // body
    part(pax, 0xf5d0b0, 0.15, 0.15, 0.15, 0, 0.2, 0); // head
    passengers.add(pax);
  }
  // List 5 item 26: fourth seat - Darth Vader, revealed only when
  // boardPassengers(4) is called (i.e. once he is unlocked).
  const vader = new THREE.Group();
  vader.name = 'passenger-vader';
  vader.position.set(0, 0.15, 0.2 - 3 * 0.5);
  part(vader, 0x111111, 0.2, 0.25, 0.15, 0, 0, 0); // suit
  part(vader, 0x0a0a0a, 0.17, 0.17, 0.17, 0, 0.21, 0); // helmet
  part(vader, 0x666666, 0.1, 0.1, 0.04, 0, 0.19, 0.1); // faceplate
  part(vader, 0x1a1a1a, 0.22, 0.28, 0.03, 0, -0.02, -0.09); // cape
  passengers.add(vader);
  passengers.visible = false; // hidden until passengers board
  group.add(passengers);

  // Windows: small glass rectangles along the fuselage
  const windows = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    part(windows, GLASS, 0.02, 0.15, 0.2, 0.41, 0.1, 0.2 - i * 0.5, { transparent: true, opacity: 0.5 });
    part(windows, GLASS, 0.02, 0.15, 0.2, -0.41, 0.1, 0.2 - i * 0.5, { transparent: true, opacity: 0.5 });
  }
  group.add(windows);

  // Landing light (List 4 item 16): a nose lens that glows at night plus a
  // forward spotlight; main.js fades both in with the night factor. The aim
  // point is a child of the airframe, so the beam tilts with pitch and roll.
  const lensMat = new THREE.MeshBasicMaterial({ color: LENS_OFF });
  const landingLens = new THREE.Mesh(boxGeo, lensMat);
  landingLens.scale.set(0.18, 0.18, 0.08);
  landingLens.position.set(0, -0.33, 1.98);
  group.add(landingLens);
  const landingSpot = new THREE.SpotLight(0xfff3c0, 0, LANDING_RANGE, 0.3, 0.5, 1.2);
  landingSpot.position.set(0, -0.3, 1.9);
  const landingAim = new THREE.Object3D();
  landingAim.position.set(0, -3, 30); // ahead of and below the nose
  landingSpot.target = landingAim;
  group.add(landingSpot, landingAim);

  group.userData.spinProp = (dt) => {
    propBlade.rotation.z += dt * 15;
    propBlade2.rotation.z += dt * 15;
  };

  const placeholderParts = [fuselage, wings, tail, propeller, gear, regGroup, windows];

  return { group, propeller, passengers, landingSpot, lensMat, landingLens, placeholderParts };
}

// Spawn and autoland add 0.75 above the airport runway reference. The
// runway slab rises another 0.10 above that reference, and the glTF wheels
// start at local y = 0.
const MODEL_SCALE = 0.5;
const MODEL_Y = -0.65;

/** Copilot seat anchor used by the boarding sequence. */
export const COPILOT_SEAT = [0.16, -0.28, 0.75];

const GEAR_TRAVEL_SECONDS = 1.05;

function createGearHinges(airframe) {
  const mounts = [
    ['MainGear_L', [-1.29, 0.85, 0], 'z', Math.PI / 2],
    ['MainGear_R', [1.29, 0.85, 0], 'z', -Math.PI / 2],
    ['NoseGear', [0, 0.66, -1.9], 'x', -Math.PI / 2],
  ];
  const hinges = mounts.map(([name, position, axis, angle]) => {
    const leg = airframe.getObjectByName(name);
    const hinge = new THREE.Group();
    hinge.name = `${name} hinge`;
    hinge.position.set(...position);
    leg.parent.add(hinge);
    hinge.attach(leg);
    return { hinge, axis, angle };
  });
  return (retraction) => {
    const eased = THREE.MathUtils.smoothstep(retraction, 0, 1);
    for (const { hinge, axis, angle } of hinges) {
      hinge.rotation[axis] = angle * eased;
      hinge.visible = retraction < 1;
    }
  };
}

/** Load the PA-24 glTF and swap it in for the box placeholder. On any load
 *  error the placeholder stays visible, so the game never loses its plane. */
function loadAircraftModel(group, refs, isComanche) {
  new GLTFLoader().load('/models/pa24-11p.glb', (gltf) => {
    const model = new THREE.Group();
    model.rotation.y = Math.PI; // glTF nose is -Z, the airframe faces +Z
    model.scale.setScalar(MODEL_SCALE);
    model.position.y = MODEL_Y;
    model.add(gltf.scene);

    const tipWeights = new THREE.Group();
    tipWeights.name = 'Stabilator tip weights';
    const weightGeometry = new THREE.CapsuleGeometry(0.065, 0.3, 2, 6);
    const weightMaterial = new THREE.MeshStandardMaterial({ color: 0xf4f2e9 });
    for (const side of [-1, 1]) {
      const weight = new THREE.Mesh(weightGeometry, weightMaterial);
      weight.position.set(side * 1.73, 1.03, 3.85);
      weight.rotation.x = Math.PI / 2;
      tipWeights.add(weight);
    }
    model.add(tipWeights);
    model.visible = isComanche();
    group.add(model);
    group.userData.gltfModel = model; // fleet setModel() hides it off pa24
    group.updateMatrixWorld(true);
    group.userData.poseGear = createGearHinges(gltf.scene);

    // Propeller: re-centre the pivot on the hub so rotation.z spins the
    // blades in place instead of orbiting them around the node origin.
    let propNode = null;
    gltf.scene.traverse((o) => { if (!propNode && o.name === 'Propeller') propNode = o; });
    if (propNode) {
      const hub = model.worldToLocal(new THREE.Box3().setFromObject(propNode).getCenter(new THREE.Vector3()));
      const pivot = new THREE.Group();
      pivot.position.copy(hub);
      model.add(pivot);
      pivot.attach(propNode);
      group.userData.spinProp = (dt) => { pivot.rotation.z += dt * 15; };
    }

    for (const p of refs.placeholderParts) p.visible = false;
    // The cockpit and its seats stay inside the hidden placeholder fuselage.
    refs.landingLens.position.set(0, MODEL_Y + 0.425, 1.3);
    refs.landingSpot.position.set(0, MODEL_Y + 0.475, 1.25);
  }, undefined, (err) => {
    console.warn('PA-24 glTF failed to load, keeping the box placeholder', err);
  });
}

// Flight physics constants (arcade-style, forgiving)
const MIN_SPEED = 8; // no stalling: speed never drops below this
const PITCH_RATE = 1.2; // rad/s
const ROLL_RATE = 2.0; // rad/s
const YAW_RATE = 0.4; // coordinated turn
const GRAVITY_EFFECT = 0.3; // gentle pull when nose is up

// Ocean bounce (List 4 item 15): the sea plane sits at y = 0 and the gear
// bottoms out around y = 0.88, so dipping below ~0.9 over water is a hit.
const OCEAN_BOUNCE_Y = 0.9;
const WATER_HIT_COOLDOWN = 0.6; // seconds, so one dip cannot bounce twice

// Landing light (List 4 item 16): nose lens + forward spot, faded in with
// the night factor. Spot intensity is candela (physical units), so it takes
// a big number for the beam to reach the water 30+ units ahead.
const LANDING_MAX = 260;
const LANDING_RANGE = 70;
const LENS_OFF = 0x3a3630;
const LENS_ON = new THREE.Color(0xfff3c0);

/**
 * Create the aircraft with flight controls. Returns { group, state, ... }.
 * state: { airborne, throttle, pitch, roll, yaw, speed, position, destination }
 */
export function createAircraft() {
  const {
    group, propeller, passengers, landingSpot, lensMat, landingLens, placeholderParts,
  } = buildAircraft();
  group.name = 'aircraft';
  let modelId = 'pa24';
  loadAircraftModel(group, { placeholderParts, landingLens, landingSpot }, () => modelId === 'pa24');

  const original = group.children.filter(child => child.isGroup && child !== passengers);
  const models = new Map();
  let profile = FLEET.pa24;
  let gearRetraction = 0;
  let takeoffHeight = 0;
  const state = {
    airborne: false,
    vertical: false,
    runwayRoll: 0,
    landingRoll: 0,
    throttle: 0.5, // 0..1
    pitch: 0, // rad, positive = nose up
    roll: 0, // rad, positive = right bank
    barrelRollTime: 0,
    yaw: 0, // rad, heading
    speed: MIN_SPEED,
    position: new THREE.Vector3(),
    destination: null, // { x, z, name }
    routeLine: null, // THREE.Line for the blue route
    passengersBoarded: false,
    landed: false,
    autoland: null, // { runwayY } while the auto-landing glide runs
    waterHitCooldown: 0, // List 4 item 15: seconds until the next ocean bounce
    terrainHitCooldown: 0,
  };

  // Blue route line (created on demand). It lives in world space (added to
  // the flight world by main.js, NOT to the airframe - the group rotates),
  // shaped as an arc bowed upward so the player follows a curve (List 4).
  const routeMat = new THREE.LineBasicMaterial({ color: 0x4488ff, linewidth: 2 });
  const routeGeo = new THREE.BufferGeometry();
  const routeLine = new THREE.Line(routeGeo, routeMat);
  routeLine.visible = false;
  routeLine.name = 'route-line';
  routeLine.raycast = () => {}; // never block ground or camera raycasts

  let waypoints = [];
  let routeStep = 0;

  function updateRouteGeometry() {
    while (routeStep < waypoints.length - 1 && group.position.distanceTo(waypoints[routeStep]) < 17) {
      routeStep++;
    }
    const points = [group.position, ...waypoints.slice(routeStep)];
    // Keep the buffer size constant when crossing a waypoint.
    while (points.length < 6) points.push(points.at(-1));
    routeGeo.setFromPoints(points);
    routeGeo.computeBoundingSphere();
  }

  return {
    group,
    state,
    propeller,
    passengers,
    routeLine,
    get modelId() { return modelId; },
    get profile() { return profile; },
    setModel(id) {
      const builder = JET_BUILDERS[id];
      modelId = builder ? id : 'pa24';
      profile = FLEET[modelId];
      // The glTF arrives after `original` was captured, so it is toggled
      // separately; once it has loaded the placeholder groups stay hidden.
      const gltf = group.userData.gltfModel;
      for (const piece of original) piece.visible = modelId === 'pa24' && !gltf;
      if (gltf) gltf.visible = modelId === 'pa24';
      if (builder && !models.has(id)) {
        const model = buildFleetModel(id);
        models.set(id, model);
        group.add(model);
      }
      for (const [key, model] of models) model.visible = key === modelId;
    },

    /** Fade the landing lights with the night factor n (0 = day, 1 = night).
     *  main.js drives this automatically every frame (List 4 item 16). */
    setLandingLights(n) {
      landingSpot.intensity = n * LANDING_MAX;
      lensMat.color.setHex(LENS_OFF).lerp(LENS_ON, n);
    },

    /** Board passengers (called when player enters aircraft at airport). */
    boardPassengers(count = 3, hasVader = count === 4) {
      // Show count passengers (max 3 for this model)
      for (let i = 0; i < passengers.children.length; i++) {
        passengers.children[i].visible = i === 3 ? hasVader : i < count;
      }
      passengers.visible = modelId !== 'pa24';
      state.passengersBoarded = true;
    },

    /** Disembark passengers (called after landing). */
    disembarkPassengers() {
      passengers.visible = false;
      state.passengersBoarded = false;
    },

    /** Set the route to a destination airport (blue arc, world space). */
    setRoute(destX, destZ, destName) {
      state.destination = { x: destX, z: destZ, name: destName };
      const start = group.position;
      const origin = FLIGHT_ISLANDS.find(i => Math.abs(start.x - i.x) < 40 && Math.abs(start.z - i.z) < 9);
      const direction = Math.sign(Math.sin(state.yaw)) || 1;
      const side = Math.sign(start.x - destX) || 1;
      routeStep = 0;
      waypoints = [];
      if (origin && origin.name !== destName && start.y < 37) {
        waypoints.push(new THREE.Vector3(origin.x + direction * 65, 49, origin.z));
      }
      if (Math.hypot(start.x - destX, start.z - destZ) > 75) {
        waypoints.push(new THREE.Vector3(destX + side * 112, 67, destZ),
          new THREE.Vector3(destX + side * 57, 30, destZ));
      }
      waypoints.push(new THREE.Vector3(destX, 6, destZ));
      updateRouteGeometry();
      routeLine.visible = true;
      state.routeLine = routeLine;
    },

    /** Keep the arc shaped from the aircraft's current position. */
    updateRoute() {
      if (state.destination) updateRouteGeometry();
    },

    /** Clear the route (after landing or cancel). */
    clearRoute() {
      state.destination = null;
      routeLine.visible = false;
      state.routeLine = null;
    },

    toggleVertical() {
      if (modelId !== 'harrier' || state.autoland) return false;
      state.vertical = !state.vertical;
      state.throttle = 0.5;
      return true;
    },

    /** Take off: set airborne, climb. */
    takeoff({ fromRunway = false } = {}) {
      takeoffHeight = group.position.y;
      state.airborne = true;
      if (modelId === 'a320' || (fromRunway && !state.vertical)) {
        state.runwayRoll = modelId === 'a320' ? 2.5 : 0.85;
        state.speed = modelId === 'a320' ? 1 : 5;
        return;
      }
      state.speed = profile.speed * 0.6;
      state.pitch = state.vertical ? 0 : 0.15;
      if (state.vertical) state.throttle = 0.85;
    },

    /** Engage the auto-landing glide (List 4 item 9): level out, glide to
     *  the runway centre and descend until touchdown. Finalised by main.js
     *  once state.landed flips in update(). */
    beginAutoland(runwayY) {
      const direction = Math.sign((state.destination?.x ?? 0) - group.position.x) || 1;
      state.autoland = { runwayY, yaw: direction * Math.PI / 2 };
      state.barrelRollTime = 0;
    },

    barrelRoll() {
      if (!state.airborne || state.autoland || state.barrelRollTime > 0) return false;
      state.barrelRollTime = 0.9;
      return true;
    },

    /**
     * Update flight state. dt in seconds, input = { pitch, roll, throttleDelta }.
     * Returns true if the aircraft is in approach range of destination.
     */
    update(dt, input) {
      if (modelId === 'pa24') {
        group.userData.spinProp(dt);
        const retracting = state.airborne && !state.autoland && !state.runwayRoll
          && (gearRetraction > 0 || group.position.y > takeoffHeight + 0.5);
        const direction = retracting ? 1 : -1;
        gearRetraction = THREE.MathUtils.clamp(gearRetraction + direction * dt / GEAR_TRAVEL_SECONDS, 0, 1);
        group.userData.poseGear?.(gearRetraction);
      }

      const nozzles = models.get('harrier')?.getObjectByName('nozzles');
      if (nozzles) {
        for (const nozzle of nozzles.children) {
          nozzle.rotation.x = THREE.MathUtils.lerp(nozzle.rotation.x, state.vertical ? 0 : Math.PI / 2, dt * 6);
        }
      }
      if (!state.airborne) return false;
      if (state.vertical && !state.autoland) {
        state.throttle = THREE.MathUtils.clamp(state.throttle + input.throttleDelta * dt, 0, 1);
        const lift = Math.abs(state.throttle - 0.5) < 0.055 ? 0 : (state.throttle - 0.5) * 6;
        state.pitch *= 1 - Math.min(1, dt * 5);
        state.roll *= 1 - Math.min(1, dt * 5);
        state.speed = 0;
        group.position.y = Math.max(0.8, group.position.y + lift * dt);
        // Hovering must not sink into terrain or sea either: same surface
        // clamp (centre + wing tips) as the forward-flight bounce below.
        const wingX = Math.cos(state.yaw) * 2.35;
        const wingZ = -Math.sin(state.yaw) * 2.35;
        let surface = flightSurfaceAt(group.position.x, group.position.z);
        for (const side of [-1, 1]) {
          const wing = flightSurfaceAt(group.position.x + side * wingX, group.position.z + side * wingZ);
          if (wing.height > surface.height) surface = wing;
        }
        if (group.position.y < surface.height + OCEAN_BOUNCE_Y) {
          group.position.y = surface.height + OCEAN_BOUNCE_Y;
        }
        group.rotation.set(-state.pitch, state.yaw, -state.roll, 'YXZ');
        return false;
      }

      if (state.runwayRoll > 0) {
        state.runwayRoll = Math.max(0, state.runwayRoll - dt);
        state.speed = Math.min(17, state.speed + 6.4 * dt);
        group.position.x += Math.sin(state.yaw) * state.speed * dt;
        if (!state.runwayRoll) state.pitch = 0.19;
        return false;
      }
      if (state.landingRoll > 0) {
        state.landingRoll = Math.max(0, state.landingRoll - dt);
        group.position.x += Math.sin(state.autoland.yaw) * state.landingRoll * 8 * dt;
        if (!state.landingRoll) {
          state.autoland = null;
          state.airborne = false;
          state.landed = true;
          state.speed = 0;
        }
        return false;
      }

      // Auto-landing glide: level out, glide to the runway centre, descend
      // until touchdown. Player input is ignored while engaged.
      if (state.autoland) {
        const targetY = state.autoland.runwayY + 0.75; // sit on the gear
        const level = 1 - Math.min(1, dt * 3);
        state.pitch *= level;
        state.roll *= level;
        const dest = state.destination;
        const dx = dest ? group.position.x - dest.x : 0;
        const dz = dest ? group.position.z - dest.z : 0;
        const dxz = Math.hypot(dx, dz);
        if (dxz > 0.25) {
          const step = Math.min(dxz, 10 * dt);
          group.position.x -= (dx / dxz) * step;
          group.position.z -= (dz / dxz) * step;
        }
        const rate = Math.max(6, (group.position.y - targetY) * 1.2);
        // Where an approach starts low, finish extending before descending
        // the last metre. Keep an already lower aircraft at its current height.
        const descentFloor = modelId === 'pa24' && gearRetraction > 0
          ? Math.max(targetY, Math.min(targetY + 1, group.position.y)) : targetY;
        group.position.y = Math.max(descentFloor, group.position.y - rate * dt);
        const turn = state.autoland.yaw - state.yaw;
        state.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * level;
        group.rotation.set(-state.pitch, state.yaw, -state.roll, 'YXZ');
        if (dxz < 0.55 && group.position.y <= targetY + 0.05
          && (modelId !== 'pa24' || gearRetraction === 0)) {
          if (modelId === 'a320') state.landingRoll = 1.75;
          else {
            if (modelId === 'pa24') {
              group.position.y = targetY;
              state.pitch = 0;
              state.roll = 0;
              group.rotation.set(0, state.yaw, 0, 'YXZ');
            }
            state.autoland = null;
            state.airborne = false;
            state.landed = true;
            state.speed = 0;
          }
        }
        return false;
      }

      // Throttle
      state.throttle = Math.max(0, Math.min(1, state.throttle + input.throttleDelta * dt));

      // Speed: target based on throttle, but never stall
      const targetSpeed = MIN_SPEED + state.throttle * (profile.speed - MIN_SPEED);
      state.speed += (targetSpeed - state.speed) * dt * profile.acceleration;
      state.speed = Math.max(MIN_SPEED, Math.min(profile.speed, state.speed));

      // Pitch and roll (arcade: direct control, auto-level roll when no input)
      state.pitch += input.pitch * PITCH_RATE * profile.response * dt;
      state.pitch = Math.max(-0.5, Math.min(0.5, state.pitch)); // clamp pitch

      if (Math.abs(input.roll) > 0.01) {
        state.roll += input.roll * ROLL_RATE * profile.response * dt;
        state.roll = Math.max(-1.0, Math.min(1.0, state.roll)); // clamp roll
      } else {
        // Auto-level roll
        state.roll *= (1 - dt * 2);
      }

      // Coordinated yaw from roll
      state.yaw += state.roll * YAW_RATE * profile.response * dt;

      // Gravity effect: gentle pull when nose is up
      if (state.pitch > 0.1) {
        state.speed -= state.pitch * GRAVITY_EFFECT * dt * 10;
        state.speed = Math.max(MIN_SPEED, state.speed);
      }

      // Move
      const forward = new THREE.Vector3(
        Math.sin(state.yaw) * Math.cos(state.pitch),
        Math.sin(state.pitch),
        Math.cos(state.yaw) * Math.cos(state.pitch),
      );
      group.position.add(forward.multiplyScalar(state.speed * dt));

      // Apply rotation (YXZ order: yaw, pitch, roll). The model's nose is
      // +Z, and Three.js right-hand rotations would tilt the nose DOWN for
      // positive X and raise the right wing for positive Z - the opposite of
      // the physics signs above (positive pitch = nose up, positive roll =
      // right bank), so negate both here (List 4 item 9).
      state.barrelRollTime = Math.max(0, state.barrelRollTime - dt);
      const spin = state.barrelRollTime > 0
        ? THREE.MathUtils.smoothstep(1 - state.barrelRollTime / 0.9, 0, 1) * Math.PI * 2
        : 0;
      group.rotation.set(-state.pitch, state.yaw, -state.roll - spin, 'YXZ');

      // List 4 item 18: the world has a boundary. When the aircraft flies
      // beyond WORLD_BOUNDARY from the origin, turn it back toward the
      // destination (or toward the origin if no destination is set).
      const distFromOrigin = Math.hypot(group.position.x, group.position.z);
      if (distFromOrigin > FLIGHT_BOUNDARY) {
        const target = state.destination || { x: 0, z: 0 };
        const dx = target.x - group.position.x;
        const dz = target.z - group.position.z;
        const desiredYaw = Math.atan2(dx, dz);
        // Turn toward the destination at a gentle rate.
        let yawDiff = desiredYaw - state.yaw;
        while (yawDiff > Math.PI) yawDiff -= 2 * Math.PI;
        while (yawDiff < -Math.PI) yawDiff += 2 * Math.PI;
        state.yaw += Math.sign(yawDiff) * Math.min(Math.abs(yawDiff), 2 * dt);
        state.roll = 0; // level out while turning back
      }

      // List 4 item 15: the ocean is not a fly-through. Dipping into the
      // sea plane bounces the plane back airborne: nose up, bank damped.
      if (state.waterHitCooldown > 0) state.waterHitCooldown -= dt;
      if (state.terrainHitCooldown > 0) state.terrainHitCooldown -= dt;
      const { x, z } = group.position;
      const wingX = Math.cos(state.yaw) * 2.35;
      const wingZ = -Math.sin(state.yaw) * 2.35;
      let surface = flightSurfaceAt(x, z);
      for (const side of [-1, 1]) {
        const wing = flightSurfaceAt(x + side * wingX, z + side * wingZ);
        if (wing.height > surface.height) surface = wing;
      }
      if (group.position.y < surface.height + OCEAN_BOUNCE_Y) {
        group.position.y = surface.height + OCEAN_BOUNCE_Y;
        if (surface.water ? state.waterHitCooldown <= 0 : state.terrainHitCooldown <= 0) {
          state.pitch = 0.35;
          state.roll *= 0.3;
          if (surface.water) state.waterHitCooldown = WATER_HIT_COOLDOWN;
          else state.terrainHitCooldown = 1.5;
        }
      }

      // Check approach range. The altitude cap only filters fly-overs far
      // above the field; a normal arrival from the route arc is well under
      // it, and autoland can now glide down from anywhere inside it.
      if (state.destination) {
        const dx = group.position.x - state.destination.x;
        const dz = group.position.z - state.destination.z;
        if (Math.abs(dx) < 20 && Math.abs(dz) < 7 && group.position.y < 40) return true;
      }
      return false;
    },

    /** Reset for a new flight, facing the given heading (radians, 0 = +Z). */
    reset(position, yaw = 0) {
      state.airborne = false;
      state.vertical = false;
      state.runwayRoll = 0;
      state.landingRoll = 0;
      state.landed = false;
      state.throttle = 0.5;
      state.pitch = 0;
      state.roll = 0;
      state.barrelRollTime = 0;
      state.terrainHitCooldown = 0;
      state.yaw = yaw; // reset() applies group.rotation; keep the heading in sync
      state.speed = MIN_SPEED;
      state.destination = null;
      state.passengersBoarded = false;
      state.autoland = null;
      state.waterHitCooldown = 0;
      if (position) group.position.copy(position);
      group.rotation.set(0, yaw, 0);
      passengers.visible = false;
      gearRetraction = 0;
      group.userData.poseGear?.(0);
      routeLine.visible = false;
    },
  };
}

/**
 * Create an airport at an island. Returns
 * { group, terminal, runwayEnd, ticketDesk, assistant, waiting }.
 * `waiting` is the group of three seated passengers on the bench (List 4
 * item 22); toggle its visibility when boarding starts / is cancelled.
 * `waitingVader` is Darth Vader standing at the bench end (List 5 item 26),
 * hidden until the third successful delivery unlocks him.
 *
 * The terminal is a hollow, walkable building (List 4 item 4): walls with a
 * doorway on the west face (main.js rotates the group -90 deg so the doorway
 * faces the runway, which lies abeam to the south), a floor mesh
 * named flight_* so groundIn() counts it, glass window bands on the north
 * and south walls, and a roof. A ticket-counter assistant NPC stands behind
 * the counter inside. Local origin sits on the plateau surface.
 */
export function createAirport(name) {
  const group = new THREE.Group();
  group.name = `airport-${name}`;

  const terminal = createTerminalShell(name);
  group.add(terminal);

  // Windsock, beside the runway
  const windsock = new THREE.Group();
  windsock.position.set(-5.2, 0, 3.5);
  part(windsock, 0x888888, 0.1, 2, 0.1, 0, 1, 0); // pole
  part(windsock, 0xff6600, 0.3, 0.3, 0.6, 0.3, 1.8, 0); // sock
  group.add(windsock);

  // Ticket counter inside, rotated so it runs north-south and faces the door
  const ticketDesk = new THREE.Group();
  ticketDesk.position.set(2.4, 0.2, 0);
  ticketDesk.rotation.y = Math.PI / 2;
  ticketDesk.name = 'ticket-desk';
  part(ticketDesk, 0x6b4423, 1.6, 0.9, 0.5, 0, 0.45, 0); // counter body
  part(ticketDesk, 0x4a2f1a, 1.6, 0.1, 0.5, 0, 0.05, 0); // base
  part(ticketDesk, 0x888888, 0.7, 0.45, 0.05, 0, 1.15, 0); // sign board
  group.add(ticketDesk);

  // Ticket-counter assistant: box-built NPC, faces the doorway (-X)
  const assistant = new THREE.Group();
  assistant.name = 'ticket-assistant';
  assistant.position.set(3, 0.2, 0);
  assistant.rotation.y = -Math.PI / 2;
  part(assistant, 0x2f3540, 0.26, 0.5, 0.22, 0, 0.25, 0); // legs
  part(assistant, 0x2255aa, 0.42, 0.55, 0.26, 0, 0.78, 0); // jacket
  part(assistant, 0x2255aa, 0.1, 0.45, 0.12, -0.27, 0.78, 0); // arms
  part(assistant, 0x2255aa, 0.1, 0.45, 0.12, 0.27, 0.78, 0);
  part(assistant, 0xf5d0b0, 0.28, 0.28, 0.28, 0, 1.22, 0); // head
  part(assistant, 0x223355, 0.3, 0.1, 0.3, 0, 1.4, 0); // cap
  part(assistant, 0x223355, 0.26, 0.04, 0.14, 0, 1.36, 0.19); // cap brim
  group.add(assistant);

  // Waiting area (List 4 item 22): a bench along the north wall with three
  // seated passengers, visible through the windows. main.js hides `waiting`
  // while the player boards (they walk out the door) and shows it again on
  // cancel / unboard.
  const bench = new THREE.Group();
  part(bench, 0x6b4423, 2.6, 0.08, 0.5, 0, 0.58, -2.45); // seat plank
  part(bench, 0x4a2f1a, 0.1, 0.34, 0.44, -1.2, 0.37, -2.45); // legs
  part(bench, 0x4a2f1a, 0.1, 0.34, 0.44, 1.2, 0.37, -2.45);
  part(bench, 0x6b4423, 2.6, 0.5, 0.07, 0, 0.95, -2.7); // backrest
  group.add(bench);

  const COATS = [0x4a6fa5, 0x8b4513, 0x2e8b3a]; // same coats as the walkers
  const SKIN = 0xf5d0b0;
  const PANTS = 0x2f3540;
  const HAIR = [0x332211, 0x663311, 0x222222];
  const waiting = new THREE.Group();
  waiting.name = 'waiting-passengers';
  for (let i = 0; i < 3; i++) {
    const x = -0.85 + i * 0.85;
    part(waiting, COATS[i], 0.3, 0.42, 0.22, x, 0.92, -2.42); // torso
    part(waiting, SKIN, 0.24, 0.24, 0.24, x, 1.3, -2.42); // head
    part(waiting, HAIR[i], 0.26, 0.08, 0.26, x, 1.44, -2.42); // hair
    part(waiting, PANTS, 0.26, 0.14, 0.4, x, 0.69, -2.22); // thighs
    part(waiting, PANTS, 0.1, 0.4, 0.12, x - 0.08, 0.42, -2.0); // shins
    part(waiting, PANTS, 0.1, 0.4, 0.12, x + 0.08, 0.42, -2.0);
    part(waiting, COATS[i], 0.08, 0.34, 0.1, x - 0.19, 0.9, -2.36); // arms
    part(waiting, COATS[i], 0.08, 0.34, 0.1, x + 0.19, 0.9, -2.36);
  }
  group.add(waiting);

  // List 5 item 26: Darth Vader stands at the end of the bench once unlocked
  // (three successful deliveries). main.js toggles `waitingVader`; it stays
  // hidden until then so he is absent before the third completed flight.
  const waitingVader = new THREE.Group();
  waitingVader.name = 'waiting-vader';
  waitingVader.visible = false;
  {
    const x = 1.9;
    part(waitingVader, 0x111111, 0.3, 0.5, 0.24, x, 1.05, -2.42); // torso
    part(waitingVader, 0x0a0a0a, 0.28, 0.28, 0.28, x, 1.46, -2.42); // helmet
    part(waitingVader, 0x666666, 0.14, 0.14, 0.05, x, 1.44, -2.3); // faceplate, facing the room
    part(waitingVader, 0x111111, 0.1, 0.45, 0.12, x - 0.08, 0.45, -2.42); // legs
    part(waitingVader, 0x111111, 0.1, 0.45, 0.12, x + 0.08, 0.45, -2.42);
    part(waitingVader, 0x111111, 0.08, 0.4, 0.1, x - 0.21, 1.0, -2.42); // arms
    part(waitingVader, 0x111111, 0.08, 0.4, 0.1, x + 0.21, 1.0, -2.42);
    part(waitingVader, 0x1a1a1a, 0.34, 0.62, 0.04, x, 1.0, -2.58); // cape
  }
  group.add(waitingVader);

  // Runway end marker (where the plane lands)
  const runwayEnd = new THREE.Vector3(0, 3.05, 8); // offset from runway center

  return { group, terminal, runwayEnd, ticketDesk, assistant, waiting, waitingVader };
}
