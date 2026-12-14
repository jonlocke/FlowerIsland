// Lore and journal text for Flower Island, kept out of main.js so the
// stories can be rewritten without touching game code. Original
// children's-story text (Jon can rewrite freely); the clan names come from
// the clan cats in cat.js. Entries unlock as events happen in main.js;
// unlocked ids persist in localStorage so the journal survives reloads.

import { SAVE_KEYS } from './saveGame.js';

export const LORE_ENTRIES = [
  { id: 'clan-names', title: 'Growing into a Clan name',
    text: 'Each cat has their own first part of a name. A kitten ends in -kit, like Leafkit. An apprentice trains with a mentor and ends in -paw. Warriors and medicine cats earn their own endings, like Cloudtail or Brambleclaw. A leader ends in -star. Firestar leads the Clan and has nine lives. When a leader loses their last life, their deputy takes care of the Clan as its next leader.' },
  { id: 'ice-runway', title: 'A grippy North Pole runway', text: 'Grippy slabs gave the North Pole runway a sandy new extension.' },
  { id: 'seagull-runway', title: 'Chips and sandbags', text: 'The coastal gulls found a chip picnic and the crew held back the tide with sandbags.' },
  { id: 'long-runway', title: 'Bruno builds a long runway', text: 'Ava brought Bruno his storm-lost supplies and the crew made the volcanic runway ready for the A320.' },
  { id: 'flower-show', title: 'The Flower Show', text: 'Grandma awarded a ribbon for the five meadow blooms, including a golden rose.' },
  { id: 'lost-kitten', title: 'The Lost Kitten', text: 'Firestar followed the clues to Leafkit, curled up in a basket. He brought her home to Sandstorm and Squirrelpaw.' },
  { id: 'flower-thief', title: 'The Flower Thief', text: 'The missing flowers led to little scout droids gathering energy for the station in the sky.' },
  { id: 'midnight-mail', title: 'The midnight post', text: 'Ava helped Cloudtail, Greystripe and Thistlepaw get every letter to its stop before dawn.' },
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
    text: 'Firestar\'s first challenge: earn 500 credits selling flowers at ' +
      'the market stall. A loose bloom pays 4 coins; a bundle of one red, ' +
      'one yellow and one blue pays 12. When the purse is full, the ' +
      'stallkeeper has a surprise for you.',
  },
  {
    id: 'clan',
    title: 'Your clan',
    text: 'Firestar leads the Clan. Brambleclaw, Cloudtail, Greystripe, Thistlepaw and Squirrelpaw roam the island. ' +
      'Sandstorm looks after the kits in the nursery. She and Firestar are Squirrelpaw and Leafkit’s parents.',
  },
  {
    id: 'stand-together',
    title: 'Stand Together',
    text: 'Briar Clan came for the island. Brambleclaw held the West Meadow, Greystripe stood on the North Trail, and Squirrelpaw guarded the market path. Firestar helped defend all three banners. The clan will remember the day they stood together.',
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
const ALWAYS = ['story', 'goal', 'clan-names']; // the "what to do" entries, from day one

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
  'You are Firestar, leader of the Clan. Sandstorm looks after your kits, Squirrelpaw and Leafkit. ' +
  'Pick flowers, tie bundles, earn your ' +
  '500-credit goal, and learn to fish from the old man on the jetty. Press ' +
  'J for your journal.';
