const tiers = {
  low: { pixelRatio: 0.75, antialias: false, shadowSize: 0, reflection: false,
    viewScale: 0.54, chunkScale: 0.6, forestDistance: 170, foliage: 0.30, particles: 0.20 },
  medium: { pixelRatio: 1, antialias: true, shadowSize: 512, reflection: false,
    viewScale: 0.76, chunkScale: 0.8, forestDistance: 260, foliage: 0.65, particles: 0.55 },
  high: { pixelRatio: 1.5, antialias: true, shadowSize: 2048, reflection: true,
    viewScale: 1, chunkScale: 1, forestDistance: 380, foliage: 1, particles: 1 },
};
const key = 'flower-island-display-quality';

export function tabletDevice() {
  return /iPad|Android(?!.*Mobile)/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function getQuality() {
  const params = new URLSearchParams(location.search);
  let preference;
  try { preference = localStorage.getItem(key); } catch { /* optional storage */ }
  const choice = params.get('quality') ?? preference;
  const mobile = /iPhone|iPod|Android/i.test(navigator.userAgent) ||
    (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600);
  const automatic = tabletDevice() ? 'medium' : mobile ? 'low'
    : matchMedia('(pointer: coarse)').matches ? 'medium' : 'high';
  const tier = Object.hasOwn(tiers, choice) ? choice : automatic;
  return { ...tiers[tier], tier, automatic, choice: Object.hasOwn(tiers, choice) ? choice : 'auto' };
}

export function bindQualitySettings(quality) {
  const select = document.getElementById('quality-select');
  select.value = quality.choice;
  select.options[0].textContent = `Automatic (${quality.automatic})`;
  document.getElementById('quality-settings').addEventListener('submit', event => {
    event.preventDefault();
    const url = new URL(location.href);
    try {
      localStorage.setItem(key, select.value);
      url.searchParams.delete('quality');
    } catch {
      url.searchParams.set('quality', select.value);
    }
    location.replace(url);
  });
}
