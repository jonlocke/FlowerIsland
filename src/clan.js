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

export const NEEDS = { hunger: 0.16, thirst: 0.2, low: 40, initial: 88, drinkAt: 20, drinkRefill: 90 };
export const LIKES = { feeding: 5, sentPatrol: 4, joinedPatrol: 6, sunbathing: 2, medicine: 3, talking: 2 };
const FAMILY = new Set(['Sandstorm', 'Leafkit', 'Squirrelpaw']);
const BEST_FRIEND = 85;
const MOOD_INTERVAL = 60;
const MOODS = ['Content', 'Happy', 'Playful', 'Excited', 'Hungry', 'Thirsty', 'Sad'];
const bounded = (value, fallback) => Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : fallback;

export function createClan(saved) {
  const cats = Object.fromEntries(roster.map(({ name }, index) => {
    const cat = saved?.cats?.[name];
    const family = FAMILY.has(name);
    const minimumLikes = family ? 100 : name === 'Greystripe' ? BEST_FRIEND : 0;
    const state = {
      hunger: bounded(cat?.hunger, NEEDS.initial),
      thirst: bounded(cat?.thirst, NEEDS.initial),
      likes: Math.max(minimumLikes, bounded(cat?.likes, bounded(cat?.bond, 35))),
      family,
      happy: 0,
      drinking: 0,
      moodIndex: 0,
      moodIn: MOOD_INTERVAL + index * 2,
      moodSeed: Math.imul(index + 1, 0x9e3779b9) >>> 0,
    };
    if (state.hunger <= NEEDS.low || state.thirst <= NEEDS.low) {
      state.moodIndex = state.hunger <= state.thirst ? 4 : 5;
    }
    return [name, state];
  }));
  const food = Object.create(null);
  for (const [id, count] of Object.entries(saved?.food ?? {})) {
    if (/^[a-z]+$/.test(id) && Number.isSafeInteger(count) && count > 0) food[id] = Math.min(99, count);
  }
  return { cats, food, patrol: null, seconds: 0 };
}

export function befriend(cat, amount) {
  if (!cat) return;
  cat.likes = Math.min(100, cat.likes + amount);
  cat.happy = 90;
}

export function mood(cat) {
  return cat.drinking > 0 ? 'Drinking' : MOODS[cat.moodIndex];
}

export function drinkIfVeryThirsty(cat) {
  if (cat.thirst > NEEDS.drinkAt) return;
  cat.thirst = NEEDS.drinkRefill;
  cat.drinking = 5;
}

function rollMood(cat) {
  const hungry = cat.hunger <= NEEDS.low ? 12 + 2 * (NEEDS.low - cat.hunger) : 0;
  const thirsty = cat.thirst <= NEEDS.low ? 12 + 2 * (NEEDS.low - cat.thirst) : 0;
  const weights = hungry || thirsty
    ? [2, 1, 1, 0, hungry, thirsty, hungry ? 6 : 2]
    : [5, cat.happy > 0 ? 10 : 5, 4, 3, 0, 0, 0];
  // Avoid repeats when comfortable. Strong needs can still dominate successive rolls.
  weights[cat.moodIndex] *= hungry || thirsty ? 0.75 : 0;
  let total = 0;
  for (const weight of weights) total += weight;
  cat.moodSeed = (Math.imul(cat.moodSeed, 1664525) + 1013904223) >>> 0;
  let pick = cat.moodSeed / 0x100000000 * total;
  for (let index = 0; index < weights.length; index++) {
    pick -= weights[index];
    if (pick < 0) {
      cat.moodIndex = index;
      break;
    }
  }
}

export function relationship(cat) {
  if (cat.family) return 'Family';
  if (cat.likes >= BEST_FRIEND) return 'Best friend';
  if (cat.likes >= 65) return 'Really likes you';
  if (cat.likes >= 45) return 'Likes you';
  return cat.likes >= 25 ? 'Getting to know you' : 'A little';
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
    befriend(cat, LIKES.feeding);
  }
}

export function tickClan(clan, dt, nearWater, prey) {
  clan.seconds += dt;
  if (clan.seconds < 0.25) return 0;
  const elapsed = clan.seconds;
  const away = clan.forestTrip?.cats ?? clan.patrol?.cats;
  for (const { name } of roster) {
    const cat = clan.cats[name];
    cat.hunger = Math.max(0, cat.hunger - NEEDS.hunger * elapsed);
    cat.thirst = Math.max(0, cat.thirst - NEEDS.thirst * elapsed);
    cat.drinking = Math.max(0, cat.drinking - elapsed);
    if (!away?.some(member => member.name === name)) {
      if (cat.thirst <= NEEDS.drinkAt) drinkIfVeryThirsty(cat);
      else if (cat.thirst <= NEEDS.low && nearWater(name)) cat.thirst = 100;
    }
    cat.happy = Math.max(0, cat.happy - elapsed);
  }
  clan.seconds = 0;
  feedClan(clan, prey);
  for (const { name } of roster) {
    const cat = clan.cats[name];
    cat.moodIn -= elapsed;
    if (cat.moodIn <= 0) {
      rollMood(cat);
      cat.moodIn = MOOD_INTERVAL + cat.moodIn % MOOD_INTERVAL;
    }
  }
  return elapsed;
}
