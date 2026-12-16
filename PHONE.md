# Play Flower Island on iPhone or iPad

## On the same Wi-Fi

On the PC, run this from the Flower Island checkout after installing dependencies.

```powershell
npm.cmd run dev -- --host --port 5176 --strictPort
```

On the iPhone or iPad, open Safari and go to `http://<PC-LAN-IP>:5176` using the PC's Wi-Fi or Ethernet address. For a production build, run `npm.cmd run build`, then use `npm.cmd run preview -- --host --port 5176 --strictPort` in place of the dev command. Keep the PC and server running while you play.

You can also serve the production build with Docker: from the repository run `npm.cmd run docker:up`, then open `http://<PC-LAN-IP>:5176` on the phone. The container serves the built game on port 5176 and binds to every interface by default (`GAME_BIND_ADDRESS`). See *Run with Docker* in the README.

## Over Tailscale with HTTPS

1. Connect the PC and the iPhone or iPad to the same tailnet with permission to reach the PC.
2. Run the game server on port 5176 on the PC. For Tailscale Serve alone, you can omit `--host` and use the default loopback binding.
3. In another PC terminal, run `tailscale serve --bg http://127.0.0.1:5176`. If prompted, enable HTTPS for your tailnet. If the PC already uses Serve on port 443, add `--https=8443` to give Flower Island its own HTTPS port.
4. Open the HTTPS address printed by Serve in Safari. `tailscale serve status` shows the URL again. [Tailscale Serve documentation](https://tailscale.com/docs/reference/tailscale-cli/serve)

## Play and add to the Home Screen

Tap **Tap to play** or **Continue**. Move or steer with the left stick. Drag the right half of the scene to look around. **Interact** talks to cats, picks flowers and boards aircraft. **More actions** opens the journal and other actions. While flying, use the stick for pitch and roll and the flight buttons for throttle, routes and landing.

Turn the iPhone sideways for more room. The iPad supports both orientations. **Inventory → Graphics quality** shows the automatic setting and lets you choose a different tier with **Apply and reload**. For testing, append `?touch=1` to force touch controls or `?touch=0` to use desktop controls.

To install the shortcut, open the game in Safari, choose **Share → Add to Home Screen**, enable **Open as Web App** if shown, then tap **Add**. Open the Flower Island icon to play fullscreen. Use the same address each time to keep playing from that address's saved progress. [Apple iPhone guide](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios), [Apple iPad guide](https://support.apple.com/guide/ipad/turn-a-website-into-an-app-ipad8f1f7a29/ipados)

## Multiplayer readiness

- **Shipped first step (WORK-182).** Flower Island has optional presence-only multiplayer: a "Play with friends" panel on the ESC screen hosts a game with a 4-letter join code, and friends join with that code to see each other as name-tagged cats (join/leave messages, positions at 8 Hz). The relay is dependency-free (`scripts/mpRelay.mjs`; `npm run multiplayer` serves builds on port 8790, the Vite dev server mounts it at `/api/mp`) and its address is a setting. Gameplay is not synced - the plan below still applies to syncing simulation state.
- **Current blockers.** `src/main.js` owns one cat transform and velocity, camera, active world, inventory, aircraft and voyage, rowing boat, quest log, dialogue and scripted encounters in module scope. Collision and gameplay use the browser's Three.js scene and a frame-driven loop. Progress is stored in each browser's local storage. Extract player, vehicle and shared world state alongside collision data into a simulation that can run without a DOM, WebGL or browser storage.
- **What to sync.** Assign stable IDs to players, NPCs, objects and vehicles. Replicate world or island, transforms, velocities, vehicle controls and ownership, pickups and respawns, inventories and credits, quest and unlock events, and authoritative time. Keep the camera, audio, menus and cosmetic particles local. Send aim as gameplay input where an action uses it to target.
- **Determinism.** Static terrain and authored content are reproducible from the same version of the assets. Seeded procedural placement is reproducible with the same seed and generation order. Current simulation time depends on frame deltas, and fishing bite timers and some dialogue use `Math.random()`. The host should run a fixed tick, own gameplay randomness and send snapshots and events for clients to reconcile.
- **PC first.** Run an authoritative standalone Node process on the PC, with a small WebSocket adapter for LAN or Tailscale access. Configure the server URL per deployment. Define transport-independent, versioned messages for input, state snapshots and events, and keep message handling and simulation independent of WebSockets. The `createPlayerInput` controller already accepts analog movement, look deltas and named actions from keyboard, mouse or touch. A network or second local adapter can feed a separate controller for each player once the simulation state is separated. Sequence input by tick and validate interactions on the host.
- **Hosted later.** Deploy the same Node host behind HTTPS/WSS using a configured address. Add account or guest authentication, room authorization and reconnect handling, and persistent storage for progress and world state. Keep the same input and state messages when switching from the PC to hosting.
