const duration = 50;
const alternate = (index, count) => (index + 1 + Math.floor(Math.random() * (count - 1))) % count;

const games = {
  bird: {
    title: 'Climb for a bird', instruction: 'Alternate paws up the trunk. At the top, pounce when the marker is in gold.',
    labels: ['Left branch', 'Right branch'], terrain: '🌿', icon: '🐦',
    create: () => ({ step: 0, last: -1, target: 0, cursor: -1, clock: 0, progress: 0 }),
    move(state, slot) {
      if (slot === state.last || state.step === 5) return 'Try the other paw.';
      state.last = slot;
      state.target = 1 - slot;
      state.progress = ++state.step / 5;
      if (state.step === 5) state.clock = 0;
      return state.step === 5 ? 'You reached the bird! Watch the gold ring.' : 'Up you go!';
    },
    action(state) {
      if (state.step < 5) return 'Climb five steps first.';
      if (state.wave < 0.27 || state.wave > 0.75) return 'Wait for the marker to reach gold.';
      state.step = 0;
      state.last = -1;
      state.progress = 0;
      return true;
    },
    tick(state, dt) {
      if (state.step === 5 && state.clock > 7) {
        state.step = 3;
        state.progress = 0.6;
        state.reply = 'It flew away. Another bird is landing above you!';
      }
    },
  },
  mouse: {
    title: 'Mouse in the bushes', instruction: 'Follow the rustling bush. Crouch or wait for quiet paws, then pounce.',
    labels: ['Left bush', 'Middle bush', 'Right bush'], terrain: '🌿', icon: '🐁',
    create: () => ({ target: 0, cursor: 1, quiet: 1, clock: 0 }),
    move(state, slot) {
      if (slot === state.cursor) return;
      if (state.quiet < 0.3 && !state.crouch) {
        state.target = alternate(state.target, 3);
        state.clock = 0;
        state.reply = 'Rustle! Quick paws sent the mouse to another bush.';
      }
      state.cursor = slot;
      state.quiet = state.crouch ? 1 : 0;
    },
    action(state) {
      if (state.cursor !== state.target) return 'Look for the rustling leaves.';
      if (state.quiet < 0.45 && !state.crouch) return 'Give it a moment, or crouch for quiet paws.';
      state.target = alternate(state.target, 3);
      state.clock = 0;
      return true;
    },
    tick(state, dt) {
      state.quiet = Math.min(1, state.quiet + dt);
      state.progress = state.quiet;
      if (state.clock > 6) {
        state.target = alternate(state.target, 3);
        state.clock = 0;
        state.reply = 'Rustle! The mouse moved.';
      }
    },
  },
  fish: {
    title: 'Fishing at the pond', instruction: 'Wait for a fish to swim into the gold zone, then tap the paw to swipe.',
    labels: [], icon: '🐟', timed: true,
    create: () => ({ clock: 0, lastCatch: -1 }),
    action(state) {
      const lap = Math.floor(state.clock / 2.6);
      if (state.wave < 0.27 || state.wave > 0.75 || state.lastCatch === lap) return 'Watch for the next fish in the gold zone.';
      state.lastCatch = lap;
      return true;
    },
  },
};

export function startPreyGame(playerState, { id, parent, readStick, onExit }) {
  const game = games[id];
  if (playerState.preyGame || !game) return Promise.resolve({ caught: 0 });
  const state = game.create();
  playerState.preyGame = state;
  const abort = new AbortController();
  const root = document.createElement('div');
  root.className = 'game-menu clan-game';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', game.title);
  root.innerHTML = `<section><header><h2>${game.title}</h2><button class="hunt-quit" type="button">Quit</button></header>
    <p class="hunt-instruction">${game.instruction}</p>
    <p class="hunt-score"><span>50 seconds</span><strong>Catch: 0</strong></p>
    <div class="hunt-board" data-game="${id}"></div>
    <div class="hunt-meter" aria-hidden="true"><i></i></div>
    <p class="hunt-reply" aria-live="polite">Ready when you are!</p>
    <div class="hunt-controls"><button class="hunt-crouch" type="button" aria-pressed="false">Crouch</button>
    <button class="hunt-paw" type="button">P · ${id === 'fish' ? 'Swipe' : 'Pounce'}</button></div></section>`;
  const board = root.querySelector('.hunt-board');
  const meter = root.querySelector('.hunt-meter');
  const marker = meter.firstElementChild;
  const [timeLabel, catchLabel] = root.querySelector('.hunt-score').children;
  const reply = root.querySelector('.hunt-reply');
  const paw = root.querySelector('.hunt-paw');
  const crouch = root.querySelector('.hunt-crouch');
  const quit = root.querySelector('.hunt-quit');
  const slots = game.labels.map((label, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = `<span aria-hidden="true">${game.terrain}</span>${label}`;
    button.addEventListener('click', () => move(index));
    board.append(button);
    return button;
  });
  const icon = document.createElement('span');
  icon.className = 'hunt-prey';
  icon.textContent = game.icon;
  icon.setAttribute('aria-hidden', 'true');
  board.append(icon);
  crouch.hidden = id !== 'mouse';
  parent.append(root);
  paw.focus();
  const started = performance.now();
  let last = started;
  let animation;
  let caught = 0;
  let stickSlot = -1;
  state.paw = act;

  function move(slot) {
    const response = game.move?.(state, slot);
    if (response) state.reply = response;
  }

  function act() {
    const response = game.action(state);
    if (response === true) {
      caught++;
      state.reply = 'Nice catch!';
    } else if (response) state.reply = response;
  }

  function setCrouch(value) {
    state.crouch = value;
    crouch.setAttribute('aria-pressed', String(value));
  }

  return new Promise(resolve => {
    function finish() {
      cancelAnimationFrame(animation);
      abort.abort();
      root.remove();
      playerState.preyGame = null;
      onExit?.({ caught });
      resolve({ caught });
    }

    function frame(now) {
      const left = duration - (now - started) / 1000;
      if (left <= 0) { finish(); return; }
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      state.clock += dt;
      state.wave = (state.clock % 2.6) / 2.6;
      game.tick?.(state, dt);
      if (slots.length && readStick && document.body.classList.contains('touch-play')) {
        const { strafe, forward } = readStick();
        const strength = Math.hypot(strafe, forward);
        if (strength < 0.15) stickSlot = -1;
        else {
          const slot = strafe < -0.25 ? 0 : strafe > 0.25 ? slots.length - 1 : Math.floor(slots.length / 2);
          if (slot !== stickSlot) {
            const manualCrouch = state.crouch;
            state.crouch = manualCrouch || strength < 0.65;
            move(slot);
            state.crouch = manualCrouch;
            stickSlot = slot;
          }
        }
      }
      const timed = game.timed || state.step === 5;
      meter.classList.toggle('timed', !!timed);
      marker.style.left = `${(timed ? state.wave : state.progress ?? 0) * 100}%`;
      if (timed && !slots.length) icon.style.left = `${10 + state.wave * 80}%`;
      else if (slots.length) icon.style.left = `${(state.target + 0.5) * 100 / slots.length}%`;
      slots.forEach((slot, index) => {
        slot.classList.toggle('rustle', state.target === index);
        slot.classList.toggle('selected', state.cursor === index);
      });
      const seconds = `${Math.ceil(left)} seconds`;
      const score = `Catch: ${caught}`;
      if (timeLabel.textContent !== seconds) timeLabel.textContent = seconds;
      if (catchLabel.textContent !== score) catchLabel.textContent = score;
      if (state.reply && reply.textContent !== state.reply) reply.textContent = state.reply;
      animation = requestAnimationFrame(frame);
    }

    const listener = { capture: true, signal: abort.signal };
    window.addEventListener('keydown', event => {
      if (event.code === 'Tab') return;
      event.stopImmediatePropagation();
      event.preventDefault();
      if (event.repeat) return;
      if (event.code === 'Escape') finish();
      else if (['Space', 'KeyP', 'Enter'].includes(event.code)) act();
      else if (['ShiftLeft', 'ShiftRight', 'KeyC'].includes(event.code)) setCrouch(true);
      else if (slots.length && ['ArrowLeft', 'KeyA', 'ArrowUp', 'KeyW'].includes(event.code)) {
        move(state.cursor >= 0 ? Math.max(0, state.cursor - 1) : 0);
      } else if (slots.length && ['ArrowRight', 'KeyD', 'ArrowDown', 'KeyS'].includes(event.code)) {
        move(state.cursor >= 0 ? Math.min(slots.length - 1, state.cursor + 1) : slots.length - 1);
      }
    }, listener);
    window.addEventListener('keyup', event => {
      if (['ShiftLeft', 'ShiftRight', 'KeyC'].includes(event.code)) setCrouch(false);
    }, listener);
    quit.addEventListener('click', finish);
    paw.addEventListener('click', act);
    crouch.addEventListener('click', () => setCrouch(!state.crouch));
    board.addEventListener('click', event => { if (!event.target.closest('button')) act(); });
    animation = requestAnimationFrame(frame);
  });
}
