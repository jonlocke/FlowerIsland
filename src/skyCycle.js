// Day/night cycle: orbits a sun (and moon) light across the sky, blends the
// sky/fog colour, fades hemisphere light, and shows stars + a moon disc at
// night. Driven from the render loop with createDayNight(...).update(dt).

import * as THREE from 'three';

export const DAY_SKY = 0xff9f6b;
export const NIGHT_SKY = 0x070b1e;
// To do 8: one constant sets the whole day/night pace - real seconds for a
// full day + night cycle, split 4:1 day:night. List 4 item 19 speeds this up
// ×4: the cycle is now 6.25 minutes (15 real seconds per in-game hour), so a
// day lasts 5 minutes and a night 1.25 minutes.
export const CYCLE_SECONDS = 25 * 60 / 4;
const DAY_SHARE = 0.8; // daylight fraction of the cycle (20 of 25 minutes)

const SUN_COLOR = new THREE.Color(0xfff2d6);
const LOW_SUN_COLOR = new THREE.Color(0xffb776);
const MOON_COLOR = new THREE.Color(0xa6c4e8);
const DAY_HEMI_SKY = new THREE.Color(0xcfe8ff);
const NIGHT_HEMI_SKY = new THREE.Color(0x597592);
const DAY_HEMI_GROUND = new THREE.Color(0x68744e);
const NIGHT_HEMI_GROUND = new THREE.Color(0x354144);
const DAY_SKY_C = new THREE.Color(DAY_SKY);
const NIGHT_SKY_C = new THREE.Color(NIGHT_SKY);

const STAR_COUNT = 700;
const MOON_DISTANCE = 230;
const MOON_RADIUS = 9;

/**
 * @param {object} o
 * @param {THREE.Scene} o.scene        scene whose background/fog we recolour
 * @param {THREE.DirectionalLight} o.sun  the light that becomes moonlight at night
 * @param {THREE.HemisphereLight} o.hemi
 * @param {THREE.Vector3} [o.center]   orbit centre (island centre)
 */
export function createDayNight({ scene, sun, hemi, center = new THREE.Vector3(16, 0, 16) }) {
  // t in [0,1): 0 = sunrise, 0.4 = noon, 0.8 = sunset, 0.9 = midnight.
  // The first DAY_SHARE of the cycle is daylight, the rest night (To do 8).
  let t = 0.3; // start mid-morning
  let night = 0; // 0 = full day, 1 = full night; gameplay reads it via isDark
  const dayFog = scene.fog;
  // Item 12: dawn callbacks (flower regrowth). Fired whenever the clock
  // wraps past t=1 -> t=0, whether that happens naturally or via setHours().
  const dawnCbs = [];
  function onDawn(cb) { dawnCbs.push(cb); }
  function fireDawn() { for (const cb of dawnCbs) cb(); }

  // Sun/moon travel a tilted circle so they're not directly overhead at noon.
  const dir = new THREE.Vector3();
  const solarDirection = new THREE.Vector3();
  const skyColor = new THREE.Color();
  const daylightColor = new THREE.Color();

  // ---------------------------------------------------------------- stars
  const starPositions = new Float32Array(STAR_COUNT * 3);
  for (let i = 0; i < STAR_COUNT; i++) {
    // random direction, folded onto the upper hemisphere
    const u = Math.random() * 2 - 1;
    const phi = Math.random() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    starPositions[i * 3] = s * Math.cos(phi);
    starPositions[i * 3 + 1] = Math.abs(u);
    starPositions[i * 3 + 2] = s * Math.sin(phi);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xffffff, size: 1.6, sizeAttenuation: false,
    transparent: true, opacity: 0, depthWrite: false, fog: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.name = 'night-stars';
  stars.renderOrder = -1; // behind everything else
  scene.add(stars);

  // ---------------------------------------------------------------- moon
  const moonMat = new THREE.MeshBasicMaterial({
    color: 0xe8eaf0, transparent: true, opacity: 0, fog: false, depthWrite: false,
  });
  const moon = new THREE.Mesh(new THREE.SphereGeometry(MOON_RADIUS, 20, 14), moonMat);
  moon.renderOrder = -1;
  scene.add(moon);

  function update(dt, lightCenter = center) {
    const prevT = t;
    t = (t + dt / CYCLE_SECONDS) % 1;
    if (t < prevT) fireDawn(); // wrapped past 06:00 = dawn
    const angle = tToAngle(t); // 0 = sunrise on the +x side, PI = sunset

    // Direction from the orbit centre to the sun.
    solarDirection.set(Math.cos(angle), Math.sin(angle), 0.25).normalize();
    dir.copy(solarDirection);
    // smoothstep so dawn/dusk fade over a short band instead of snapping
    const dayFactor = THREE.MathUtils.smoothstep(Math.sin(angle), -0.08, 0.3);
    const nightFactor = 1 - dayFactor;
    night = nightFactor;

    // One directional light serves as both sun and moon: at night it moves to
    // the opposite side of the sky (moonlight, dimmer and bluish) so shadows
    // keep working.
    if (Math.sin(angle) < 0) dir.negate(); // light source flips to the moon
    sun.position.copy(lightCenter).addScaledVector(dir, 70);
    sun.target.position.copy(lightCenter);
    const elevation = THREE.MathUtils.smoothstep(Math.sin(angle), 0.13, 0.7);
    daylightColor.lerpColors(LOW_SUN_COLOR, SUN_COLOR, elevation);
    sun.color.lerpColors(MOON_COLOR, daylightColor, dayFactor);
    sun.intensity = THREE.MathUtils.lerp(0.34, 1.75 + elevation * 0.85, dayFactor);

    hemi.color.lerpColors(NIGHT_HEMI_SKY, DAY_HEMI_SKY, dayFactor);
    hemi.groundColor.lerpColors(NIGHT_HEMI_GROUND, DAY_HEMI_GROUND, dayFactor);
    hemi.intensity = THREE.MathUtils.lerp(0.44, 1, dayFactor);

    skyColor.lerpColors(NIGHT_SKY_C, DAY_SKY_C, dayFactor);
    scene.background = skyColor; // scene.background is a Color instance below
    if (dayFog) dayFog.color.copy(skyColor);

    const darkSky = THREE.MathUtils.smoothstep(-solarDirection.y, 0.01, 0.19);
    stars.material.opacity = nightFactor * darkSky;
    stars.visible = stars.material.opacity > 0.01;
    moon.position.copy(center).addScaledVector(dir, MOON_DISTANCE);
    moon.material.opacity = nightFactor * darkSky;
    moon.visible = moon.material.opacity > 0.01;
  }

  function positionStars(camera) {
    if (!stars.visible) return;
    stars.position.copy(camera.position);
    stars.scale.setScalar(camera.far * 0.95);
  }

  // Cycle progress is not uniform (To do 8): the first DAY_SHARE of the
  // cycle is daylight (sun angle 0..PI), the remainder is night (PI..2PI).
  function tToAngle(t) {
    return t < DAY_SHARE
      ? (t / DAY_SHARE) * Math.PI
      : Math.PI + ((t - DAY_SHARE) / (1 - DAY_SHARE)) * Math.PI;
  }

  /** Current time as { hours, minutes }, where t=0 is 06:00 (sunrise). */
  function getTime() {
    // daylight spans 06:00..18:00, night 18:00..06:00
    const dayHours = t < DAY_SHARE
      ? (t / DAY_SHARE) * 12
      : 12 + ((t - DAY_SHARE) / (1 - DAY_SHARE)) * 12;
    const gameHour = 6 + dayHours;
    return {
      hours: Math.floor(gameHour) % 24,
      minutes: Math.floor((gameHour % 1) * 60),
    };
  }

  // Inverse of getTime(): in-game hour -> cycle progress t.
  function hourToT(hours) {
    if (hours >= 6 && hours < 18) return ((hours - 6) / 12) * DAY_SHARE;
    const pastSunset = hours >= 18 ? hours - 18 : hours + 6;
    return DAY_SHARE + (pastSunset / 12) * (1 - DAY_SHARE);
  }

  // Apply immediately so the scene starts in daylight, not a black frame.
  update(0);

  /** Test hook: jump the clock to `hours` (t = 0 is 06:00, sunrise). */
  function setHours(hours) {
    const oldT = t;
    t = hourToT(hours);
    update(0);
    if (t < oldT) fireDawn(); // jumped forward past dawn (sleep, or a test hook)
  }

  /** True once the sky is properly dark (the cat can sleep then). */
  function isDarkNow() { return night > 0.5; }

  /** The 0..1 night factor (0 = full day, 1 = full night) for smooth fades
   * like the hut lantern (To do 11). Tracks the same curve as the sky. */
  function getNight() { return night; }

  return { update, positionStars, getTime, setHours, isDarkNow, onDawn, getNight, solarDirection };
}
