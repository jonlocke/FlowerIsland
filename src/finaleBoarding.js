import * as T from 'three';

export const PILOT_SEAT = [-0.16, 0.04, 0.75];
export const FINALE_BOARDING_SEATED = 14.8;

// Deck heights for the boarding leap. The PA-24 glTF swap (WORK-130 fix 5)
// rewrites `rise` in place so the cinematic tracks whichever airframe is
// showing; aircraft.js owns the replacement value.
export const DECK = { rise: 0.93, drop: 0.45 };

const LAUNCH_SIDE = -1.15;
const LAUNCH_FORWARD = 0.91;
const launch = new T.Vector3();
const leap = new T.Vector3();
const { lerp, smoothstep } = T.MathUtils;

export function getFinaleApron(airport, target = new T.Vector3()) {
  return target.set(airport.x - 4.3, airport.runwayY, airport.z + 2.45);
}

export function getFinaleCast(airport) {
  const { x, z, runwayY: y } = airport;
  return {
    dad: new T.Vector3(x - 3.36, y, z + 3.81),
    vader: new T.Vector3(x - 2.8, y, z + 2.92),
  };
}

/** Approach the cockpit ahead of the wing, rise before crossing its side,
 *  and reach the top of the deck before changing to the seated pose. */
export function sampleFinaleBoarding(airport, plane, time, target) {
  getFinaleApron(airport, target);
  plane.localToWorld(launch.set(LAUNCH_SIDE, 0, LAUNCH_FORWARD));
  const launchTime = 13.35;
  if (time < launchTime) {
    const approach = smoothstep(time, 12.08, launchTime);
    const yaw = approach > 0 ? Math.atan2(launch.x - target.x, launch.z - target.z) : 1.1;
    target.x = lerp(target.x, launch.x, approach);
    target.z = lerp(target.z, launch.z, approach);
    return { yaw, onGround: true, speed: approach > 0 ? 4 : 0 };
  }

  const lift = smoothstep(time, launchTime, 13.93);
  const cross = smoothstep(time, 13.72, 14.62);
  const descend = smoothstep(time, 14.13, FINALE_BOARDING_SEATED);
  const deckHeight = lerp(airport.runwayY - plane.position.y, DECK.rise, lift) - DECK.drop * descend;
  plane.localToWorld(leap.set(
    lerp(LAUNCH_SIDE, PILOT_SEAT[0], cross),
    deckHeight,
    lerp(LAUNCH_FORWARD, PILOT_SEAT[2], cross),
  ));
  target.copy(leap);
  return {
    yaw: lerp(plane.rotation.y + Math.PI / 2, plane.rotation.y, descend),
    onGround: false,
    speed: 0,
  };
}
