# Play Flower Island on iPhone or iPad

## On the same Wi-Fi

On the PC, run this from the Flower Island checkout after installing dependencies.

```powershell
npm.cmd run dev -- --host --port 5176 --strictPort
```

On the iPhone or iPad, open Safari and go to `http://<PC-LAN-IP>:5176` using the PC's Wi-Fi or Ethernet address. For a production build, run `npm.cmd run build`, then use `npm.cmd run preview -- --host --port 5176 --strictPort` in place of the dev command. Keep the PC and server running while you play.

## Over Tailscale with HTTPS

1. Connect the PC and the iPhone or iPad to the same tailnet with permission to reach the PC.
2. Run the game server on port 5176 on the PC. For Tailscale Serve alone, you can omit `--host` and use the default loopback binding.
3. In another PC terminal, run `tailscale serve --bg http://127.0.0.1:5176`. If prompted, enable HTTPS for your tailnet. If the PC already uses Serve on port 443, add `--https=8443` to give Flower Island its own HTTPS port.
4. Open the HTTPS address printed by Serve in Safari. `tailscale serve status` shows the URL again. [Tailscale Serve documentation](https://tailscale.com/docs/reference/tailscale-cli/serve)

## Play and add to the Home Screen

Tap **Tap to play** or **Continue**. Move or steer with the left stick. Drag the right half of the scene to look around. **Interact** talks to cats, picks flowers and boards aircraft. **More actions** opens the journal and other actions. While flying, use the stick for pitch and roll and the flight buttons for throttle, routes and landing.

Turn the iPhone sideways for more room. The iPad supports both orientations. **Inventory → Graphics quality** shows the automatic setting and lets you choose a different tier with **Apply and reload**. For testing, append `?touch=1` to force touch controls or `?touch=0` to use desktop controls.

To install the shortcut, open the game in Safari, choose **Share → Add to Home Screen**, enable **Open as Web App** if shown, then tap **Add**. Open the Flower Island icon to play fullscreen. Use the same address each time to keep playing from that address's saved progress. [Apple iPhone guide](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios), [Apple iPad guide](https://support.apple.com/guide/ipad/turn-a-website-into-an-app-ipad8f1f7a29/ipados)
