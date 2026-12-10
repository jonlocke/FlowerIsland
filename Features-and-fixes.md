To do:-
[List 3 WORK-125]
1) The Code generated world should be replaced with Blender World 2. A new world will need to be designed, so that when the user goes thoguh the gateway, the fisher man, and the charachter spawn in a flight sim world. with three islands. Greenland, Iceland and the uk. Debug shortcuts such as fast-forward and autopilot, plus a way to jump straight to the Gateway without earning 1,000 credits.
2) The charachter must ferry passengers between Rekjevick, Ilulissat, and Wick, the flights will be in a pa24 model. Red and White called 11P. 
3) The plane should auto land when reaching the vecinity of the airports and have a blue line though the sky that the user must follow. The flights should take about 5 mins.
4) This flight world replaces the empty Blender world behind the Gateway, and the return monolith stays.
5) The islands are stylised and low-poly, like the rest of the game, and scaled so each leg takes about 5 minutes.
6) Controls are simple arcade ones: you take off yourself using throttle, pitch and roll, follow the blue line, and the plane lands itself once you're near the destination.
7) Passengers board at each airport and pay credits when you land.
8) The fisherman rides along as co-pilot.
9) The character turns into a 10yr old girl who is the pilot, and the fisherman (who is really her dad) is the co pilot. 
10) The character should walk into the airport at the spawn point and talk to the ticket desk to get instructions. 
11) Tess is to go ahead and record her choices, and architectural decisions along the way, for review afterwards.
12) **Keeping the original game fast.** The flight world should load only when you go through the Gateway, so Flower Island doesn't slow down. Coming back should turn the girl back into the cat and keep your credits.

Done:-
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
2) When idle the charachters cat should sit lick his paws and the camera should slowly orbit the cat in 3rd person.
3) There needs to be a backpack icon showing how many flowers the cat has collected, and buches made. As well as a wallet with moeny in it.
4) Inside the house there should be a safe for the cat to deposit money into, like a savings account.
5) Inside the house there should be a crafting table where the cat makes buches out of flowers it picks. 
6) Inside the house there should be a bed where the cat can sleep when its dxark and food the cat can eat and drink.
7) The cat should have defensive mele moves like a swipe and a pounce.
8) The cats friends, from its own clan should be on the island. different colors, like in the novel. These should be NPC cats.
9) The title ans splash Screen need to be updated to the Games Name taken from the Git Repo Name. An avatar showing the cat sitting and licking paws should be on the splash. When the game loads a challenge should be given to obtain a first goal like 500 credits. When the cat gets to 500 credits a fishing rod should be made available to buy at the stall.
10) The cats should be able to talk though voice bubbles, with the user selecting a question and response with the mouse. Like sell bundles or buy fishing rod.
11) Sound effects: When the cat jumps a swoosh sould when the cat swipes an avressive meow. When the cats converse a cat chatting sounds should be played.
12) In the background a gentle soft melody should play.
13. Fix for item 2 (from Jon, 9 Dec 15:03): during the idle animation the cat currently rotates with the camera. The cat should stay still and the camera should orbit around it. In third person the camera should follow the cat, and moving the mouse left/right should rotate the camera. The A and D keys should rotate (turn) the cat, not strafe it.