# Changelog

All notable changes to this project are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/).

## [Unreleased]

- WORK-283 — Adds the private Tess tool "fred" (tools/fred/): a stdlib-only Python Tools class that health-checks the fred.lan:8080 nginx load balancer and fingerprints which llama.cpp backends answer, lists those backends, submits opencode coding jobs to the Fred machine over SSH (shlex-quoted arguments, a remote timeout wrapper, and an EXIT trap that emits a completion marker on every exit path), and polls/collects job status and output with atomically published, lock-synchronised job records; it never stores, prints or requires secrets.

- WORK-218 adds multiplayer connection logs and rotation without recording room join codes or relay secrets.

- WORK-211 — Flower Island multiplayer now runs through the production container's same-origin /api/mp route, with existing browsers migrated from the missing localhost relay (src/multiplayer.js, scripts/staticServer.mjs, Dockerfile).
- WORK-208 — Flower Island Docker helper now offers LAN-default publishing, a loopback-only option and a Private-profile firewall rule scoped to the local subnet (scripts/game-container.ps1, README.md).

- Flower Island now has a production Docker workflow: a multi-stage image builds the bundle and serves dist/ on port 5176 with a dependency-free Node static server; the published port binds to GAME_BIND_ADDRESS (default 0.0.0.0; 127.0.0.1 for local-only) while the in-container server listens on every interface so Docker can forward, plus docker:up / docker:down npm scripts, a compose health check and documented LAN/mobile use; an interrupted download now closes its file stream so aborted clients cannot leak file handles (Codex review); this replaces the WORK-201 dev-server container (WORK-205).
- Added a Docker Compose workflow for building, running and verifying Flower Island with its multiplayer relay and a persistent feedback volume (WORK-201).
- Flower Island now has optional multiplayer: a "Play with friends" panel on the ESC screen hosts a game with a 4-letter join code, friends join with that code from another device and appear as name-tagged cats with join/leave messages, backed by a dependency-free relay (`npm run multiplayer`, dev server at /api/mp) with a configurable server address (WORK-182).
- Multiplayer review fixes: the relay now requires a per-participant secret on every send, so a public player id alone no longer authorises posts, and a session stays on the relay URL it joined with, so saving a new server address mid-game cannot split the event stream from the position sends, and excess flood sends now get a closed 429 response instead of a hanging request (WORK-182).
- The ESC ("Click to play") screen now has a 💬 message-the-devs button on the dev server: it opens a Feedback dialog (name, Bug/Idea/Praise, message, contact) and saves notes to the gitignored feedback/feedback.jsonl via the Vite dev server, readable with `npm run feedback` (WORK-180).
- Joining a clan patrol while sunbathing now ends the sunbathe session and restores the third-person camera (WORK-169).
- Switching worlds with the rowing boat aboard berths the boat at the jetty instead of leaving it adrift (WORK-169).
- Collision in the expanded town area now includes village buildings, so Firestar can no longer walk through house walls (WORK-169).
- Expansion terrain at or below water level now splashes like water instead of being walked on dry (WORK-169).
- Switching worlds while crew are aboard unseats them before the new world's visibility is applied, so the girl pilot and fisherman reappear correctly (WORK-169).
- Hovering aircraft clamp to the terrain or water surface at centre and wingtips, so hover can no longer sink into terrain or sea (WORK-169).
- Skipping the intro while the world is still loading hands off to the splash at once, and a cinematic that mounts late is disposed instead of playing over the splash (WORK-169).
- ShadowClan now invades the North Trail: Greystripe's new quest leads Firestar into a patrol fight with clanmate allies, swipe/pounce/dodge combat, a nine-lives HUD, and a Bluestar StarClan cutscene when a life is lost (WORK-159).

- The first time Town island unlocks, a skippable once-per-save cinematic plays: the island rises out of the sea with dust, splashes, foam rings and a low rumble while the camera swoops in and orbits it, then a "Town Island" title card fades in and control hands back. Replayable with the Shift+T debug shortcut or window.__game.playTownIslandRise() (WORK-158).

- Fishing now has a ginger paw swipe, darting fish under rippling water, splashes, near-miss wobbles, catches that fly onto the bank, and a gentle difficulty ramp.

- Patrol cats spread out, meander, and briefly stop to sniff or look around before catching up, with space between cats on the way to each stop and back to camp.
- Very thirsty clanmates refill Thirst and briefly show a Drinking mood. Patrol cats drink at the Town Wood pond.
- Choose one to three cats for a hunting patrol with touch or keyboard, with three cats selected by default.
- Greystripe starts as a best friend, and Sandstorm, Leafkit and Squirrelpaw show Family with full hearts in new and existing saves.
- Hunting patrols lead Firestar between marked stops at the Town Wood thicket, sunny rocks, pond and border before returning to camp.
- Camp's signed fresh-kill pile shows voxel prey and grows or shrinks as the Clan adds or eats prey.
- Joined patrols have a 30% chance of meeting Thimblefern of Pebblebank Clan, with a choice to chase them home in a short scuffle or help their paw and gain favor with the patrol.

- Clan hunger and thirst now drain visibly in the open roster, and each clanmate rolls a new mood about once a minute based on their needs. Helping clanmates fills their friendship hearts, which carry over from existing Clan saves.

- Fixed the horizon artifact in Low graphics mode by keeping the painted sky dome inside the camera’s view range.

- Added Ava’s Clan HUD button and roster with portraits, ranks, personalities, needs, relationships and moods.
- Clanmates get hungry and thirsty, drink near water, and eat from the fresh-kill pile. Needs, relationships and prey are saved.
- The Clan panel can send a hunting patrol that comes home with fresh-kill, or take Firestar along to Town Wood once the bridge opens.
- Added bird climbing, mouse stalking and fish paw-swiping games and sunny rocks for a rest with Squirrelpaw in Town Wood.
- Added rabbit sprints, squirrel branch hopping, vole burrows, frog lily-pad leaps and shrew scent trails.
- Greystripe is the Deputy, and Cinderpelt is the Medicine Cat. Visit her herb nook or ask her for help from the Clan panel to lift clanmates’ moods.

- Moved graphics quality out of Inventory into Settings, available from the HUD gear and touch Menu with the same saved preference and apply/reload behavior.

- Touch hints, dialogue instructions and splash help name the on-screen controls and update when input mode changes.
- First-person movement gets closer to scenery, and flower picking reaches low blooms just ahead.
- Continue skips the intro on existing saves, while new games and Restart retain Skip Intro.
- The touch ! menu shows nearby hut and stall actions, and its badge dims when only general actions are available.

- The shopkeeper and unlocked T or touch Menu summons place the Gateway on clear land ahead of the cat.

- Added touch drag camera look on the game background with simultaneous joystick movement.

- Added first-gesture fullscreen and a HUD toggle with a saved opt-out, plus landscape Home Screen settings and safe-area layouts.

- Suppressed game text selection, touch callouts, browser drag and double-tap zoom while preserving form editing and panel scrolling.

- Clustered meadow flowers into one to four individually pickable stems while preserving species stock and dawn regrowth in src/flowers.js

- Raised and shortened the ground orbit against terrain and village buildings with eased recovery in src/main.js

- Added Firestar slope pitch, downhill momentum, steering, seated pose and a short puff in src/main.js and src/cat.js

- Matched scenery roots to the rendered expansion triangles, corrected fir offsets and added slope foundations and a debug audit in src/islandExpansion.js, src/townWood.js, src/islandVillages.js, src/buildingKit.js and src/main.js

- Documented the Flower Town visual standard, with reference links in docs/STYLE.md, README.md and Features-and-fixes.md

- Added instanced branch structure, layered crowns, orchard fruit and weeping willows in src/islandVillages.js

- Rebuilt four villages with shared Flower Town timberwork, roofs, shopfronts, festive details and landmark signs in src/buildingKit.js, src/flowerTown.js and src/islandVillages.js

- Added twin-stick touch movement, turn, tap-to-jump, two-stick running, action arcs, and Menu and More panels. Moved NPC, shop and stall dialogues below the desktop HUD buttons and to the upper centre on touch (WORK-148).
- Restored desktop pointer lock and mouse look on touchscreen and pen tablet PCs, with automatic switching between touch and desktop controls (WORK-147).
- Combined the touch, PA-24 and night sky, and village and orchard work into one PR. Lower graphics tiers reduce village and orchard detail.

### Flight world quest markers and signposts (WORK-149)

- Replaced Bruno's "!" town sign with the rotating question-mark quest marker in src/buildersYard.js and src/runwayJobs.js.
- The Flight world terminal signs now use Flower Island's weathered timber townSign style in src/airportArchitecture.js.
- A newly discovered quest bounces and glows on the Quests button with a count badge and a "New quest!" toast; quests restored from the save do not animate in src/main.js.
- Quests revealed by the load-time save migration now load silently: the seen-quest snapshot is re-seeded after the migration and announcements only switch on afterwards, so an older save that restores quests no longer toasts them in src/main.js.

### Aircraft and night sky (WORK-146)

- Aligned the PA-24 wheel line with the runway and concealed occupants of the sealed cabin in src/aircraft.js and src/main.js.
- Refined the canopy, spinner and tail details on the low-poly N5611P airframe in src/aircraft.js and public/models/pa24-11p.glb.
- Added hinged PA-24 gear that folds after liftoff and extends before touchdown in src/aircraft.js.
- Centred the existing 700-point starfield on the active camera in src/skyCycle.js and src/main.js.
- Added four gold stripes to each shoulder board in src/girlPilot.js.

### Flower Island touch devices (WORK-145)

- Documented how a future multiplayer host can reuse player intents and move from the PC to hosted operation.
- Enabled tailnet hostnames for Vite dev and preview and documented phone play in PHONE.md.
- Added iOS safe-area and audio handling, a phone rotation hint, and Home Screen metadata and icons.
- Added automatic phone and tablet graphics tiers and a quality override under Inventory.
- Added touch walking, camera drag, ground and flight controls, and a shared player input interface.
- Kept interactive dialogue fixed on screen and paused the idle camera while it is open.

### North shore villages and orchards

- Four new satellite villages on the northern Flower Island shore (Willow
  Hollow, Millbrook, Stonefield and Longmoor): clusters of Flower Town style
  cottages with snowy roofs, chimneys and lit windows, joined to each other
  and to the town road by dirt tracks.
- Orchard rows of apple trees now line both sides of the road to town.
- Extra trees and bushes green up the bare northern plains, kept clear of
  roads, meadows, woodland and village centres.

### Flower Island Christmas polish, Round 4

- Restyled Christmas signs with weathered wooden boards, posts and painted lettering.
- Rebuilt the Flower Town bridge with jetty planks, pilings and sagging rope rails.
- Gave sunflowers curved stems, drooping seed heads and varied poses.
- Replaced Clan quest signs with rotating, translucent question marks that disappear when a quest is accepted.
- Added a Town island wood with firs, berry shrubs and linked trails.

### Ava's Christmas
- Rescuing Leafkit opens the bridge to a snowy Alpine village, surrounded by misty meadow hills.
- The old fisherman sells a rowing boat for 50 coins. Row around Flower Island, land on its beaches, and pick Water Lilies from patches that regrow in a minute.
- Firestar leads the renamed Clan. Visit Sandstorm and their daughters in the nursery, and read how Clan names, mentors and deputies work in the journal.
- Added Ava's Tark Flower, Dark Flower, Pine Flower, Sun Flower and Water Lily, with a collection in the inventory and a rowing boat at the jetty.
- Rebuilt Flower Town with snowy shops, a cottage for Grandma, and an illuminated Christmas square.
- Find Mia at the signed flight hangar beside Bruno on the volcanic island and board your selected aircraft on the runway.
- Refined meadow flowers, quest clues and the PA-24, Citation, Harrier and A320 models.
- Added a rippling shield, illuminated hull and an expanding ring before the finale fireworks.
- Explore the northern Flower Island expansion, five meadows and Flower Town.
- Pick five new flower species and help Grandma and the clan cats through five saved quests.
- Fly the Citation, Harrier and A320, with saved aircraft, wallet and hut-safe savings.
- Help Bruno extend all three runways and buy cosmetic upgrades at his yard.
- Vader waits at volcanic and coastal airports. The finale now has shield, turret and core phases followed by AVA fireworks.

### Added
- "Stand Together" island defence, item 35 (`src/islandDefense.js`, new):
  talk to Bramble near the spawn and choose "Defend Flower Island" — an
  opening cutscene introduces the Briar clan, then three waves (West Meadow
  with Bramble, North Trail with Storm, Market Path with Ember) attack while
  the ally cats fight back. Press E near each banner to rally that site's
  ally, swipe with Mouse 1 / F to pounce rivals, and keep the shared banner
  strength above zero; if the banners fall, talk to Bramble to retry. Victory
  plays a clan cutscene and fanfare, unlocks the "Stand Together" journal
  entry (`src/lore.js`) and awards a one-time 180-credit reward.
- Barrel rolls in the Death Star fight (`src/main.js`): X performs one full
  aerobatic roll while airborne during the encounter; the hint lists the
  control, and retry, victory and world changes clear the gate.
- Headlamp for sale at the Flower Island stall (`src/main.js`): costs 80
  credits, ownership persists in localStorage (`voxel-headlamp-owned`), and H
  toggles a warm SpotLight beam that follows FireStar — only in the Flower
  Island world and only after dark, switching itself off at daylight.
- A purple flower on Flower Island (`src/flowers.js`): one special bloom that
  sells for 8 credits (double the normal price), glows at night and regrows at
  dawn; it counts toward the backpack and earnings, while bundles still need
  red + yellow + blue.
- Original soundtracks for the intro and the forest outro
  (`src/intro/soundtrack.js`, new): the two scores share a theme and follow
  the cutscene timeline; sound is enabled when the browser blocks autoplay,
  and skipping, completing or disposing a cutscene stops its audio.
- Forest outro cutscene (`src/main.js`, `playForestOutro()`): immediately
  after the Death Star is destroyed, a scored 19-second scene shows Ava and
  Dad back in human form walking the Delamere Forest trail with Baxter —
  Ava: "Wow, no one will ever believe what we've been through." Victory is
  saved when the last shot hits, so skipping the film still preserves
  completion, and the player continues exploring Flower Island afterwards.
- Shoot down the Death Star from the plane (`src/deathStar.js`, new): the
  encounter's voxel Death Star (hull, seam, dish with glowing core) hangs
  within 80 units — aim the plane at the glowing target and click or press G
  to fire (double pew, own combat score). Five hits destroy it and cut to
  Vader shaking his raised arms before the outro. Hitting the sea, running
  out of time or pressing Esc offers R to retry at the same airport; retries
  never repeat the delivery payout.
- Death Star encounter cutscene (`src/main.js`): delivering to the wrong
  airport with Vader aboard queues a 15-second confrontation outside the
  terminal once passengers disembark — Vader complains about the wrong
  airport, raises both arms to summon the Death Star into the sky, and FireStar
  says "Don't worry, Dad. I've got this" before boarding. Vader and Dad speak
  in overhead bubbles (Vader voiced when an English system voice is
  available); input is suspended during the scene and flight resumes with Ava
  and Dad seated.
- Darth Vader's North Pole bonus quest (`src/main.js`): the first landing at
  the icy (North Pole) island with all four aboard pays the normal
  passengersAboard × 100 plus a one-time 500-credit bonus, sets a persisted
  story flag (`voxel-vader-delivered` in localStorage, stored separately from
  passenger payouts), and the boarding/unlock messages now say he wants the
  North Pole. Later 4-aboard icy arrivals pay only the normal fare. Adds
  `__game.vaderDelivered` / `__game.setVaderDelivered` debug hooks.
- Darth Vader is unlocked as a fourth passenger after three successful
  passenger deliveries (`src/aircraft.js`, `src/passengerWalk.js`,
  `src/main.js`): the delivery count persists in localStorage and cancelled
  flights never count. Once unlocked he joins the existing waiting, boarding
  and disembarking flow — a fourth figure on each airport bench, a fourth
  walker to the plane and a fourth seat in the fuselage — and each delivered
  flight pays 400 credits instead of 300.
- The opening Three.js cutscene now plays before the splash on game launch
  (`src/intro/`, `src/main.js`, `index.html`): the 160 s Delamere Forest
  sequence (createIntro + mountIntro + timeline from the integration ZIP)
  plays in a full-viewport layer while `#overlay` stays hidden, with a
  keyboard-accessible, auto-focused Skip Intro button and flash intensity
  capped under `prefers-reduced-motion`. Natural end, Skip Intro and a cut
  scene load failure all share one handoff that disposes the intro renderer
  and restores the splash; the intro never replays within a page session, and
  gameplay, camera and pointer-lock input are gated while it plays.
- Forests on the flight-world islands (`src/flightWorld.js`): procedural
  placement (`planForest()`) seeds 20-35% tree coverage per island —
  measured 23.3% volcanic, 27.1% icy, 22.7% coastal — with snow-dusted firs
  on the icy island and broadleaf elsewhere. Trees keep airports, runways,
  approach corridors, piers and lakes clear, merge into per-cell meshes for
  frustum culling, and are distance-culled each frame
  (`updateForestCulling()`, 380-unit threshold) so the frame rate holds.
- The flight-world aircraft is now Leah's PA-24 glTF model
  (`public/models/pa24-11p.glb`, loaded in `src/aircraft.js`): the box
  placeholder hides behind a scaled and re-oriented glTF airframe with a
  spinning propeller; the cockpit seats, landing-light rig and seated
  passengers are refit to the new fuselage, and the placeholder remains a
  fallback if the model fails to load.

### Changed
- Fox speed-boat models refined (`src/foxBoats.js`): the curled tail is
  fatter and reads from a distance, the windscreen sits taller on the
  gunwale at a steeper rake, and the life vest is a brighter safety orange
  that stands out against all three fox coats (red, arctic, silver). The
  boats also kick up two bow spray fins of foam that stay invisible at
  cruising speed and fade in, growing with the boat, once past ~4.5 u/s —
  so rushes to the pier and flight-world passages trail white water.
- The sea now extends 10 blocks beyond the island in every direction
  (`SEA_MARGIN` in `blender/make_world.py` and `scripts/make_world.mjs`,
  `public/models/world.glb` regenerated): boats and the shoreline read
  correctly around Flower Island instead of ending at the old world edge.
- A/D are reversed while flying (`src/main.js`): D now rolls right and the
  coordinated yaw turns right (previously D banked left). Ground controls are
  unchanged — the reversal applies to flight roll only.
- Icy-world conifers replaced (`src/islandTrees.js`): the single triangular
  snowy fir is now one of four variant silhouettes (broad droop to narrow
  spire) with jittered tiers, snow-dusted whorls and per-tree size and shape
  jitter, so the icy island reads as a forest instead of a row of cones.

### Fixed
- Cancelling a flight now clears the selected destination (`src/main.js`,
  PR #4 review): `cancelFlight()` resets `flightMode.destination` so the next
  takeoff can pick a new destination instead of being locked out.
- The E key no longer opens ground dialogue while flying (`src/main.js`,
  PR #4 review): E is the throttle-up key in flight; `tryInteract()` is
  skipped whenever `flightMode.active`, so the co-pilot/fisherman dialogue
  cannot pop up mid-flight and release pointer lock.
- The girl pilot no longer has a moustache (`src/girlPilot.js`): the bangs
  strip was positioned at y = 0.04 on the head group, which is mouth height
  (nose y = 0.06, eyes y = 0.14), so the wide brown band across the face
  read as a moustache. Moved to y = 0.21 (the hairline, just below the hair
  top at y = 0.22) where bangs belong.
- The aircraft no longer flies straight through the ocean
  (`src/aircraft.js`): dipping below y = 0.9 over open water bounces the
  plane back airborne — altitude clamps at the waterline, the nose pitches
  up to 0.35 rad and the bank is damped to 30%, with a 0.6 s cooldown so one
  dip cannot bounce twice. An `overLand()` check against the island
  positions and `ISLAND_RADIUS` (now exported from `src/flightWorld.js`)
  keeps the bounce out of island terrain, where landing and takeoff happen
  at low altitude.
- The aircraft no longer spawns 90° off in the middle of the runway
  (`src/aircraft.js`, `src/main.js`): it now starts at the beginning of the
  runway (west end, one unit inside the edge) with its nose pointing east
  down the runway, so takeoff runs along the runway. A `runwaySpawn()` helper
  with `RUNWAY_SPAWN_OFFSET` / `RUNWAY_SPAWN_YAW` constants is shared by all
  three spawn sites (boarding, flight cancel, flight-world entry), and
  `aircraft.reset()` now takes a yaw so the airframe heading matches the
  physics state from the first frame.
- Boarding the aircraft no longer puts the girl on top of it: both she and
  the fisherman now sit in the plane's cockpit (`src/aircraft.js`,
  `src/fisherman.js`, `src/girlPilot.js`, `src/main.js`). The closed glass
  canopy is replaced by an open flight deck with a raked windscreen and two
  seats; pressing E to board seats the girl on the left and the fisherman on
  the right, and both are re-parented to the airframe so they pitch, roll and
  bank with the plane. They sit in bent-leg poses — the fisherman stows his
  rod, line and bobber — and the girl gets a seated idle with breathing and
  head glances. Esc, landing, cancelling a flight or switching worlds un-seats
  the crew and returns them to standing poses on the ground.
- Flight pitch and roll controls are no longer reversed (`src/aircraft.js`):
  the aircraft model's nose is +Z and Three.js right-hand rotations tilt the
  nose down for positive X and raise the right wing for positive Z — the
  opposite of the physics signs — so pitch and roll are now negated when
  applied to the airframe rotation. W pitches the nose up and D banks the
  right wing down with a coordinated turn.
- Autoland actually lands the plane now (`src/aircraft.js`, `src/main.js`):
  the approach gate capped altitude at y<20, which blocked arrivals at the
  route-arc altitude, so it is widened to dist<20 and y<40. Pressing L now
  engages a real auto-landing glide (`aircraft.beginAutoland`): the plane
  levels out, ignores the controls, glides to the runway centre, descends and
  touches down. `main.js` finalises the landing with `finishLanding()`, which
  awards the passenger payment, ends flight mode and teleports the player to
  the runway.
- The night sky no longer tears at +/-180° (`src/islandHorizon.js`): the
  nebula noise and the star field sampled an azimuth angle that wrapped at
  the horizon seam, leaving a vertical tear; both now sample the seamless
  3D view direction instead, so the sky is continuous at every yaw.
- The fishing line and bobber no longer float in the air after a flight
  (`src/main.js`): returning to Flower Island re-showed the rod rig
  unconditionally; visibility now follows the fishing phase, so the line and
  bobber stay hidden unless a line is actually cast.

### Added
- Passengers now exit the aircraft at the destination and walk back into the
  terminal (`src/passengerWalk.js`, `src/main.js`): after a successful
  landing the three delivered passengers leave the plane and walk along the
  reversed boarding route — down past the wing tip, along the south side of
  the fuselage, across the apron — and disappear into the terminal doorway
  as if they went back inside.
- Waiting passengers inside each airport terminal (`src/aircraft.js`,
  `src/main.js`): a wooden bench along the north wall of the terminal holds
  three seated box-figure passengers (same coat colours as the walking
  passengers). The crowd is hidden while boarding (they "are" the ones
  walking to the plane) and re-shown when the flight is un-boarded or
  cancelled.
- Pilot salute in the flight world (`src/girlPilot.js`, `src/main.js`): when
  the girl pilot is on the ground (not seated in the cockpit), left-clicking
  makes her raise her right hand to the peak of her cap in a crisp military
  salute, hold for 0.8 seconds, then return to rest. The paw swipe and pounce
  are disabled while in the flight world so the click does the salute instead.
- Third-person mouse-wheel zoom (`src/main.js`): in third person, scrolling the
  mouse wheel zooms the chase camera in and out between 2.5 and 10 units behind
  the character, with the distance clamped and reset to the default whenever
  third person is toggled on.
- Landing lights on the aircraft that come on automatically at night
  (`src/aircraft.js`, `src/main.js`): a SpotLight (0xfff3c0, 260 candela,
  70-unit range) mounted under the nose and aimed forward-downward by a
  child target object, plus a small lens mesh (MeshBasicMaterial) that
  lerps from dark grey to warm yellow with the night factor. The render
  loop drives `setLandingLights(dayNight.getNight())` every frame while in
  the flight world, so the lights fade in at dusk and out at dawn without
  any player input. A `landingLights()` debug hook returns the current
  intensity and lens colour for testing.
- Passengers now walk out of the airport to the plane when boarding
  (`src/passengerWalk.js`, `src/main.js`): three box-built passengers leave
  the terminal doorway and walk to the parked aircraft along a short path
  beside the runway, staggered a fraction of a second apart, with swinging
  legs and arms. Each arrival reveals one more seated passenger in the
  fuselage, so the cabin fills as they board. Taking off early cancels the
  walk and seats the remaining passengers instantly; unboarding, cancelling
  or switching worlds hides any still-walking passengers.
- The hut has front steps and a front door: a 2-wide plank landing and step
  now lead up to the doorway from the lawn (world voxels in both
  `scripts/make_world.mjs` and `blender/make_world.py`, so they are walkable
  and each row rises at most one block), and a hinged wood door panel with a
  brass knob fills the doorway hole (`src/house.js`). The door swings open
  automatically when FireStar walks up and closes behind her.

### Changed
- The camera now orbits the player while the splash screen is up or a
  conversation bubble is open, and the mouse can't steer it
  (`src/main.js`): a `cameraCinematic()` helper (overlay visible or
  `dialogueOpen`) gates the mouse-wheel and mouse-move handlers so they do
  nothing during the splash / dialogue, and `updateCamera()` forces the
  third-person orbit camera even in first-person mode while cinematic, so
  the view slowly circles the player instead of sitting at eye height.
  Pressing bye closes the bubble and normal controls resume immediately.
- The aircraft now turns back when it flies past the world boundary
  (`src/aircraft.js`): a `WORLD_BOUNDARY` of 180 units (the ocean plane is
  400×400, so the world extends to ±200) means that once the plane flies
  beyond that radius from the origin it automatically banks and turns back
  toward its destination (or the origin if none is set) at 2 rad/s, levelling
  the roll, so the player can't get lost over open ocean.
- The day/night cycle runs 4× faster (`src/skyCycle.js`): `CYCLE_SECONDS`
  dropped from 1500 to 375, so a full day-plus-night cycle now takes 6.25
  minutes instead of 25, making the lighting changes much more visible during
  play.
- The airport terminal now stands abeam the runway instead of at its east
  end (`src/main.js`, `src/passengerWalk.js`, `src/aircraft.js`): the
  terminal group sits on the north side of the runway and is rotated 90° so
  the doorway and window band face the runway, with the ticket desk and the
  walking passengers' path re-anchored to the new doorway. Boarding, takeoff
  and landing are unchanged.
- The girl pilot now has long brown hair and a pilot cap
  (`src/girlPilot.js`): a back panel and longer side locks of hair reach her
  shoulders, and a leather-brown cap with a dark band, black peak and gold
  badge sits on top, moving with her head glances.
- The hut has real windows (`src/house.js`): glazed panes with wood frames,
  sills and cross muntin bars now fill the five window holes in the hut walls
  (two flanking the front door, one on each side wall, one on the back wall).
  The glass is transparent and does not cast shadows, so the lantern light
  still escapes through the windows at night.
- The player character is named FireStar in all user-facing text
  (`src/lore.js`, `index.html`, `src/main.js`): the splash lore opens with
  "You are FireStar.", the start-overlay control hints say "orbit FireStar",
  "turn FireStar" and "see FireStar", the journal's goal and clan entries are
  rewritten around her, and the fishing / world messages that used to say
  "the cat" now say FireStar. Internal identifiers and code comments are
  unchanged.
- Third-person look-down is no longer inverted (`src/main.js`): in third
  person, moving the mouse down now arcs the orbit camera up and over the
  cat (look-down, matching first person) instead of dipping the camera
  toward the ground.
- Airport terminals are hollow, walkable buildings (`src/aircraft.js`): a
  7×6 footprint with 0.2-thick walls, a doorway on the west face where the
  runway butts up, glass window bands on the north and south walls and a
  roof with an overhang. The floor mesh is named `flight_terminal_floor` so
  the flight-world ground test counts it, and the walls block movement via
  the existing collision raycasts, so the character can walk in through the
  door. The ticket counter and control tower were repositioned around the
  new footprint.
- Flight-world islands are bigger (`src/flightWorld.js`): `ISLAND_RADIUS`
  raised from 15 to 24 (plateau radius 14.4, terrain plane 54×54), so each
  volcanic / icy / coastal island reads as a real region from the air. The
  runway, airports, return monolith and theme props all still fit inside the
  plateau; ocean size, island spacing and Flower Island are unchanged.
- The flight camera now follows the airplane (`src/main.js`): while airborne
  the camera smoothly lerps behind the aircraft's heading at a wider chase
  distance (9 units) instead of tracking the synced player position. The blue
  route line is now a 33-point parabolic arc in world space, parented to the
  flight world (not the rotating airframe) and re-shaped every frame from the
  aircraft toward the destination, with the bow growing on longer legs
  (`src/aircraft.js`). `aircraft.reset()` now also zeroes the heading, so each
  new flight starts down the runway instead of inheriting the last flight's.
- Third person is now the default view on launch (`src/main.js`): the game
  opens behind the cat avatar facing the hut (V still toggles first person;
  mouse up/down arcs the orbit pitch over the cat, as above). Picking works
  in both views, so no forced switch is needed.

### Added
- Ticket-counter assistant NPC at each flight-world airport
  (`src/aircraft.js`, `src/main.js`): a box-built agent (blue jacket, cap)
  stands behind the ticket counter inside the terminal. Walk up and press E
  to open a voice bubble with options for destinations, boarding
  instructions, chat and bye. `talkTarget()` and the bubble anchor now use
  world positions, so NPCs nested under an airport group work like the
  scene-root NPCs.
- Foxes in speed boats around Flower Island (`src/foxBoats.js`,
  `src/main.js`): three foxes (red, arctic, silver) ride little speed boats
  on the sea — cruising lazily, randomly bursting at full throttle toward
  the pier, then circling the island. Keep-out steering keeps them off the
  shore and out of the jetty; the fox leans forward and whips its tail while
  rushing. Shown only in the Blender world.
- Flight world with three themed islands (`src/flightWorld.js`,
  `src/main.js`): the Gateway now leads to a separate flight world
  containing three fictional low-poly island regions — volcanic
  (Iceland-inspired), icy (Greenland-inspired), and green coastal
  (UK-inspired) — each with a runway, ocean plane, and themed
  decorations. The world loads on-demand when entering the Gateway and
  unloads (with full GPU disposal) on return, keeping Flower Island
  performance unaffected. A return monolith on the volcanic island sends
  the player back to Flower Island. The code world is now only accessible
  via the C-key toggle. Scene-root actors (cats, fisherman, house, stall)
  are hidden in the flight world and restored on return. Wider fog
  (near 60, far 300) gives the flight world an open-ocean feel.
- Girl pilot character and co-pilot fisherman (`src/girlPilot.js`,
  `src/main.js`): entering the Gateway transforms the cat into a 10-year-old
  girl pilot (box-built, blue jacket, brown hair) with the same movement and
  interaction abilities. The fisherman becomes her visible co-pilot in the
  flight world, positioned beside the arrival spot. Returning through the
  return monolith transforms her back into the cat. Full co-pilot animations
  and flight guidance deferred to Phase 5.
- Low-poly aircraft system with arcade flight controls (`src/aircraft.js`,
  `src/main.js`): a box-built PA-24-style prop plane (red-and-white paint,
  registration 11P, 3 visible passengers) with airport terminals at each
  flight island. Press E near an airport to board, F to take off, 1/2/3 to
  select a destination, W/S to pitch, A/D to roll, Q/E for throttle, L to
  land, Esc to cancel. Flight physics are arcade-friendly: no stalling (min
  speed 8), no flipping (clamped pitch/roll), auto-level roll, coordinated
  turns. A blue route line guides the player to the selected destination.
  Aircraft and airports are cleaned up on flight world unload.
- Passenger payment system (`src/main.js`): successful landings award 300
  credits (3 passengers x 100 credits each), updating both the player's
  wallet and lifetime earnings. The payment is recorded immediately and
  preserved when the player returns to Flower Island. Cancelling a flight
  (Esc key) resets the flight state without awarding any payment.
- Ticket desk instructions and co-pilot animations (`src/aircraft.js`,
  `src/fisherman.js`, `src/main.js`): each airport terminal now has a ticket
  desk inside; walking near it shows a message listing all flight controls
  (E board, F take off, 1/2/3 destination, W/S pitch, A/D roll, Q/E throttle,
  L land, Esc cancel). The fisherman co-pilot now has more expressive
  animations in the flight world: he points forward periodically during
  flight and looks around more, matching the girl pilot's journey between
  islands. Design decisions for the flight world implementation are recorded
  in `progress.md`.
- Eating and drinking sounds, a hut lantern that comes on at dusk, and
  windows in the hut (`src/audio.js`, `src/skyCycle.js`, `src/house.js`,
  `src/main.js`, both world generators): the food bowl plays three short
  synthesized chomps and the water bowl three descending glug blips when the
  cat eats or drinks. A hanging lantern (iron cord and cap, amber glass body)
  is placed in the middle of the hut room and fades in with the day/night
  cycle's night factor, so it glows at dusk and fades out at dawn; it casts
  shadows, so the walls and roof block it and the warm light escapes through
  the doorway and the new window holes. The hut now has five voxel window
  holes at mid-wall height - one on each side wall, one on the back wall and
  one on either side of the door - carved in both the Blender and code world
  generators and regenerated into `public/models/world.glb`. The holes sit
  above knee height, so the collision rays still see solid wall and the cat
  cannot walk out through a window.
- Two black Gateway monoliths linking the island and the code world
  (`src/gateway.js`, `src/main.js`): once the cat owns the fishing rod and
  has earned 1,000 lifetime coins, the stall cat's offer raises a pair of
  tall black stones with glowing purple seams - one beside the island stall,
  one on the code world's centre hill. Stepping into a stone switches worlds
  and pops the cat out on solid ground in front of the other stone: the
  arrival point is ground-probed (point in front of the stone, then
  sidesteps, then a ring scan), so the cat never lands in a hole, in the
  sea, or back onto the stone that just carried it, and a short travel
  cooldown keeps the hop from re-triggering on arrival. Without the rod or
  the 1,000 coins the stones stay down. In dev builds, double-tapping T
  raises them for testing.
- Flower-bundle backpack on the cat avatar (`src/cat.js`, `src/main.js`):
  once at least one bundle has been crafted, a boxy leather pack (main bag,
  darker flap, buckle strap and three blooms - red, yellow, blue - on green
  stems) rides on the cat's back in third person. It sits high on the spine
  while standing and slides down onto the back when the cat morphs into its
  idle sit, and hides again while no bundles are held.
- An old fisherman NPC and a fishing mini-game (`src/fisherman.js`,
  `src/main.js`, `index.html`): a voxel old man (built from boxes in code,
  like the cats) stands on the jetty facing the open sea, his own line in
  the water, swaying and bobbing his bobber. Buy the rod at the stall, ask
  him to teach you (E near him on the jetty), then stand at the jetty end
  and press E to cast: the cat's line and bobber drop into the sea past the
  deck, wait for a bite (the bobber dips, a swoosh plays), then press E
  again to strike and land a fish. Reel in early with E and get nothing;
  miss the bite window and the line recasts itself. Caught fish count on a
  new HUD chip, are eaten at the hut's food bowl, or sell at the stall for
  6 coins each. The line and bobber live in scene space so they always land
  in open water, never inside the jetty planks.
- Mouse-controlled third-person camera pitch (`src/main.js`): moving the
  mouse up/down now arcs the orbit camera over the cat (clamped between a
  slight under-look and near-overhead), alongside the existing left/right
  yaw; the pitch resets to the default height whenever third person is
  toggled on. Third-person flower picking no longer depends on the camera
  ray - which looked down at the cat and could never reach same-level
  blooms - the cat simply grabs the nearest flower in reach (3.5 units),
  and the "E - pick flower" hint uses the same rule so it always matches
  what E would do. First-person picking is unchanged (camera ray).
- Flowers regrow at dawn (`src/flowers.js`, `src/skyCycle.js`,
  `src/main.js`): `populate()` remembers every flower's spawn point, and a
  new `onDawn` callback on the day/night cycle (fired when the clock wraps
  past 06:00, and when `setHours` jumps forward past dawn, e.g. sleeping)
  calls `flowers.respawn()`, which regrows picked flowers at free spawn
  points only - never stacking, capped at 42. The flower supply is no longer
  finite, so the 500-credit first goal and the 250-coin fishing rod are
  reachable over a few in-game days (~168 coins per day).
- Background music (`src/audio.js`, `src/main.js`): a gentle, quiet looping
  melody synthesised with Web Audio - a soft pentatonic line (triangle voice
  over a sub-octave sine) scheduled a little ahead of time so it never
  stutters. It starts with the first start-overlay click, alongside the
  sound effects; no audio files, no packages.
- Synthesised sound effects (`src/audio.js`, `src/main.js`): a tiny Web
  Audio module - no audio files, no packages. Jumping and pouncing play a
  band-passed noise swoosh, a swipe answers with an aggressive meow (sawtooth
  with vibrato and a sharp pitch fall), and every voice bubble render (open
  or reply) chirps little "mew" blips. The AudioContext is created on the
  first start-overlay click to respect browser autoplay rules.
- Voice-bubble dialogue with the cats (`src/main.js`, `index.html`,
  `src/style.css`): press E near the shopkeeper or any clan cat and a speech
  bubble opens over the cat's head (clamped to the viewport, tail pointing at
  the cat) with mouse-clickable options. Shopkeeper options follow game
  state - sell flowers & bundles, about the fishing rod before the 500-credit
  goal, buy the rod once it is unlocked, chat, bye - while clan cats greet
  you and talk about the island. Movement keys are ignored while talking,
  E/Esc closes the bubble and brings back the start overlay for mouse
  re-capture; the bubble hovers over the cat each frame. Selling through the
  bubble reuses the stall logic via a new `sellAll()` helper.
- The game is now called **Flower Island** (from the git repo name): page
  title and splash heading renamed, and the start overlay gained a boxy
  pixel-art avatar of the cat sitting and licking its paw. On starting play
  the player is given the first challenge - earn 500 credits - tracked by a
  lifetime-earnings counter (spending or depositing doesn't lower it) and a
  new HUD goal chip. At 500 credits a fishing rod goes on sale at the market
  stall: the stall hint offers `R - buy rod (250)` and buying deducts the
  coins from the wallet.
- Clan-friend NPC cats on the island (`src/cat.js`, `src/main.js`): five
  differently-coated cats (Bramble, Snowpaw, Storm, Thistle, Ember) are
  placed on the grass once the world loads (small spiral fallback if a spot
  is water or inside the hut footprint), each facing the island centre. They
  idle with a slow tail sway and glances around; when the player comes within
  ~5 units they turn their head to watch and wag their tail faster, like a
  friendly greeting. `buildCat()` now takes fur / belly / eye palette colours
  so every cat can have its own coat.
- Cat defensive melee moves (`src/main.js`, `src/cat.js`): left mouse button
  swipes (the front-right paw swings forward with a body twist, 0.5 s
  cooldown) and F pounces (a short forward burst with a hop, stretched lunge
  pose, 1.4 s cooldown, ground only). Both are driven through the cat's
  animation context and listed on the start overlay.
- Bed, food and drink in the hut (`src/house.js`, `src/main.js`,
  `src/skyCycle.js`, `index.html`, `src/style.css`): a boxy bed in the
  back-left cell (E sleeps until morning, but only while the sky is dark),
  a fish bowl and a water bowl in the feeding corner. Two new HUD chips show
  hunger / thirst meter bars that drain slowly and refill by eating, drinking
  or a night's sleep, with a one-off warning when they run low. The old
  per-furniture proximity checks were replaced by one nearest-wins
  `computeSpot()` covering all five hut interactions.
- Hut crafting table (`src/house.js`, `src/main.js`): a runtime-placed wooden
  table in the hut's front-left cell. Press E beside it to craft a flower
  bundle with the same rule as the B key (1 red + 1 yellow + 1 blue); a
  contextual hint shows while you stand near it.
- Hut safe: runtime-placed furniture inside the hut (new `src/house.js`,
  positioned from the `hut` entry that both world generators now write to
  `world-info.json`). Press E beside it to open a savings panel: 1 deposits
  all coins, 2 withdraws all, E closes (it also closes when you walk away).
  A new HUD chip shows the savings balance.
- HUD icon chips (`index.html`, `src/style.css`, `src/main.js`): a backpack
  chip (boxy CSS/SVG icon) shows flowers collected plus bundles made, and a
  wallet chip shows coins; hovering the backpack gives the per-colour flower
  breakdown. Replaces the old plain-text inventory line.
- Idle behaviour: stand still for ~3 s and the player cat morphs into a sit
  and licks its paws (head dips to the front paws, tongue out); in third
  person the camera slowly orbits the idle cat after 2 s and fades back to
  normal control on any movement or mouse input (`src/cat.js`,
  `src/main.js`, plus a test-only clock setter in `src/skyCycle.js`).
- Cats (`src/cat.js`): box-built orange tabbies. Press V for a third-person
  view of your cat avatar, which follows your movement with a leg-swing
  walk/run cycle, a jump pose and a wagging tail. A shopkeeper
  cat sits at the seaside stall (position from `world-info.json`), idles with
  a slow tail wag and turns its head to watch you as you approach to sell.
- Flowers on the island: red, yellow and blue blooms scattered on the grass
  at runtime (`src/flowers.js`, Blender world only). Walk up to one and press
  E to pick it; press B to craft 5 loose flowers of one colour into a bundle;
  press E at the seaside stall (within 3 blocks) to sell — bundles fetch 12
  coins, loose flowers 4 each. HUD shows inventory, coins and contextual
  hints (`index.html`, `src/style.css`, `src/main.js`).
- Market stall and jetty by the sea in both world generators, with their
  positions written to `public/models/world-info.json` so the runtime never
  hardcodes generator output.
- Day/night cycle (`src/skyCycle.js`): the sun orbits the island over a
  120-second day (`CYCLE_SECONDS`), with soft dawn/dusk fades.
- Night sky: stars (`THREE.Points`, fog-exempt) and a moon disc fade in after
  sunset; the directional light flips to dim blue moonlight so shadows keep
  working at night. Sky background and fog colour blend between day and night.
- In-game clock in the HUD (`index.html`, `src/main.js`); t = 0 is 06:00
  (sunrise), the world starts mid-morning.

### Changed
- The start overlay panel now scrolls on short screens (the avatar and extra
  hint line made it taller than small viewports); it stays centred using
  `margin: auto` instead of flex centering.
- Third-person idle orbit and turning (`src/main.js`, `index.html`): the idle
  orbit no longer rotates the cat with the camera — the cat stays still (still
  sitting/licking) while the camera orbits it, and mouse movement now steers
  the orbit angle so you can rotate the camera around the cat. A / D turn the
  cat (third person) or the view (first person) instead of strafing; W / S walk
  forward / back along the cat's facing. Start-overlay hints updated.
- The shopkeeper cat now sits 3 units in front of the market stall (toward
  the player's approach side, the way it faces) on ground found by raycast,
  so it is clearly outside the stall posts/counter instead of inside the
  structure (`src/main.js`).
- Third-person view (V, `src/main.js`): the camera sits behind/above the
  player and pulls in along a terrain ray so it never clips into the island;
  the cat avatar is hidden in first person (it used to clip through the near
  plane and walls). Player physics now run on a logical feet position with
  the camera derived from it each frame, and flower aiming takes an explicit
  origin+direction (`src/flowers.js`) so it works from both views.
- World generators (`scripts/make_world.mjs`, `blender/make_world.py`):
  dynamic shoreline search, plank jetty on wood posts over the water, and a
  striped-roof market stall on flattened ground. The Python version's logic
  was verified to find the same shore as the Node one; a full headless Blender
  run of `make_world.py` is still untested.
- Daytime sky recoloured to a warm orange (`DAY_SKY` 0xff9f6b in `src/skyCycle.js`).
- Splash screen type scaled down (`src/style.css`): title 32px to 22px,
  "Click to play" 22px to 15px, the hint list from the 16px browser default
  to 12.5px with a tighter line height, and a smaller avatar/panel padding,
  so the start panel stops feeling like a wall of shouting.

### Added
- Lore and a journal (`src/lore.js`, `src/main.js`, `index.html`,
  `src/style.css`): a short intro paragraph on the splash screen tells the
  story (five clan cats keeping the island in bloom, the 500-credit goal,
  the old fisherman), and the J key opens a scrollable journal with the full
  entries. Entries unlock as events happen - meeting the shopkeeper, the
  clan cats, the old fisherman, crafting a bundle, buying the rod, catching
  a fish - and stay unlocked across reloads (localStorage). Locked entries
  show as "(a story you have not lived yet)". The journal frees the mouse
  like a speech bubble and closes with J, E or Esc.

### Changed
- Day and night cycles are much longer (`src/skyCycle.js`): one constant,
  `CYCLE_SECONDS = 25 * 60`, sets the whole pace - the cycle is split 4:1
  day:night, so a day lasts about 20 minutes and the night about 5. The sun
  angle and the in-game clock now map onto that split (daylight spans
  06:00-18:00, night 18:00-06:00), and `setHours`/sleep/dawn regrowth follow
  the same mapping.
- Splash screen logo (`index.html`): the pixel-art avatar is now the cat
  sitting on its little island (grass, dirt and stone layers with a flower
  blooming) holding a bundle of red, yellow and blue flowers, tail curled
  up behind - replacing the older paw-licking pose.
- Gateway monolith widened by one voxel block (`src/gateway.js`,
  `src/main.js`): the black slab is now 2.4 wide (was 1.4; the code chunk's
  blocks are 1x1x1), the glowing violet seam scaled up with it (0.6 wide),
  and the walk-into trigger radius bumped 1.3 -> 1.6 so the cat trips the
  gateway as it steps into the wider face instead of having to walk onto it.

### Fixed
- Gateway stones now actually hide/show when travelling (`src/main.js`):
  `setWorld()` set `.visible` on the `gatewayStones` metadata record instead
  of the Three.js group (`stone.group.visible`), so the code-world monolith
  stayed invisible when the cat travelled there (its collision footprint and
  travel trigger stayed active on an invisible stone).
- The cat no longer stands on the sea surface: falling into water plays a
  new yelp + splash sound (`splashYelp` in `src/audio.js`) and immediately
  bounces the cat back to the nearest shore (`src/main.js`). Water is
  recognised by mesh name (`world_water`), so the code-generated chunk,
  which has no water, is unaffected.
- Exiting cat chat no longer re-shows the start/instructions overlay
  (`src/main.js`): closing a speech bubble now re-captures the mouse with a
  direct pointer-lock request (closing happens inside a click or keydown, so
  the gesture requirement is met) instead of popping the overlay back up. If
  the browser refuses the re-lock (e.g. straight after Esc), a click on the
  scene recaptures the mouse without dragging the overlay back.

## [0.1.0] - Initial commit

### Added
- three.js + Vite first-person voxel starter (plain ES modules, no framework).
- Two switchable worlds (C key): the Blender-exported island
  (`public/models/world.glb`) and a code-generated `InstancedMesh` chunk
  (`src/voxelChunk.js`).
- First-person controls: mouse look (`PointerLockControls`), WASD, Shift run,
  Space jump; gravity, ground/wall raycasts, 1-block step-up.
- World generators: `scripts/make_world.mjs` (Node, `npm run world`) and
  `blender/make_world.py` (Blender).
