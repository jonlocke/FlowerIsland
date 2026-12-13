import { SAVE_KEYS } from './saveGame.js';

function load(storage, key, fallback) {
  try { return JSON.parse(storage?.getItem(key) ?? 'null') ?? fallback; }
  catch { return fallback; }
}

function save(storage, key, data) {
  try { storage?.setItem(key, JSON.stringify(data)); }
  catch { /* Changes still apply to this session. */ }
}

function amount(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

export function createFlightBank(storage, inventory) {
  const saved = load(storage, SAVE_KEYS.wallet, {});
  const account = { coins: amount(saved.coins), savings: amount(saved.savings) };
  const update = () => save(storage, SAVE_KEYS.wallet, account);
  Object.defineProperty(inventory, 'coins', {
    enumerable: true,
    get: () => account.coins,
    set(value) { account.coins = amount(value); update(); },
  });
  return {
    get savings() { return account.savings; },
    depositAll() {
      account.savings += account.coins;
      account.coins = 0;
      update();
    },
    withdrawAll() {
      account.coins += account.savings;
      account.savings = 0;
      update();
    },
  };
}

export const FLEET = {
  pa24: { name: 'PA-24', price: 0, capacity: 3, speed: 25, response: 1, acceleration: 2 },
  citation: { name: 'Cessna Citation', price: 900, capacity: 4, speed: 37.5, response: 0.78, acceleration: 2.9 },
  harrier: { name: 'Harrier', price: 1800, capacity: 2, speed: 28, response: 1.12, acceleration: 2.2 },
  a320: { name: 'Airbus A320', price: 3000, capacity: 12, speed: 31, response: 0.57, acceleration: 0.92 },
};

export function createFleet(storage, inventory, requirements) {
  const saved = load(storage, SAVE_KEYS.aircraft, {});
  const owned = new Set(['pa24', ...(Array.isArray(saved.owned) ? saved.owned.filter(id => Object.hasOwn(FLEET, id)) : [])]);
  let selected = owned.has(saved.selected) ? saved.selected : 'pa24';
  const persist = () => save(storage, SAVE_KEYS.aircraft, { owned: [...owned], selected });
  return {
    get owned() { return [...owned]; },
    get selected() { return selected === 'a320' && requirements('a320', true) ? 'pa24' : selected; },
    requirement: requirements,
    buy(id) {
      const aircraft = FLEET[id];
      if (!aircraft || owned.has(id)) return 'You already own this aircraft.';
      const requirement = requirements(id);
      if (requirement) return requirement;
      const short = aircraft.price - inventory.coins;
      if (short > 0) return `You need ${short} more credits for the ${aircraft.name}.`;
      inventory.coins -= aircraft.price;
      owned.add(id);
      persist();
      return `The ${aircraft.name} is yours! You can choose it here whenever you like.`;
    },
    select(id) {
      if (!owned.has(id)) return 'Buy this aircraft first, pilot.';
      const requirement = requirements(id, true);
      if (requirement) return requirement;
      selected = id;
      persist();
      return `Your ${FLEET[id].name} is ready at the runway.`;
    },
  };
}
