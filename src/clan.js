import { CLAN_CATS } from './cat.js';

const profiles = [
  ['Warrior', 'We’ll check the trail together. A good patrol looks after every cat.'],
  ['Warrior', 'Keep your paws still and let the forest do the talking.'],
  ['Deputy', 'Fancy a ramble, Firestar? I know a quiet spot by the water.'],
  ['Apprentice', 'Greystripe showed me those tracks. Want to see if I can find them again?'],
  ['Apprentice', 'Dad, guess what I heard in the trees today! Can I show you?'],
  ['Queen', 'Both our girls are safe, Firestar. Come sit with us when you have a moment.'],
  ['Kit', 'Look at my feather! I’m saving it for my first day as an apprentice.'],
];
export const CINDERS = { name: 'Cinderpelt', rank: 'Medicine Cat', fur: 0x4c505a, belly: 0x838794, eye: 0x81b5ce,
  personality: 'You can tell me where it hurts, Firestar. I promise the herbs only taste a little dreadful.' };
const campRoster = [...CLAN_CATS,
  { name: 'Sandstorm', fur: 0xecc295, eye: 0x729f59 },
  { name: 'Leafkit', fur: 0xd7985f, eye: 0x729f59 },
].map((cat, i) => ({ ...cat, rank: profiles[i][0], personality: profiles[i][1] }));
export const roster = [campRoster[2], CINDERS, ...campRoster.filter(cat => cat.rank !== 'Deputy')];
export const canHunt = ({ rank }) => rank !== 'Kit' && rank !== 'Medicine Cat';

export const NEEDS = { hunger: 0.16, thirst: 0.2, low: 40, initial: 88 };
const bounded = (value, fallback) => Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : fallback;

export function createClan(saved) {
  const cats = Object.fromEntries(roster.map(({ name }) => {
    const cat = saved?.cats?.[name];
    return [name, {
      hunger: bounded(cat?.hunger, NEEDS.initial),
      thirst: bounded(cat?.thirst, NEEDS.initial),
      bond: bounded(cat?.bond, 35),
      happy: 0,
    }];
  }));
  const food = Object.create(null);
  for (const [id, count] of Object.entries(saved?.food ?? {})) {
    if (/^[a-z]+$/.test(id) && Number.isSafeInteger(count) && count > 0) food[id] = Math.min(99, count);
  }
  return { cats, food, patrol: null, seconds: 0 };
}

export function befriend(cat, amount) {
  if (!cat) return;
  cat.bond = Math.min(100, cat.bond + amount);
  cat.happy = 90;
}

export function mood(cat) {
  if (cat.thirst <= NEEDS.low) return 'Thirsty';
  if (cat.hunger <= NEEDS.low) return 'Hungry';
  return cat.happy > 0 ? 'Happy' : 'Content';
}

export function relationship(cat) {
  if (cat.bond >= 85) return 'Best friend';
  if (cat.bond >= 65) return 'Close';
  return cat.bond >= 30 ? 'Friendly' : 'Wary';
}

export function feedClan(clan, prey) {
  const available = Object.keys(clan.food).filter(key => clan.food[key] > 0 && Object.hasOwn(prey, key));
  if (!available.length) return;
  for (const cat of Object.values(clan.cats).sort((a, b) => a.hunger - b.hunger)) {
    if (cat.hunger > NEEDS.low) break;
    const id = available.find(key => clan.food[key] > 0);
    if (!id) break;
    clan.food[id]--;
    cat.hunger = Math.min(100, cat.hunger + prey[id].food);
    befriend(cat, 5);
  }
}

export function tickClan(clan, dt, nearWater, prey) {
  clan.seconds += dt;
  if (clan.seconds < 0.25) return 0;
  const elapsed = clan.seconds;
  for (const { name } of roster) {
    const cat = clan.cats[name];
    cat.hunger = Math.max(0, cat.hunger - NEEDS.hunger * elapsed);
    cat.thirst = Math.max(0, cat.thirst - NEEDS.thirst * elapsed);
    if (cat.thirst <= NEEDS.low && nearWater(name)) cat.thirst = 100;
    cat.happy = Math.max(0, cat.happy - elapsed);
  }
  clan.seconds = 0;
  feedClan(clan, prey);
  return elapsed;
}
