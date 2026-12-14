export const SAVE_KEYS = {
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
