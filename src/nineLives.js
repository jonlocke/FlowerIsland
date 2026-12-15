// [WORK-159] src/nineLives.js — nine-lives counter, HP bar with regen,
// StarClan rest cutscene hook and the gentle restore when all nine lives
// are gone (never a "Game Over"). Own DOM + CSS, localStorage persistence.
// No singletons: createNineLives({announce}) returns an api.
import { createStarClanCutscene } from './cutscenes/starclanLife.js';
import { SAVE_KEYS } from './saveGame.js';
import './nineLives.css';

const LIVES = 9;
const MAX_HP = 100;
const REGEN_DELAY = 5;   // seconds out of danger before HP slowly returns
const REGEN_RATE = 4;    // HP per second while resting
const DANGER_TIME = 6;   // seconds after a hit before "in danger" ends

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

export function createNineLives(opts = {}) {
  const announce = typeof opts.announce === 'function' ? opts.announce : () => {};

  // ---- persistent state -------------------------------------------------
  let lives = LIVES;
  let hp = MAX_HP;
  let inStarClan = false;
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEYS.nineLives) || 'null');
    if (raw && typeof raw === 'object') {
      if (Number.isFinite(raw.lives)) lives = Math.min(LIVES, Math.max(0, Math.round(raw.lives)));
      if (Number.isFinite(raw.hp)) hp = Math.min(MAX_HP, Math.max(0, raw.hp));
      inStarClan = raw.inStarClan === true;
    }
  } catch { /* corrupted or missing save: start fresh */ }

  function persist() {
    try { localStorage.setItem(SAVE_KEYS.nineLives, JSON.stringify({ lives, hp, inStarClan })); }
    catch { /* optional storage */ }
  }

  // ---- HUD (built from JS, styled by nineLives.css) ----------------------
  const hud = el('div');
  hud.id = 'nine-lives-hud';
  const heartsRow = el('div', 'nl-hearts');
  const heartNodes = [];
  for (let i = 0; i < LIVES; i += 1) {
    const heart = el('span', 'nl-heart', '♥');
    heartNodes.push(heart);
    heartsRow.appendChild(heart);
  }
  const countLabel = el('div', 'nl-count');
  const hpBar = el('div', 'nl-hpbar');
  const hpFill = el('div', 'nl-hpfill');
  hpBar.appendChild(hpFill);
  hud.appendChild(heartsRow);
  hud.appendChild(countLabel);
  hud.appendChild(hpBar);
  document.body.appendChild(hud);

  function updateHud() {
    for (let i = 0; i < LIVES; i += 1) {
      heartNodes[i].classList.toggle('spent', i >= lives);
    }
    countLabel.textContent = `${lives} of ${LIVES} lives left`;
    const pct = Math.max(0, Math.min(1, hp / MAX_HP));
    hpFill.style.width = `${Math.round(pct * 100)}%`;
    hpFill.classList.toggle('low', pct <= 0.5 && pct > 0.25);
    hpFill.classList.toggle('critical', pct <= 0.25);
  }
  updateHud();

  // ---- damage, regen, life loss -------------------------------------------
  let dangerTimer = 0;
  let cutscene = null;

  function beginStarClanRest(player, final) {
    if (cutscene) return;
    inStarClan = true;
    hp = MAX_HP;
    persist();
    cutscene = createStarClanCutscene({
      announce,
      onDone: () => {
        cutscene = null;
        if (final) lives = LIVES; // all nine gone: gentle restore, never Game Over
        hp = MAX_HP;
        inStarClan = false;
        persist();
        updateHud();
        announce('Nine lives renewed. StarClan sends you back to your clan!');
      },
    });
    cutscene.play(player);
  }

  function loseOneLife(player, opts = {}) {
    if (opts.cinematic || inStarClan) return false;
    lives = Math.max(0, lives - 1);
    hp = MAX_HP;
    persist();
    updateHud();
    announce(`You lost a life! ${lives} ${lives === 1 ? 'life' : 'lives'} left — StarClan watches over you.`);
    if (lives <= 0) beginStarClanRest(player, true);
    return true;
  }

  // Returns true when this hit emptied the HP bar (a life was lost).
  function damage(amount = 10, opts = {}) {
    if (inStarClan || opts.cinematic || cutscene) return false;
    hp = Math.max(0, hp - Math.max(1, Math.round(amount)));
    dangerTimer = DANGER_TIME;
    persist();
    updateHud();
    if (hp <= 0) return loseOneLife(opts.player, opts);
    return false;
  }

  function update(dt) {
    if (cutscene) return;
    if (hp < MAX_HP) {
      dangerTimer = Math.max(0, dangerTimer - dt);
      if (dangerTimer <= 0) {
        hp = Math.min(MAX_HP, hp + REGEN_RATE * dt);
        updateHud();
      }
    }
  }

  persist();

  return {
    hud,
    damage,
    update,
    loseOneLife,
    get lives() { return lives; },
    get hp() { return hp; },
    get maxHp() { return MAX_HP; },
    get inStarClan() { return inStarClan; },
    get cutscene() { return cutscene != null; },
    // debug / test helpers
    setLives(n) { lives = Math.min(LIVES, Math.max(0, Math.round(n))); persist(); updateHud(); },
    setHp(n) { hp = Math.min(MAX_HP, Math.max(0, Math.round(n))); persist(); updateHud(); },
    reset() { lives = LIVES; hp = MAX_HP; inStarClan = false; persist(); updateHud(); },
  };
}