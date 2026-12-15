export const SAVE_KEYS = {
  clan: 'flowerIsland.clan.v1',
  buildersYard: 'voxel-builders-yard',
  wallet: 'voxel-wallet',
  introSeen: 'flowerIsland.introSeen.v1',
  aircraft: 'voxel-aircraft',
  journal: 'flowerIsland.journal.v1',
  legacyQuests: 'voxel-quest-log-v1',
  quests: 'voxel-quest-log-v2',
  headlamp: 'voxel-headlamp-owned',
  islandDefense: 'voxel-stand-together-complete',
  deliveries: 'voxel-deliveries',
  vaderDelivered: 'voxel-vader-delivered',
  finale: 'voxel-finale-complete',
  snowGlobe: 'voxel-north-pole-snow-globe',
  avaFlowers: 'voxel-ava-flowers-v1',
  rowingBoat: 'voxel-rowing-boat-owned',
  townIslandRise: 'flowerIsland.town-island-rise.v1', // [WORK-158] once-per-save cinematic flag
  nineLives: 'flowerIsland.nine-lives.v1', // [WORK-159]
  invasionVictory: 'flowerIsland.invasion-victory.v1', // [WORK-159]
};

export function hasSavedGame(storage) {
  try {
    return !!storage && Object.values(SAVE_KEYS).some(key => storage.getItem(key) !== null);
  } catch {
    return false;
  }
}

export function resetSavedGame(storage) {
  if (!storage) return;
  for (const key of Object.values(SAVE_KEYS)) storage.removeItem(key);
}

export function loadClanSave() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEYS.clan)); }
  catch { return null; }
}

export function saveClan(clan) {
  try {
    const cats = Object.fromEntries(Object.entries(clan.cats).map(([name, { hunger, thirst, likes }]) =>
      [name, { hunger, thirst, likes }]));
    localStorage.setItem(SAVE_KEYS.clan, JSON.stringify({ cats, food: clan.food }));
  } catch { /* optional storage */ }
}
