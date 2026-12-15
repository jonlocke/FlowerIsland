// [WORK-159] src/shadowclanInvasion.js — the ShadowClan invasion quest:
// Greystripe sends the player to the North Trail, a patrol of dark-furred
// ShadowClan cats attacks with telegraphed swipes, clanmates rally and fight
// alongside, and victory brings cheering clanmates, quest completion and a
// credit reward. Combat mechanics live in combat.js; nine lives in
// nineLives.js. No singletons: createShadowClanInvasion({...}) returns an api.
import * as T from 'three';
import { createCombat } from './combat.js';
import { createClanCat, CLAN_CATS } from './cat.js';
import { SAVE_KEYS } from './saveGame.js';
import './shadowclanInvasion.css';

const QUEST_ID = 'shadowclan-invasion';
const STAGING = { x: 16.5, z: 10.5 };          // where the player is sent
const ENEMY_SPAWNS = [[14.5, 4.5], [16.5, 4.5], [19.5, 5.5], [18.5, 6.5]];
const ALLY_NAMES = ['Brambleclaw', 'Cloudtail', 'Greystripe'];
const ALLY_SPOTS = [[15.0, 11.0], [18.0, 11.0], [16.5, 11.8]];
const ALLY_SPEED = 1.7;
const ALLY_REACH = 1.8;
const ALLY_CD = 2.4;
const REWARD = 180;
const VICTORY_TIME = 5.5;

const CHEER_LINES = [
  'Brambleclaw calls out: "You have got this, young one!"',
  'Cloudtail purrs: "Swift as snow, steady as stone!"',
  'Greystripe mews: "Remember your training — pounce and dodge!"',
  'A clanmate cheers: "The whole island is proud of you!"',
  'StarClan watches over you — keep going!',
];

export function createShadowClanInvasion(opts = {}) {
  const ground = typeof opts.ground === 'function' ? opts.ground : () => null;
  const announce = typeof opts.announce === 'function' ? opts.announce : () => {};
  const questLog = opts.questLog ?? null;
  const reward = typeof opts.reward === 'function' ? opts.reward : () => {};
  const getVelocity = typeof opts.getVelocity === 'function' ? opts.getVelocity : () => null;
  const teleportTo = typeof opts.teleport === 'function' ? opts.teleport : null;
  const nineLives = opts.nineLives ?? null;

  const group = new T.Group();
  group.name = 'shadowclan-invasion';

  const combat = createCombat({
    ground,
    quality: opts.quality,
    nineLives,
    cheerLines: CHEER_LINES,
    getYaw: opts.getYaw,
  });
  group.add(combat.group);

  // objective banner shown while the fight is on
  const banner = document.createElement('div');
  banner.id = 'sc-trail-banner';
  banner.textContent = 'ShadowClan patrol — defend the North Trail!';
  banner.hidden = true;
  document.body.appendChild(banner);

  const allies = [];
  let phase = 'idle';
  let victoryT = 0;
  let rewardClaimed = false;
  try { rewardClaimed = localStorage.getItem(SAVE_KEYS.invasionVictory) === '1'; }
  catch { rewardClaimed = false; }

  function spawnAllies() {
    for (let i = 0; i < ALLY_NAMES.length; i += 1) {
      const coat = CLAN_CATS.find((c) => c.name === ALLY_NAMES[i]) ?? CLAN_CATS[i % CLAN_CATS.length];
      const cat = createClanCat(coat);
      const [x, z] = ALLY_SPOTS[i % ALLY_SPOTS.length];
      const y = ground(x, z) ?? 3;
      cat.group.position.set(x, y, z);
      cat.group.visible = true;
      group.add(cat.group);
      allies.push({ cat, cd: 1.2 + i * 0.5, baseY: y });
    }
  }

  function removeAllies() {
    for (const ally of allies) {
      group.remove(ally.cat.group);
      ally.cat.group.traverse((node) => {
        if (node.isMesh) {
          node.geometry?.dispose();
          if (Array.isArray(node.material)) node.material.forEach((m) => m.dispose());
          else node.material?.dispose();
        }
      });
    }
    allies.length = 0;
  }

  function nearestEnemy(pos) {
    let best = null;
    let gap = Infinity;
    for (const enemy of combat.enemies) {
      if (!enemy.cat.group.visible || enemy.hp <= 0 ||
          enemy.state === 'flee' || enemy.state === 'gone') continue;
      const d = Math.hypot(enemy.cat.group.position.x - pos.x, enemy.cat.group.position.z - pos.z);
      if (d < gap) { best = enemy; gap = d; }
    }
    return best ? { enemy: best, dist: gap } : null;
  }

  // Allies advance on the nearest patrol cat, face it and swipe on a cooldown.
  // Clan cats have no walk animation, so they glide slowly and rely on the
  // tail/head idle animation from cat.update.
  function allyCombat(dt) {
    for (const ally of allies) {
      const g = ally.cat.group;
      const target = nearestEnemy(g.position);
      if (target) {
        const ep = target.enemy.cat.group.position;
        const dx = ep.x - g.position.x;
        const dz = ep.z - g.position.z;
        g.rotation.y = Math.atan2(dx, dz);
        ally.cd = Math.max(0, ally.cd - dt);
        if (target.dist > 0.05 && target.dist > ALLY_REACH) {
          const step = Math.min(target.dist - ALLY_REACH * 0.7, dt * ALLY_SPEED);
          const x = g.position.x + dx / target.dist * step;
          const z = g.position.z + dz / target.dist * step;
          g.position.set(x, ground(x, z) ?? g.position.y, z);
        } else if (ally.cd <= 0 && combat.allyStrike(g.position, ALLY_REACH)) {
          ally.cd = ALLY_CD;
        }
      }
      ally.cat.update(dt, null);
    }
  }

  function cheerAllies(t) {
    for (const ally of allies) {
      ally.cat.group.position.y = ally.baseY + Math.abs(Math.sin(t * 6)) * 0.22;
    }
  }

  function beginVictory() {
    phase = 'victory';
    victoryT = 0;
    banner.hidden = true;
    announce('The ShadowClan patrol is scattered! Flower Island is safe!', 5);
    if (questLog) questLog.complete(QUEST_ID);
    if (!rewardClaimed) {
      rewardClaimed = true;
      try { localStorage.setItem(SAVE_KEYS.invasionVictory, '1'); }
      catch { /* optional storage */ }
      reward(REWARD);
      announce(`The clan awards you ${REWARD} credits for standing strong!`, 5);
    }
  }

  function finishVictory() {
    phase = 'idle';
    combat.setEnabled(false);
    combat.clear();
    removeAllies();
  }

  function stop() {
    phase = 'idle';
    victoryT = 0;
    banner.hidden = true;
    combat.setEnabled(false);
    combat.clear();
    removeAllies();
  }

  function canStart() {
    return phase === 'idle' && (!questLog || questLog.status(QUEST_ID) !== 'complete');
  }

  function start(force = false) {
    if (phase !== 'idle') return false;
    if (!force && !canStart()) return false;
    if (questLog) questLog.discover(QUEST_ID);
    if (teleportTo) {
      teleportTo(STAGING.x, ground(STAGING.x, STAGING.z) ?? 3, STAGING.z);
    } else {
      getVelocity()?.set(0, 0, 0);
    }
    for (let i = 0; i < ENEMY_SPAWNS.length; i += 1) {
      combat.spawnEnemy({ spawn: ENEMY_SPAWNS[i], delay: 0.8 + i * 1.1, paletteIndex: i });
    }
    spawnAllies();
    phase = 'fight';
    combat.setEnabled(true);
    banner.hidden = false;
    announce('ShadowClan is on the North Trail! Swipe to fight, F to pounce, double-tap Shift to dodge.', 6);
    return true;
  }

  // main.js routes swipe/pounce hits through here so they only land mid-fight
  function strike(player, yaw, pounce) {
    if (phase !== 'fight') return false;
    return pounce ? combat.pounceStrike(player, yaw) : combat.strike(player, yaw, false);
  }

  function update(dt, player) {
    if (phase === 'idle') return;
    combat.update(dt, player);
    if (phase === 'victory') {
      victoryT += dt;
      cheerAllies(victoryT);
      if (victoryT >= VICTORY_TIME) finishVictory();
      return;
    }
    if (nineLives?.cutscene) return; // StarClan rest: the fight waits
    allyCombat(dt);
    if (combat.threats() === 0) beginVictory();
  }

  function debug() {
    return { phase, victoryT: Number(victoryT.toFixed(1)), ...combat.debug() };
  }

  return {
    group,
    start,
    stop,
    update,
    strike,
    canStart,
    debug,
    get phase() { return phase; },
    get cutscene() { return nineLives?.cutscene ?? false; },
    get combat() { return combat; },
  };
}