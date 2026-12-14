// WORK-158: the Town island rise cinematic. All of its logic lives here so
// main.js only carries a handful of tiny marked hooks. Plays once per save
// the first time Flower Town unlocks: the island group sinks below the sea,
// rises back out with foam, dust and rumble while the camera swoops in, then
// control and collision hand back untouched (group offset is always 0 at rest).

import * as THREE from 'three';
import { SAVE_KEYS } from '../saveGame.js';
import './townIslandRise.css';

const SEA_Y = 2;          // WATER_TOP in main.js
const EYE = 1.7;          // EYE_HEIGHT in main.js
const SINK_DEPTH = 24;    // deepest terrain here sits near 19, so this hides it
const SWOOP_END = 2.5;
const ORBIT_END = 8.0;
const RETURN_START = 10.0;
const TOTAL = 11.5;
const TITLE_IN = 8.1;
const TITLE_OUT = 10.1;

const clamp01 = u => Math.min(1, Math.max(0, u));
const easeOutCubic = u => 1 - (1 - u) ** 3;
const easeInOut = u => u * u * (3 - 2 * u);

function softSpriteTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function createTownIslandRise({ scene, camera, townScenery, islandExpansion, quality, player }) {
  const scale = quality?.particles ?? 1;
  let active = false;
  let t = 0;
  let center = null;
  let radius = 60;
  let angle0 = 0;
  let swoopFrom = null;
  let swoopCtrl = null;
  let lookFrom = null;
  let lookTo = null;
  let startDir = null;
  let fx = null;
  let titleEl = null;
  let titleShown = false;
  let skipBtn = null;
  let rumble = null;

  const look = new THREE.Vector3();
  const pos = new THREE.Vector3();

  function alreadySeen() {
    try { return localStorage.getItem(SAVE_KEYS.townIslandRise) === '1'; }
    catch { return true; }
  }

  function markSeen() {
    try { localStorage.setItem(SAVE_KEYS.townIslandRise, '1'); }
    catch { /* optional storage */ }
  }

  // ---- camera helpers ----------------------------------------------------
  function orbitPoint(a, r, h, out) {
    return out.set(center.x + Math.sin(a) * r, h, center.z + Math.cos(a) * r);
  }

  function bezier(a, b, c, u, out) {
    const v = 1 - u;
    return out.set(
      v * v * a.x + 2 * v * u * b.x + u * u * c.x,
      v * v * a.y + 2 * v * u * b.y + u * u * c.y,
      v * v * a.z + 2 * v * u * b.z + u * u * c.z,
    );
  }

  function shakeAmp(time) {
    if (time < 0.8 || time > 9) return 0;
    const ramp = easeOutCubic(clamp01((time - 0.8) / 1.6));
    const fade = 1 - easeInOut(clamp01((time - 7) / 2));
    return 0.34 * ramp * fade;
  }

  // ---- audio (self-contained; src/audio.js is untouched) -----------------
  function startRumble() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      const ctx = new AC();
      const master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 36;
      const oscGain = ctx.createGain();
      oscGain.gain.value = 0.6;
      osc.connect(oscGain);
      oscGain.connect(master);
      osc.start();
      const len = Math.floor(ctx.sampleRate * 2);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 130;
      const nGain = ctx.createGain();
      nGain.gain.value = 0.5;
      noise.connect(lp);
      lp.connect(nGain);
      nGain.connect(master);
      noise.start();
      rumble = { ctx, master, osc, noise };
    } catch { rumble = null; }
  }

  function setRumble(level) {
    if (rumble) rumble.master.gain.value = Math.min(0.16, level);
  }

  function stopRumble() {
    if (!rumble) return;
    const { ctx, master, osc, noise } = rumble;
    rumble = null;
    try {
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      osc.stop(ctx.currentTime + 0.6);
      noise.stop(ctx.currentTime + 0.6);
      setTimeout(() => ctx.close().catch(() => {}), 800);
    } catch { /* already gone */ }
  }

  // ---- effects -----------------------------------------------------------
  function buildEffects(span) {
    const group = new THREE.Group();
    group.name = 'Town rise effects';
    const map = softSpriteTexture();

    const dustCount = Math.max(10, Math.round(56 * scale));
    const dustPos = new Float32Array(dustCount * 3);
    const dust = [];
    for (let i = 0; i < dustCount; i++) {
      const p = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 99, life: 3 };
      dust.push(p);
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      map, color: 0xd8cbb2, size: 3.2, transparent: true, opacity: 0,
      depthWrite: false, sizeAttenuation: true,
    });
    group.add(new THREE.Points(dustGeo, dustMat));

    const splashCount = Math.max(12, Math.round(90 * scale));
    const splashPos = new Float32Array(splashCount * 3);
    const splash = [];
    for (let i = 0; i < splashCount; i++) {
      splash.push({ x: 0, y: -99, z: 0, vy: 0, age: 99, life: 2 });
    }
    const splashGeo = new THREE.BufferGeometry();
    splashGeo.setAttribute('position', new THREE.BufferAttribute(splashPos, 3));
    const splashMat = new THREE.PointsMaterial({
      map, color: 0xeaf7fb, size: 1.1, transparent: true, opacity: 0,
      depthWrite: false, sizeAttenuation: true,
    });
    group.add(new THREE.Points(splashGeo, splashMat));

    const ringGeo = new THREE.RingGeometry(0.92, 1, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const rings = [];
    const addRing = (color, start, dur, maxScale, dx, dz, y) => {
      const mesh = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
      }));
      mesh.position.set(center.x + dx, y, center.z + dz);
      mesh.visible = false;
      group.add(mesh);
      rings.push({ mesh, start, dur, maxScale });
    };
    for (let i = 0; i < 3; i++) {
      const a = angle0 + 0.7 + i * 2.1;
      const r = span * 0.42;
      addRing(0xf2fbfc, 1.2 + i * 0.9, 3.2, span * 0.26 + 10, Math.sin(a) * r, Math.cos(a) * r, SEA_Y + 0.05 + i * 0.02);
    }
    for (let i = 0; i < 2; i++) {
      addRing(0xcfe9ef, 2 + i * 1.4, 4.5, span * 0.5 + 18, 0, 0, SEA_Y + 0.03 + i * 0.02);
    }

    function respawnDust(p) {
      const a = Math.random() * Math.PI * 2;
      const r = span * (0.28 + Math.random() * 0.34);
      p.x = center.x + Math.sin(a) * r;
      p.y = SEA_Y - 0.5 + Math.random() * 1.5;
      p.z = center.z + Math.cos(a) * r;
      const out = 0.6 + Math.random();
      p.vx = Math.sin(a) * out;
      p.vz = Math.cos(a) * out;
      p.vy = 1.2 + Math.random() * 2;
      p.age = 0;
      p.life = 2.2 + Math.random() * 1.8;
    }

    function respawnSplash(p) {
      const a = Math.random() * Math.PI * 2;
      const r = span * (0.4 + Math.random() * 0.25);
      p.x = center.x + Math.sin(a) * r;
      p.z = center.z + Math.cos(a) * r;
      p.y = SEA_Y + 0.1;
      p.vy = 3.5 + Math.random() * 4.5;
      p.age = 0;
      p.life = 1.6 + Math.random() * 1.2;
    }

    return {
      group,
      update(time) {
        const dustEnv = Math.sin(Math.PI * clamp01((time - 0.8) / 7)) * 0.5;
        dustMat.opacity = dustEnv;
        const splashEnv = Math.sin(Math.PI * clamp01((time - 1.5) / 6)) * 0.8;
        splashMat.opacity = splashEnv;
        for (let i = 0; i < dustCount; i++) {
          const p = dust[i];
          if (p.age > p.life && time < 7.6) respawnDust(p);
          if (p.age <= p.life) {
            p.age += 1 / 60;
            p.x += p.vx / 60;
            p.y += p.vy / 60;
            p.z += p.vz / 60;
            p.vy *= 1 - 0.4 / 60;
            dustPos[i * 3] = p.x;
            dustPos[i * 3 + 1] = p.y;
            dustPos[i * 3 + 2] = p.z;
          } else {
            dustPos[i * 3 + 1] = -999;
          }
        }
        dustGeo.attributes.position.needsUpdate = true;
        for (let i = 0; i < splashCount; i++) {
          const p = splash[i];
          if (p.age > p.life && time < 7.2 && p.y > SEA_Y) respawnSplash(p);
          if (p.age <= p.life && p.y > SEA_Y - 0.4) {
            p.age += 1 / 60;
            p.vy -= 9.5 / 60;
            p.y += p.vy / 60;
            splashPos[i * 3] = p.x;
            splashPos[i * 3 + 1] = p.y;
            splashPos[i * 3 + 2] = p.z;
          } else {
            splashPos[i * 3 + 1] = -999;
          }
        }
        splashGeo.attributes.position.needsUpdate = true;
        for (const ring of rings) {
          const u = (time - ring.start) / ring.dur;
          if (u > 0 && u < 1) {
            ring.mesh.visible = true;
            ring.mesh.scale.setScalar(1 + u * ring.maxScale);
            ring.mesh.material.opacity = (1 - u) * 0.65;
          } else {
            ring.mesh.visible = false;
          }
        }
      },
      dispose() {
        group.traverse(part => {
          if (part.isMesh || part.isPoints) {
            part.geometry?.dispose();
            part.material?.map?.dispose();
            part.material?.dispose();
          }
        });
      },
    };
  }

  // ---- skip input --------------------------------------------------------
  function skip() {
    finish();
  }

  function onKeyDown(e) {
    if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      skip();
    }
  }

  function onPointerDown(e) {
    e.preventDefault();
    e.stopPropagation();
    skip();
  }

  // ---- lifecycle ---------------------------------------------------------
  function play({ replay = false } = {}) {
    if (active || !townScenery.parent || (!replay && alreadySeen())) return;
    const box = new THREE.Box3().setFromObject(townScenery);
    center = new THREE.Vector3((box.min.x + box.max.x) / 2, 0, (box.min.z + box.max.z) / 2);
    const span = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
    radius = THREE.MathUtils.clamp(span * 0.7 + 20, 42, 95);
    angle0 = Math.atan2(camera.position.x - center.x, camera.position.z - center.z);
    swoopFrom = camera.position.clone();
    swoopCtrl = swoopFrom.clone().lerp(orbitPoint(angle0, radius, 30, new THREE.Vector3()), 0.5).add(new THREE.Vector3(0, 14, 0));
    camera.getWorldDirection(startDir = new THREE.Vector3());
    lookFrom = swoopFrom.clone().addScaledVector(startDir, 8);
    lookTo = center.clone().add(new THREE.Vector3(0, 7, 0));

    townScenery.position.y = -SINK_DEPTH;
    islandExpansion.group.position.y = -SINK_DEPTH;

    fx = buildEffects(span);
    scene.add(fx.group);

    titleEl = document.createElement('div');
    titleEl.className = 'tir-title';
    titleEl.innerHTML = '<span>Town Island</span>';
    document.body.appendChild(titleEl);

    skipBtn = document.createElement('button');
    skipBtn.className = 'tir-skip';
    skipBtn.textContent = 'Skip';
    document.body.appendChild(skipBtn);

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('pointerdown', onPointerDown, true);
    startRumble();
    active = true;
    t = 0;
    titleShown = false;
  }

  function finish() {
    if (!active) return;
    active = false;
    townScenery.position.y = 0;
    islandExpansion.group.position.y = 0;
    townScenery.updateMatrixWorld(true);
    islandExpansion.group.updateMatrixWorld(true);
    if (fx) {
      scene.remove(fx.group);
      fx.dispose();
      fx = null;
    }
    titleEl?.remove();
    titleEl = null;
    skipBtn?.remove();
    skipBtn = null;
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('pointerdown', onPointerDown, true);
    stopRumble();
    markSeen();
  }

  function update(dt) {
    if (!active) return;
    t += dt;
    if (t >= TOTAL) {
      finish();
      return;
    }

    const rise = easeOutCubic(clamp01((t - 0.8) / 6.2));
    const off = -SINK_DEPTH * (1 - rise);
    townScenery.position.y = off;
    islandExpansion.group.position.y = off;

    const amp = shakeAmp(t);
    setRumble(amp * 0.55);

    if (t < SWOOP_END) {
      const u = easeInOut(t / SWOOP_END);
      bezier(swoopFrom, swoopCtrl, orbitPoint(angle0, radius, 30, pos), u, pos);
      look.lerpVectors(lookFrom, lookTo, u);
    } else if (t < ORBIT_END) {
      const u = (t - SWOOP_END) / (ORBIT_END - SWOOP_END);
      orbitPoint(angle0 + 1.15 * u, radius - radius * 0.18 * u, 30 - 14 * easeOutCubic(u), pos);
      look.copy(lookTo);
    } else if (t < RETURN_START) {
      const a = angle0 + 1.15 + (t - ORBIT_END) * 0.05;
      orbitPoint(a, radius * 0.82, 16 - (t - ORBIT_END) * 0.5, pos);
      look.copy(lookTo);
    } else {
      const u = easeInOut(clamp01((t - RETURN_START) / (TOTAL - RETURN_START)));
      orbitPoint(angle0 + 1.25, radius * 0.82, 15, pos);
      const eye = new THREE.Vector3(player.x, player.y + EYE, player.z);
      const eyeLook = eye.clone().addScaledVector(startDir, 6);
      pos.lerp(eye, u);
      look.lerpVectors(lookTo, eyeLook, u);
    }

    if (amp > 0) {
      pos.x += Math.sin(t * 39.7) * amp;
      pos.y += Math.sin(t * 53.1 + 1.7) * amp * 0.55;
      pos.z += Math.sin(t * 43.3 + 0.6) * amp * 0.8;
    }

    camera.position.copy(pos);
    camera.lookAt(look);

    fx.update(t);

    if (!titleShown && t >= TITLE_IN) {
      titleShown = true;
      titleEl.classList.add('tir-show');
    }
    if (titleShown && t >= TITLE_OUT) {
      titleShown = false;
      titleEl.classList.remove('tir-show');
    }
  }

  return { play, update, finish, get active() { return active; } };
}