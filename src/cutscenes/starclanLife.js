// [WORK-159] src/cutscenes/starclanLife.js — the StarClan rest cutscene:
// Bluestar heals the player under a sky of stars. Skippable (button, E, or
// Esc). Pure DOM overlay + timers; no singletons.
// createStarClanCutscene({announce, onDone}) -> {play(player), stop(), active}
import './starclanLife.css';

const SCRIPT = [
  'The world goes quiet and warm, and a silver shape waits among the stars.',
  'Bluestar meets your eyes. "Rest now, young one. You have given so much."',
  'Starlight settles over you like snow, mending every scratch and ache.',
  '"Go back to your clan," she murmurs. "Your family waits for you."',
];

export function createStarClanCutscene(opts = {}) {
  const announce = typeof opts.announce === 'function' ? opts.announce : () => {};
  const onDone = typeof opts.onDone === 'function' ? opts.onDone : () => {};

  const root = document.createElement('div');
  root.id = 'starclan-cutscene';
  const stars = document.createElement('div');
  stars.className = 'sc-stars';
  const title = document.createElement('div');
  title.className = 'sc-title';
  title.textContent = 'StarClan';
  const bluestar = document.createElement('div');
  bluestar.className = 'sc-bluestar';
  bluestar.textContent = '🐈‍⬛';
  const line = document.createElement('div');
  line.className = 'sc-line';
  const heal = document.createElement('div');
  heal.className = 'sc-heal';
  heal.textContent = 'HP restored — your nine lives are renewed.';
  root.appendChild(stars);
  root.appendChild(title);
  root.appendChild(bluestar);
  root.appendChild(line);
  root.appendChild(heal);

  const skip = document.createElement('button');
  skip.id = 'starclan-skip';
  skip.type = 'button';
  skip.textContent = 'Skip ⏭';

  let active = false;
  let timers = [];
  let keyHandler = null;
  let playerRef = null;

  function clearTimers() {
    for (const t of timers) clearTimeout(t);
    timers = [];
  }

  function finish() {
    if (!active) return;
    active = false;
    clearTimers();
    root.classList.remove('visible');
    skip.classList.remove('visible');
    if (keyHandler) {
      window.removeEventListener('keydown', keyHandler, true);
      keyHandler = null;
    }
    playerRef = null;
    onDone();
  }

  function play(player) {
    if (active) return;
    active = true;
    playerRef = player || null;
    document.body.appendChild(root);
    document.body.appendChild(skip);
    root.classList.add('visible');
    skip.classList.add('visible');
    announce('StarClan calls you home to rest.');

    keyHandler = (event) => {
      if (!active) return;
      if (event.code === 'KeyE' || event.code === 'Escape' || event.code === 'Space') {
        event.preventDefault();
        event.stopPropagation();
        finish();
      }
    };
    window.addEventListener('keydown', keyHandler, true);
    skip.addEventListener('click', finish);

    SCRIPT.forEach((text, i) => {
      timers.push(setTimeout(() => {
        if (!active) return;
        line.textContent = text;
        line.classList.add('show');
        if (i === SCRIPT.length - 1) {
          timers.push(setTimeout(() => {
            if (active) heal.classList.add('show');
          }, 900));
          timers.push(setTimeout(finish, 2600));
        } else {
          timers.push(setTimeout(() => line.classList.remove('show'), 2300));
        }
      }, i * 2600));
    });
  }

  function stop() { finish(); }

  return {
    play,
    stop,
    get active() { return active; },
  };
}