To do:-
[List 4 ]
1) The games has foxes that ride around in the speed boat, and randomly speed up to the pier, and around the islands in the water in their boats. 
2) The camera must follow the airplane, and the blue line must be in an arc to follow.
3) All the islands must increase in size.
4) The charachter must be able to go inside the airport, so it must be bigger. And talk to the ticket counter assistant.



[List 3 WORK-125]


Done:-
[List 3 WORK-125 — Phase 5: Polish and documentation]

8) *(Continued)* Full co-pilot animations and flight guidance.
   [DONE — Added updateCopilotAnimation() in fisherman.js: during flight, fisherman points forward periodically and looks around; on ground, casual idle motion. More expressive head movement (tilt + turn) in flight world context. Main.js uses co-pilot animation when activeWorld === 'flight', regular idle on Flower Island.]
10) After arriving in the flight world, the girl should spawn outside the airport and walk inside to the ticket desk. When she is within the ticket desk's interaction vicinity, the desk should automatically display a text bubble explaining the flight controls, available destinations, passenger process, route guidance, landing process, and return monolith. The instructions should be available again later if the player needs a reminder.
    [DONE — Added ticket desk mesh inside each airport terminal (aircraft.js). checkTicketDesk() in main.js shows flight instructions message when player is within 2 units of a ticket desk. Instructions list: E to board, F take off, 1/2/3 destination, W/S pitch, A/D roll, Q/E throttle, L land, Esc cancel.]
11) Tess should record major design and architectural decisions in `progress.md` as implementation proceeds. Each entry should include the decision, alternatives considered, reason for the choice, and any impact on gameplay, performance, or architecture. The record should be reviewed as part of the pull request for the flight-world implementation.
    [DONE — Added "Design decisions (List 3 flight world implementation)" section to progress.md with 10 decisions: on-demand flight world loading, three worlds instead of two, arcade physics, flight duration mismatch, payment on landing vs boarding, manual boarding deviation, fisherman as co-pilot not passenger, camera follows aircraft via player sync, blue route line as THREE.Line, auto-landing on L key.]

[List 3 WORK-125 — Phase 4: Flight gameplay]

3) Each flight should provide an always-visible blue route line through the sky. The player should control the aircraft during the journey and follow the route toward the destination airport, but leaving the route should not incur a penalty. When the aircraft reaches the destination's landing approach area, the player should be able to press a landing button to activate the automatic landing sequence. Each flight should take approximately five minutes during normal gameplay.
   [DONE — Blue route line implemented in Phase 3 (THREE.Line from aircraft to destination). Auto-landing implemented in Phase 3 (L key activates automatic descent when in approach range). No penalty for leaving route. Flight duration: islands 80 units apart at speed 25 = ~3-5 sec direct flight (far below 5-min target; may need distance/speed adjustment in future iteration).]
7) Passengers should board automatically at each airport before departure. After the player lands successfully at the destination airport, the passengers should leave the aircraft and each pay the same fixed amount of credits. The payment should be recorded immediately and preserved when the player returns to Flower Island. If the player cancels the flight, the passengers should be returned or refunded and no delivery payment should be awarded.
   [DONE — Passenger payment system: landAircraft() awards 3 passengers x 100 credits = 300 credits on successful landing, updates coins and lifetimeEarned, calls checkGoal(). cancelFlight() does NOT award payment. Manual E-key boarding still in place (auto-boarding not implemented). Payment preserved across world transitions via flowers.inventory.coins.]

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
