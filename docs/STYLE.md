# Flower Island visual standard

Use the [Flower Town street](screenshots/flower-town-street-after.jpg) and the buildings in [src/flowerTown.js](../src/flowerTown.js) as the reference for new settlements. Build cottages, shops and halls with the [shared building kit](../src/buildingKit.js). Give each settlement a landmark, a recognisable roof palette and a layout tied to its paths.

- Frame walls and doors with dark timber posts and braces. Give windows visible frames, mullions and sills. Use a gable with projecting eaves, fascia, ridge detail and a capped chimney. Give shopfronts striped awnings.
- Use warm limewash, muted red and ochre plaster, weathered brown timber, cream trim and muted roofs. Use stone for plinths and masonry landmarks. Pick colours in daylight and check that they still read at dusk.
- Use the shared painted signs with cream lettering on weathered timber. Place an entrance sign on the village path and hang shop signs above the doorway.
- Sample the rendered terrain under trunks, shrubs, signs and stems. Check the corners under flat-bottomed scenery, set the floor above the uphill side and run the foundation down to the lowest corner.
- Use warm window light and restrained festive bulbs and wreaths where they fit. Batch geometry by material within each chunk. Use lower tiers to trim small ornament and foliage detail while retaining the roof profile, frames, silhouettes and signs.

Before opening a PR, check the street at player height, compare it with Flower Town in daylight and at dusk, inspect steep ground for floating or buried scenery, and record draw calls if the change adds a settlement.
