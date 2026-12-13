# Ava's Christmas (WORK-137, 13 points)

Stage 0 and Stage 1 terrain complete. Five named meadow locations are in place. Town and shops are in place. The road and signs are in place. Stage 2 flowers are complete. Grandma and the parcel quest are complete. Midnight Mail Run is in place. The Flower Thief is in place. The Lost Kitten is in place. The Flower Show is in place. The flight hangar and Mia are in place. Wallet, safe savings and aircraft ownership are saved. Citation is in place. Harrier and vertical mode are in place. A320 is in place. Bruno and his yard are in place. The volcanic runway quest and A320 gate are in place. Icy and coastal runway jobs are in place. The cosmetic shop is in place. The shield generator is in place. Turrets, drones and shield retries are in place. The destruction sequence is in place. Stage 7 polish is committed. Integrated playthrough and PR are next.
- Vader waits and boards at volcanic and coastal airports only. Build and
  browser boarding/unboarding checks passed at all three airports.
- Full landing, gift, wrong-airport finale and reload checks are pending.

## Decisions made

- Expand to about 50 times the land area, with terrain streamed in chunks.
- Ava is knocked back and retries when her shield runs out.
- Use code-built primitive aircraft models.

- Put the expansion north of home with a boardwalk connection to preserve the jetty shore.
- SwiftShader position sweep: 5.0 FPS (300 ms worst) before and 5.6 FPS (500 ms worst) after. The road did not yet exist.

- Town uses open shopfronts with counters around one level square at z=-95.

- Daisies and golden roses count as yellow in the original economy. Meadow species remain distinguishable for the show.

- Leave the original ending tied to the seven original quests. The Christmas quests save steps alongside prior status flags.

- The mail route uses named dropboxes for the cats so the original cats stay available at home.

- Carry Vader independently from ordinary seat counts so any aircraft can take him to the North Pole. Use the PA-24 for the finale to match its scripted boarding and keep the battle reachable.

- The A320 uses a longer ground roll and landing roll. Parked models are scaled to fit the hangar bays.

- Extensions measure 56 units and use the established east-west valley. Quest completion itself is the saved extension flag.

- Home playthrough passed: walked to town, spoke to Grandma and the clan cats, completed all five stories and resumed midnight mail after reload. Zero browser errors.
- Corrected a browser-found failure where finale shots reached the core before advancing shield and turret phases. All phases, shield retry and the completed return were verified with timed debug steps.

- Tested original market, fishing, Gateway and Stand Together. Flight checks covered all three runway builds, shop reload, all six A320 routes and 1,200-credit fares. Long legs were skipped to the approach in debug.
- A dedicated garden sign gives Ava an overhead view. The scripted finale remains in the PA-24.
- Graded the volcanic south apron after a screenshot revealed terrain cutting through the hangar floor. Existing runway alignment is unchanged.
