# Progress (condensed)

## Shipped and waiting on Jon
- WORK-143 Christmas quality pass: PR #7. Visual standard, town, volcanic
  apron, props, fleet, finale. Playthrough passed.
- WORK-130 List 5 follow-ups: PR #9 (pa24 glTF Leah model, fleet setModel()).
- WORK-144 Villages + orchards: commit 8727df6, PR #15 MERGEABLE/CLEAN.
  src/islandVillages.js (createLifeChunk, villageTrailDistance), expansion
  colours village tracks, eviction covers all child batches.
- WORK-158 Town island rise cinematic: src/cutscenes/townIslandRise.js,
  11.5 s skippable first-unlock cinematic, save-gated, __game replay hook.
- WORK-159 ShadowClan invasion: combat (swipe/pounce/dodge), nine-lives HUD,
  HP regen, StarClan rest cutscene. Merged via PR #28.
- WORK-149 quest fixes: merged (PR #20, seenQuestIds migration fix bc270ba).
- WORK-164 fishing paw-swipe minigame: verified, no code changes, card Done.

## WORK-169 Codex review fixes (tess, 15 Dec) — branch tess/codex-review-fixes, PR #29
7 bugs from Codex review, all fixed, built and browser-verified:
1. joinClanPatrol clears clan.sunbathing + restores third cam (main.js).
2. rowingBoat.reset() calls park() so world switch berths the boat.
3. blocked() passes includeBuildings=true to expansion collisionMeshes.
4. Expansion terrain at/below WATER_TOP+0.05 counts as water (new
   isExpansionHit() helper walks parents to islandExpansion.group).
5. setWorld(): unseatCrew() moved BEFORE world visibility assignments
   (it restores saved crew visibility); duplicate calls in flight/blender
   branches removed.
6. aircraft.js vertical (hover) mode: same flightSurfaceAt centre+wingtip
   clamp as forward flight, so hover can't sink into terrain/sea.
7. Skip Intro while world.glb loads: skip() now calls finish() immediately
   (handoff), and the late-mounted cinematic is disposed on arrival instead
   of played. introPlayer only set when the cinematic actually plays.

All seven verified headless on port 5175 (?debug=1), 0 console errors. Bug 7
note: mid-load skip handoff verified in fresh sessions; the late-mount
dispose branch is code-review only because the intro glb loader stalls in
headless (manual fetch of world.glb is 0.5 s, loader promise never resolved
in the observation window); intro-host stayed empty and splash stayed clean
minutes after the skip, so the original symptom does not occur.
Docs done: Features-and-fixes.md [List 23 WORK-169], CHANGELOG WORK-169 lines.
Rebased onto cb31f5f (PRs #28 and #20 merged), build clean, pushed, PR #29
MERGEABLE/CLEAN; card Waiting on Jon.

Gotchas: port 5173 = Jon's main checkout; this worktree needs its own Vite
(previously 5174/5175). npm as npm.cmd. gh at C:\Users\jonlo\code\.tools\bin.

Nothing left on tess/codex-review-fixes unless Jon asks for changes; if main
moves, rebase again before continuing.
