import { SAVE_KEYS } from './saveGame.js';

export const QUESTS = [
  { id: 'market', name: 'The First Goal', objective: 'Earn 500 credits to unlock the fishing rod at the market.' },
  { id: 'fishing', name: 'A Moon-High Catch', objective: 'Buy a rod, learn from the fisherman, and catch a fish at the jetty.' },
  { id: 'gateway', name: 'Beyond the Gateway', objective: 'Own a fishing rod and earn 1,000 lifetime credits. Ask the stallkeeper to raise the Gateway.' },
  { id: 'flights', name: 'Island Courier', objective: 'Complete three passenger flights.' },
  { id: 'north-pole', name: 'A Ticket to the North Pole', objective: 'Board Darth Vader and land at the Icy airport.' },
  { id: 'death-star', name: 'Defend the Skies', objective: 'Defeat the Death Star after Vader is delivered to the wrong airport.' },
  { id: 'stand-together', name: 'Stand Together', objective: 'Talk to Brambleclaw and defend West Meadow, North Trail and Market Path.' },
];

const ORIGINAL_QUESTS = QUESTS.slice();
QUESTS.push({ id: 'parcel', name: "Grandma's Secret Parcel", giver: 'Grandma',
  objective: "Gather the cats' map pieces and visit Secret Meadow.", target: 5, counter: 'map pieces' });

QUESTS.push({ id: 'midnight-mail', name: 'Midnight Mail Run', giver: 'Cloudtail',
  objective: 'Deliver the cats’ letters to the meadow, wood and town at night.', target: 3, counter: 'letters' });

QUESTS.push({ id: 'flower-thief', name: 'The Flower Thief', giver: 'Greystripe',
  objective: 'Follow a trail of petals and paw prints to find the flower thief.', target: 3, counter: 'clues' });

QUESTS.push({ id: 'lost-kitten', name: 'The Lost Kitten', giver: 'Thistlepaw',
  objective: 'Follow Leafkit’s clues on Flower Island to open the bridge to town.', target: 3, counter: 'clues' });

QUESTS.push({ id: 'flower-show', name: 'The Flower Show', giver: 'Squirrelpaw',
  objective: 'Pick one bloom from each meadow and show Grandma your collection.', target: 5, counter: 'meadow blooms' });

QUESTS.push({ id: 'long-runway', name: "Bruno's long runway", giver: 'Bruno',
  objective: 'Fetch Bruno’s runway materials, then bring 600 credits for the crew.', target: 3, counter: 'crates' });

QUESTS.push(
  { id: 'ice-runway', name: "Bruno's grippy ice runway", giver: 'Bruno',
    objective: 'Fetch grippy slabs and bring 400 credits for the ice runway.', target: 2, counter: 'grippy slab crates' },
  { id: 'seagull-runway', name: "Bruno's seagull runway", giver: 'Bruno',
    objective: 'Move the gulls and fetch sandbags, then bring 400 credits for the crew.', target: 2, counter: 'sandbags' },
);

QUESTS.push({ id: 'shadowclan-invasion', name: 'ShadowClan at the North Trail', giver: 'Greystripe', // [WORK-159]
  objective: 'Meet Greystripe on the North Trail and drive off the ShadowClan patrol.' });

const KEY = SAVE_KEYS.quests;
const LEGACY_KEY = SAVE_KEYS.legacyQuests;
const QUEST_BY_ID = new Map(QUESTS.map(quest => [quest.id, quest]));
const OLD_PARCEL_CAT_NAMES = new Map([
  ['Bramble', 'Brambleclaw'], ['Snowpaw', 'Cloudtail'], ['Storm', 'Greystripe'],
  ['Thistle', 'Thistlepaw'], ['Ember', 'Squirrelpaw'],
]);

export function createQuestLog(storage, onChange = () => {}) {
  const known = new Map();
  const steps = new Map();
  let legacy = {};
  let earnings = 0;
  let passengerFlights = 0;
  let endingSeen = false;
  try { legacy = JSON.parse(storage?.getItem(LEGACY_KEY) || '{}')?.quests ?? {}; } catch { /* optional legacy data */ }
  try {
    const saved = JSON.parse(storage?.getItem(KEY) || 'null');
    for (const [id, status] of Object.entries(saved?.quests ?? legacy)) {
      if (!QUEST_BY_ID.has(id) || (status !== 'active' && status !== 'complete')) continue;
      known.set(id, saved ? status : 'active'); // v1 did not distinguish imported flags from actual completion
    }
    for (const [id, values] of Object.entries(saved?.steps ?? {})) {
      if (!QUEST_BY_ID.has(id) || !Array.isArray(values)) continue;
      const current = id === 'parcel' ? values.map(value => OLD_PARCEL_CAT_NAMES.get(value) ?? value) : values;
      steps.set(id, new Set(current));
    }
    if (Number.isSafeInteger(saved?.earnings) && saved.earnings >= 0) earnings = saved.earnings;
    if (Number.isSafeInteger(saved?.passengerFlights) && saved.passengerFlights >= 0) passengerFlights = saved.passengerFlights;
    endingSeen = saved?.endingSeen === true;
  } catch { /* bad or unavailable storage */ }

  function save() {
    try {
      storage?.setItem(KEY, JSON.stringify({ quests: Object.fromEntries(known), endingSeen, earnings, passengerFlights, steps: Object.fromEntries(Array.from(steps, ([id, values]) => [id, [...values]])) }));
    } catch { /* progress remains available for the current session */ }
    onChange();
  }

  function update(id, status) {
    if (!QUEST_BY_ID.has(id) || known.get(id) === 'complete' || known.get(id) === status) return;
    known.set(id, status);
    save();
  }

  return {
    discover: id => update(id, 'active'),
    complete: id => update(id, 'complete'),
    status: id => known.get(id),
    clearSteps(id) { if (steps.delete(id)) save(); },
    count: (id, prefix = '') => [...(steps.get(id) ?? [])].filter(step => String(step).startsWith(prefix)).length,
    hasStep: (id, step) => steps.get(id)?.has(step) ?? false,
    step(id, step, { beforeDiscovery = false } = {}) {
      const status = known.get(id);
      const canTrack = status === 'active' || (beforeDiscovery && !status && QUEST_BY_ID.has(id));
      if (!canTrack || steps.get(id)?.has(step)) return false;
      if (!steps.has(id)) steps.set(id, new Set());
      steps.get(id).add(step);
      save();
      return true;
    },
    legacyStatus: id => legacy[id],
    recordEarnings(amount) {
      earnings += amount;
      save();
      return earnings;
    },
    get earnings() { return earnings; },
    recordPassengerFlight() {
      if (passengerFlights >= 3) return;
      passengerFlights++;
      known.set('flights', passengerFlights === 3 ? 'complete' : 'active');
      save();
    },
    get passengerFlights() { return passengerFlights; },
    get entries() { return Array.from(known, ([id, status]) => ({ ...QUEST_BY_ID.get(id), status })); },
    get allComplete() { return ORIGINAL_QUESTS.every(quest => known.get(quest.id) === 'complete'); },
    get endingSeen() { return endingSeen; },
    finishEnding() {
      if (endingSeen || !ORIGINAL_QUESTS.every(quest => known.get(quest.id) === 'complete')) return;
      endingSeen = true;
      save();
    },
  };
}
