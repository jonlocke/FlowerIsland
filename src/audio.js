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

export function muteGameAudio(muted) {
  if (master) master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.035);
}

export function laserPew() {
  if (!ctx) return;
  const start = ctx.currentTime;
  for (const [delay, startHz, endHz] of [[0, 1160, 235], [0.075, 880, 165]]) {
    const at = start + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(startHz, at);
    osc.frequency.exponentialRampToValueAtTime(endHz, at + 0.12);
    gain.gain.setValueAtTime(0.001, at);
    gain.gain.linearRampToValueAtTime(0.22, at + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.12);
    osc.connect(gain);
    gain.connect(master);
    osc.start(at);
    osc.stop(at + 0.13);
  }
}

/** A synthesized, downward-pitched "no" with an opening nasal onset. */
export function vaderCry() {
  if (!ctx) return;
  const at = ctx.currentTime;
  const duration = 2.2;
  const voice = ctx.createOscillator();
  const output = ctx.createGain();
  voice.type = 'sawtooth';
  voice.frequency.setValueAtTime(147, at);
  voice.frequency.linearRampToValueAtTime(184, at + 0.29);
  voice.frequency.exponentialRampToValueAtTime(72, at + duration);
  for (const [onset, vowel, level] of [[250, 420, 0.78], [900, 810, 0.34], [2300, 2410, 0.12]]) {
    const formant = ctx.createBiquadFilter();
    const mix = ctx.createGain();
    formant.type = 'bandpass';
    formant.Q.value = 5;
    formant.frequency.setValueAtTime(onset, at);
    formant.frequency.linearRampToValueAtTime(vowel, at + 0.23);
    mix.gain.value = level;
    voice.connect(formant);
    formant.connect(mix);
    mix.connect(output);
  }
  output.gain.setValueAtTime(0.001, at);
  output.gain.linearRampToValueAtTime(0.55, at + 0.24);
  output.gain.exponentialRampToValueAtTime(0.001, at + duration);
  output.connect(master);
  voice.start(at);
  voice.stop(at + duration + 0.03);
}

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
const BATTLE_ARPEGGIO = [0, 7, 12, 15, 12, 7, 10, 7, -2, 5, 10, 14, 10, 5, 7, 5];
const BATTLE_STEP_SECONDS = 0.19;
let musicTimer = null;
let musicStep = 0;
let musicNext = 0;
let battleStep = 0;
let battleMusic = false;
let normalMusicBus;
let battleMusicBus;
let defenseMusicBus;
let defenseMusicPhase = null;

function melodyNote(freq, t, destination, dur = 1.15, volume = 0.06) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + Math.min(0.14, dur * 0.16));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(destination);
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
    if (battleMusic) {
      const semitone = BATTLE_ARPEGGIO[battleStep % BATTLE_ARPEGGIO.length];
      melodyNote(196 * 2 ** (semitone / 12), musicNext, battleMusicBus, 0.22, 0.11);
      if (battleStep % 4 === 0) {
        const bass = battleStep % 16 < 8 ? 98 : 87.3;
        melodyNote(bass, musicNext, battleMusicBus, 0.57, 0.16);
        melodyNote(48, musicNext, battleMusicBus, 0.14, 0.17);
      }
      battleStep++;
      musicNext += BATTLE_STEP_SECONDS;
      continue;
    }
    const semi = MELODY[musicStep % MELODY.length];
    if (semi !== null) melodyNote(MELODY_BASE * Math.pow(2, semi / 12), musicNext, normalMusicBus);
    musicStep++;
    musicNext += STEP_SECONDS;
  }
}

export function startMusic() {
  if (!ctx || musicTimer) return;
  normalMusicBus = ctx.createGain();
  battleMusicBus = ctx.createGain();
  normalMusicBus.gain.value = battleMusic || defenseMusicPhase ? 0 : 1;
  battleMusicBus.gain.value = battleMusic ? 1 : 0;
  normalMusicBus.connect(master);
  battleMusicBus.connect(master);
  musicNext = ctx.currentTime + 0.3;
  musicTimer = setInterval(scheduleMusic, 250);
  scheduleMusic();
}

export function setBattleMusic(active) {
  if (battleMusic === active) return;
  battleMusic = active;
  if (!musicTimer) return;
  const now = ctx.currentTime;
  normalMusicBus.gain.setTargetAtTime(active || defenseMusicPhase ? 0 : 1, now, 0.055);
  battleMusicBus.gain.setTargetAtTime(active ? 1 : 0, now, 0.055);
  battleStep = 0;
  musicNext = now + 0.05;
  scheduleMusic();
}

export function musicInfo() { return { state: audioState(), step: musicStep, battle: battleMusic, defense: defenseMusicPhase }; }

export function setDefenseSceneMusic(phase) {
  if (phase === defenseMusicPhase) return;
  defenseMusicPhase = phase;
  if (!ctx) return;
  const now = ctx.currentTime;
  normalMusicBus?.gain.setTargetAtTime(phase || battleMusic ? 0 : 1, now, 0.1);
  if (defenseMusicBus) {
    const outgoing = defenseMusicBus;
    outgoing.gain.setTargetAtTime(0, now, 0.06);
    setTimeout(() => outgoing.disconnect(), 350);
    defenseMusicBus = null;
  }
  if (!phase) return;
  const bus = ctx.createGain();
  bus.connect(master);
  defenseMusicBus = bus;
  function notes(at, pitches, length, volume) {
    for (const pitch of pitches) {
      melodyNote(440 * 2 ** ((pitch - 69) / 12), now + at + 0.04, bus, length, volume);
    }
  }
  if (phase === 'briefing') {
    for (let beat = 0; beat < 16; beat++) {
      notes(beat * 0.46, [beat < 8 ? 38 : 37], 0.4, beat % 4 ? 0.085 : 0.16);
    }
    notes(0.7, [50, 57, 65], 2.25, 0.045);
    notes(4.12, [37, 49, 56, 64], 1.65, 0.09);
    notes(6.3, [50, 58, 65], 1.6, 0.065);
  } else if (phase === 'defeat') {
    notes(0.05, [36, 48, 55, 63], 1.5, 0.11);
    [67, 63, 60, 55].forEach((pitch, i) => notes(0.8 + 0.64 * i, [pitch], 0.75, 0.085));
    notes(3.15, [36, 48, 55], 1.15, 0.065);
  } else {
    notes(0.05, [39, 51, 58], 1.25, 0.095);
    notes(1.35, [50, 57], 0.75, 0.075);
    [62, 67, 71, 74, 79].forEach((pitch, i) => notes(2.46 + i * 0.2, [pitch], 0.66, 0.115));
    notes(3.36, [43, 55, 62, 67, 71], 1.6, 0.08);
    notes(5.05, [47, 59, 66, 74], 1.4, 0.064);
    notes(6.52, [43, 55, 62, 67, 79], 1.72, 0.082);
  }
}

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
