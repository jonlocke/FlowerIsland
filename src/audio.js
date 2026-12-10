// Web Audio synthesis for game sounds: everything is generated at runtime,
// no audio files and no packages. The AudioContext is created on the first
// user gesture (start-overlay click) because browsers block audio before that.

let ctx = null;
let master = null;
let noiseBuf = null;

export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  return ctx;
}

export function audioState() { return ctx ? ctx.state : 'none'; }

function noiseBuffer() {
  if (noiseBuf) return noiseBuf;
  const len = Math.floor(ctx.sampleRate * 0.5);
  noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return noiseBuf;
}

/** Jump / pounce: band-passed noise burst, sweep rising then falling. */
export function swoosh() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const dur = 0.3;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer();
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.1;
  bp.frequency.setValueAtTime(320, t);
  bp.frequency.exponentialRampToValueAtTime(1500, t + dur * 0.4);
  bp.frequency.exponentialRampToValueAtTime(260, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.22, t + 0.06);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(bp);
  bp.connect(g);
  g.connect(master);
  src.start(t);
  src.stop(t + dur);
}

/** Swipe: an aggressive meow - sawtooth, fast rise, vibrato, sharp fall. */
export function meow() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const dur = 0.42;
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(430, t);
  osc.frequency.exponentialRampToValueAtTime(780, t + 0.1);
  osc.frequency.exponentialRampToValueAtTime(270, t + dur);
  const vib = ctx.createOscillator();
  vib.frequency.value = 26;
  const vibGain = ctx.createGain();
  vibGain.gain.value = 30;
  vib.connect(vibGain);
  vibGain.connect(osc.frequency);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1150;
  bp.Q.value = 0.7;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.26, t + 0.04);
  g.gain.setValueAtTime(0.26, t + dur * 0.55);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(bp);
  bp.connect(g);
  g.connect(master);
  osc.start(t);
  osc.stop(t + dur);
  vib.start(t);
  vib.stop(t + dur);
}

// ---------------------------------------------------------------- melody
// Gentle looping background melody: a soft pentatonic line over a quiet
// sub-octave, scheduled a little ahead of time so it never stutters.

const MELODY = [
  0, null, 4, null, 7, null, 9, 12,
  9, null, 7, null, 4, null, 2, null,
  0, null, 4, null, 7, null, 9, 12,
  14, null, 12, null, 9, null, 7, null,
];
const MELODY_BASE = 220; // A3
const STEP_SECONDS = 0.62;
let musicTimer = null;
let musicStep = 0;
let musicNext = 0;

function melodyNote(freq, t) {
  const dur = 1.15;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.06, t + 0.14);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(master);
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.value = freq;
  osc.connect(g);
  const sub = ctx.createOscillator();
  sub.type = 'sine';
  sub.frequency.value = freq / 2;
  const subG = ctx.createGain();
  subG.gain.value = 0.4;
  sub.connect(subG);
  subG.connect(g);
  osc.start(t);
  osc.stop(t + dur + 0.05);
  sub.start(t);
  sub.stop(t + dur + 0.05);
}

function scheduleMusic() {
  while (musicNext < ctx.currentTime + 0.6) {
    const semi = MELODY[musicStep % MELODY.length];
    if (semi !== null) melodyNote(MELODY_BASE * Math.pow(2, semi / 12), musicNext);
    musicStep++;
    musicNext += STEP_SECONDS;
  }
}

export function startMusic() {
  if (!ctx || musicTimer) return;
  musicNext = ctx.currentTime + 0.3;
  musicTimer = setInterval(scheduleMusic, 250);
  scheduleMusic();
}

export function musicInfo() { return { state: audioState(), step: musicStep }; }

/** Falling in water: a startled yelp cry over a splash of filtered noise. */
export function splashYelp() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(700, t);
  osc.frequency.exponentialRampToValueAtTime(1250, t + 0.07);
  osc.frequency.exponentialRampToValueAtTime(420, t + 0.4);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.24, t + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
  osc.connect(g);
  g.connect(master);
  osc.start(t);
  osc.stop(t + 0.5);
  const dur = 0.5;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer();
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(2400, t);
  lp.frequency.exponentialRampToValueAtTime(300, t + dur);
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.0001, t);
  ng.gain.exponentialRampToValueAtTime(0.2, t + 0.04);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(lp);
  lp.connect(ng);
  ng.connect(master);
  src.start(t);
  src.stop(t + dur);
}

/** Mealtime: three short crunchy chomps (band-passed noise bursts). */
export function munch() {
  if (!ctx) return;
  const t0 = ctx.currentTime;
  for (let i = 0; i < 3; i++) {
    const t = t0 + i * 0.14;
    const dur = 0.09;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer();
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 300 + Math.random() * 240;
    bp.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.2, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }
}

/** Drink time: three descending "glug" blips, like laps from a water bowl. */
export function glug() {
  if (!ctx) return;
  const t0 = ctx.currentTime;
  for (let i = 0; i < 3; i++) {
    const t = t0 + i * 0.16;
    const dur = 0.12;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const f0 = 340 - i * 45;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.45, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
}

/** Conversation: a few short chirpy "mew" blips at random pitches. */
export function chirp() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const n = 2 + Math.floor(Math.random() * 2);
  for (let i = 0; i < n; i++) {
    const t0 = t + i * 0.15;
    const f = 520 + Math.random() * 380;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(f, t0);
    osc.frequency.exponentialRampToValueAtTime(f * 1.45, t0 + 0.05);
    osc.frequency.exponentialRampToValueAtTime(f * 0.9, t0 + 0.11);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.11, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + 0.13);
  }
}