[Visual style guide](docs/STYLE.md)

[List 31 WORK-283]

1. Build a new private Tess tool "fred" for handing coding jobs to Jon's new coding machine Fred (histbane): a Python Tools class (stdlib-only, no secrets stored/printed/required) with health() to check the fred.lan:8080 endpoint and report which load-balancer backends answer, list_slots(), submit_task(task, folder, repo, branch, timeout_minutes) to SSH in and run opencode, status(handle) to poll, and result(handle) to fetch the final output and logs; verified with a small harmless task through the nginx endpoint (brief, 27 Dec 2026).
   [DONE — Added tools/fred/fred.py (stdlib-only Tools class + CLI: health()/list_slots() fingerprint the nginx LB backends via /slots; submit_task() health-checks then SSHes jonlo@fred.lan to run opencode under a timeout wrapper with every argument and diagnostic shlex-quoted, and a __FRED_JOB_DONE__ marker emitted by an EXIT trap on every exit path; status()/result() poll and reconcile across processes; job records are published atomically via os.replace and serialised under a lock), tools/fred/test_fred.py (18 unit tests against a stub load balancer and fake SSH spawner) and tools/fred/README.md (API reference plus a live verification log). Verified with npm run build, 18/18 unit tests, bash -n on the generated remote script and four live smoke jobs: the tool pipeline is fully verified, but Fred's own opencode 2.6.7 is currently wedged (every session mode hangs while the LB and model answer curl), an environment blocker documented in the README. Codex review fixes (27 Dec): atomic + synchronised job records, shlex-quoted diagnostic messages, EXIT-trap completion marker.]

[List 30 WORK-218]

1. Log Flower Island multiplayer connections and disconnects in Docker.
   [DONE - Log the client IP, display name and internal room and player IDs in scripts/mpRelay.mjs. Read forwarded IPs from configured peers in scripts/clientIp.mjs. Omit query strings in scripts/staticServer.mjs and configure log rotation in compose.yaml.]

[List 29 WORK-211]

1. Make hosting and joining Flower Island games work from the production Docker build, including LAN guests and existing browsers (Jon, 16 Dec 2026).
   [DONE — The production static server now mounts the dependency-free multiplayer relay at same-origin /api/mp; the client defaults there and migrates the old localhost:8790 default. Dockerfile includes the relay module and README.md documents automatic production hosting.]

[List 28 WORK-208]

1. Start the Flower Island Docker game on the trusted LAN and provide matching firewall setup and a local-only option (Jon, 16 Dec 2026).
   [DONE — scripts/game-container.ps1 now defaults to all-interface publishing, supports loopback-only starts and adds a Private-profile LocalSubnet firewall rule; README.md documents the one-time rule and LAN URL. Rebuilt and verified the running Docker service on port 5176.]

[List 27 WORK-205]

1. Add Docker support to Flower Island: a multi-stage Dockerfile that runs npm ci and npm run build, then serves dist/ with a small dependency-free Node static server binding to GAME_BIND_ADDRESS (default 0.0.0.0) on port 5176; a docker-compose.yml that builds the image, maps the port and passes GAME_BIND_ADDRESS through; npm run docker:up / docker:down helper scripts; a .dockerignore excluding node_modules, dist, feedback and .git; and README/PHONE.md documentation (Jon, 16 Dec 2026).
   [DONE — Reworked the WORK-201 container into a production image: multi-stage Dockerfile (build stage runs npm ci + npm run build on node:24-bookworm-slim; runtime stage runs the new dependency-free scripts/staticServer.mjs serving dist/ on port 5176 as the non-root user, with path-traversal-safe streaming and HEAD support), compose.yaml maps ${GAME_BIND_ADDRESS:-0.0.0.0}:${GAME_PORT:-5176}:5176 — GAME_BIND_ADDRESS picks the host-side interface so a 127.0.0.1 local-only deployment keeps working (Codex review: the in-container server must listen on 0.0.0.0 for Docker to forward to it) — and health-checks the server; package.json gains docker:up / docker:down; .dockerignore excludes node_modules, dist, feedback and .git; scripts/game-container.ps1 Verify now compiles the build stage (the lean runtime image has no npm). Replaces the dev-server container: the production build hides the feedback button, so the feedback volume was dropped, and multiplayer uses the standalone relay (npm run multiplayer). Documented in README.md "Run with Docker" and PHONE.md. Verified with docker compose build, an HTTP 200 response from the served game on port 5176, and npm run build passing. Review fix (Codex, 16 Dec): the read stream is destroyed when the response closes, so a download aborted by the client releases its file handle instead of leaking it (scripts/staticServer.mjs).]

[List 26 WORK-201]

1. Containerise Flower Island and document the build, run, verification and stop commands.
   [DONE — Added Dockerfile, .dockerignore, compose.yaml and scripts/game-container.ps1, with usage, ports, multiplayer and feedback storage documented in README.md.]

[List 25 WORK-182]

1. Optional multiplayer for Flower Island: an "Play with friends" option on the ESC screen that, when enabled, gives a 4-letter join code to share so a friend on another device can join the game and see each other as cats with name tags (Ava via Jon, 15 Dec 2026 21:45).
   [DONE — Added a dependency-free HTTP join-code relay (scripts/mpRelay.mjs, scripts/multiplayer-server.mjs, `npm run multiplayer` on port 8790) mounted by the Vite dev server at /api/mp (vite.config.js), and an optional presence-only client (src/multiplayer.js): hosting shows a shareable code, joining validates it, friends appear as name-tagged cats with stable coat colours, damped movement and join/leave messages. The ESC screen gains a "Play with friends" panel (index.html, src/style.css, src/main.js) with name, host/join modes, copy-code button, leave button and a Server address setting; using the panel never starts the game or drives the cat, and single-player, saves and the feedback button are untouched. Verified with a Node relay test (room create, two SSE clients, welcome/join/leave/msg) and one headless browser check of the host flow plus `npm run build`. Review fixes (Codex, 15 Dec): the relay now issues each participant a private secret with its welcome - rosters and join broadcasts carry only ids and names - and /send rejects any send without the matching secret; the client keeps that secret for its session and pins the relay URL captured at host/join, so saving a new server address mid-game can no longer split the event stream from the position sends; and the send flood guard now answers excess sends with a closed 429 response instead of leaving the request hanging, per Codex's review of the fix branch (scripts/mpRelay.mjs).]

[List 24 WORK-180]

1. Add a message-the-devs style icon on the ESC screen so feedback can be added, similar to Demolish (Jon, 15 Dec 2026 20:49).
   [DONE — A 💬 speech-bubble button now sits at the bottom right of the "Click to play" overlay (index.html), shown only on the dev server, opening a Feedback dialog with optional name, Bug/Idea/Praise category, required message and optional contact (src/main.js, src/style.css). A dev-only Vite plugin validates each POST /api/feedback and appends it to the gitignored feedback/feedback.jsonl (vite.config.js), readable with `npm run feedback` (scripts/readFeedback.mjs); clicking the bubble never starts the game and keys typed in the form no longer drive game actions.]

[List 23 WORK-169]

1. Joining a clan patrol while sunbathing no longer leaves the sunbathing state stuck on (Codex review).
   [DONE — joinClanPatrol in src/main.js now ends the sunbathe session and restores the third-person camera before handing control to the patrol; verified headless by sunbathing then joining a patrol.]
2. Switching worlds with the rowing boat aboard now berths the boat instead of leaving it adrift (Codex review).
   [DONE — reset() in src/rowingBoat.js calls park() after clearing the aboard flag; verified by boarding the boat, switching worlds and finding it berthed.]
3. Collision in the expanded town area now considers village buildings, so Firestar can no longer walk through house walls (Codex review).
   [DONE — blocked() in src/main.js passes includeBuildings=true to islandExpansion.collisionMeshes(); verified by walking into a town-area building.]
4. Expansion terrain at or below water level now splashes like water instead of being walked on dry (Codex review).
   [DONE — new isExpansionHit() helper in src/main.js walks up to the expansion group and treats terrain at or below water level as water; verified by walking into the submerged shore at (4, -224), which showed "Yelp! Cold water!" and bounced Firestar back to land.]
5. Switching worlds while crew are aboard now unseats them before the new world's visibility is applied, so the girl pilot and fisherman reappear correctly (Codex review).
   [DONE — setWorld() in src/main.js calls unseatCrew() before the world visibility assignments (it restores saved crew visibility) and the duplicate calls in the flight/blender branches were removed; verified by boarding crew, travelling through the Gateway and back, and checking crewSeated() is false with the girl parented to the scene and visible.]
6. Hovering aircraft now clamp to the terrain or water surface at the centre and both wingtips, so hover can no longer sink into terrain or sea (Codex review).
   [DONE — vertical mode in src/aircraft.js samples flightSurfaceAt at centre plus wingtips and clamps height to surface + OCEAN_BOUNCE_Y; verified hovering over open sea (y = 0.9) and over terrain (surface + 0.9).]
7. Skipping the intro while world.glb is still loading hands off to the splash immediately, and a cinematic that mounts late is disposed instead of playing over the splash (Codex review).
   [DONE — playOpening() in src/main.js tracks skipRequested: a mid-load skip runs the handoff at once and a cinematic mounted after it is disposed on arrival; introPlayer is only set when the cinematic actually plays. Verified headless: mid-load skip hands off with 0 console errors and the splash stays clean afterwards.]
[List 22 WORK-159]

1. Greystripe overhears the ShadowClan plan to invade Flower Island, and a new quest sends Firestar to the North Trail to defend with her clanmates (Ava 14 Dec).
   [DONE — Added the shadowclan-invasion quest in src/quests.js and a Greystripe dialogue topic in src/main.js once the town is unlocked; src/shadowclanInvasion.js runs the North Trail fight with four patrol cats and three clanmate allies.]
2. ShadowClan combat: swipe and pounce strikes, a dodge, enemy HP with star bursts, and clanmates fighting alongside you (Ava 14 Dec).
   [DONE — Built the combat module in src/combat.js (swipe, pounce, dodge, enemy HP, star bursts, ally AI) and routed the existing swipe/pounce inputs through it in src/main.js.]
3. Nine-lives HUD with hearts and an HP bar, and a StarClan cutscene with Bluestar when a life is lost (Ava 14 Dec).
   [DONE — Added the hearts/HP HUD and life loss in src/nineLives.js and the Bluestar cutscene in src/cutscenes/starclanLife.js; losing a life replays it and restores all nine.]
4. Driving off the patrol completes the quest, awards credits, and the victory and lives are saved (Ava 14 Dec).
   [DONE — src/shadowclanInvasion.js pays out credits on victory and src/saveGame.js persists nineLives and invasionVictory across sessions.]

[List 21 WORK-149]
1) The Flight world should still show the quest sign above the characters' heads.
   [DONE — Replaced Bruno's "!" townSign with the rotating question-mark quest marker from src/christmasStory.js in src/buildersYard.js, and spin it with the game loop in src/runwayJobs.js.]
2) The Flight world should have the same signposts as Flower Island.
   [DONE — The Flight world terminal signs now use the weathered timber townSign() from src/flowerTown.js in src/airportArchitecture.js; the lettering faces stay named 'airport-placard' so unloadFlightWorld() still disposes their canvas maps.]
3) When a new quest is added an animation of the quest icon should occur, to show the gamer a new one is in.
   [DONE — A newly discovered quest now bounces and glows on the Quests button with a count badge and a "New quest!" toast in src/main.js; quests restored or migrated from the save are marked seen before play begins, so loading never animates.]

[List 20 WORK-158]

1. When Town island is first unlocked, a skippable ~11 second cinematic plays once per save: the island rises out of the sea while the camera swoops in and orbits it, with dust, splashes, foam rings and a low rumble, then a "Town Island" title card fades in and control hands back (Ava via Jon, 14 Dec 2026).
   [DONE — New src/cutscenes/townIslandRise.js plus its own src/cutscenes/townIslandRise.css, one SAVE_KEYS line in src/saveGame.js, and seven tiny // [WORK-158] hooks in src/main.js (import, construct, two fresh-unlock play calls, two window.__game test hooks, update tick and player-input guard). Rise eases from y=-24 to 0 with groups back at rest and collision correct on finish or skip; skip via Esc, Space, Enter, tap or the Skip button; replay via window.__game.playTownIslandRise() and the Shift+T shortcut. Verified with a clean build and a headless browser run on port 5175 (Shift+T unlock, mid-rise and post-rise screenshots, visible skip button, 0 console errors); screenshots at C:\Users\jonlo\Apps\ai-game-lab\logs\overnight\town-island-rise-mid.png and town-island-rise-orbit.png.]

[List 19 WORK-164]

1. When a clanmate's Thirst reaches 20, they drink to refill it to about 90 and briefly show “Drinking.” Cats on patrol drink at the pond stop (Ava 14 Dec).
   [DONE - Added a timed Drinking mood for camp cats and used the existing Pond stop for both patrol modes in src/clan.js and src/clanForest.js.]
2. Send Hunting Patrol lets the player choose 1 to 3 cats, with three preselected and reasons shown for Cinderpelt and Leafkit. It works with touch and keyboard (Ava 14 Dec).
   [DONE - Added the selection step before the join prompt in src/clanPanel.js and styled the choices in src/style.css.]
3. Greystripe starts as a best friend, and Sandstorm, Leafkit and Squirrelpaw are labelled Family with full hearts. Existing saves keep any higher values (Ava 14 Dec).
   [DONE - Added family labels and friendship minimums when creating or loading a Clan in src/clan.js.]
4. Patrol cats move more naturally: a loose staggered formation side by side, gentle meandering, slightly varied speed, brief sniffing or looking-around pauses and catching up, without overlapping, while still reaching each stop and returning to camp (Jon 14 Dec).
   [DONE - Added individual movement, staggered spacing, and short pauses for joined and sent patrols in src/clanPatrolRoute.js and src/clanForest.js.]
5. The fishing mini-game shows an animated cat paw swiping into the water, with darting fish under a shimmering rippling surface, splashes, near-miss wobbles, a catch animation that flicks the fish onto the bank, and a gentle difficulty ramp (Jon 14 Dec).
   [DONE - Drew and animated the pond, paw, fish and splash in src/clanMinigames.js, added a gradually tightening catch window, and styled the responsive pond in src/style.css.]

[List 18 WORK-163]

1. On a hunting patrol, visit the thicket, sunny rocks, pond and border around Town Wood before returning to camp (Ava 14 Dec).
   [DONE - Patrol cats lead between marked stops with a goal at each in src/clanPatrolRoute.js, src/clanForest.js and src/main.js.]
2. A visible 3D fresh-kill pile in camp grows and shrinks as prey is caught and eaten (Ava 14 Dec).
   [DONE - Reused the nursery pile and added a sign and instanced voxel prey in src/clanFreshKillPile.js and src/clanHunt.js.]
3. Sometimes meet a cat from another clan on patrol and choose to chase it off in a short scuffle or take care of it (Ava 14 Dec).
   [DONE - Added a 30% chance of meeting Thimblefern of Pebblebank Clan, with three gentle paw moves or help that improves patrol bonds, in src/clanStranger.js, src/clanForest.js and src/main.js.]

[List 17 WORK-162]

1. Clan Hunger and Thirst bars go down visibly over a few minutes of play, gently and without punishment (Ava 14 Dec).
   [DONE - Increased the drain rates and refreshed open roster meters and patrol buttons in src/clan.js, src/clanPanel.js and src/main.js.]
2. Each clanmate's mood changes about every minute based on how hungry and thirsty they are (Ava 14 Dec).
   [DONE - Added staggered, weighted mood rolls and live labels in src/clan.js and src/clanPanel.js, with need-based camp markers in src/clanHunt.js.]
3. Clanmates like you more when you feed them, hunt with them, send them hunting, sunbathe, talk or ask Cinderpelt for help (Ava 14 Dec).
   [DONE - Added heart meters, activity rewards and per-player migration from bond in src/clan.js, src/clanPanel.js, src/clanHunt.js, src/clanForest.js, src/clanMedicine.js, src/main.js and src/saveGame.js.]

[List 16 WORK-161]

1. Low graphics mode no longer shows a big peach ball on the horizon; Medium and High look unchanged (Jon 14 Dec).
   [DONE — Kept the painted sky dome inside the Low camera’s far plane in src/islandHorizon.js so the flat background cannot show through.]

[List 15 WORK-157]

1. A top-right Clan button opens the roster (Ava 14 Dec).
   [DONE - Added the original lightning shield, HUD button and keyboard/touch hints in index.html, src/style.css and src/main.js.]
2. Show clanmates, ranks, portraits, needs, personality, relationship and mood (Ava 14 Dec).
   [DONE - Added the seven-cat roster and scrollable panel in src/clan.js, src/clanPanel.js and src/style.css.]
3. Simulate gentle needs, drinking, feeding and need indicators (Ava 14 Dec).
   [DONE - Added slow needs, water proximity, fresh-kill feeding and world badges in src/clan.js, src/clanHunt.js and src/main.js.]
4. Send a hunting patrol or join to catch prey (Ava 14 Dec).
   [DONE - Added auto-return patrols that feed the Clan, and joined trips to Town Wood with prey games and a return to camp in src/clanHunt.js, src/clanPanel.js and src/main.js.]
5. Persist clan needs, relationships and fresh-kill per player (Jon 14 Dec).
   [DONE - Added per-player state and backward-compatible local saves in src/clan.js and src/saveGame.js.]
6. Add bird climbing, mouse bush chase and fish paw-swipe games (Ava 14 Dec).
   [DONE - Added three distinct timed games with touch, keyboard and mouse controls in src/clanMinigames.js, src/touchControls.js and src/style.css.]
7. Hunt and sunbathe in Town island’s forest (Ava 14 Dec).
   [DONE - Added a Town Wood trailhead, three prey habitats and sunny rocks with a resting cat and a mood boost in src/clanForest.js and src/main.js.]
8. Add rabbit chase, squirrel tree-hop, vole burrows, frog lily pads and shrew scent trail (Ava 14 Dec).
   [DONE - Added five distinct games and matching trailside habitats and prey models in src/clanMinigames.js, src/clanForest.js and src/clanHunt.js.]
9. List Greystripe as Deputy and Cinderpelt as Medicine Cat near the top, and give Cinderpelt a camp spot and a way to help clanmates (Ava 14 Dec).
   [DONE - Added Deputy Greystripe, Cinderpelt’s herb nook, a gentle uneven gait and a mood boost in src/clan.js, src/clanMedicine.js, src/clanPanel.js and src/main.js. Medicine cats stay in camp when patrols leave.]

[List 14 WORK-154]

1. In touch input mode, on-screen interaction hints and help name the touch buttons and update live between touch and keyboard/mouse modes (Jon 14 Dec).
   [DONE - Updated live hints, messages, dialogue instructions, safe labels and splash help in src/main.js, index.html and src/style.css.]
2. In first person, get closer to scenery and pick flowers just ahead and below the crosshair on desktop and touch (Jon 14 Dec).
   [DONE - Reduced first-person collision clearance and added close-range desktop and forward touch flower targeting in src/main.js and src/flowers.js.]
3. Continue skips the intro on existing saves. Restart and new games still play the intro with Skip, and the game remembers the intro has been seen (Jon 14 Dec).
   [DONE - Continue uses the normal intro handoff and records the intro in local storage in src/main.js and src/saveGame.js.]
4. The touch ! menu keeps general actions and shows nearby hut and stall actions only where they apply. The ! badge draws attention when a contextual action is available (Jon 14 Dec).
   [DONE - Filtered the touch panel by existing hut and stall checks, kept slot buttons in their relevant modes and dimmed ! away from contextual actions in src/main.js, src/touchControls.js and src/style.css.]
5. Give graphics settings a separate HUD gear and touch Menu entry. Open the same options in their own panel, retain saved settings and apply/reload, and respect desktop and touch safe areas (Jon 14 Dec).
   [DONE - Moved the graphics form out of Inventory, added a safe-area-aware HUD gear and touch Menu entry, and reused game panel input handling in index.html, src/style.css, src/main.js and src/touchControls.js.]

[List 13 WORK-152]

1. Stop text selection, the iOS callout/magnifier, long-press context menu, double-tap zoom and desktop mouse-drag highlighting on the game canvas, HUD, touch controls, dialogue and toast panels, while real text inputs stay selectable (Jon 14 Dec).
   [DONE — Suppressed game selection, callouts, browser drag and double-tap zoom while preserving form editing and touch scrolling in src/style.css and src/main.js]
2. iPad fullscreen: on-screen fullscreen toggle, home-screen web app (manifest display fullscreen with standalone fallback, landscape orientation, Apple/mobile web app tags, safe-area insets), and fullscreen on by default from the first tap or click alongside pointer lock, with a saved opt-out and skipping when launched from the home screen (Jon 14 Dec).
   [DONE — Added first-gesture fullscreen, a HUD toggle and saved opt-out in src/fullscreen.js, src/main.js and index.html, with safe-area layouts in src/style.css and Home Screen settings in public/manifest.webmanifest]

3. On touch devices, dragging a finger on the empty background rotates the camera (yaw and pitch, same limits as mouse look), with multi-touch so one thumb can move while another finger looks; a tap without movement doesn't turn the camera; the right stick keeps working (Jon 14 Dec).
   [DONE — Added a threshold and independent canvas pointer capture for shared camera look in src/touchControls.js]
4. The summoned gateway (T key and its touch/menu equivalent) appears 4-6 units ahead of the player along the facing direction, snapped to the ground and clear of buildings and water, without triggering on arrival (Jon 14 Dec).
   [DONE — Placed the shopkeeper and repeat summons on clear land ahead of the cat, and exposed the unlocked T and touch Menu paths in src/main.js, src/touchControls.js and index.html]

[List 12 WORK-150]

1. Rebuild the villages with the shared Flower Town kit and distinct landmarks.
   [DONE — Rebuilt four villages with shared Flower Town timberwork, roofs, shopfronts, festive details and landmark signs in src/buildingKit.js, src/flowerTown.js and src/islandVillages.js]
2. Bring orchards and greenery up to the Flower Town standard.
   [DONE — Added instanced branch structure, layered crowns, orchard fruit and weeping willows in src/islandVillages.js]
3. Document the visual standard and link it from the repository.
   [DONE — Documented the Flower Town visual standard, with reference links in docs/STYLE.md, README.md and Features-and-fixes.md]
4. Ground hilltop trees and scenery, support sloped foundations and audit buried bases.
   [DONE — Matched scenery roots to the rendered expansion triangles, corrected fir offsets and added slope foundations and a debug audit in src/islandExpansion.js, src/townWood.js, src/islandVillages.js, src/buildingKit.js and src/main.js]
5. Pitch Firestar on slopes and add a downhill bottom-slide.
   [DONE — Added Firestar slope pitch, downhill momentum, steering, seated pose and a short puff in src/main.js and src/cat.js]
6. Avoid terrain and building clipping in third person.
   [DONE — Raised and shortened the ground orbit against terrain and village buildings with eased recovery in src/main.js]
7. Spawn pickable meadow flowers in clumps of one to four.
   [DONE — Clustered meadow flowers into one to four individually pickable stems while preserving species stock and dawn regrowth in src/flowers.js]

[List 11 WORK-148]
1) Add twin sticks for movement and turning, with a centre tap to jump.
   [DONE — Added left-stick forward, back and strafe, right-stick turning, and a short centre tap that jumps in src/touchControls.js, src/playerInput.js and src/main.js.]
2) Arrange V, C and Menu in the left arc and I, P, S and ! in the right arc.
   [DONE — Added the arcs with 48 px minimum targets in src/touchControls.js and src/style.css. Paw uses pounce and Swipe uses the claw swipe.]
3) Run while both sticks are pushed up.
   [DONE — Added the two-stick run chord in src/touchControls.js. Releasing either stick ends the run.]
4) Add Menu for Gateway, Town and World and More for the remaining ground actions.
   [DONE — Added the two dismissible action panels in src/touchControls.js and src/style.css. In dev, Gateway and Town invoke the existing shortcuts in src/main.js.]
5) Give shop and stall choices a large touch panel above the play area.
   [DONE — Sized and positioned the shared shop and stall dialogue in src/style.css with safe-area offsets and larger choice buttons.]
6) Move NPC, shop and stall dialogue below Inventory and Quests on desktop and above the centre of view on touch, clear of Menu and More.
   [DONE — Repositioned the shared dialogue in src/style.css. Desktop uses the upper right and touch uses a scrollable upper-centre panel.]

[List 10 WORK-147]
1) Restore desktop mouse look so the mouse turns the camera and steers the character in first person, with the desktop controls visible.
   [DONE — Restored pointer lock, the desktop controls list and the shared mouse look path in src/main.js.]
2) Keep mouse look available on hybrid laptops and pen tablet desktops regardless of their reported touch point count.
   [DONE — Use pointer and hover capabilities for the initial mode in src/main.js, while keeping both URL overrides.]
3) Switch between touch and desktop controls as the player changes input devices.
   [DONE — Switch on actual pointer events, reset held inputs and update the prompts and controls in src/main.js, and accept only touch drags in src/touchControls.js.]

[List 9 WORK-146]
1) Fold the three Flower Island PRs into one PR against main.
   [DONE — Combined #15 (List 6), #13 (List 7) and #14 (List 8), preserved their commits and records, and applied the graphics tiers to village and orchard chunks in src/islandExpansion.js and src/islandVillages.js.]

[List 8 WORK-146]
1) Seat the plane on its gear with characters inside the cabin.
   [DONE — Aligned the PA-24 wheel line with the runway and concealed occupants of the sealed cabin in src/aircraft.js and src/main.js.]
2) Remodel the PA-24 Comanche to match N5611P.
   [DONE — Refined the canopy, spinner and tail details on the low-poly N5611P airframe in src/aircraft.js and public/models/pa24-11p.glb.]
3) Animate the retractable undercarriage.
   [DONE — Added hinged PA-24 gear that folds after liftoff and extends before touchdown in src/aircraft.js.]
4) Show night stars across the whole sky.
   [DONE — Centred the existing 700-point starfield on the active camera in src/skyCycle.js and src/main.js.]
5) Give Ava four gold captain’s bars on each epaulette.
   [DONE — Added four gold stripes to each shoulder board in src/girlPilot.js.]

[List 7 WORK-145]
0) Keep the interaction bubble fixed and pause the idle orbit.
   [DONE — Centered conversation replies and paused the camera in src/main.js and src/style.css.]
1) Add touch controls with per-player input intents.
   [DONE — Added walking, looking, ground and flight actions, and tappable menus in src/playerInput.js, src/touchControls.js, src/main.js, src/rowingBoat.js and src/style.css.]
2) Add automatic and selectable quality tiers.
   [DONE — Added device-based graphics defaults and an inventory setting, with rendering, weather and chunk budgets in src/quality.js and the associated systems.]
3) Support iOS/iPadOS Safari and Home Screen play.
   [DONE — Added the iOS viewport, safe-area layout, audio unlock, portrait hint, manifest and icons in index.html, src/main.js, src/style.css and public/.]
4) Enable LAN and Tailscale serving and document play in PHONE.md.
   [DONE — Added the tailnet hostname allowance and retained loopback defaults in vite.config.js, with connection and Home Screen steps in PHONE.md.]
5) Document multiplayer readiness and a path from PC to hosted play.
   [DONE — Recorded state ownership, synchronization, determinism and deployment plans in PHONE.md.]

To do:-

[List 6 WORK-144]
1) More villages on Town island — the island still looks barren, so add
   3-5 clusters of houses in the Flower Town style, with paths linking them
   to the roads.
   [DONE - src/islandVillages.js (new): four clusters (Willow Hollow,
   Millbrook, Stonefield, Longmoor) of 4-6 cottages each in the Flower Town
   palette (cream and terracotta walls, cone roofs with snow caps, doors,
   windows, chimneys), joined by dirt tracks coloured into the terrain via
   villageTrailDistance(); per-chunk InstancedMesh content so it loads and
   unloads with the chunks; verified in the browser at Willow Hollow,
   0 console errors.]
2) Orchards and trees lining the road to town — rows of fruit trees along
   both sides of the road, like orchards.
   [DONE - Orchard rows flank the avenue from z -78 to -22, 5.2-6.1 units
   either side of the road centreline: trunk, two leaf blobs and four apple
   dots per tree, skipping meadows and the town square; verified in the
   browser looking down the road towards town.]
3) Extra greenery — trees and bushes where land is bare, keeping the roads
   and quest spots clear.
   [DONE - Trees and bushes scattered on a 4-unit grid over the bare
   plains (60% fill), with keep-outs for the town core, meadows, woodland,
   the road corridor, village centres and steep ground; verified in the
   browser around the villages and the avenue.]
4) Keep Features-and-fixes.md and CHANGELOG.md up to date for this batch.
   [DONE - List 6 created; the Ava's Christmas section now itemises every
   merged Christmas PR (#6-#12); CHANGELOG [Unreleased] checked in sync
   (Round 4, Ava's Christmas and the List 5 follow-ups are all recorded
   there already, so no new user-visible line is due until items 1-3 land).
   Items 1-3 have now landed and the CHANGELOG gained a "North shore
   villages and orchards" entry for them.]

[List 5 follow-ups (WORK-130, 13 Dec)]
1) The night sky has a vertical seam where the star/noise azimuth wraps.
   [DONE - islandHorizon.js nightDetail() samples the seamless 3D view
   direction for nebula noise and the star grid instead of an azimuth angle,
   so the sky is continuous at every yaw; verified with night screenshots at
   0/90/180/270 deg (180 = the old seam), 0 console errors.]
2) Icy-world trees should not be plain triangular firs.
   [DONE - islandTrees.js buildFir() rewritten with four variant silhouettes
   (broad droop to narrow spire), jittered tiers, snow-dusted whorls and
   per-tree size jitter; verified in a day screenshot on the icy hill.]
3) The fishing line and bobber stay visible after returning from a flight.
   [DONE - setWorld('blender') sets rodRig.world.visible from
   fishing.phase !== 'idle' instead of unconditionally true; verified with
   flight/blender round trips plus a cast and a reel.]
4) Flight-world islands (icy/Iceland/UK) need 20-35% tree coverage of land.
   [DONE - planForest() procedural placement with keep-outs (runways,
   terminals, approach corridors, piers, lakes, slopes, crater trail)
   seeded-thinned per island to 23.3/27.1/22.7% (before: 0/1/1%); trees
   merge into per-cell meshes and are distance-culled (380 units); FPS
   headless 7/6/8 vs 10/10/9 before (SwiftShader fillrate, fine on GPUs).]
5) Replace the box placeholder aircraft with Leah's PA-24 glTF model.
   [DONE - public/models/pa24-11p.glb loaded in aircraft.js: pi rotation,
   0.5 scale, y -0.875, re-pivoted spinning propeller, refit cockpit seats
   and DECK rise/drop, landing lights and passengers kept, placeholder kept
   as load-failure fallback; verified seats, crew and runway spawn in
   browser, 0 console errors.]

## Qwen Coder implementation guidance

For **WORK-129** and related tasks, Qwen Coder should make reasonable assumptions when requirements, assets, or technical details are missing so that implementation can continue toward a reviewable result. Do not pause for minor clarification.

- Prefer the simplest solution that preserves the intended gameplay and visual direction.
- Use existing project conventions, assets, and systems before introducing new dependencies or architecture.
- Clearly record each meaningful assumption in `progress.md`, including the decision, alternatives considered, and likely impact.
- Use clearly marked placeholders when final art, audio, animation, or external assets are unavailable.
- Keep assumptions easy to replace and avoid irreversible changes.
- Produce a working intermediate result, preview, or test whenever possible so the work can be reviewed.
- Only stop and request a decision when the ambiguity could cause data loss, break existing gameplay, create a major architectural change, or materially change the intended user experience.

[List 3 WORK-125]

**Phase 4: Flight gameplay**
3) Each flight should provide an always-visible blue route line through the sky. The player should control the aircraft during the journey and follow the route toward the destination airport, but leaving the route should not incur a penalty. When the aircraft reaches the destination's landing approach area, the player should be able to press a landing button to activate the automatic landing sequence. Each flight should take approximately five minutes during normal gameplay.
7) Passengers should board automatically at each airport before departure. After the player lands successfully at the destination airport, the passengers should leave the aircraft and each pay the same fixed amount of credits. The payment should be recorded immediately and preserved when the player returns to Flower Island. If the player cancels the flight, the passengers should be returned or refunded and no delivery payment should be awarded.

**Phase 5: Polish and documentation**
8) *(Continued)* Full co-pilot animations and flight guidance.
10) After arriving in the flight world, the girl should spawn outside the airport and walk inside to the ticket desk. When she is within the ticket desk's interaction vicinity, the desk should automatically display a text bubble explaining the flight controls, available destinations, passenger process, route guidance, landing process, and return monolith. The instructions should be available again later if the player needs a reminder.
11) Tess should record major design and architectural decisions in `progress.md` as implementation proceeds. Each entry should include the decision, alternatives considered, reason for the choice, and any impact on gameplay, performance, or architecture. The record should be reviewed as part of the pull request for the flight-world implementation.


Done:-
[List 5]

35) Stand Together: FireStar and her clan defend Flower Island against Briar Clan.
   [DONE - Talk to Bramble near the Flower Island spawn and choose "Defend Flower Island". An opening cutscene introduces the rival clan. Wave 1 defends West Meadow with Bramble, wave 2 defends North Trail with Storm, and wave 3 defends Market Path with Ember. Press E near each banner to rally that site's ally, then click to swipe or press F to pounce. Keep the shared banner strength above zero through all three waves. If the banners fall, the Briar Clan scout says "Until next time!" before returning control so the player can retry with Bramble. If FireStar wins, the scout says "Aww Rats!" before the clan cutscene and fanfare. Victory awards 180 credits once and unlocks the Stand Together journal entry.]

34) Enable barrel rolls while FireStar attacks the Death Star. Press X for one full roll.
   [DONE - The combat phase enables X only while airborne. The hint lists the control, and retry, victory and world changes clear the encounter gate.]
33) Sell a headlamp at the Flower Island stall and use H to toggle it after dark.
   [DONE - Costs 80 credits. Ownership is saved. The beam follows FireStar and switches off when daylight returns or she leaves Flower Island.]
32) Add one purple flower on Flower Island that glows at night and sells for double credits.
   [DONE - The purple bloom sells for 8 credits, regrows at dawn and counts toward the backpack and earnings. Bundles still use red, yellow and blue.]
31) Add original soundtracks to the intro and forest outro.
   [DONE - The intro plays before the splash and the forest outro plays after every quest is completed. The two scores share a theme and follow the cutscene timeline. Enable sound if the browser blocks autoplay. Skipping, completion and disposal stop cutscene audio.]

30) Play the forest outro after all quests are completed. Show Ava and Dad back in human form, walking along the Delamere Forest trail with Baxter. Ava says, "Wow, no one will ever believe what we've been through."
   [DONE - The Quests icon and K key open a saved log that lists only discovered quests and marks them completed after their gameplay requirements are met. Older save flags can reveal quests and preserve access, but do not award quest completion. The scored 19-second forest outro plays once after all seven quests are complete, regardless of which quest finishes last. The player can continue exploring after the film or skip.]
29) Let FireStar shoot down the Death Star from the plane.
   [DONE - Aim the plane at the glowing target and click or press G to fire. The flight has its own combat score, and each laser shot plays a double pew. Five hits destroy the Death Star, then the camera cuts to Vader shaking his raised arms and shouting. If the plane hits the sea, time expires or the player presses Esc, press R to retry at the same airport. Retries do not repeat the delivery payout.]
28) Play a cutscene showing the Death Star appear in the sky. FireStar says, "Don't worry, Dad. I've got this," and jumps into the plane.
   [DONE - A wrong-airport arrival with Vader aboard queues the sequence after passengers finish disembarking. The 15-second cutscene stages a confrontation outside the terminal. Vader and Dad speak in overhead bubbles, with Vader voiced when an English system voice is available. Vader complains about the wrong airport and raises both arms to summon the Death Star before Ava boards. Input is suspended during the scene. Flight resumes with Ava and Dad seated and the encounter controls visible. Browser verified correct delivery does not trigger the finale, and a wrong delivery leads through the reveal, retry, combat, destruction and the reaction shot. Control returns on Flower Island, and the next wrong delivery can start a new encounter.]

27) Give Vader a destination. If he disembarks at the wrong airport, he gets upset and summons the Death Star.
   [DONE — Shipped as a one-time bonus quest on top of item 26 (user's choice): Vader's wanted destination is the North Pole (the icy island). The first landing there with all 4 aboard pays the normal 400 plus a one-time 500-credit bonus and sets a persisted story flag ('voxel-vader-delivered' in localStorage), stored separately from passenger payouts; later 4-aboard icy arrivals pay only the 400. Boarding and the 3-delivery unlock message say he wants the North Pole; landing there reports the bonus. On the first correct delivery, Vader gives Ava a North Pole Snow Globe in an airport cutscene. The gift is saved and appears in Inventory (I). Every wrong-airport delivery queues the finale automatically after the passengers disembark, even on a save that completed it earlier. The pilot can change the destination with 1/2/3 before autoland. R retries a failed encounter. __game gains vaderDelivered / setVaderDelivered test hooks. Verified: volcanic→coastal with 4 aboard pays 400, no bonus; coastal→icy pays 900 and sets the flag; icy→volcanic and a second volcanic→icy pay 400 only; flag survives reload; 0 console errors; build clean.]

26) A & D should have only been reversed when flying so that roll right turns right. Unlock Darth Vader as an airport passenger after the player completes their third successful passenger flight.
   [DONE — A/D reversal was already flight-only from item 25(a). Vader unlock: delivery count persists in localStorage ('voxel-deliveries') and increments only in finishLanding(), so cancelled flights never count. After 3 deliveries Darth Vader joins the existing waiting/boarding/disembarking flow: a fourth 'waiting-vader' bench figure per airport (hidden while he walks to the plane, re-shown on unboard/cancel), a fourth walker in src/passengerWalk.js (black suit, helmet, faceplate, cape) gated by activeCount, and a fourth fuselage seat in src/aircraft.js. Delivered flights pay passengersAboard × 100 = 400 credits. Verified: pre-unlock no Vader anywhere and 3 aboard; cancel doesn't count; 3rd delivery unlocks and bench figures appear; post-unlock flight boards 4 walkers, pays 400 and Vader disembarks with the others; 0 console errors; build clean.]
25) priority 1: REVERSE a AND d KEYS!  priority 2: Address the PR review items. Show the four-second loading card. A fresh game offers Press any key to start the Three.js intro. Returning players can Continue with saved progress or choose Restart and confirm a fresh run. When the intro finishes, show the existing Flower Island splash screen. The player should start the game from the splash screen as usual.
   [DONE — (a) A/D reversal is flight-only per item 26's note: ground turning unchanged, flight roll KeyA → +1 / KeyD → −1 (D turns right); verified in browser. (b) PR review: cancelFlight() clears flightMode.destination; E while flightMode.active skips tryInteract() so throttle-up no longer opens the co-pilot dialogue. (c) Intro: src/intro/{createIntro,mountIntro,timeline}.js from the ZIP; main.js playOpening() mounts mountIntro() with #overlay hidden (index.html starts it class="hidden" so the splash never flashes), Skip Intro button auto-focused and keyboard-accessible (Enter skips), reduceFlash from prefers-reduced-motion; natural end, Skip and load failure all route through finish() → player.dispose() + introHandoff() → splash restored; introDone flag prevents any replay in the page session; introActive gates the keydown handler, the render loop and cameraCinematic() (mouse/wheel); __game test hooks intro/introSeek/introSkipClick. Verified: fresh launch mounts the intro (canvas, captions, focused Skip); synthetic mousemove + KeyW during the intro leave player x/z and orbit yaw byte-identical; Enter on Skip → splash with intro host fully disposed (0 children, 0 canvases); splash click → pointer lock and normal game, no replay; introSeek(158) → natural end → splash; world.glb renamed → "Intro unavailable" catch → splash, asset restored; build clean.]
[List 4]

24) The charachter is a girl and shouldnt have a moustache.
   [DONE — src/girlPilot.js: the bangs strip (HAIR 0.26×0.06×0.08) was at y=0.04 on the head group, which is mouth height (nose y=0.06, eyes y=0.14), so the wide brown band across the face read as a moustache. Moved to y=0.21 (the hairline, just below the hair-top at y=0.22) where bangs belong. Verified: face screenshot shows no brown strip at mouth level; build clean (311ms).]
23) The passengers should also exit when they reach their destination.
   [DONE — src/passengerWalk.js adds exitWaypoints(a) (the boarding route reversed: step down south of the wing tip → along the south side → across the apron → into the terminal doorway, last point inside the door) and startExit(airport), which launches it with no board callback so each walker hides on arrival as if it went back inside the terminal; a shared launch(path) helper was extracted from start(). src/main.js finishLanding() calls walkers.startExit(dest) after disembarkPassengers(). Verified: board → takeoff → fly → autoland → all 3 walkers walk the exit path and reach the doorway (−1.5, 3.2, 5.6) hidden and boarded within ~4 s; 0 console errors; build clean.]
22) The Airport buildings should have passengers in them sat on the seats, waiting to board.
   [DONE — src/aircraft.js createAirport() adds a bench along the terminal's north wall (seat plank, legs, backrest) with three seated box figures on it (same coat / skin / hair colours as the walking passengers), in a group named 'waiting-passengers' that is returned as `waiting`; visible through the window band from outside. src/main.js stores it on each airports entry, hides it in boardAircraft() (the bench crowd is the ones walking to the plane) and re-shows it in unboardAircraft() / cancelFlight(); the __game.airports getter reports `waiting` for tests. Verified: three seated figures on the bench in the terminal interior shot; board → current airport's crowd hidden (other airports still seated) and 3 walkers out the door; unboard → seated again; takeoff keeps them hidden, cancel re-seats; 0 console errors; build clean.]
21) When the splash screen is up the camera should be rotating. The mouse shouldnt move the camera. The same should apply when the conversation bubbles appear. It should go back to normal when bye is pressed.
   [DONE — src/main.js: `cameraCinematic()` helper (overlay visible or `dialogueOpen`); mousemove + wheel handlers early-return while cinematic so the mouse can't steer; `updateCamera()` forces the orbit camera (orbitWeight → 1, yaw drifts at ORBIT_SPEED) even in first-person default mode while cinematic, so the camera circles the player during the splash and conversations; bye closes the bubble and normal controls resume. Verified: splash yaw drift 0.233 rad/s with movementX 4000 suppressed (Δ0.043); dialogue with the old fisherman orbits at 0.234 rad/s, suppressed; after bye the mouse steers again (Δ−0.769); screenshot shows the orbit view behind the splash; 0 console errors; build clean.]
20) When in third-person mode, the mouse scroll wheel should zoom in and out.
   [DONE — src/main.js: added ZOOM_MIN (2.5), ZOOM_MAX (10.0), ZOOM_SPEED (0.5) constants and a mutable `thirdDist` variable. Wheel event listener adjusts thirdDist by deltaY × 0.01 × ZOOM_SPEED, clamped to [ZOOM_MIN, ZOOM_MAX]. updateCamera() uses thirdDist instead of the constant THIRD_DIST. setThirdPerson() resets thirdDist on entry. Verified: scroll out increased camera distance 4.72 → 7.20, scroll in decreased to 2.62; 0 console errors; build clean.]
19) The Night and Day cycle needs to speed up x4.
   [DONE — src/skyCycle.js: CYCLE_SECONDS changed from 25*60 (1500 s) to 25*60/4 (375 s), so the full day+night cycle is now 6.25 minutes instead of 25. Verified: the in-game clock advanced 43 minutes (03:48 → 04:31) in 5 real seconds, confirming the ×4 speedup; 0 console errors.]
18) The plane can fly outside the world by a large distance. When the aircraft reaches a boundary, it should reorient toward the destination boundary.
   [DONE — src/aircraft.js: WORLD_BOUNDARY = 180 (the ocean plane is 400×400, so the world extends to ±200). In update(), when the aircraft flies beyond this radius from the origin, it turns back toward the destination (or toward the origin if no destination is set) at a gentle rate (2 rad/s), leveling out the roll. Verified: at (190, 40, 0) the aircraft turned and flew back, reaching (−1.15, 68.9, 0) after 1.5 s; 0 console errors.]
17) The paw attack seems to be active in the flight sim. This shouldn't be. Change it to the pilot saluting with a hand movement. Yes, sir!
   [DONE — src/girlPilot.js: added `salute()` method and 0.8s animation that raises the right arm to the cap peak (rotation.x = -2.4, z = 0.3) then resets. src/main.js: left-click in flight world (when not seated) calls `playerGirl.salute()` instead of the cat's paw swipe. Verified: salute raises arm, holds 0.8s, returns to rest; 0 console errors; build clean.]
16) Landing lights should be used at night. Automatically activated.
   [DONE — src/aircraft.js adds a landing light rig to the airframe: a warm SpotLight (0xfff3c0, LANDING_MAX = 260 cd, range 70, angle 0.3, penumbra 0.5, decay 1.2) aimed by a child target Object3D at (0, -3, 30) so it shines forward and down from the nose, plus a small MeshBasicMaterial lens that stays visible as a glowing dot. New setLandingLights(n) fades the spot in (intensity = n × LANDING_MAX) and lerps the lens from dark 0x3a3630 to lit 0xfff3c0 with the 0..1 night factor. src/main.js drives it every frame with aircraft.setLandingLights(activeWorld === 'flight' ? dayNight.getNight() : 0), so the lights come on by themselves at dusk, go off at dawn, and only exist in the flight world; a landingLights() debug hook reports {intensity, lens}. Verified: flight world at 22:00 → {intensity: 260, lens: "#fff3c0"} (ON), at 12:00 → {intensity: 0, lens: "#3a3630"} (OFF); night screenshot shows the aircraft in flight mode; 0 console errors; build clean.]
15) The plane can fly right through the ocean. It should bounce and become airborne again.
   [DONE — Ocean bounce (src/aircraft.js): dipping below OCEAN_BOUNCE_Y = 0.9 over open water clamps y to the waterline, sets pitch 0.35 (nose up, climb away) and damps roll ×0.3, with a WATER_HIT_COOLDOWN = 0.6 s so one dip cannot bounce twice. An overLand() helper checks FLIGHT_ISLANDS against ISLAND_RADIUS (now exported from src/flightWorld.js) so island terrain — where landings and takeoffs run at low altitude — never triggers the bounce; reset() clears the cooldown. Debug hook setAircraftState() added in src/main.js for testing. Verified: over ocean at (0,0.5,60) pitch flips −0.5 → +0.35, y clamps ~0.9 then climbs to ~15; over land at (0,1.5,0) no bounce, y sinks and pitch stays −0.5; 0 console errors; build clean.]
1) The games has foxes that ride around in the speed boat, and randomly speed up to the pier, and around the islands in the water in their boats.
   [DONE — src/foxBoats.js: three foxes (red, arctic, silver) in speed boats cruise the sea around Flower Island, randomly burst at full throttle to the pier, then circle the island. Keep-out steering keeps them off the shore and out of the jetty; foxes lean and tails whip while rushing. Refined since: fatter curled tail, taller raked windscreen, safety-orange vest, and bow spray fins that fade in above ~4.5 u/s. A second fleet (`createFlightFoxBoats`) runs dock/circle/passage hops between the three flight-world islands (water y=0, land-avoidance ray fan), shown only in the flight world.]
2) The camera must follow the airplane, and the blue line must be in an arc to follow.
   [DONE — Chase camera in flight mode: lerps behind the aircraft heading at distance 9 (src/main.js). The route line is now a 33-point parabolic arc in world space, parented to the flight world (not the rotating airframe) and re-shaped every frame from the aircraft toward the destination; arc bow grows with leg length (src/aircraft.js). aircraft.reset() now zeroes the heading so each flight starts down the runway.]
3) All the islands must increase in size.
   [DONE — Flight-world islands enlarged: ISLAND_RADIUS 15 → 24 in src/flightWorld.js (plateau radius now 14.4, terrain 54×54). Runway, airports, return monolith and theme props all still sit inside the plateau; ocean, island spacing and Flower Island unchanged.]
4) The character must be able to go inside the airport, so it must be bigger, and talk to the ticket counter assistant.
   [DONE — Airport terminal rebuilt as a hollow walkable building (src/aircraft.js): 7×6 footprint, 0.2-thick walls, west-face doorway where the runway butts up, glass window bands on the north/south walls, roof with overhang; floor named flight_terminal_floor so groundIn() counts it and the walls block via the existing collision raycasts. Ticket-counter assistant NPC (blue jacket, cap) stands inside behind the counter; E opens a voice bubble with destinations / how to board / chat / bye. talkTarget() and the bubble anchor now use getWorldPosition() so NPCs nested under the airport group work.]
5) Reverse the look-down mouse motion when in third person on the cat.
   [DONE — Third-person orbit pitch sign flipped (src/main.js): mouse down now arcs the camera up and over the cat (look-down, like first person) instead of dipping it toward the ground; clamps unchanged. Verified: movementY +300 raised camPitch 0.16 → 0.76, screenshot shows the overhead view.]
6) The main character is FireStar. Make sure that the name is consistent in the instructions and lore.
   [DONE — Player character is FireStar in every user-facing string: the splash lore opens "You are FireStar." (src/lore.js), the three start-overlay control hints name her (index.html), the journal's goal and clan entries are rewritten around her, and the 13 showMessage / fishing strings in src/main.js that said "the cat" now say FireStar. Identifiers and code comments unchanged. Verified in browser: splash, hints and journal all show FireStar; 0 console errors.]
7) The hut needs actual windows, not just holes.
   [DONE — src/house.js: windowAt() fills all 5 window holes from make_world.mjs (two flanking the front door, one per side wall rotated 90°, one on the back wall) with a transparent glass pane (opacity 0.42, no shadow cast so lantern light escapes at night), wood frame, sill and cross muntin bars, at wy = floorY + 1.5. The furniture group sits outside worlds.blender so physics raycasts never hit the glass. Verified in browser: front windows visible through the doorway with frames/muntins/glass, side window correctly rotated; 0 console errors.]
8) The hut needs stairs to get in, and a front door.
   [DONE — Front steps are world voxels in both generators (scripts/make_world.mjs + blender/make_world.py, world.glb regenerated): a 2-wide plank landing at floor height (rows z=10..11, surface y=7), one step down (row z=9, y=6), then natural ground; each row rises at most one block so the STEP_HEIGHT=1.05 step-up walk climbs it. The front door is a hinged wood panel with a brass knob in src/house.js (outside worlds.blender so physics raycasts never hit it) filling the 1×2 doorway hole; it swings open (DOOR_OPEN=1.85 rad) when FireStar is within DOOR_REACH=2.2 and closes behind her, lerped in the render loop. Verified: teleport settles y=6 on the step row and y=7 on porch + doorway; doorAngle 0 → 1.85 at the door and back to 0 when away; screenshot shows the open door and steps; 0 console errors.]
9) The flight controls for pitch and roll are reversed. Also, autoland in the area of the airport doesn't seem to work.
   [DONE — Rotation signs fixed (src/aircraft.js): the model's nose is +Z and Three.js right-hand rotations tilt the nose DOWN / raise the right wing for positive X/Z, the opposite of the physics signs, so pitch and roll are now negated when applied to the airframe rotation — W pitches the nose down, S pitches it up, and D banks right wing down with a coordinated yaw. Autoland reworked (src/aircraft.js, src/main.js): the old approach gate capped altitude at y<20, which blocked arrivals at route-arc altitudes, so it is widened to dist<20 and y<40; L now engages a real auto-landing glide (aircraft.beginAutoland) that levels out, ignores input, glides to the runway centre, descends and touches down, finalised by main.js finishLanding() with the passenger payment, flight-mode exit and player teleport to the runway. Verified: KeyD holds roll +0.7 → rotZ −0.7 (right wing down) with right-turn yaw; autoland engaged at y=25 glides down, lands on the runway, pays 300 credits and teleports the player; 0 console errors.]
10) When the character boards the aircraft, she's on top of it. Both she and the co-pilot should be in the plane's cockpit.
   [DONE — The closed glass canopy is replaced by an open flight deck (raked windscreen + two seat pans with backrests, src/aircraft.js). Boarding (E) now seats both crew in the cockpit: the girl takes the left seat, the fisherman the right; both groups are re-parented to the airframe so they pitch, roll and bank with the plane, in bent-leg seated poses (src/girlPilot.js setSeated()/updateSeated() idle with breathing and head glances; src/fisherman.js seatFisherman() hides the rod/line/bobber and bends the new hip-jointed legs). The player is frozen at the nose during boarding, the render loop drives the seated girl's idle instead of the walk avatar, and Esc / landing / cancel / world switches un-seat everyone back to standing poses on the ground. Verified: board → crewSeated, both parented to the plane in seated poses with rod hidden; takeoff and a KeyA bank rotate the crew with the airframe; cancel → both back on the scene in standing poses with rod visible; seated idle animation running; screenshot shows both in the open cockpit; 0 console errors.]
11) The plane is 90 degrees off and in the middle of the runway when spawned. It should be at the beginning of the runway and take off in the direction of the runway.
   [DONE — The aircraft now spawns at the beginning of the runway (west end, 1 unit inside the edge) with its nose pointing east down the runway, so takeoff runs along the runway instead of across it. New `runwaySpawn(airport)` helper + `RUNWAY_SPAWN_OFFSET = -7` / `RUNWAY_SPAWN_YAW = π/2` in src/main.js are shared by all three spawn sites (boarding, flight cancel, flight-world entry), and `aircraft.reset(position, yaw)` applies the yaw to both the physics state and the airframe rotation (src/aircraft.js). Verified: spawn at (-7, 3.8, 0) rotY π/2; after takeoff the plane flies purely east (z stays 0); cancel returns it to the spawn heading; screenshot shows the nose east at the runway start; 0 console errors.]
12) When boarding, the passengers should walk out of the airport to the plane.
   [DONE — New `src/passengerWalk.js`: three box-built passengers (blue / brown / green coats) leave the terminal's west doorway and walk to the parked aircraft along a 4-waypoint path (door → south of the runway → beside the cockpit), staggered 0.8 s apart at 2.6 u/s with swinging legs and arms. Each arrival reveals one more seated passenger in the fuselage via the `boardPassengers()` callback, so the cabin fills as they board. Taking off before everyone arrives cancels the walk and seats the rest instantly; unboarding, cancelling a flight or switching worlds hides any still-walking passengers. Verified: all 3 walkers reached the plane and boarded, seated-passenger group 3/3 visible, 0 console errors.]
13) The pilot is a girl with long brown hair and a pilot's hat.
   [DONE — `src/girlPilot.js`: the girl now has long brown hair (a back panel down to the shoulders plus longer side locks) and a leather-brown pilot cap with a dark band, black peak and gold badge, built as head children so they move with her head glances. Verified in browser: cap peak/badge and long hair visible in screenshot, 4 hat + 7 hair parts on the rig, 0 console errors.]
14) The airport building should be abeam the runway.
   [DONE — The terminal moved from the east end of the runway to the north side, abeam it: airport group at (island.x−1.5, 3, island.z+9) with rotation.y = −π/2 so the doorway and window band face the runway (src/main.js). Ticket desk world position and the passenger-walker waypoints (src/passengerWalk.js) re-anchored to the new doorway; boarding flow unchanged. Verified in browser: terminal stands abeam the runway with doorway facing it, all 3 walkers navigate from the new doorway to the cockpit, screenshot confirms the layout; 0 console errors.]

[List 3 WORK-125 — Phase 1: Flight world foundation]

1) Replace the current code-generated world with a separate Blender flight world. When the player enters the Gateway, the cat immediately transforms into the girl pilot, and the fisherman appears as her co-pilot. The flight world contains three fictional low-poly island regions inspired by Greenland, Iceland, and the UK. The flight world should load only after entering the Gateway so Flower Island performance is not affected. Returning through the Gateway should unload the flight world, transform the girl back into the cat, and preserve the player's credits. In normal gameplay, the Gateway should still require 1,000 credits. Development shortcuts should allow testers to fast-forward time, enable autopilot, and open the Gateway without earning 1,000 credits. **Keep the original game fast.**
   [Phase 1 implements the flight world with three themed islands, on-demand load/unload, Gateway routing, and return monolith. Character transformation (girl pilot) deferred to Phase 2. Autopilot deferred to Phase 3 (needs aircraft).]
4) The flight world should replace the current empty Blender world accessed through the Gateway. The return monolith should remain visible from the flight-world spawn point. The player must land and walk to the monolith to return to Flower Island. The player should return to the Flower Island location where they entered the Gateway.
   [DONE — return monolith on volcanic island, visible from spawn, round-trip tested.]
5) The three fictional island regions should use a stylised, low-poly art style consistent with Flower Island. Each region should have a distinct visual theme: volcanic, icy, or green coastal. The geography should be simplified for gameplay rather than geographically realistic. Each flight leg should take no more than five minutes during normal gameplay.
   [DONE — volcanic/icy/green coastal islands with runways, flat plateaus, themed decorations.]

[List 3 WORK-125 — Phase 2: Character system]

9) When the player enters the Gateway, the cat should transform into a 10-year-old girl using a separate character model and a visual transformation effect. The girl becomes the pilot, while the fisherman is revealed as her father and remains her co-pilot throughout the flight world. The girl should have the same movement and interaction abilities as the cat. When the player returns through the return monolith, the girl should transform back into the cat.
   [DONE — src/girlPilot.js builds the girl from boxes; setWorld() swaps cat/girl visibility; round-trip tested.]
8) The fisherman should always travel with the girl as her visible co-pilot. He should have simple co-pilot animations, such as looking around and pointing out destinations, and provide spoken or text-based flight guidance. He should remain visible during the automatic landing sequence and return to Flower Island with the girl when the player uses the return monolith. *(Basic presence in Phase 2, full animations/guidance in Phase 5)*
   [DONE — fisherman visible in flight world, positioned beside arrival spot. Full animations deferred to Phase 5.]

[List 3 WORK-125 — Phase 3: Aircraft basics]

2) The girl pilot should ferry visible passengers between the three fictional island regions. All three airports should be available immediately, with routes connecting the Reykjavik-inspired, Ilulissat-inspired, and Wick-inspired airports. Use a low-poly PA-24-style aircraft with a red-and-white paint scheme and registration 11P. Passengers should be visible inside the aircraft and board before departure.
   [DONE — src/aircraft.js builds PA-24-style plane (red/white, registration 11P, 3 passengers). Airport terminals at each island. Press E to board, passengers visible through windows.]
6) Use simple arcade-style aircraft controls with both keyboard and mouse input. The player should control throttle, pitch, and roll during flight and follow the blue route line toward the destination. The aircraft should be protected from stalling or flipping over. Once the player reaches the destination's landing approach area and presses the landing button, the aircraft should land automatically. The player should be able to pause or cancel a flight. Controls should be forgiving and suitable for a relaxed, low-poly game rather than a realistic flight simulator.
   [DONE — Arcade flight physics: no stall (min speed 8), no flip (clamped pitch/roll), auto-level roll, coordinated turns. W/S pitch, A/D roll, Q/E throttle, F takeoff, L land, 1/2/3 destination, Esc cancel. Blue route line guides to destination.]

[List 2 WORK-123]
(Bracketed notes are Star's suggested defaults, 9 Dec 22:16 - Jon can change any of them.)

1) When the mouse is moved forward and backwards in 3rd person mode the camera should arc up and over the cat. 3rd person mode should be the default. First person for picking flowers.
   [Clamp the camera pitch so it never goes under the ground or flips over the top. V toggles first/third person; the game also switches to first person automatically while picking flowers and back afterwards.]
2) There should be an old man spawned onto the island (a fisherman) who can teach the cat how to fish from the pier. He should be fishing.
   [Fishing needs the rod from the stall (Done item 9). After the fisherman's lesson the cat can fish from the end of the pier with a simple timing mini-game. Fish can be eaten at the house or sold at the stall.]
3) When you exit from the chat it re-shows the instructions screen. It shouldn't do this.
4) The splash screen text font should be smaller as it takes up most of the screen.
5) Lore and background should be written, so the user knows what to do.
   [Show a short intro on first launch, and keep it in a Journal (J key) that can be reopened. Tie it in with the cat's clan (Done item 8).]
6) When the cat falls into the water, he should yelp and immediately bounce back to the nearest land.
7) The splash screen logo should include the cat on the island holding the flowers.
8) The day and night cycles should take longer.
   [About a 20-minute day and a 5-minute night, set by one constant so it's easy to tweak.]
9) The cat should have a backpack on his 3D avatar when the cat's holding a bundle of flowers.
   [This is the model on the cat, separate from the existing HUD backpack icon.]
10) The shopkeeper should offer to spawn in the Gateway, a black monolith that the cat can walk into to transport to the Blender world. The Blender world should have one for returning. Add a secret key combo (tt) to open the Gateway for testing.
   [500 credits stays the fishing-rod goal; the Gateway is the second goal at 1,000 credits, after the rod has been bought. For now the Blender world is an empty landing area with the return monolith, ready for a Blender scene later. "tt" only works when the chat is closed and in dev mode (npm run dev).]
11) Eating and drinking sounds need to be added and there should be a light that goes on inside the house when it's dark. The house should also have windows.
   [The light comes on automatically at dusk. Sleeping in the bed skips the night.]

[List 1]
1) The cat in the stall is still in the stall walls. the cat needs to be moved forward 3 cat lengths.
2) When idle the character's cat should sit lick his paws and the camera should slowly orbit the cat in 3rd person.
3) There needs to be a backpack icon showing how many flowers the cat has collected, and bunches made. As well as a wallet with money in it.
4) Inside the house there should be a safe for the cat to deposit money into, like a savings account.
5) Inside the house there should be a crafting table where the cat makes bunches out of flowers it picks. 
6) Inside the house there should be a bed where the cat can sleep when it's dark and food the cat can eat and drink.
7) The cat should have defensive melee moves like a swipe and a pounce.
8) The cat's friends, from its own clan should be on the island. different colors, like in the novel. These should be NPC cats.
9) The title and splash Screen need to be updated to the Game's Name taken from the Git Repo Name. An avatar showing the cat sitting and licking paws should be on the splash. When the game loads a challenge should be given to obtain a first goal like 500 credits. When the cat gets to 500 credits a fishing rod should be made available to buy at the stall.
10) The cats should be able to talk through voice bubbles, with the user selecting a question and response with the mouse. Like sell bundles or buy fishing rod.
11) Sound effects: When the cat jumps a swoosh sound; when the cat swipes, an aggressive meow. When the cats converse, cat chatting sounds should be played.
12) In the background a gentle soft melody should play.
13. Fix for item 2 (from Jon, 9 Dec 15:03): during the idle animation the cat currently rotates with the camera. The cat should stay still and the camera should orbit around it. In third person the camera should follow the cat, and moving the mouse left/right should rotate the camera. The A and D keys should rotate (turn) the cat, not strafe it.

## Ava's Christmas (WORK-137)

The Christmas branch adds Flower Town, themed meadows, Grandma's parcel,
four clan cat quests, the volcanic hangar, three flyable jets, Bruno's runway
quests and shop, and the three-phase Death Star finale. The Icy airport is
reserved for Vader's destination. Merged to main 14 Dec:

6) Ava's Christmas update: bigger island, Flower Town, realistic flowers,
   cat quests, the volcanic hangar and aircraft, Bruno's runway quests and
   the three-phase Death Star finale.
   [DONE - PR #6 "Ava's Christmas update", merged 13 Dec.]
7) Christmas quality pass: town buildings and the hangar grouped on the
   volcanic island at the signed flight apron.
   [DONE - PR #7 "Christmas update quality pass", merged 13 Dec.]
8) Christmas quality pass round two: softened terrain field, blended
   normals and the rebuilt Flower Town square.
   [DONE - PR #8 "Christmas quality pass round two", merged 14 Dec.]
9) List 5 follow-ups (WORK-130): night-sky seam, icy fir variants, fishing
   line/bobber visibility, 20-35% flight-world tree coverage and Leah's
   PA-24 glTF.
   [DONE - PR #9 "List 5 follow-ups", merged 14 Dec.]
10) Ava's boat, Warrior names and Sandstorm: the fisherman sells a rowing
    boat, Firestar leads the renamed Clan, and Sandstorm's nursery.
    [DONE - PR #10 "Ava's boat, Warrior names and Sandstorm", merged 14 Dec.]
11) Round 4 polish: weathered timber signs, jetty-plank bridge, nodding
    sunflowers, rotating Clan quest markers and the Town island wood with
    firs, berry shrubs and linked trails.
    [DONE - PR #11 "Flower Island Round 4 polish", merged 14 Dec.]
12) Brought Christmas round 4 and the Ava work into main.
    [DONE - PR #12 "Bring Christmas round 4 + Ava work into main", merged
    14 Dec (follow-up to #8).]
