const optOutKey = 'flowerIsland.fullscreenOptOut';

export function mountFullscreen(button) {
  const root = document.documentElement;
  const enter = root.requestFullscreen ?? root.webkitRequestFullscreen;
  const exit = document.exitFullscreen ?? document.webkitExitFullscreen;
  const enabled = document.fullscreenEnabled ?? document.webkitFullscreenEnabled;
  const launchedFromHomeScreen = navigator.standalone ||
    matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
  if (!enter || !exit || enabled === false || launchedFromHomeScreen) return () => {};

  const isFullscreen = () => Boolean(document.fullscreenElement ?? document.webkitFullscreenElement);
  function updateButton() {
    const active = isFullscreen();
    button.setAttribute('aria-pressed', String(active));
    button.title = active ? 'Exit fullscreen' : 'Enter fullscreen';
  }

  async function toggleFullscreen() {
    triedAutoEnter = true;
    if (isFullscreen()) {
      optedOut = true;
      try { localStorage.setItem(optOutKey, '1'); } catch { /* Storage may be disabled. */ }
      try { await exit.call(document); } catch { /* Fullscreen is optional. */ }
    } else {
      await requestFullscreen();
    }
  }

  async function requestFullscreen() {
    try { await enter.call(root); } catch { /* Fullscreen is optional. */ }
  }

  let optedOut = false;
  let triedAutoEnter = false;
  try { optedOut = localStorage.getItem(optOutKey) === '1'; } catch { /* Storage may be disabled. */ }
  document.addEventListener('fullscreenchange', updateButton);
  document.addEventListener('webkitfullscreenchange', updateButton);
  button.addEventListener('click', toggleFullscreen);
  button.hidden = false;
  updateButton();

  return function requestInitialFullscreen() {
    if (triedAutoEnter || optedOut || isFullscreen()) return;
    triedAutoEnter = true;
    void requestFullscreen();
  };
}
