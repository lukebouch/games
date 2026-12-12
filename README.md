# Bonus Room

Multiplayer browser games that friends play together in a room. The server runs the games; browsers only send inputs and draw.

- Run: `npm install && npm start`, then open http://localhost:3000 (set `PORT` to change it). Needs Node 26+.
- Test: `npm test`, `npm run check`, `npm run lint` and `npm run e2e`, or `npm run verify` for everything CI runs plus e2e, from a clean install. `npm run test:levels` is slow, and sees whether one or two robots can deliver each Dead Weight level
- Join room joins the room with that code, or starts one if nobody is using it. Create room makes up a code.
- Spectate on the front page (or a `?watch#CODE` link) shows a room on any screen without taking a seat: its lobby, then each match. Until someone creates the room, and again once it closes, a waiting screen shows. Up to 20 at once. They see only what isn't secret, so a second tab can't be used to cheat.
- For a TV, open `/tv` once in its browser (a Fire TV Stick's Silk works) and bookmark it. It shows a 4-letter code, which stays the same from night to night. Anyone in a room chooses Show on TV in the lobby and types it, and the TV follows that room, as a spectator, until it closes or Stop showing is pressed; then it shows its code again. Any press of the remote goes full screen. It keeps trying to reach the server, and reloads itself onto a new version. Spectators' screens stay awake (over `https` only) and hide the pointer when it stops moving.
- The host chooses a game, sets it up, and can end a match, switch games, or (from the lobby) make someone else the host. Anyone can leave partway through a match, which carries on without them. Sound has sliders for music and effects, remembered for each game and for the lobby. M and N turn either off and back on.
- Join call starts talking with everyone else in the room's call, which lasts from game to game until you hang up or leave. J, or Mic on, mutes you. The host is in at once; anyone else asks, and waits (Cancel stops asking) until the host lets them in. The host is told whoever asks, in the lobby or mid-match, and answers from the button in the bar, L, or View on a controller. Let in once, you can rejoin without asking for as long as you stay in the room, reloads and new hosts included. Someone told no can't ask again for a minute, and twice as long each time after. The server enforces it: nobody else is told of someone not let in, and nothing of theirs is passed on. When the host leaves, the role goes to someone in the call first, and whoever is asking waits for the new host. During a call, Sound has a slider for each other person in it, which changes only what you hear and is remembered by their name. Browsers send the sound straight to each other (WebRTC, in `shared/client/voice.ts`), so each can see the others' network address, and the server only introduces them. Public STUN servers help them find each other, and nothing is relayed, so some networks can't connect. Microphones need `https` or `localhost`. Spectators aren't in the call.
- Xbox controllers plugged in over USB work on Windows and Mac: click into the page and press any button. Outside a match the stick moves, A selects, B goes back, and LB and RB change a setting. Browsers only allow controllers on `https` or `localhost`, and each player needs their own browser.
- Music is generated from a seed in `shared/music.ts` and played against the server's clock, so everyone hears the same thing at once.
- Each Boom Party match plays one of the songs in `shared/songs.ts`, or a generated one, never the same twice in a row.
- Docker: `docker compose up -d --build`. Set `HOST_BIND=0.0.0.0` to allow other computers (add `TRUST_PROXY=1` only if a proxy is the only way in), and `HOST_PORT` to change the port.
- Deploy: `scripts/deploy.sh` pulls `main` into the main checkout, builds, swaps the container, and goes back to the previous version if the new one doesn't start. The commit it put live is in `.git/deployed`. It exits 0 when deployed, 1 when nothing changed on the server, 2 when the new version failed. It doesn't check who's playing unless given `--when-empty`, which builds first, then waits until no rooms are open before swapping. To find out yourself, ask from inside the container: `docker compose exec -T game wget -qO- http://127.0.0.1:3000/status` gives `{"rooms":N,"players":N}`, and anything outside the container gets a 404. A room stays open for a minute after its last player leaves.
- Logs: the server writes one JSON object per line to `logs/YYYY-MM-DD.jsonl` (UTC) in the main checkout, keeps 14 days, and prints the same to `docker compose logs game`. Each line has `t`, `level` and `event`: `server.start`, `crash`, `room.open`, `room.close`, `room.crash`, `match.start`, `match.end`, `message.failed`, `http.failed`, `refused`, `client.error` (from browsers) and `voice` (how each voice connection went, and microphones that failed). No names or addresses: `who` is a hash of the address that changes every restart. For example, `jq 'select(.level == "error")' logs/*.jsonl`. Over 60 of one event in a minute are only counted, in `dropped`.
- Per-visitor connection and room limits are in `shared/server/limits.ts`.

## Layout

Terms are defined in [CONTEXT.md](CONTEXT.md).

- `shared/`: rooms, joining, the game shelf, settings, results, sound, and the server.
- [`kit/`](kit/README.md): what games are made of: controls, canvas, cards, seats, robots, lag hiding, tests. It knows no game.
- `games/<name>/`: one folder per game.

## Adding a game

1. `npm run new -- moon-race` copies a small whole game (`kit/template/`) to `games/moon-race/` and lists it in `games/server.ts`, the contract tests and the e2e tests. The lobby finds its `manifest.ts` by itself. Its place on the shelf is in `games/shelf.ts`.
2. Change its rules, art and [pieces from the kit](kit/README.md). The settings dialog, behind the gear beside Start, is built from `SETTINGS` in `rules.ts`, the card from `art.svg` (500x200), and how to play from `tutorial.ts`, drawn with the game's own art and rules.
3. `npm run dev` serves the page and reloads it as you work. Run `npm start` beside it for the server, and again after changing what the server runs.
4. `npm test`, `npm run check`, `npm run lint`, and `npm run e2e` (once `npx playwright install chromium` has been run).

## Boom Party

<img src="games/boom-party/icon.svg" width="64" height="64" alt="">

Bomb your way out of your corner of a random brick-walled map and blow up everyone else.

- Drive with WASD or arrows, drop a timed bomb with Space. With the Turrets setting on, the turret follows the mouse and a click or F fires a shot that bounces up to twice. Turning off Bombs each makes it shooting only: no bricks, no ghosts, and turrets always on. Bombs set off every bomb their blast reaches. Dead players become ghosts: hold Space to aim a lob, release to throw.
- Controller: left stick or D-pad drives, A, LB or LT drops a bomb, right stick aims, RT or RB fires.
- Touch (iPad and iPhone): drag on the left to drive, tap the bomb to drop it (ghosts hold and release to lob), drag above it to aim and let go to fire. Drag back to the middle to call off a shot, or tap to fire where you last aimed. Works either way up; on maps too big for the screen the view follows your tank.
- Lives lets tanks come back somewhere safe, shielded for 2 seconds or until they shoot. If time runs out, most lives wins, then most kills. With Friendly fire off, your own bombs and shots can't kill you.
- Robots (`robot.ts`) press the same buttons as people, by the same rules. By default three join someone who is alone. Robots and Robots are set how many and how good. With Robots on None, playing alone is practice.
- Poison gas closes in on a random spot in stages until it covers the map. The white line shows where it stops next. A tank lasts 4 seconds in it. Bricks crumble just ahead of it. Tune it with `GAS_STAGES`.
- Tuning values and the host's options (`SETTINGS`) are in `games/boom-party/rules.ts`.

## Divot Derby

<img src="games/divot-derby/icon.svg" width="64" height="64" alt="">

Competitive mini golf. Everyone putts at once, balls knock each other around, and the lowest total wins.

- Drag back anywhere and let go to putt, or aim with arrows and putt with Space. Keys 1 to 4 heckle.
- Controller: left stick aims, right stick or D-pad sets power (up and down) and turns finely, A or RT putts, B cancels. X, Y, LB and RB heckle.
- Touch: drag back anywhere and let go; a second finger cancels; tap a remark to heckle.
- Levels are one data file each. See [adding a level](games/divot-derby/levels/README.md).
- Rules and the host's options (`SETTINGS`) are in `games/divot-derby/rules.ts`; ball physics in `physics.ts`.


## Pecking Order

<img src="games/pecking-order/icon.svg" width="64" height="64" alt="">

Chickens race downhill. After each lap, last place redraws the hill for the next one.

- A/D or arrows steer, W tucks for speed, S brakes, Space flaps (hold to glide). Run up behind someone to peck them aside, or land on them to squash them.
- Controller: left stick steers, RT tucks, LT brakes, A flaps; when editing the stick moves the brush, hold A to draw, LB and RB change brush, right stick looks, B undoes, Y is done. Touch: hold the sides to steer, tap the middle to flap, Tuck and Brake buttons, drag to draw.
- The editor is bottom of the standings, not whoever lost one lap. They drag strokes of hedge, log, mud, ice, gale or ramp, or rake some away. With the builder's pass, their own work doesn't slow them on the next lap. If they idle or leave, the farmer draws instead.
- An edit that would leave no route down, without climbing, is refused. Finishing above last scores, and the last lap counts double.
- Each browser runs the race ahead of the server to hide lag (`predict.ts`), so anything that moves a chicken belongs in `physics.ts`.
- Courses are one data file each. See [adding a course](games/pecking-order/courses/README.md). The host's options (`SETTINGS`) are in `rules.ts`.

## Night Shift

<img src="games/night-shift/icon.svg" width="64" height="64" alt="">

One badger guards a dark museum with a flashlight. Everyone else is a raccoon who poses as a statue and steals the exhibits. Guarding takes turns from match to match.

- Raccoons: WASD or arrows, hold Space to steal or free the cell, E to pose on an empty plinth and hop down, Q to leave a decoy there. Guard: aim with the mouse, click or Space to grab, E or right click for room lights.
- Controller: sticks move and aim, A acts, X poses or works the lights, Y drops a decoy. Touch: thumbs and buttons.
- Raccoons win by carrying enough loot out. The guard wins by locking up everyone at once or lasting until dawn. Grabbing real art stuns the guard.
- The server sends the guard, and anyone watching, only what the light touches. Alarms and the loot count reach them late.
- The night manager, a robot, guards in practice and covers for a guard who leaves.
- Museums are one data file each. See [adding a museum](games/night-shift/maps/README.md). Rules and the host's options (`SETTINGS`) are in `games/night-shift/rules.ts`.

## Dead Weight

<img src="games/dead-weight/icon.svg" width="64" height="64" alt="">

Co-op furniture moving for 2 to 6, or practice alone. Everyone is roped to one ridiculous thing and wins or loses together.

- Walk with WASD or arrows. Space ties your rope to the nearest bit of the load, or lets go. Ropes only pull; stand still on a taut one to brake.
- Controller: left stick or D-pad walks, A, RB or RT ties on and lets go. Touch: drag on the left, tap Rope.
- Bumps cost condition. At 0%, or out of time, the job is lost and uses up a second chance. A job's score is its seconds plus its percent damage.
- Each browser runs the same physics ahead on its own player's keys, then settles with the server, so pulling feels immediate.
- Levels are one data file each. See [adding a level](games/dead-weight/levels/README.md).
- Rules and the host's options (`SETTINGS`) are in `games/dead-weight/rules.ts`; ropes and the load in `physics.ts`; loads in `loads.ts`.

## Repo Derby

<img src="games/repo-derby/icon.svg" width="64" height="64" alt="">

Tow trucks on a looping track fight over one prized wreck. Only laps completed while towing it score.

- W gas, S brake, A/D steer, Space fires the hook, Shift (or K or X) drifts, and letting go burns the gas that built up. T switches to pointing where to go. The view follows you but never turns.
- Controller: left stick steers, RT gas, LT brake, X or LB hook, RB or Y drift. Touch: left thumb steers with the gas always on, and there are Hook and Drift buttons.
- A loose wreck is hooked at once. A towed one takes a line that holds for 0.9 seconds, so it can be outrun or swung away. A thief is safe for 5 seconds (longer in a crowd) and the victim can't fire for 4.
- A lap starts wherever you hook the wreck. Lose it and you keep full quarters. A wreck nobody reaches is airlifted to where everyone has about as far to go. Whoever is hauling when time runs out may finish that lap if they hold on, with 5 seconds to come back if they drop out.
- Robots fill empty seats and give them up to people. Alone without them, it's a time trial.
- Songs are in `games/repo-derby/music.ts`. Engines and everything else that sounds continuously are in `rig.ts` and `engine.ts`, one-off sounds in `sounds.ts`.
- Each browser runs the race ahead of the server to hide lag (`predict.ts`), so anything that moves a truck belongs in `physics.ts`.
- Tracks are one data file each. See [adding a track](games/repo-derby/tracks/README.md). The host's options (`SETTINGS`) are in `rules.ts`.


## Crumple Zone

<img src="games/crumple-zone/icon.svg" width="64" height="64" alt="">

Demolition derby. Old cars smash each other to bits in a mud arena until one engine is left running, or score points for damage, or fight over a crown.

- W gas, S brake and reverse, A/D steer (arrows too), Space handbrake, H horn, C changes the camera (chase, hood, from the stands), hold Q to look back. Wrecked or watching, left and right change who is followed.
- Controller: RT gas, LT brake, left stick steers, A or RB handbrake, X horn, Y camera, B looks back. Touch: drag on the left to steer, with Gas, Brake, Hand brake and Horn on the right.
- Modes (`mode` in `rules.ts`): Last car running (one life; hulks stay where they died), Points for damage (engine percent taken from others, plus `WRECK_POINTS` a wreck; cars come back after `RESPAWN`), and Crown (wear it to score; a hard enough hit takes it).
- Damage (`damage.ts`) is the heart of it. Each hit's energy comes from the closing speed and the reduced mass, and is shared by how much each car gives where it was hit. It pushes in the body at 24 places round it (`crush`, capped by `MOST_CRUSH`), wears the parts near it (`PARTS` in `car.ts`), and takes engine by zone: the nose is a cheap ram but wears the radiator, the sides are worst, and the rear is fairly safe, so backing into people saves your engine and a T-bone is devastating. Crush shortens the body that collides, bent wheels pull, a lost wheel drags its corner, a hurt engine misfires, and a boiling radiator cooks the engine slowly.
- Arenas are data in `arenas.ts`: the Mud Bowl, The Crumble (its edge falls into a pit as the match goes on), the Figure Eight and the County Fair (ramps, oil and hay). `ground.ts` answers what the floor is like for both the physics and the drawing.
- Robots (`robot.ts`) take run-ups, aim for sides, back in once their nose is gone, and avoid the pit. `node games/crumple-zone/sim.ts` plays whole robot matches to tune them and the damage.
- Each browser runs every car ahead of the server (`predict.ts`), so anything that moves or bends a car belongs in `physics.ts` or `damage.ts`.
- It draws with three.js. Only `derby.ts`, `scene.ts`, `fx.ts`, `models.ts` and `deform.ts` may import it, and only `client.ts` may load `derby.ts`. The cars are built in `models.ts` and bent in `deform.ts` from the same crush and parts the physics keeps; the arenas and their surroundings are in `scene.ts`, and sparks, smoke, fire, glass and flying parts in `fx.ts`.

## Hand-Me-Downs

<img src="games/hand-me-downs/icon.svg" width="64" height="64" alt="">

Race a lap in a bathtub, a hearse or a shopping cart, then everyone swaps. Last place picks first and the winner gets what's left.

- W or up is gas, S or down brakes, A/D or arrows steer. Hold Space in a corner to drift and let go to boost. H honks. In the garage, arrows and Space or a click choose a ride.
- Controller: RT or A gas, LT or B brake, left stick steers, RB or X drifts, Y honks. Touch: drag on the left to steer; the gas is always on.
- Damage stays with the ride, and only some is mended between laps. You score one point for each driver you beat plus one, and last scores nothing, so coming last on purpose or wrecking everything loses to just racing. `match.test.ts` plays whole matches to check that stays true.
- Robots fill the road, drive for anyone who drops out, and give up their seats to newcomers. Alone, there are always three.
- Each browser runs the race ahead of the server to hide lag (`predict.ts`), so anything that moves a ride belongs in `physics.ts`.
- Rides are in `rides.ts` and how they look in `models.ts`. Tracks are one data file each. See [adding a track](games/hand-me-downs/tracks/README.md). The host's options (`SETTINGS`) are in `rules.ts`.

## Chess Club

<img src="games/chess-club/icon.svg" width="64" height="64" alt="">

Chess for up to eight at once, or Bughouse: two against two, where every piece you capture goes to your partner to drop on their own board.

- Pick a seat first. Robots fill the rest, and latecomers can take over a robot's seat. Anyone without one watches every board.
- Drag a piece, or click it and then a square. Drag or click one in your pocket to drop it, or press 1 to 5. Moves can be lined up while it's their turn; right-click or Esc calls one off. Arrows and Enter work too. Right-drag draws arrows.
- Shift and 1 to 5 asks your partner for a piece. Z, X, C, V and B are the other calls.
- Controller: stick or D-pad and A move, B cancels, LB and RB pick a piece to drop, Y reaches the buttons. Touch: drag or tap.
- In Bughouse it's only checkmate if no piece that could ever be handed over would help. Until one arrives, your clock runs.
- Browsers check moves with the server's own rules (`chess.ts`), so moves show at once. `layout.ts` fits the boards to the screen, and `board.ts` has the pieces.
- Seating, clocks and the host's options (`SETTINGS`) are in `rules.ts`.

## Paintball

<img src="games/paintball/icon.svg" width="64" height="64" alt="">

Paintball, in first or third person, over ten blocky maps full of tunnels, rooftops and ladders. Splat the other side, hold the hill, capture their flag, or be the last one in as the ring closes. Play it alone against robots for practice.

- Click the game to play. WASD moves, the mouse looks, click fires, Space jumps, C or Shift crouches, R reloads, 1 to 4 or Q select from the hotbar (1 is the gun, 2 grenades, 3 sentries, 4 thermal binoculars at night, and 1 again switches guns while there is a choice), E in your base puts up the guns to choose from, right-click or F uses it (guns zoom in, grenades are thrown, sentries are placed), hold Tab for scores while playing, and Y shows the map. V goes from first person to third person, then to facing yourself, and round again (`behind.ts`). Zooming in is always first person, and balls always leave from your eye, so the crosshair moves to where one would land. Esc opens the menu, which has look speed, field of view and what you wear (Pro, Trooper or Rookie, kept on that device and seen by everyone; robots each wear one by their id); `[` and `]` change look speed while playing.
- Controller: sticks move and look, RT fires, A jumps, B crouches, LT uses the selected item, LB selects the next, X reloads, Down changes the view, Y shows scores, the Menu button opens the menu, where left and right change what you wear. Touch: drag on the left to move and on the right to look, with buttons for the rest.
- Each life has one gun, the rifle, sniper, pistol or machine gun (`GUNS` in `rules.ts`), chosen from cards in the countdown, while out, or until you fire or first leave your base (without teams, until your shield is gone). While out you watch whoever splatted you.
- Someone whose connection drops stays in play for `GRACE` (5 seconds, over a whole life), standing still, and can be splatted. They let go of a flag and don't hold the hill. Back in time, they carry on. After that the life is over, without a splat or an out, and they come back after the usual wait. Leaving the game takes them out at once.
- Without teams everyone comes in at places all over the map (`free-for-all-spawn`), and nobody starts in a base. On teams each side comes in inside its base (`spawn-base`). Only that side can enter it, or anyone without teams, and no paint gets in or out. Every 3 splats in a row earn a grenade and every 10 a sentry (`gear.ts`), which the server alone runs. A sentry lasts 90 seconds, its splats don't add to the streak, and it can't be put near its own side's others or the other side's base. Robots throw grenades and put down sentries too.
- A base is for coming in, not for hiding. Anyone may spend `BASE_STAY` (12 seconds) in one, and it comes back at `BASE_BACK` (a third of a second for each second outside, so 36 seconds for all of it) and not at the door. A splat gives all of it back for the next life. The last `BASE_WARN` (5 seconds) count down on screen. When it runs out the base treats them as it does the other side: it puts them just outside its walls (`putOut` in `physics.ts`) and is solid to them until `BASE_LEAST` (4 seconds, so 12 outside) is back. The match says so in `Body.side`, so the browser's prediction and robots' routes follow it. It is the same without teams. Being away stops the count, since that life ends after `GRACE` anyway, and coming back from that gives only `BASE_LEAST`. Nobody is counted until they first move or fire in a match, so loading or reading the menu at the start costs nothing, and a robot that is still learning the map isn't either.
- When the clock runs out with the outcome still in play, the match goes into overtime (`open` in `match.ts`), for `OVERTIME` (60 seconds) at most, and ends the moment it is settled. On the hill modes that is while the hill is contested, or held by a side that is level or behind and has time to get ahead. In Capture the Flag it is while either flag is off its stand. In Team Battle and Free-for-All it is while the lead is shared, so the next splat that breaks it wins. Nobody splatted in overtime comes back, though anyone already waiting does, and whoever joins watches. At the limit the result stands as it is, ties included. Elimination has none: its ring is its ending.
- In Capture the Flag (`flags.ts`), touch the other side's flag to take it and bring it to your own stand, with your own flag there, to score. A carrier who is splatted, leaves or goes into a base drops it. Its own side sends it home by touching it, and it goes by itself after 20 seconds. Everyone sees where both flags are. Score to win is a fifth of the number chosen: 2, 5 or 10.
- Elimination (teams) and Last One Standing (no teams) give everyone one life (`isElimination` in `rules.ts`). A ring (`ring.ts`) takes in the whole map, then closes at `RING_PACE` (a slow walk) so that it is gone as the match length runs out, toward a random open spot in the middle half of the map. Only the map's size and the match length decide it, so every map has one. Outside it for `RING_OUT` (5 seconds) is out. The last side with anyone in wins, or those who went out last, together. Bases are ordinary ground (`fieldFor`), so a gun is chosen only until the first shot or the end of the shield. Anyone who joins after the countdown watches until the next match and takes no robot's place; the team scores are how many each side has left. Robots head inside before the ring reaches them.
- The host can make it night (`time` in `rules.ts`). Lanterns (`Kit.lantern`, `bracket`, `hang`, `post`) hang on every map and are lit only then. T, or Up on a controller, turns on a flashlight others can see, 4 takes out thermal binoculars, zooming the rifle turns on its light, and the sniper's scope has night vision. What can be made out in the dark is in `night.ts`, and how it looks in `scene.ts`.
- In the voice call, proximity chat is on unless the host turns it off: voices fade with distance (`Voices carry`: not far, some way or far) and are muffled by walls but not leaves (`earshot.ts`), and come from where the speaker stands. On teams a teammate out of earshot comes over a team radio, unless the host turns it off. Anyone out neither hears nor is heard. The host can change all three mid-match from Settings in the bar (`PROXIMITY` and `TEAM_RADIO` in `kit/proximity.ts`).
- How far a ball may stray depends on stance, speed, zoom and barrel heat (`looseOf` and `spreadOf` in `physics.ts`, numbers in `rules.ts`), and the crosshair shows it. Zoom is part of each control, so both sides agree on it.
- Balls are real and take time to arrive. Browsers draw everyone else `BEHIND` (in `rules.ts`) in the past, plus however long the network takes, and say with their controls which moment that was. The server tests balls against where everyone was then, from `REWIND` to `MOST_REWIND` in `match.ts`, following what each browser says only slowly. Grenades, sentries and robots have no lag, so theirs is always `REWIND`.
- Each browser runs its own player ahead of the server (`predict.ts`), so anything that moves a player or a ball belongs in `physics.ts`. What the two say to each other is in `protocol.ts`.
- It draws with three.js. `client.ts` loads `arena.ts` and all it imports the first time the game is opened. Nothing else may import `arena.ts`, `scene.ts` or three.js, or everyone would download them.
- Robots (`robot.ts`) play by the same physics and rules, and see, hear and turn like people. How many play, robots included, is the host's None, Few, Normal or Lots (`fill` in `rules.ts`), as each level says in its `robots`; robots give their places to people who join. They find their way with `nav.ts`, which is slow to work out, so a match does it a few milliseconds at a time and keeps it for every room. `bot.ts` is only for tests. `node games/paintball/sim.ts` plays whole matches of them to tune the numbers in `rules.ts`, map by map and mode by mode: what each gun does and from how far, which side wins, how long until a fight, the hill, flags and streaks. Its arguments are matches, maps, modes, crowd, skill and guns, and `-` keeps the default: `sim.ts 40 small battle - - pistol-rifle` gives one side Pistols and the other Rifles on every small map, and `sim.ts 10 alpine hill 8` puts 8 on Alpine Pass.
- Each map has a song of recorded layers (`songs/`, made by `music/paintball`). The server's clock keeps everyone at the same moment of it, and `tension.ts` decides how many layers each player hears, from the state of the match, their streak, and the enemies near them. Its weights are at the top. Other games can do the same with `record` (`shared/client/stems.ts`) and `setIntensity` (`shared/client/audio.ts`).
- Castle Creek, Lakeside Camp, Alpine Pass and Harbour Town are large maps (`isLarge` in `world.ts`, `LARGE` in `rules.ts`). Castle Creek is 320 by 280 m, with hills. Lakeside Camp is 300 by 240 m: two summer camps face each other across a lake you can wade, with an island, its boathouse and the hill in the middle, footbridges out to it, and woods with treehouses at each end. Alpine Pass is 320 by 300 m: a mountain down the middle, with a fort on the pass, a tunnel through the rock either side of it, and a gorge with a rope bridge at each end; it is made by halves, everything on red's side turned half round onto blue's. Harbour Town is 300 by 250 m: two old towns face each other across a harbour you can wade, crossed by two long bridges, round its ends, through culverts under it, or by way of the lighthouse island in the middle, where the hill is. On teams each seats 24 (`mostFor` in `rules.ts`), people and robots together. The other maps, and Free-for-All and King of the Hill anywhere, seat 8, so with more people in the room those choices are greyed out and the match can't start on them. A surprise is only one of those when there are at least 10 to play, and always when more than 8 people are. On maps with hills, upstairs and underground are told by `lieAt`, not by height alone.
- When time is up the whole screen goes the winner's colour (`ending` and `End` in `hud.ts`): who won and the score, the best three on a podium wearing what they wore, and everyone else after them, best first by points, then splats, then fewest outs. The host's buttons sit in a bar along the bottom.
- Light is baked into each map's corners when it loads (`bake.ts`), and its shadow map is drawn once. Maps are data: see [levels](games/paintball/levels/README.md). The settings show each map as a picture, drawn by `npm run pictures` and kept in `maps/pictures/`: run it again after changing a map. Their pieces are in `pieces/`, made with `kit.ts`. The host's options (`SETTINGS`) are in `rules.ts`.

## Last Cage Up

<img src="games/last-cage-up/icon.svg" width="64" height="64" alt="">

Greedy prospectors mine one shared mountain. Only ore aboard the cage when it leaves is yours, and if the cage is too heavy, the heaviest cart is cut loose.

- WASD or arrows walk, dig (push into rock) and climb (push up any wall). Space rams, E throws out the cheapest ore for its weight, Q drops dynamite.
- Controller: left stick moves, A rams, B throws out ore, Y drops dynamite. Touch: drag on the left, with buttons on the right.
- Nobody is sent terrain, people, loads or ore they can't see (`sight.ts`). Sounds arrive as an eighth of the compass and one of three strengths. Spectators get the shaft, the surface and whoever is in the cage.
- Bots fill empty seats, play by the same sight, and drive for anyone who drops out or whose browser goes quiet for two seconds. Someone gone for good leaves their seat and bank to a bot. `node games/last-cage-up/sim.ts` plays whole matches of them to tune the numbers in `rules.ts`.
- Each browser digs and moves ahead of the server to hide lag (`predict.ts`), so anything that moves a miner belongs in `physics.ts`.
- The mountain is generated in `mine.ts` and drawn, cut like paper, in `scene.ts`. People, carts and ore are in `folk.ts`. The host's options (`SETTINGS`) are in `rules.ts`.

## Hung Out to Dry

<img src="games/hung-out-to-dry/icon.svg" width="64" height="64" alt="">

Biplanes over a fjord island trail clotheslines. Take laundry from the lines strung around it, cut other people's, catch what falls, and fly it all through the hoop. Most delivered wins, alone or in two teams.

- WASD or arrows steer, Shift boosts, Space fires a clothespin, Q or E rolls. I inverts up and down, T steers with the mouse (click fires, right-click boosts). Both are kept on that device.
- Controller: left stick steers, A or RT boosts, X fires, LB, RB or B rolls, Menu inverts up and down. Touch: drag on the left to steer, with Boost, Pin and Roll on the right, and a button for options.
- A wing or a pin through a line drops everything behind it. Pins pass by someone who is rolling. Crashing drops the whole line. The hoop moves every `STAY` seconds and says where to `WARN` seconds before. On a team nobody can cut their own side's lines, and what a team has delivered outlasts whoever did. Teams are always even: a robot fills the gap, even with robots off (`robotsFor`, `even`), unless one person chose to fly alone. Which team starts at which end of the row is down to luck.
- A line goes exactly the way its plane went, out to its right (`line.ts`), so browsers work it out for themselves and are only told what hangs on it. Falling laundry is sent once, as how it started (`falling`).
- Each browser runs its own plane ahead of the server (`predict.ts`), so anything that moves a plane belongs in `physics.ts`, which has the flight feel at its top. The camera's is at the top of `flight.ts`. The ground, village, bridge and lines are in `land.ts`, the same on both sides.
- It draws with three.js. Only `flight.ts`, `scene.ts`, `craft.ts` and `paint.ts` may import it, and only `client.ts` may load `flight.ts`. The palette is in `look.ts`, and the paint and ink in `paint.ts`. What it should look like is in [docs/hung-out-to-dry](docs/hung-out-to-dry/README.md). A slow machine loses resolution first, then the brush, and never the ink (`pace.ts`).
- The tutorial draws the same island, planes and laundry flat (`sketch.ts`), and flies them by the same physics. Someone watching sees whatever `director.ts` finds most interesting.
- Robots (`robot.ts`) use the same controls and see what everyone is sent. `node games/hung-out-to-dry/sim.ts` plays whole matches of them to tune the numbers in `rules.ts` and how good each skill is (`sim.ts 40 5 mixed` has all three in one sky). The host's options (`SETTINGS`) are in `rules.ts`, and its songs in `music.ts`.

## JailBreak

<img src="games/jailbreak/icon.svg" width="64" height="64" alt="">

Blocky inmates work their way out of prison: farm, mine and smelt for money, buy keycards to get further in, beat the Warden, then get through town to the getaway car. Up to 8 players.

- WASD moves, the mouse looks (click to lock it, or drag), click uses what you hold, right click wears armor or the disguise and eats burgers, 1-9 or the wheel pick from the hotbar, E opens the inventory, Space jumps, V switches between first person and over the shoulder.
- Controller: sticks move and look, RT or X uses, LT wears or eats, LB and RB pick, A jumps, Y opens the inventory. In a menu the stick or D-pad moves, A chooses and B closes. Touch: drag on the left to move and anywhere else to look, tap a slot to hold it, with buttons for the rest.
- Money: the Trader buys wheat (16 for $1), seeds (32 for $1), coal ($2), iron ore ($4) and iron ingots ($8), and sells a wooden pickaxe ($100, coal only) and a stone one ($200, iron too). Furnaces smelt iron ore into ingots, 4 seconds each. The Money setting multiplies what selling pays, for testing.
- Keycard 1 ($50, Chill room) opens the No Guards room, which sells Keycard 2 ($300); its door leads to Room 3, which sells Keycard 3 ($500), for the No Escape Zone. The Angry Man trades iron ingots for the aggressive sword (10) and armor (5 a piece).
- Past the red line the guards attack; they stay down once beaten. The Warden fights without them in his room, and is tougher the more people (not robots) the match starts with. Once he is down everyone gets an escape key as soon as they are up and have room for it, latecomers too. It opens the way out to the road and the town.
- In town, police on patrol chase anyone not in disguise back to the Hall (inventory kept). Clothes Carla sells the disguise ($75), Burger Bob burgers ($5, right click to eat), and Mechanic Mo car keys ($150) and gas ($50). Clicking the getaway car with both wins.
- It draws with three.js. Only `prison.ts`, `scene.ts` and `models.ts` may import it, and only `client.ts` may load `prison.ts`.
- Trades and inventory moves are a one-off number in the controls (`deal`), used only when a control is new: a repeated one must not trade again.
- Prices, yields and times are in `items.ts`; the map, the crosshair's ray (`aim`) and pathfinding in `level.ts`. Each browser moves inmates ahead of the server (`predict.ts`), so anything that moves one belongs in `physics.ts`.

## Iron Tide

A third-person cruiser battle for one to eight players. Choose Pine Strait or open ocean and add computer captains in settings. Steer with A/D, accelerate or reverse with W/S, and hold Space or the mouse button to fire at the gold marker. The left stick and RT work on a controller. Touch players drag on the left and hold Fire. The sight follows the guns as they turn and rise. Two turrets fire forward, or turn side-on for a four-shell broadside. Each hit takes 9 hull points and reloading takes four seconds. The most ships sunk wins.
