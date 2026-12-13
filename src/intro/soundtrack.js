const SAMPLE_RATE = 24000;
const TAU = 2 * Math.PI;
const THEME = [76, 79, 81, 79, 74, 76, 72, 74];
const CHORDS = [[48, 55, 64], [45, 52, 60], [41, 48, 57], [43, 50, 59]];

export function renderSoundtrack(sequence, duration, rate = SAMPLE_RATE) {
  const samples = new Float32Array(Math.ceil(duration * rate));
  const outro = sequence === 'outro';
  const soft = (x) => Math.min(1, Math.max(0, x));

  function note(at, length, midi, gain, kind) {
    const start = Math.round(at * rate);
    const count = Math.min(samples.length - start, Math.round(length * rate));
    const hz = 440 * 2 ** ((midi - 69) / 12);
    for (let i = 0; i < count; i++) {
      const t = i / rate;
      const phase = TAU * hz * t;
      const end = soft((length - t) / Math.min(length / 2, 0.9));
      const tone = kind === 'pluck'
        ? (Math.sin(phase) + 0.25 * Math.sin(phase * 2) + 0.09 * Math.sin(phase * 3)) * Math.exp(-t * 2.8) * soft(t / 0.022)
        : (Math.sin(phase) + 0.22 * Math.sin(phase * 1.004) + 0.16 * Math.sin(phase * 2)) * soft(t / 0.8);
      samples[start + i] += gain * end * tone;
    }
  }

  function phrase(at, index, brightness = 1) {
    const chord = CHORDS[index % CHORDS.length];
    chord.forEach((midi) => note(at, 4.25, midi, 0.024 * brightness, 'pad'));
    [0, 0.7, 1.65, 2.65].forEach((beat, n) => {
      const midi = THEME[(index * 2 + n) % THEME.length];
      note(at + beat, 1.65, midi, 0.085 * brightness, 'pluck');
      note(at + beat + 0.19, 1.65, midi, 0.016 * brightness, 'pluck');
    });
  }

  if (outro) {
    phrase(0.25, 0);
    phrase(4.25, 1, 0.75);
    phrase(8.25, 2, 0.62);
    phrase(12.25, 3);
    [48, 55, 60, 64, 72].forEach((midi) => note(16.05, 2.8, midi, 0.035, 'pad'));
  } else {
    for (let i = 0; i < 32; i++) {
      const at = 0.35 + i * 4;
      phrase(at, i, i % 4 === 3 ? 0.58 : 0.82);
    }
    note(128, 12.5, 38, 0.07, 'pad');
    note(133, 11.65, 45, 0.075, 'pad');
    [54, 61, 66, 73, 78, 85].forEach((midi, i) => note(138 + i * 1.08, 3.6, midi, 0.075, 'pluck'));
    note(144.65, 1.4, 30, 0.13, 'pad');
    for (let i = 0; i < 3; i++) phrase(146 + i * 4, i, 1.1);
    [48, 55, 60, 76].forEach((midi) => note(158, 2, midi, 0.028, 'pad'));
  }

  // Filtered wind, a short flash and the shore on the reveal.
  let seed = 4271;
  let wind = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    wind += 0.035 * (noise - wind);
    const shore = !outro && t >= 145;
    const air = shore ? 0.09 + 0.065 * Math.sin(t * 1.23) : 0.06 + 0.024 * Math.sin(t * 0.63);
    const flash = !outro && t >= 144.65 ? 0.047 * Math.exp(-(t - 144.65) * 6) : 0;
    const envelope = Math.min(soft(t / 0.7), soft((duration - t) / 1.55));
    samples[i] = Math.tanh(samples[i] + wind * air + noise * flash) * envelope;
  }
  return samples;
}

export function createSoundtrack(sequence, duration) {
  let context;
  let buffer;
  let source;
  let generation = 0;

  function stop() {
    generation++;
    if (!source) return;
    source.stop();
    source.disconnect();
    source = null;
  }

  return {
    async play(time) {
      stop();
      const ticket = generation;
      if (!window.AudioContext || time() >= duration) return false;
      try {
        context ??= new AudioContext();
        // A pre-gesture resume can stay pending. The sound button can start
        // a fresh attempt synchronously from a browser user gesture.
        await context.resume();
        if (ticket !== generation || context.state !== 'running') return false;
        if (!buffer) {
          const samples = renderSoundtrack(sequence, duration);
          buffer = context.createBuffer(1, samples.length, SAMPLE_RATE);
          buffer.copyToChannel(samples, 0);
        }
        const offset = time();
        if (offset >= duration) return false;
        source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(context.destination);
        source.start(0, offset);
        return true;
      } catch {
        return false;
      }
    },
    stop,
    dispose() {
      stop();
      context?.close().catch(() => {});
    },
  };
}

