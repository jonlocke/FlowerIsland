import * as T from 'three';
import { createIntro, createOutro } from './createIntro.js';
import { createSoundtrack } from './soundtrack.js';
import { INTRO_DURATION, OUTRO_DURATION } from './timeline.js';

export function mountIntro(host, options = {}) {
  return mountCinematic(host, options, INTRO_DURATION, createIntro, 'intro');
}

export function mountOutro(host, options = {}) {
  return mountCinematic(host, options, OUTRO_DURATION, createOutro, 'outro');
}

async function mountCinematic(host, options, duration, createSequence, sequence) {
  const renderer = new T.WebGLRenderer({ antialias: options.antialias ?? true });
  let intro;
  try {
    intro = await createSequence(options);
  } catch (error) {
    renderer.dispose();
    throw error;
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, options.pixelRatio ?? 1.5));

  const layer = document.createElement('div');
  Object.assign(layer.style, { position: 'absolute', inset: '0', overflow: 'hidden', background: '#10130f' });
  Object.assign(renderer.domElement.style, { display: 'block', width: '100%', height: '100%' });
  const flash = document.createElement('div');
  Object.assign(flash.style, { position: 'absolute', inset: '0', background: 'white', pointerEvents: 'none' });
  const caption = document.createElement('div');
  Object.assign(caption.style, {
    position: 'absolute', bottom: '9%', left: '50%', transform: 'translateX(-50%)',
    width: 'max-content', maxWidth: '85%', textAlign: 'center', color: 'white',
    font: '600 clamp(14px, 2vw, 23px) system-ui', background: '#131910df',
    padding: '0.45em 0.8em', borderRadius: '0.35em', pointerEvents: 'none',
  });
  const soundtrack = createSoundtrack(sequence, duration);
  const sound = document.createElement('button');
  sound.type = 'button';
  sound.textContent = 'Enable sound';
  Object.assign(sound.style, {
    position: 'absolute', left: '16px', bottom: '16px', padding: '8px 16px',
    color: 'white', background: '#131910df', border: '1px solid #ffffff59',
    borderRadius: '8px', cursor: 'pointer', font: '600 14px system-ui',
  });
  layer.append(renderer.domElement, flash, caption, sound);
  host.append(layer);

  let time = 0;
  let anchor = 0;
  let frameId = null;
  let disposed = false;
  let finished = false;
  let width = 0;
  let height = 0;
  let muted = false;
  let audible = false;
  let soundAttempt = 0;

  function stopSound() {
    soundAttempt++;
    soundtrack.stop();
    audible = false;
    sound.textContent = 'Enable sound';
  }

  async function startSound() {
    if (muted) return;
    const attempt = ++soundAttempt;
    const started = await soundtrack.play(() => time);
    if (attempt !== soundAttempt) return;
    audible = started;
    sound.textContent = audible ? 'Mute sound' : 'Enable sound';
  }

  sound.addEventListener('click', () => {
    muted = audible;
    if (muted) stopSound();
    else if (frameId !== null) void startSound();
  });

  function draw() {
    const state = intro.sample(time);
    const { clientWidth, clientHeight } = layer;
    if (clientWidth && clientHeight && (width !== clientWidth || height !== clientHeight)) {
      width = clientWidth;
      height = clientHeight;
      renderer.setSize(width, height, false);
      state.camera.aspect = width / height;
      state.camera.updateProjectionMatrix();
    }
    if (width && height) renderer.render(state.scene, state.camera);
    const opacity = options.reduceFlash ? Math.min(0.38, state.flash) : state.flash;
    flash.style.background = state.fade ? 'black' : 'white';
    flash.style.opacity = state.fade ?? opacity;
    caption.hidden = !state.subtitle;
    if (caption.textContent !== state.subtitle) caption.textContent = state.subtitle;
    options.onFrame?.(time, state.shot);
  }

  function pause() {
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
    stopSound();
  }

  function finish(reason) {
    if (finished || disposed) return;
    finished = true;
    pause();
    options.onFinish?.(reason);
  }

  function tick(now) {
    time = T.MathUtils.clamp((now - anchor) / 1000, 0, duration);
    frameId = requestAnimationFrame(tick);
    draw();
    if (time >= duration) finish('ended');
  }

  const resize = new ResizeObserver(draw);
  resize.observe(layer);
  draw();

  return {
    play() {
      if (disposed || frameId !== null || time >= duration) return;
      finished = false;
      anchor = performance.now() - time * 1000;
      frameId = requestAnimationFrame(tick);
      void startSound();
    },
    pause,
    seek(seconds) {
      if (disposed || !Number.isFinite(seconds)) return;
      time = T.MathUtils.clamp(seconds, 0, duration);
      anchor = performance.now() - time * 1000;
      finished = false;
      draw();
      if (frameId !== null) void startSound();
    },
    skip() { finish('skipped'); },
    dispose() {
      if (disposed) return;
      disposed = true;
      pause();
      resize.disconnect();
      layer.remove();
      intro.dispose();
      soundtrack.dispose();
      renderer.dispose();
    },
  };
}

