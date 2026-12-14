import { createClanCat } from './cat.js';
import { befriend } from './clan.js';
import { expansionSurfaceHeight as ground } from './islandExpansion.js';

export const STRANGER_CHANCE = 0.3;
const STRANGER = {
  name: 'Thimblefern', fur: 0x9491aa, belly: 0xe6dce9, stripe: 0x4a435f, eye: 0xe6b965,
};
const PAW_PAUSE = 450;
const DEPARTURE_SECONDS = 1.5;

export function createClanStranger(group) {
  let actor;
  let encounter;

  return {
    update(meeting, border, atBorder, player, dt) {
      if (!meeting || (!atBorder && !meeting.departing) || meeting.done) {
        if (actor) actor.visible = false;
        encounter = null;
        return;
      }
      if (!actor) {
        actor = createClanCat(STRANGER).group;
        actor.traverse(part => { part.raycast = () => {}; part.castShadow = false; });
        group.add(actor);
      }
      if (encounter !== meeting) {
        encounter = meeting;
        actor.position.set(border.x + 0.9, border.y, border.z - 1.5);
      }
      actor.visible = true;
      const { parts } = actor.userData;
      if (meeting.departing) {
        meeting.departed += dt;
        if (meeting.departed >= DEPARTURE_SECONDS) {
          meeting.done = true;
          actor.visible = false;
          return;
        }
        const speed = meeting.chased ? 3.2 : 1.6;
        actor.position.z -= speed * dt;
        actor.rotation.y = Math.PI;
      } else {
        actor.rotation.y = Math.atan2(player.x - actor.position.x, player.z - actor.position.z);
      }
      const swing = meeting.departing ? Math.sin(meeting.departed * 18) * 0.5 : 0;
      parts.legFL.rotation.x = parts.legBR.rotation.x = swing;
      parts.legFR.rotation.x = parts.legBL.rotation.x = -swing;
      const hop = Math.max(0, 1 - (performance.now() - (meeting.lastPaw ?? -Infinity)) / PAW_PAUSE);
      actor.position.y = ground(actor.position.x, actor.position.z) + Math.sin(hop * Math.PI) * 0.16;
    },
  };
}

export function openClanStranger(clan, onExit) {
  const { meeting, cats } = clan.forestTrip;
  const root = document.createElement('div');
  root.className = 'game-menu clan-game';
  root.style.alignItems = 'end';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'stranger-title');
  root.innerHTML = `<section>
    <h2 id="stranger-title">Thimblefern of Pebblebank Clan</h2>
    <p class="hunt-reply" aria-live="polite">Hi! I'm Thimblefern. I followed a butterfly too far and got a burr stuck in my paw.</p>
    <div class="hunt-controls">
      <button type="button" data-care>Take care of it</button>
      <button type="button" data-chase>Chase it off</button>
      <button type="button" class="hunt-paw" hidden>P · Pounce</button>
      <button type="button" class="hunt-quit" hidden>Continue patrol</button>
    </div>
  </section>`;
  const reply = root.querySelector('.hunt-reply');
  const care = root.querySelector('[data-care]');
  const chase = root.querySelector('[data-chase]');
  const pawButton = root.querySelector('.hunt-paw');
  const next = root.querySelector('.hunt-quit');
  let paws = 0;
  let timer;

  function finish(chased) {
    meeting.chased = chased;
    meeting.departing = true;
    meeting.departed = 0;
    if (!chased) {
      for (const { name } of cats) befriend(clan.cats[name], 8);
    }
    care.hidden = chase.hidden = pawButton.hidden = true;
    reply.textContent = chased
      ? 'Thimblefern dashed home. Everyone is okay!'
      : 'My paw feels better! Thank you, Firestar. Your patrol is glad you helped.';
    next.hidden = false;
    next.focus();
  }

  function paw() {
    if (pawButton.hidden || pawButton.getAttribute('aria-disabled') === 'true') return;
    meeting.lastPaw = performance.now();
    paws++;
    if (paws === 3) {
      finish(true);
      return;
    }
    reply.textContent = paws === 1 ? 'Thimblefern hops back. Ready again in a moment!' : 'One more paw and Thimblefern will head home!';
    pawButton.setAttribute('aria-disabled', 'true');
    pawButton.textContent = 'Wait for it…';
    timer = setTimeout(() => {
      pawButton.removeAttribute('aria-disabled');
      pawButton.textContent = 'P · Swipe';
    }, PAW_PAUSE);
  }

  care.addEventListener('click', () => finish(false));
  chase.addEventListener('click', () => {
    care.hidden = chase.hidden = true;
    reply.textContent = 'Tap the paw when it lights up. Three playful moves will send Thimblefern home.';
    pawButton.hidden = false;
    pawButton.focus();
  });
  pawButton.addEventListener('click', paw);
  next.addEventListener('click', close);
  root.addEventListener('keydown', event => {
    if (event.code === 'KeyP' && !event.repeat) {
      event.preventDefault();
      paw();
    }
    if (event.code !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    if (!meeting.departing) {
      meeting.departing = true;
      meeting.departed = 0;
    }
    close();
  });

  function close() {
    clearTimeout(timer);
    root.remove();
    clan.preyGame = null;
    onExit();
  }

  clan.preyGame = { paw };
  document.body.append(root);
  care.focus();
}
