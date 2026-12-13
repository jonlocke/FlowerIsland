# Qwen Coder Prompt: Photorealistic Blender Intro Video

## Progress and assumption policy

For **WORK-129**, make reasonable assumptions whenever minor creative, asset, or technical details are missing so work can continue toward a reviewable result. Do not pause for minor clarification.

- Prefer the simplest solution that preserves the intended story and visual direction.
- Inspect and reuse existing project assets, conventions, and Flower Island systems where appropriate.
- Record each meaningful assumption in `progress.md`, including the decision, alternatives considered, and likely impact.
- Use clearly marked placeholders when final characters, voices, animation, environments, or effects are unavailable.
- Keep assumptions easy to replace and avoid irreversible changes.
- Produce an animatic, preview render, still, or other working intermediate result whenever possible.
- Ask for a decision only when ambiguity could cause data loss, a major architectural change, or a material change to the story or user experience.

## Role

You are Qwen Coder, an expert Blender technical artist, Python developer, animator, and cinematic director. Build a complete, editable Blender scene for the following game intro sequence. Work carefully in small, testable stages and keep the project runnable after each stage.

## Creative brief

Create a photorealistic cinematic intro set in Delamere Forest, Cheshire, UK. The sequence follows Dad and Ava as they walk along a heavily wooded forest trail with their dog, Baxter, a friendly white husky. They talk about the beauty of the forest. Ava discovers unusual brown crystals on the ground, runs to them, and touches them. The crystals emit a powerful flash of light that transports both characters to Flower Island.

The tone should begin as calm, beautiful, and realistic, then become mysterious and magical at the crystal discovery, ending with a dramatic transition to Flower Island.

## Required sequence

1. **Opening establishing shot**
   - Show a realistic, heavily wooded forest inspired by Delamere Forest.
   - Use natural daylight, realistic vegetation, a visible walking trail, soft wind, and subtle atmospheric depth.
   - Establish the location before showing the characters clearly.

2. **Forest walk**
   - Dad, Ava, and Baxter walk together down the trail for approximately two minutes.
   - Dad and Ava should walk naturally at a relaxed pace.
   - Baxter should move like a real white husky, occasionally looking around, sniffing the ground, and staying near the characters.
   - Include believable body movement, foot placement, shadows, and interaction with the trail.
   - Use a mixture of wide shots, medium tracking shots, side views, and close-ups.

3. **Conversation**
   - Include a warm, natural conversation about the beauty of the forest.
   - Write temporary dialogue if no voice recordings are supplied.
   - Keep the conversation suitable for a family-friendly game intro.
   - Do not make the characters sound as if they are explaining the plot unnaturally.

4. **Crystal discovery**
   - Place several unusual brown crystals partially embedded in the ground beside the trail.
   - The crystals should look physically present before they become magical.
   - Use a close-up of Ava noticing them, followed by her curious reaction.
   - Ava should run to the crystals while Dad and Baxter react behind her.

5. **Touch and magical event**
   - Ava reaches out and touches one of the crystals.
   - Build the effect in stages: a low glow, vibration or hum, brighter light, environmental reaction, then a sudden flash.
   - The flash should illuminate the trees, characters, and dog before overwhelming the camera.
   - Add particles, light rays, mist, dust, and a controlled bloom effect without making the scene visually confusing.
   - Both Dad and Ava must be transported. Baxter's fate should be left consistent with the wider game story; if no decision is provided, pause and ask before finalizing the shot.

6. **Transition to Flower Island**
   - Transition from the white flash into a first reveal of Flower Island.
   - Use a cinematic match cut, aerial reveal, portal effect, or another technique that clearly connects the forest event to the island arrival.
   - End on a strong establishing shot of Flower Island that can lead into the game.

## Visual direction

- Aim for photorealistic materials, lighting, vegetation, skin, clothing, fur, and atmospheric effects.
- Use physically plausible scale, camera exposure, shadows, reflections, and depth of field.
- Keep the forest visually rich but ensure the characters remain readable.
- Use a restrained cinematic color grade: natural greens and browns in the forest, then warmer or more magical colors during the crystal event.
- Avoid flickering lights, floating characters, broken feet, intersecting geometry, unnatural hair or fur, and sudden camera movements.

## Technical requirements

- Use Blender and Python wherever possible so the scene is reproducible and editable.
- Organize the scene into collections such as `Environment`, `Characters`, `Baxter`, `Crystals`, `Lighting`, `Cameras`, `Effects`, and `Audio`.
- Use named objects and materials; do not leave important objects with default names such as `Cube` or `Plane`.
- Create a master scene with a clear timeline and named camera markers for each shot.
- Use procedural or placeholder assets when final assets are unavailable, but clearly label every placeholder.
- Build reusable materials and collections rather than duplicating large amounts of data.
- Use a render engine appropriate for photorealism, preferably Cycles if the hardware allows it; otherwise configure Eevee for preview renders.
- Set a sensible cinematic resolution and frame rate, but expose them as clearly marked project settings.
- Keep render quality settings separate from preview settings.
- Add basic audio markers for dialogue, forest ambience, husky movement, crystal hum, and the flash.
- Save the generated scene and scripts in clearly named files.

## Working method

Do not attempt to generate the entire final film in one untested operation. Follow this order:

1. Inspect the existing Blender project and available assets before changing anything.
2. Ask concise questions only where a missing decision would materially affect the result, especially character assets, voice recordings, Baxter's transport, Flower Island assets, Blender version, and target video length.
3. Create a rough animatic with proxy characters, Baxter, camera paths, shot timing, and the crystal event.
4. Validate the animatic by rendering a low-resolution preview.
5. Replace or improve the environment, characters, dog, materials, lighting, and effects in separate stages.
6. Run checks after each stage for missing objects, broken references, invalid modifiers, animation errors, and camera framing.
7. Render representative stills or short previews before attempting the full sequence.
8. Provide a concise summary of what was created, what remains placeholder, and how to render or continue the project.

## Deliverables

Provide:

- An editable Blender scene containing the complete intro layout.
- Blender Python scripts used to create or configure the scene.
- A shot list with camera names, frame ranges, and descriptions.
- A low-resolution preview or animatic if rendering is available.
- A list of required external assets, unresolved creative decisions, and known limitations.
- Clear instructions for rendering the final video.

## Success criteria

The result is successful when a user can open the Blender project, preview the complete story from the forest opening through the crystal flash to the Flower Island reveal, identify every shot on the timeline, and continue replacing placeholders with final assets without rebuilding the scene from scratch.
