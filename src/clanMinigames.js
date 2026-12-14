import { prey } from './clanHunt.js';
import { chirp } from './audio.js';

const duration = 50;
const alternate = (index, count) => (index + 1 + Math.floor(Math.random() * (count - 1))) % count;

const pondWidth = 480;
const pondHeight = 164;
const swipeDuration = 0.68;
const strikeTime = 0.12;
const strikeX = 236;
const strikeY = 105;
const bankX = 419;

const fishing = {
  title: 'Fishing at the pond',
  instruction: 'When the fish swims into the gold ripples, tap the pond or press Swipe.',
  labels: [],
  create: () => ({ clock: 0, phase: -1.45, x: 110, y: 106, direction: 1, reach: 57, swipe: null }),
  action(state) {
    if (state.swipe && state.clock - state.swipe.start < swipeDuration) return;
    const distance = Math.abs(state.x - strikeX);
    const hit = distance <= state.reach;
    state.swipe = {
      start: state.clock, x: state.x, y: state.y, direction: state.direction,
      hit, near: !hit && distance <= state.reach + 37,
    };
    if (hit) return true;
    return state.swipe.near ? 'Almost! The fish wriggled away.' : 'Wait for the fish to reach the gold ripples.';
  },
  tick(state, dt) {
    const ramp = Math.min(1, state.clock / duration);
    state.reach = 57 - 17 * ramp;
    // Shape the swim curve to dart through the middle and ease into turns.
    state.phase += dt * (1.65 + 0.7 * ramp) * (1 + 0.20 * Math.sin(state.clock * 2.1));
    const swim = Math.sin(state.phase);
    state.x = strikeX + 127 * (1.12 * swim - 0.12 * swim ** 3);
    state.y = 105 + 12 * Math.sin(state.phase * 1.7) + 4 * Math.sin(state.clock * 4.2);
    state.direction = Math.cos(state.phase) >= 0 ? 1 : -1;
  },
};

function drawFish(paint, x, y, direction, angle, tail) {
  paint.save();
  paint.translate(x, y);
  paint.rotate(angle);
  paint.scale(direction, 1);
  paint.fillStyle = '#3c737d';
  paint.beginPath();
  paint.moveTo(-14, 0);
  paint.quadraticCurveTo(-27 + tail, -15, -31 + tail, -10);
  paint.quadraticCurveTo(-26 + tail, 0, -31 + tail, 10);
  paint.quadraticCurveTo(-27 + tail, 15, -14, 0);
  paint.fill();
  paint.fillStyle = '#b7e6d1';
  paint.beginPath();
  paint.ellipse(0, 0, 21, 11, 0, 0, Math.PI * 2);
  paint.fill();
  paint.fillStyle = '#67a99e';
  paint.beginPath();
  paint.ellipse(-5, 3, 9, 3, -0.24, 0, Math.PI * 2);
  paint.fill();
  paint.fillStyle = '#193d47';
  paint.beginPath();
  paint.arc(12, -2.5, 2.4, 0, Math.PI * 2);
  paint.fill();
  paint.restore();
}

function drawFishingPaw(paint, progress) {
  // The shoulder stays offscreen as the foreleg pivots into the pond.
  paint.save();
  paint.translate(333 - 97 * progress, 38 + 67 * progress);
  paint.rotate(0.83 - 0.30 * progress);
  paint.fillStyle = '#dc934f';
  paint.strokeStyle = '#824728';
  paint.lineWidth = 2.5;
  paint.beginPath();
  paint.moveTo(-18, -150);
  paint.lineTo(22, -150);
  paint.quadraticCurveTo(13, -46, 20, -11);
  paint.bezierCurveTo(28, 0, 26, 17, 16, 18);
  paint.quadraticCurveTo(11, 25, 3, 22);
  paint.quadraticCurveTo(-4, 26, -11, 21);
  paint.bezierCurveTo(-25, 23, -30, 8, -23, -7);
  paint.quadraticCurveTo(-15, -52, -18, -150);
  paint.fill();
  paint.stroke();

  paint.fillStyle = '#f7c385';
  paint.beginPath();
  paint.ellipse(-3, 9, 20, 11, 0, 0, Math.PI * 2);
  paint.fill();
  paint.fillStyle = '#ab602e';
  for (const y of [-45, -29]) {
    paint.beginPath();
    paint.moveTo(16, y - 5);
    paint.quadraticCurveTo(5, y - 3, -8, y + 5);
    paint.quadraticCurveTo(5, y + 2, 17, y + 3);
    paint.fill();
  }
  const claws = Math.max(0, (progress - 0.42) / 0.58);
  if (claws > 0) {
    paint.fillStyle = '#fff1d5';
    for (const x of [-14, -3, 8, 18]) {
      paint.beginPath();
      paint.moveTo(x - 3, 17);
      paint.quadraticCurveTo(x + 2, 18, x - 1, 18 + 12 * claws);
      paint.lineTo(x + 5, 17);
      paint.fill();
    }
  }
  paint.restore();
}

function makePond(board) {
  const canvas = document.createElement('canvas');
  canvas.width = pondWidth;
  canvas.height = pondHeight;
  canvas.setAttribute('aria-hidden', 'true');
  board.append(canvas);
  const paint = canvas.getContext('2d', { alpha: false });
  // Bake the shoreline and water colour once. Per frame only the swimmers and surface move.
  const backdrop = document.createElement('canvas');
  backdrop.width = pondWidth;
  backdrop.height = pondHeight;
  const ground = backdrop.getContext('2d');
  const water = ground.createLinearGradient(0, 25, 0, pondHeight);
  water.addColorStop(0, '#429c96');
  water.addColorStop(1, '#194b64');
  ground.fillStyle = water;
  ground.fillRect(0, 0, pondWidth, pondHeight);
  ground.fillStyle = '#94ab6b';
  ground.fillRect(0, 0, pondWidth, 23);
  ground.beginPath();
  ground.moveTo(367, 0);
  ground.bezierCurveTo(394, 50, 355, 108, 400, pondHeight);
  ground.lineTo(pondWidth, pondHeight);
  ground.lineTo(pondWidth, 0);
  ground.fill();
  ground.strokeStyle = '#dbbc80';
  ground.lineWidth = 5;
  ground.beginPath();
  ground.moveTo(0, 23);
  ground.quadraticCurveTo(186, 14, 377, 26);
  ground.bezierCurveTo(391, 59, 359, 117, 400, pondHeight);
  ground.stroke();
  for (const [x, y, size] of [[23, 15, 9], [102, 14, 6], [411, 45, 12], [451, 64, 9], [454, 143, 10], [395, 113, 5]]) {
    ground.fillStyle = '#657f50';
    ground.beginPath();
    ground.ellipse(x, y, size, 3, -0.12, 0, Math.PI * 2);
    ground.fill();
  }

  return state => {
    const { clock, swipe } = state;
    const age = swipe ? clock - swipe.start : Infinity;
    const splashAge = age - strikeTime;
    const flight = Math.min(1, Math.max(0, splashAge / 0.47));
    const airborne = swipe?.hit && age < swipeDuration;
    paint.drawImage(backdrop, 0, 0);

    paint.strokeStyle = Math.abs(state.x - strikeX) <= state.reach && !airborne ? '#ffe9a0' : '#d9ba6c';
    paint.lineWidth = 2;
    for (const scale of [1, 0.78]) {
      paint.beginPath();
      paint.ellipse(strikeX, strikeY, scale * state.reach, scale * 28, 0, 0, Math.PI * 2);
      paint.stroke();
    }

    if (!airborne) {
      const wobble = swipe?.near && splashAge >= 0 && age < swipeDuration
        ? Math.sin(splashAge * 54) * (1 - splashAge / swipeDuration) : 0;
      paint.globalAlpha = 0.84;
      drawFish(paint, state.x, state.y + wobble * 6, state.direction, wobble * 0.36, 4 * Math.sin(clock * 20));
      paint.globalAlpha = 1;
    }

    paint.lineWidth = 1.5;
    for (let i = 0; i < 12; i++) {
      const x = 15 + i % 4 * 88 + 15 * Math.sin(clock * 1.25 + i);
      const y = 45 + Math.floor(i / 4) * 43 + (i % 3) * 6;
      paint.globalAlpha = 0.24 + 0.14 * Math.sin(clock * 2 + i);
      paint.strokeStyle = '#b9f6e6';
      paint.beginPath();
      paint.moveTo(x, y);
      paint.quadraticCurveTo(x + 18, y - 4, x + 41, y);
      paint.stroke();
    }
    paint.globalAlpha = 1;

    if (airborne) {
      const x = swipe.x + (bankX - swipe.x) * flight;
      const y = swipe.y + (108 - swipe.y) * flight - 74 * Math.sin(Math.PI * flight);
      drawFish(paint, x, y, flight === 0 ? swipe.direction : 1, flight * Math.PI * 2, 3 * Math.sin(clock * 22));
    }

    const progress = age < strikeTime ? Math.sin(age / strikeTime * Math.PI / 2)
      : Math.max(0, 1 - splashAge / 0.42) ** 1.7;
    drawFishingPaw(paint, progress);
    if (splashAge >= 0 && splashAge < 0.47) {
      const spread = splashAge / 0.47;
      paint.globalAlpha = 1 - spread;
      paint.strokeStyle = '#d6fff7';
      paint.beginPath();
      paint.ellipse(strikeX, strikeY + 12, 10 + 69 * spread, 4 + 18 * spread, 0, 0, Math.PI * 2);
      paint.stroke();
      paint.fillStyle = '#d6fff7';
      for (let i = 0; i < 9; i++) {
        const x = strikeX + (i - 4) * (4 + spread * 14);
        const y = strikeY + 12 - Math.sin(Math.PI * spread) * (20 + (i % 3) * 14);
        paint.beginPath();
        paint.ellipse(x, y, 2.3, 3.6, (i - 4) * 0.14, 0, Math.PI * 2);
        paint.fill();
      }
      paint.globalAlpha = 1;
    }
  };
}

const games = {
  bird: {
    title: 'Climb for a bird', instruction: 'Alternate paws up the trunk. At the top, pounce when the marker is in gold.',
    labels: ['Left branch', 'Right branch'], terrain: '🌿',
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
    labels: ['Left bush', 'Middle bush', 'Right bush'], terrain: '🌿',
    create: () => ({ target: 0, cursor: 1, quiet: 1, clock: 0 }),
    move(state, slot) {
      if (slot === state.cursor) return;
      if (state.quiet < 0.3 && !state.crouch) {
        state.target = alternate(state.target, 3);
        state.clock = 0;
        state.reply = 'Rustle! Quick paws sent the mouse to another bush.';
        chirp();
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
        chirp();
      }
    },
  },
  fish: fishing,
  rabbit: {
    title: 'Race the rabbit', instruction: 'Cut across to its lane, then burst with the paw when the energy marker is in gold.',
    labels: ['Left lane', 'Middle lane', 'Right lane'], terrain: '▰',
    timed: true,
    create: () => ({ target: 2, cursor: 0, clock: 0, distance: 0, leg: 0 }),
    move(state, slot) { state.cursor = slot; },
    action(state) {
      if (state.wave < 0.27 || state.wave > 0.75) return 'Save your burst for the gold zone.';
      if (state.leg === Math.floor(state.clock / 2.6)) return 'Catch your breath for another burst.';
      state.leg = Math.floor(state.clock / 2.6);
      if (state.cursor !== state.target) return 'Cut across to the rabbit’s lane.';
      state.distance++;
      state.target = alternate(state.target, 3);
      if (state.distance < 2) return 'You’re gaining! Cut across for one more burst.';
      state.distance = 0;
      return true;
    },
    tick(state) {
      const lap = Math.floor(state.clock / 9);
      if (lap !== (state.burrow ?? 0)) {
        state.burrow = lap;
        state.target = alternate(state.target, 3);
        state.distance = 0;
        state.reply = 'A fresh rabbit is crossing the clearing.';
      }
    },
  },
  squirrel: {
    title: 'Hop after a squirrel', instruction: 'Pick a branch, then jump with the paw. Follow the squirrel across four branches.',
    labels: ['Lower oak', 'Forked limb', 'Pine bough'], terrain: '━',
    create: () => ({ target: 0, cursor: -1, hops: 0, progress: 0, clock: 0 }),
    move(state, slot) { state.cursor = slot; },
    action(state) {
      if (state.cursor !== state.target) return 'Land on the branch where you see the squirrel.';
      state.target = alternate(state.target, 3);
      state.hops++;
      state.progress = state.hops / 4;
      if (state.hops < 4) return 'Good landing! Choose the next branch.';
      state.hops = 0;
      state.progress = 0;
      return true;
    },
  },
  vole: {
    title: 'Vole in the burrows', instruction: 'Tap a hole as soon as a vole peeks out. You can also choose a hole and press the paw.',
    labels: ['Left hole', 'Middle hole', 'Right hole'], terrain: '●',
    create: () => ({ target: 1, cursor: 1, clock: 0 }),
    move(state, slot) {
      state.cursor = slot;
      return this.action(state);
    },
    action(state) {
      if (state.target < 0 || state.cursor !== state.target) return 'Watch for the next little nose.';
      state.target = -1;
      state.clock = 1.3;
      return true;
    },
    tick(state) {
      if (state.clock > 2.2) {
        state.target = (state.next ?? 1);
        state.next = alternate(state.target, 3);
        state.clock = 0;
      } else if (state.clock > 1.3) state.target = -1;
    },
  },
  frog: {
    title: 'Leap across lily pads', instruction: 'Pick the next lily pad and leap when the marker is in gold. Make three leaps to reach the frog.',
    labels: ['Left lily pad', 'Middle lily pad', 'Right lily pad'], terrain: '◕',
    timed: true,
    create: () => ({ target: 1, cursor: -1, clock: 0, hops: 0, lastLeap: -1 }),
    move(state, slot) { state.cursor = slot; },
    action(state) {
      if (state.cursor !== state.target) return 'Follow the frog to its lily pad.';
      const lap = Math.floor(state.clock / 2.6);
      if (state.wave < 0.27 || state.wave > 0.75 || lap === state.lastLeap) return 'Wait for the next gold window to leap.';
      state.lastLeap = lap;
      state.target = alternate(state.target, 3);
      if (++state.hops < 3) return 'Splash! One pad closer.';
      state.hops = 0;
      return true;
    },
  },
  shrew: {
    title: 'Sniff out a shrew', instruction: 'Use the paw to sniff. Pick the grass patch with the strongest scent, then sniff again.',
    labels: ['Left grass', 'Middle grass', 'Right grass'], terrain: '♒',
    create: () => ({ target: -1, cursor: -1, trail: 0, progress: 0, clock: 0 }),
    move(state, slot) {
      state.cursor = slot;
      if (state.target < 0) return 'Sniff to find the trail.';
      if (slot !== state.target) return 'Only the smell of grass here. Follow the scent clue.';
      state.target = -1;
      state.progress = ++state.trail / 3;
      if (state.trail < 3) return 'The scent is getting stronger. Sniff again.';
      state.trail = 0;
      state.progress = 0;
      return true;
    },
    action(state) {
      if (state.target < 0) state.target = Math.floor(Math.random() * 3);
      return 'There it is! Follow the pale scent curl.';
    },
  },
};

function drawPrey(id) {
  const canvas = document.createElement('canvas');
  canvas.width = 72;
  canvas.height = 56;
  canvas.className = 'hunt-prey';
  canvas.setAttribute('aria-hidden', 'true');
  const paint = canvas.getContext('2d');
  for (const [colour, x, y, z, w, h] of prey[id].model) {
    const left = 34 + (x - w / 2) * 89 + z * 18;
    const top = 37 - (y + h / 2) * 89 - z * 16;
    paint.fillStyle = '#' + colour.toString(16).padStart(6, '0');
    paint.fillRect(Math.round(left), Math.round(top), Math.ceil(w * 89), Math.ceil(h * 89));
    paint.fillStyle = '#ffffff2a';
    paint.fillRect(Math.round(left), Math.round(top), Math.ceil(w * 89), 3);
  }
  return canvas;
}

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
    <button class="hunt-paw" type="button">P · ${({ fish: 'Swipe', rabbit: 'Sprint', squirrel: 'Jump', frog: 'Leap', shrew: 'Sniff' })[id] ?? 'Pounce'}</button></div></section>`;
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
  const drawPond = id === 'fish' ? makePond(board) : null;
  const icon = drawPond ? null : drawPrey(id);
  if (icon) board.append(icon);
  meter.hidden = !!drawPond;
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
    report(game.move?.(state, slot));
  }

  function act() {
    report(game.action(state));
  }

  function report(response) {
    if (response === true) {
      caught++;
      chirp();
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
      if (drawPond) drawPond(state);
      else {
        const timed = game.timed || state.step === 5;
        meter.classList.toggle('timed', !!timed);
        marker.style.left = `${(timed ? state.wave : state.progress ?? 0) * 100}%`;
        icon.hidden = (id === 'vole' || id === 'shrew') && state.target < 0;
        if (slots.length) icon.style.left = `${(state.target + 0.5) * 100 / slots.length}%`;
      }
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
      if (event.code === 'Tab') {
        const buttons = [quit, ...slots, ...(!crouch.hidden ? [crouch] : []), paw];
        const index = buttons.indexOf(document.activeElement);
        event.preventDefault();
        buttons[(index + (event.shiftKey ? buttons.length - 1 : 1)) % buttons.length].focus();
        return;
      }
      event.stopImmediatePropagation();
      event.preventDefault();
      if (event.repeat) return;
      if (event.code === 'Escape') finish();
      else if (['Space', 'KeyP', 'Enter'].includes(event.code)) act();
      else if (id === 'mouse' && ['ShiftLeft', 'ShiftRight', 'KeyC'].includes(event.code)) setCrouch(true);
      else if (/^Digit[1-3]$/.test(event.code) && Number(event.code.at(-1)) <= slots.length) {
        move(Number(event.code.at(-1)) - 1);
      }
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
