# Progress (condensed)

## WORK-180 message-the-devs icon on the ESC screen (tess, 15 Dec) — branch tess/message-devs-feedback-20261215
Jon 20:49: speech-bubble icon on Flower Island's ESC screen (the #overlay
"Click to play" splash) opening a Demolish-style Feedback dialog (name opt,
Bug/Idea/Praise, required message, contact opt, Send/Close). No game server,
so a Vite dev-only middleware plugin in vite.config.js appends validated JSON
lines to gitignored feedback/feedback.jsonl (POST /api/feedback). Button
hidden unless import.meta.env.DEV, lives inside #overlay so it shows exactly
when the ESC screen shows; click stops propagation so it never starts the
game. handleAction() early-returns while the dialog is open so typing in the
form can't drive game keys. Files: index.html, src/main.js, src/style.css,
vite.config.js, .gitignore, scripts/readFeedback.mjs, package.json,
Features-and-fixes.md [List 24], CHANGELOG.md.
Done: build clean; headless check on port 5174 (?debug=1) — Enter→skip intro→
overlay, 💬 button visible bottom-right, click opens the dialog (gold border,
name/category/message/contact, Send/Close), overlay stays up so the game did
not start; POST /api/feedback appended a JSONL line and `npm run feedback`
printed it (test data removed after). Shipped: commit 7ed4b1a, rebased onto
origin/main (no-op), PR #30 MERGEABLE/CLEAN, screenshot + two-sentence comment
on Khan WORK-180, card moved to Waiting on Jon. Nothing left unless Jon asks
for changes; if main moves, rebase before continuing.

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
