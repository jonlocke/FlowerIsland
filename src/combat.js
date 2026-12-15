// [WORK-159] src/combat.js — combat mechanics for the ShadowClan invasion:
// swipe/pounce hit resolution, enemy HP, knockback + star bursts, telegraphed
// wind-ups, flee-on-defeat, a dodge with i-frames, and text-only clanmate
// encouragement after a few quiet seconds. The invasion orchestrator owns the
// fight phases; combat owns the hits. No singletons: createCombat({...}).
import * as T from 'three';
import { createPlayerCat } from './cat.js';
import './combat.css';

const ENEMY_HP = 3;
const ENEMY_DAMAGE = 6;      // gentle: a full HP bar takes many hits to empty
const CHASE_SPEED = 2.3;
const FLEE_SPEED = 5.5;
const AGGRO_RANGE = 14;      // beyond this the player has run off: patrol returns to its post
const WINDUP_TIME = 0.7;     // telegraphed crouch before a swipe
const ATTACK_TIME = 0.28;
const ATTACK_REACH = 2.0;
const ATTACK_COOLDOWN = 2.0;
const STUN_TIME = 0.48;
const FLEE_TIME = 1.05;
const DODGE_TIME = 0.3;
const DODGE_SPEED = 6.2;
const DODGE_CD = 1.05;
const IFRAMES = 0.42;
const MERCY_IFRAMES = 0.9;   // grace after losing a life
const POUNCE_HIT_CD = 0.45;
const ENCOURAGE_DELAY = 7;   // seconds of combat inactivity before a cheer
const ENCOURAGE_SHOW = 3.6;
const BURST_POOL = 48;

// ShadowClan patrol: dark furs, amber eyes, a purple shoulder badge so young
// players can tell them apart from the clan cats at a glance.
const PATROL_FURS = [
  { fur: 0x3a3a44, belly: 0x55555f, eye: 0xf0a832 },
  { fur: 0x2e2a33, belly: 0x4a4550, eye: 0xe8c84a },
  { fur: 0x44404a, belly: 0x5d5862, eye: 0xf0a832 },
  { fur: 0x33303a, belly: 0x504c58, eye: 0xd9a03c },
];
const BADGE_COLOR = 0x8e44ad;
const BADGE_FLASH = 0xf5eef8;

export function createCombat(opts = {}) {
  const ground = typeof opts.ground === 'function' ? opts.ground : () => null;
  const particlesFactor = opts.quality?.particles ?? 1;
  const nineLives = opts.nineLives ?? null;
  const cheerLines = opts.cheerLines ?? [];

  const group = new T.Group();
  group.name = 'shadowclan-combat';

  // ---- star burst particles (pooled quads, quality-scaled) ----------------
  const burstGeo = new T.PlaneGeometry(0.11, 0.11);
  const burstMats = [0xfff3b0, 0xffd24f, 0xffffff].map((color) =>
    new T.MeshBasicMaterial({ color, transparent: true, opacity: 1, side: T.DoubleSide, depthWrite: false }));
  const pool = [];
  for (let i = 0; i < BURST_POOL; i += 1) {
    const mesh = new T.Mesh(burstGeo, burstMats[i % burstMats.length].clone());
    mesh.visible = false;
    group.add(mesh);
    pool.push({ mesh, vel: new T.Vector3(), life: 0 });
  }

  function starBurst(pos, count = 8) {
    const n = Math.max(2, Math.round(count * particlesFactor));
    let spawned = 0;
    for (const p of pool) {
      if (spawned >= n) break;
      if (p.life > 0) continue;
      p.life = 0.55;
      p.mesh.visible = true;
      p.mesh.position.copy(pos);
      p.mesh.position.y += 0.45;
      const a = Math.random() * Math.PI * 2;
      const r = 1.2 + Math.random() * 1.6;
      p.vel.set(Math.cos(a) * r, 2.2 + Math.random() * 2.2, Math.sin(a) * r);
      p.mesh.material.opacity = 1;
      spawned += 1;
    }
  }

  function updateBursts(dt) {
    for (const p of pool) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.mesh.visible = false; continue; }
      p.vel.y -= 7.5 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.material.opacity = Math.min(1, p.life / 0.3);
      p.mesh.rotation.z += dt * 6;
    }
  }

  // ---- DOM: hit flash, encouragement bubble, touch dodge button -----------
  const hitFlash = document.createElement('div');
  hitFlash.id = 'sc-hitflash';
  document.body.appendChild(hitFlash);
  let flashTimer = 0;

  const cheerEl = document.createElement('div');
  cheerEl.id = 'clan-cheer';
  document.body.appendChild(cheerEl);

  const dodgeBtn = document.createElement('button');
  dodgeBtn.id = 'sc-dodge-btn';
  dodgeBtn.type = 'button';
  dodgeBtn.textContent = 'Dodge';
  dodgeBtn.hidden = true;
  dodgeBtn.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    event.stopPropagation();
    dodge();
  });
  document.body.appendChild(dodgeBtn);

  // ---- enemies -------------------------------------------------------------
  const enemies = [];
  let currentPlayer = null;
  let enabled = false;
  let iframes = 0;
  let pounceHitCd = 0;
  let dodgeT = 0;
  let dodgeCd = 0;
  let dodgeDirX = 0;
  let dodgeDirZ = 0;
  let combatIdle = 0;
  let cheerTimer = 0;
  let cheerIndex = 0;

  function spawnEnemy({ spawn, delay = 0, paletteIndex = 0 }) {
    const palette = PATROL_FURS[paletteIndex % PATROL_FURS.length];
    const cat = createPlayerCat(palette);
    cat.group.name = 'shadowclan-patrol';
    cat.group.visible = false;
    const badge = new T.Mesh(
      new T.BoxGeometry(0.17, 0.11, 0.17),
      new T.MeshBasicMaterial({ color: BADGE_COLOR }));
    badge.position.y = 1.08; // hovers just above the ears: a patrol marker
    cat.group.add(badge);
    group.add(cat.group);
    const enemy = {
      cat,
      badge,
      spawn: new T.Vector3(spawn[0], ground(spawn[0], spawn[1]) ?? 3, spawn[1]),
      hp: ENEMY_HP,
      state: 'wait',
      t: 0,
      delay,
      atkCd: 0,
      swipeT: 0,
      hitDone: false,
    };
    enemies.push(enemy);
    return enemy;
  }

  function moveEnemy(enemy, target, dt, speed) {
    const g = enemy.cat.group;
    const old = g.position;
    const dist = Math.hypot(target.x - old.x, target.z - old.z);
    const step = Math.min(dist, dt * speed);
    const dx = target.x - old.x;
    const dz = target.z - old.z;
    const yaw = dist > 0.05 ? Math.atan2(dx, dz) : g.rotation.y;
    const x = dist > 0.05 ? old.x + dx / dist * step : old.x;
    const z = dist > 0.05 ? old.z + dz / dist * step : old.z;
    enemy.cat.update(dt, {
      x, z, feetY: ground(x, z) ?? old.y, yaw, speed: step > 0.001 ? speed : 0, onGround: true,
      swipe: enemy.swipeT > 0 ? 1 - enemy.swipeT / ATTACK_TIME : 0,
    });
  }

  function updateEnemy(enemy, dt, player) {
    const g = enemy.cat.group;
    if (enemy.state === 'wait') {
      enemy.delay -= dt;
      if (enemy.delay <= 0) {
        enemy.state = 'chase';
        g.position.copy(enemy.spawn);
        g.visible = true;
        enemy.badge.visible = true;
      }
      return;
    }
    if (enemy.state === 'gone') return;
    if (enemy.state === 'flee') {
      enemy.t -= dt;
      moveEnemy(enemy, enemy.spawn, dt, FLEE_SPEED);
      if (enemy.t <= 0) { enemy.state = 'gone'; g.visible = false; }
      return;
    }
    if (enemy.state === 'stun') {
      enemy.t -= dt;
      if (enemy.t <= 0) enemy.state = 'chase';
      return;
    }
    enemy.atkCd = Math.max(0, enemy.atkCd - dt);
    const gap = Math.hypot(player.x - g.position.x, player.z - g.position.z);
    if (enemy.state === 'windup') {
      enemy.t -= dt;
      // telegraph: a crouched, wobbling pose and a flashing badge
      g.scale.y = 0.86 + 0.05 * Math.sin(enemy.t * 18);
      enemy.badge.material.color.setHex(enemy.t % 0.24 < 0.12 ? BADGE_FLASH : BADGE_COLOR);
      moveEnemy(enemy, player, dt, 0.4);
      if (enemy.t <= 0) {
        enemy.state = 'attack';
        enemy.t = ATTACK_TIME;
        enemy.hitDone = false;
        g.scale.y = 1;
        enemy.badge.visible = false;
      }
      return;
    }
    if (enemy.state === 'attack') {
      enemy.t -= dt;
      enemy.swipeT = Math.max(0, enemy.t);
      moveEnemy(enemy, player, dt, 0.2);
      if (!enemy.hitDone && enemy.t <= ATTACK_TIME * 0.5) {
        enemy.hitDone = true;
        const gapNow = Math.hypot(player.x - g.position.x, player.z - g.position.z);
        if (gapNow < ATTACK_REACH && Math.abs(player.y - g.position.y) < 1.4) hitPlayer(ENEMY_DAMAGE);
      }
      if (enemy.t <= 0) {
        enemy.state = 'chase';
        enemy.atkCd = ATTACK_COOLDOWN;
        enemy.swipeT = 0;
        enemy.badge.visible = true;
      }
      return;
    }
    // chase
    if (gap > AGGRO_RANGE) {
      // the player ran off: drift back to the patrol post and wait there
      moveEnemy(enemy, enemy.spawn, dt, CHASE_SPEED);
      if (Math.hypot(enemy.spawn.x - g.position.x, enemy.spawn.z - g.position.z) < 1.0) {
        enemy.state = 'wait';
        enemy.delay = 1.5;
      }
      return;
    }
    if (gap < 1.45 && enemy.atkCd <= 0) {
      enemy.state = 'windup';
      enemy.t = WINDUP_TIME;
      return;
    }
    moveEnemy(enemy, player, dt, CHASE_SPEED);
  }

  // ---- damage to the player -------------------------------------------------
  function flashHit() {
    hitFlash.classList.add('show');
    flashTimer = 0.25;
  }

  function hitPlayer(amount) {
    if (iframes > 0 || !nineLives) return false;
    noteCombatInput();
    const lost = nineLives.damage(amount, { player: currentPlayer });
    flashHit();
    iframes = lost ? MERCY_IFRAMES : 0.35;
    return lost;
  }

  // ---- player attacks -------------------------------------------------------
  function hitEnemy(enemy, amount, sourcePos) {
    if (enemy.hp <= 0 || enemy.state === 'flee' || enemy.state === 'gone') return false;
    enemy.hp -= amount;
    starBurst(enemy.cat.group.position, 8);
    // knockback away from whoever struck
    const g = enemy.cat.group;
    const dx = g.position.x - sourcePos.x;
    const dz = g.position.z - sourcePos.z;
    const d = Math.hypot(dx, dz) || 1;
    const kx = g.position.x + dx / d * 0.45;
    const kz = g.position.z + dz / d * 0.45;
    g.position.set(kx, ground(kx, kz) ?? g.position.y, kz);
    if (enemy.hp <= 0) {
      enemy.state = 'flee';
      enemy.t = FLEE_TIME;
      enemy.badge.visible = false;
      g.scale.y = 1;
    } else {
      enemy.state = 'stun';
      enemy.t = STUN_TIME;
      enemy.badge.material.color.setHex(BADGE_COLOR);
    }
    return true;
  }

  // Same reach and yaw-cone rules as the island defense strikes.
  function strike(player, yaw, pounce) {
    const reach = pounce ? 1.9 : 2.25;
    let nearest = null;
    let gap = reach;
    for (const enemy of enemies) {
      const p = enemy.cat.group.position;
      if (!enemy.cat.group.visible || enemy.hp <= 0 || enemy.state === 'flee' ||
          enemy.state === 'gone' || Math.abs(player.y - p.y) > 1.4) continue;
      const dx = p.x - player.x;
      const dz = p.z - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist > gap || (!pounce && dist > 0.65 && dx * Math.sin(yaw) + dz * Math.cos(yaw) < dist * 0.24)) continue;
      nearest = enemy;
      gap = dist;
    }
    if (!nearest) return false;
    noteCombatInput();
    return hitEnemy(nearest, pounce ? 2 : 1, player);
  }

  function pounceStrike(player, yaw) {
    if (pounceHitCd > 0) return false;
    if (strike(player, yaw, true)) {
      pounceHitCd = POUNCE_HIT_CD;
      return true;
    }
    return false;
  }

  // Clanmate fighters: strike the nearest patrol cat within reach of a
  // position. No yaw cone — allies fight whatever is closest to them.
  function allyStrike(sourcePos, reach = 2.0, damage = 1) {
    if (!enabled) return false;
    let nearest = null;
    let gap = reach;
    for (const enemy of enemies) {
      const p = enemy.cat.group.position;
      if (!enemy.cat.group.visible || enemy.hp <= 0 || enemy.state === 'flee' ||
          enemy.state === 'gone' || Math.abs(sourcePos.y - p.y) > 1.6) continue;
      const dist = Math.hypot(p.x - sourcePos.x, p.z - sourcePos.z);
      if (dist > gap) continue;
      nearest = enemy;
      gap = dist;
    }
    if (!nearest) return false;
    return hitEnemy(nearest, damage, sourcePos);
  }

  // ---- dodge -----------------------------------------------------------------
  function dodge() {
    if (!enabled || dodgeCd > 0 || dodgeT > 0) return false;
    dodgeT = DODGE_TIME;
    dodgeCd = DODGE_CD;
    iframes = Math.max(iframes, IFRAMES);
    // right-strafe direction, matching the game's movement convention
    const yaw = typeof opts.getYaw === 'function' ? opts.getYaw() : 0;
    dodgeDirX = -Math.cos(yaw);
    dodgeDirZ = Math.sin(yaw);
    starBurst(currentPlayer ?? { x: 0, y: 0, z: 0 }, 4);
    noteCombatInput();
    return true;
  }

  // double-tap Shift to dodge (desktop); Shift also runs, so this only fires
  // on a fresh keydown, never on auto-repeat
  let lastShiftTap = 0;
  function onKeydown(event) {
    if (!enabled || event.repeat) return;
    if (event.code !== 'ShiftLeft' && event.code !== 'ShiftRight') return;
    const now = performance.now();
    if (now - lastShiftTap < 300) dodge();
    lastShiftTap = now;
  }
  window.addEventListener('keydown', onKeydown);

  // ---- encouragement (text only, never speechSynthesis) ----------------------
  function noteCombatInput() {
    combatIdle = 0;
    cheerEl.classList.remove('show');
  }

  function updateEncouragement(dt, active) {
    if (flashTimer > 0) {
      flashTimer -= dt;
      if (flashTimer <= 0) hitFlash.classList.remove('show');
    }
    if (!active || cheerLines.length === 0) { combatIdle = 0; return; }
    combatIdle += dt;
    if (cheerTimer > 0) {
      cheerTimer -= dt;
      if (cheerTimer <= 0) cheerEl.classList.remove('show');
    }
    if (combatIdle >= ENCOURAGE_DELAY && cheerTimer <= 0) {
      combatIdle = 0;
      cheerEl.textContent = cheerLines[cheerIndex % cheerLines.length];
      cheerIndex += 1;
      cheerEl.classList.add('show');
      cheerTimer = ENCOURAGE_SHOW;
    }
  }

  // ---- main update -----------------------------------------------------------
  function update(dt, player) {
    currentPlayer = player;
    updateBursts(dt);
    dodgeBtn.hidden = !(enabled && document.body.classList.contains('touch-in-game'));
    if (!enabled) return;
    if (nineLives && nineLives.cutscene) return; // StarClan rest: everything waits
    if (dodgeT > 0) {
      dodgeT -= dt;
      const step = DODGE_SPEED * dt;
      if (currentPlayer) {
        currentPlayer.x += dodgeDirX * step;
        currentPlayer.z += dodgeDirZ * step;
      }
    }
    dodgeCd = Math.max(0, dodgeCd - dt);
    iframes = Math.max(0, iframes - dt);
    pounceHitCd = Math.max(0, pounceHitCd - dt);
    for (const enemy of enemies) updateEnemy(enemy, dt, player);
    updateEncouragement(dt, threats() > 0);
  }

  function threats() {
    let n = 0;
    for (const enemy of enemies) {
      if (enemy.hp > 0 && enemy.state !== 'gone' && enemy.state !== 'flee') n += 1;
    }
    return n;
  }

  function setEnabled(value) {
    enabled = Boolean(value);
    if (!enabled) {
      combatIdle = 0;
      cheerEl.classList.remove('show');
    }
  }

  function clear() {
    for (const enemy of enemies) {
      group.remove(enemy.cat.group);
      enemy.cat.group.traverse((node) => {
        if (node.isMesh) {
          node.geometry?.dispose();
          if (Array.isArray(node.material)) node.material.forEach((m) => m.dispose());
          else node.material?.dispose();
        }
      });
    }
    enemies.length = 0;
    iframes = 0;
    pounceHitCd = 0;
    dodgeT = 0;
    dodgeCd = 0;
    combatIdle = 0;
    cheerTimer = 0;
    cheerEl.classList.remove('show');
    hitFlash.classList.remove('show');
    setEnabled(false);
  }

  function debug() {
    return {
      enabled,
      threats: threats(),
      iframes: Number(iframes.toFixed(2)),
      enemies: enemies.map((e) => ({ hp: e.hp, state: e.state })),
    };
  }

  return {
    group,
    spawnEnemy,
    strike,
    pounceStrike,
    allyStrike,
    dodge,
    hitPlayer,
    setEnabled,
    clear,
    update,
    debug,
    threats,
    get enemies() { return enemies; },
    get enabled() { return enabled; },
  };
}