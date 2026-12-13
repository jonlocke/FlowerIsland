// Lore and journal text for Flower Island, kept out of main.js so the
// stories can be rewritten without touching game code. Original
// children's-story text (Jon can rewrite freely); the clan names come from
// the clan cats in cat.js. Entries unlock as events happen in main.js;
// unlocked ids persist in localStorage so the journal survives reloads.

import { SAVE_KEYS } from './saveGame.js';

export const LORE_ENTRIES = [
  { id: 'ice-runway', title: 'A grippy North Pole runway', text: 'Grippy slabs gave the North Pole runway a sandy new extension.' },
  { id: 'seagull-runway', title: 'Chips and sandbags', text: 'The coastal gulls found a chip picnic and the crew held back the tide with sandbags.' },
  { id: 'long-runway', title: 'Bruno builds a long runway', text: 'Ava brought Bruno his storm-lost supplies and the crew made the volcanic runway ready for the A320.' },
  { id: 'flower-show', title: 'The Flower Show', text: 'Grandma awarded a ribbon for the five meadow blooms, including a golden rose.' },
  { id: 'lost-kitten', title: 'The Lost Kitten', text: 'A short trail through town led to a sleepy kitten curled up in a flower basket.' },
  { id: 'flower-thief', title: 'The Flower Thief', text: 'The missing flowers led to little scout droids gathering energy for the station in the sky.' },
  { id: 'midnight-mail', title: 'The midnight post', text: 'Ava helped Snowpaw, Storm and Thistle get every letter to its stop before dawn.' },
  { id: 'parcel', title: 'Grandma and the secret garden', text: 'Grandma and the clan cats hid a Christmas message in Secret Meadow, planted one bloom at a time.' },
  {
    id: 'story',
    title: 'The island',
    text: 'Long ago, before the bridges and the roads, the sea kept every ' +
      'island like a secret. Flower Island is the prettiest of them: one ' +
      'hill, one hut with a smoking roof, one jetty of old planks, and ' +
      'meadows that bloom again every single morning. No one remembers who ' +
      'planted the first flower. The cats do.',
  },
  {
    id: 'goal',
    title: 'The first goal',
    text: 'FireStar\'s first challenge: earn 500 credits selling flowers at ' +
      'the market stall. A loose bloom pays 4 coins; a bundle of one red, ' +
      'one yellow and one blue pays 12. When the purse is full, the ' +
      'stallkeeper has a surprise for you.',
  },
  {
    id: 'clan',
    title: 'Your clan',
    text: 'Your clan is five cats strong: Bramble, Snowpaw, Storm, Thistle ' +
      'and Ember. They roam the meadows digging, licking their paws and ' +
      'chasing butterflies. A clan cat never walks alone - and now FireStar ' +
      'walks with them too. Say hello beside any of them.',
  },
  {
    id: 'stand-together',
    title: 'Stand Together',
    text: 'Briar Clan came for the island. Bramble held the West Meadow, Storm stood on the North Trail, and Ember guarded the market path. FireStar helped defend all three banners. The clan will remember the day they stood together.',
  },
  {
    id: 'stall',
    title: 'The market stall',
    text: 'The striped-roof stall by the shore is the heart of the island ' +
      'market. Sell flowers, bundles and fish there. The shopkeeper cat ' +
      'sits three cat-lengths clear of the counter and smells every bundle ' +
      'before she pays for it.',
  },
  {
    id: 'bundle',
    title: 'Flower bundles',
    text: 'At the crafting table in the hut, three flowers become one: a ' +
      'red, a yellow and a blue, tied with grass string. Bundles pay three ' +
      'times a loose bloom, which is why the stall cat always sniffs at ' +
      'them first.',
  },
  {
    id: 'rod',
    title: 'The fishing rod',
    text: 'Two hundred and fifty coins buys a fishing rod at the stall - ' +
      'once the clan\'s 500-credit goal is done. The rod is plain wood and ' +
      'old string, but it has caught every moon-high fish on this island.',
  },
  {
    id: 'fisher',
    title: 'The old fisherman',
    text: 'The old fisherman lives at the end of the jetty, where the ' +
      'planks stop and the sea begins. He has fished there forty years and ' +
      'still chases the same silver. Ask him to teach you and he will: ' +
      'watch the bobber, and strike when it dips.',
  },
  {
    id: 'fish',
    title: 'The moon-high fish',
    text: 'Moon-high fish are silver and stubborn. Eat a fresh catch at the ' +
      'hut\'s food bowl, or sell it at the stall for 6 coins. The old man ' +
      'says the best ones bite after dark, when the moon is high.',
  },
];

const STORE_KEY = SAVE_KEYS.journal;
const ALWAYS = ['story', 'goal']; // the "what to do" entries, from day one

export function loadUnlocked() {
  const set = new Set(ALWAYS);
  try {
    for (const id of JSON.parse(localStorage.getItem(STORE_KEY) || '[]')) set.add(id);
  } catch { /* first launch or private mode: the always-on entries suffice */ }
  return set;
}

export function saveUnlocked(set) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify([...set])); } catch { /* ignore */ }
}

/** Short intro shown on the splash screen (first launch and after). */
export const SPLASH_LORE =
  'You are FireStar. Five clan cats - Bramble, Snowpaw, Storm, Thistle and ' +
  'Ember - keep this island in bloom. Pick flowers, tie bundles, earn your ' +
  '500-credit goal, and learn to fish from the old man on the jetty. Press ' +
  'J for your journal.';
