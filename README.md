# Bonus Room

Multiplayer browser games that friends play together in a room. The server runs the games; browsers only send inputs and draw.

- Run: in `web/`, `npm install && npm start`, then open http://localhost:3000 (set `PORT` to change it). Needs Node 26.15.1+.
- Test (in `web/`, like every `npm` command here): `npm test`, `npm run check`, `npm run lint` and `npm run e2e`, or `npm run verify` for everything CI runs plus e2e, from a clean install. `npm run test:levels` is slow, and sees whether one or two robots can deliver each Dead Weight level
- Join room joins the room with that code, or starts one if nobody is using it. Create room makes up a code.
- Spectate on the front page (or a `?watch#CODE` link) shows a room on any screen without taking a seat: its lobby, then each match. Until someone creates the room, and again once it closes, a waiting screen shows. Up to 20 at once. They see only what isn't secret, so a second tab can't be used to cheat.
- For a TV, open `/tv` once in its browser (a Fire TV Stick's Silk works) and bookmark it. It shows a 4-letter code, which stays the same from night to night. Anyone in a room chooses Show on TV in the lobby and types it, and the TV follows that room, as a spectator, until it closes or Stop showing is pressed; then it shows its code again. Any press of the remote goes full screen. It keeps trying to reach the server, and reloads itself onto a new version. Spectators' screens stay awake (over `https` only) and hide the pointer when it stops moving.
- The host chooses a game, sets it up, and can end a match, switch games, or (from the lobby) make someone else the host. Someone signed in at `/admin` before they join can do all of that too in any room they play in, without being the host, except in Quick Play. Anyone can leave partway through a match, which carries on without them. Sound has sliders for music and effects, remembered for each game and for the lobby. M and N turn either off and back on.
- Join call starts talking with everyone else in the room's call, which lasts from game to game until you hang up or leave. Return to the same room code under the same name in this browser within five minutes and you automatically rejoin or ask the host again, keeping your mute setting. Hang up before leaving to prevent this. J, or Mic on, mutes you. The host is in at once, as is an admin; anyone else asks, and waits (Cancel stops asking) until the host lets them in. The host is told whoever asks, in the lobby or mid-match, and answers from the button in the bar, L, or View on a controller. Let in once, you can rejoin without asking for as long as you stay in the room, reloads and new hosts included. Someone told no can't ask again for a minute, and twice as long each time after. The server enforces it: nobody else is told of someone not let in, and nothing of theirs is passed on. When the host leaves, the role goes to someone in the call first, and whoever is asking waits for the new host. During a call, Sound has a slider for each other person in it, which changes only what you hear and is remembered by their name. Browsers send the sound straight to each other (WebRTC, in `web/shared/client/voice.ts`), so each can see the others' network address, and the server only introduces them. Public STUN servers help them find each other, and nothing is relayed, so some networks can't connect. Microphones need `https` or `localhost`. Spectators aren't in the call.
- Xbox controllers plugged in over USB work on Windows and Mac: click into the page and press any button. Outside a match the stick moves, A selects, B goes back, and LB and RB change a setting. Browsers only allow controllers on `https` or `localhost`, and each player needs their own browser.
- Music is generated from a seed in `web/shared/music.ts` and played against the server's clock, so everyone hears the same thing at once.
- Each Boom Party match plays one of the songs in `web/shared/songs.ts`, or a generated one, never the same twice in a row.
- Docker: `docker compose up -d --build`. Set `HOST_BIND=0.0.0.0` to allow other computers (add `TRUST_PROXY=1` only if a proxy is the only way in), and `HOST_PORT` to change the port.
- Deploy: `scripts/deploy.sh` pulls `main` into the main checkout, builds, swaps the container, and goes back to the previous version if the new one doesn't start. The commit it put live is in `.git/deployed`. It exits 0 when deployed, 1 when nothing changed on the server, 2 when the new version failed. It doesn't check who's playing unless given `--when-empty`, which builds first, then waits until no rooms are open before swapping. To restart with rooms still open, sign in at `/admin`, return to the home page and confirm **Apply now** in the update banner. This ends active games and disconnects everyone. To find out yourself, ask from inside the container: `docker compose exec -T game wget -qO- http://127.0.0.1:3000/status` gives `{"rooms":N,"players":N}`, and anything outside the container gets a 404. A room stays open for a minute after its last player leaves.
- Voice goes directly between browsers. For those that can't reach each other, as on some shared networks, set `TURN_KEY_ID` and `TURN_KEY_API_TOKEN` in `.env` (Cloudflare dashboard, Realtime > TURN Server) and Cloudflare relays it, still encrypted. The `voice` log lines show `relay` in `via` when it did.
- Logs: the server writes one JSON object per line to `logs/YYYY-MM-DD.jsonl` (UTC) in the main checkout, keeps 14 days, and prints the same to `docker compose logs game`. Each line has `t`, `level` and `event`: `server.start`, `crash`, `room.open`, `room.close`, `room.crash`, `match.start`, `match.end`, `message.failed`, `http.failed`, `refused`, `relay.ready`, `relay.failed`, `client.error` (from browsers) and `voice` (how each voice connection went, and microphones that failed). No names or addresses: `who` is a hash of the address that changes every restart. For example, `jq 'select(.level == "error")' logs/*.jsonl`. Over 60 of one event in a minute are only counted, in `dropped`.
- Per-visitor connection and room limits are in `web/shared/server/limits.ts`.

## Layout

Terms are defined in [CONTEXT.md](CONTEXT.md).

- `web/shared/`: rooms, joining, the game shelf, settings, results, sound, and the server.
- [`web/kit/`](web/kit/README.md): what games are made of: controls, canvas, cards, seats, robots, lag hiding, tests. It knows no game.
- `web/games/<name>/`: one folder per browser game. Everything the server and browsers run is under `web/`, with its own `package.json`.
- `playdate/<name>/`: one folder per Playdate game.

## Adding a game

1. `npm run new -- moon-race` copies a small whole game (`web/kit/template/`) to `web/games/moon-race/` and lists it in `web/games/server.ts`, the contract tests and the e2e tests. The lobby finds its `manifest.ts` by itself. Its place on the shelf is in `web/games/shelf.ts`.
2. Change its rules, art and [pieces from the kit](web/kit/README.md). The settings dialog, behind the gear beside Start, is built from `SETTINGS` in `rules.ts`, the card from `art.svg` (500x200), and how to play from `tutorial.ts`, drawn with the game's own art and rules.
3. `npm run dev` serves the page and reloads it as you work. Run `npm start` beside it for the server, and again after changing what the server runs.
4. `npm test`, `npm run check`, `npm run lint`, and `npm run e2e` (once `npx playwright install chromium` has been run).

## Boom Party

<img src="web/games/boom-party/icon.svg" width="64" height="64" alt="">

Bomb your way out of your corner of a random brick-walled map and blow up everyone else.

- Drive with WASD or arrows, drop a timed bomb with Space. With the Turrets setting on, the turret follows the mouse and a click or F fires a shot that bounces up to twice. Turning off Bombs each makes it shooting only: no bricks, no ghosts, and turrets always on. Bombs set off every bomb their blast reaches. Dead players become ghosts: hold Space to aim a lob, release to throw.
- Controller: left stick or D-pad drives, A, LB or LT drops a bomb, right stick aims, RT or RB fires.
- Touch (iPad and iPhone): drag on the left to drive, tap the bomb to drop it (ghosts hold and release to lob), drag above it to aim and let go to fire. Drag back to the middle to call off a shot, or tap to fire where you last aimed. Works either way up; on maps too big for the screen the view follows your tank.
- Lives lets tanks come back somewhere safe, shielded for 2 seconds or until they shoot. If time runs out, most lives wins, then most kills. With Friendly fire off, your own bombs and shots can't kill you.
- Robots (`robot.ts`) press the same buttons as people, by the same rules. By default three join someone who is alone. Robots and Robots are set how many and how good. With Robots on None, playing alone is practice.
- Poison gas closes in on a random spot in stages until it covers the map. The white line shows where it stops next. A tank lasts 4 seconds in it. Bricks crumble just ahead of it. Tune it with `GAS_STAGES`.
- Tuning values and the host's options (`SETTINGS`) are in `web/games/boom-party/rules.ts`.

### On a Playdate

Boom Party also plays on a [Playdate](https://play.date), alone against robots and with no network: the Playdate runs the whole match itself. Its app is in `playdate/boom-party/`, in Lua.

- Build: install the [Playdate SDK](https://play.date/dev/), then `npm run playdate` makes `playdate/boom-party/BoomParty.pdx`. Open it in the Simulator, or sideload it at play.date/account/sideload.
- The first screen has the same settings as a room's host gets, with Robots for how many play against you. D-pad drives, A drops a bomb (as a ghost, hold A to lob), B fires, and the crank aims the turret. With the crank stowed, the turret points the way the tank faces. Each seat has a pattern instead of a color. The menu has Settings to leave a match, Music, and FPS.
- `rules.lua`, `match.lua` and `robot.lua` are `web/games/boom-party/rules.ts`, `match.ts` and `robot.ts` in Lua, so a change to the rules there needs making here too. Robots try fewer bank shots at a time than on the server, and only one thinks each frame, to keep the Playdate's frame rate up.
- The music is the browser's: `npm run playdate:songs` (which `npm run playdate` runs first) works out the notes with `web/shared/music.ts` and writes them to `songs.lua`. `music.lua` plays them and the sound effects on the Playdate's synths.
- `"Playdate Simulator" BoomParty.pdx autoplay` plays by itself, match after match, and saves the screen to `/tmp/playdate-boom-party/` every 2 seconds with how long frames took. `autoplay crowd` plays 7 hard robots on a huge map.

## Divot Derby

<img src="web/games/divot-derby/icon.svg" width="64" height="64" alt="">

Competitive mini golf. Everyone putts at once, balls knock each other around, and the lowest total wins.

- Drag back anywhere and let go to putt, or aim with arrows and putt with Space. Keys 1 to 4 heckle.
- Controller: left stick aims, right stick or D-pad sets power (up and down) and turns finely, A or RT putts, B cancels. X, Y, LB and RB heckle.
- Touch: drag back anywhere and let go; a second finger cancels; tap a remark to heckle.
- Levels are one data file each. See [adding a level](web/games/divot-derby/levels/README.md).
- Rules and the host's options (`SETTINGS`) are in `web/games/divot-derby/rules.ts`; ball physics in `physics.ts`.


## Pecking Order

<img src="web/games/pecking-order/icon.svg" width="64" height="64" alt="">

Chickens race downhill. After each lap, last place redraws the hill for the next one.

- A/D or arrows steer, W tucks for speed, S brakes, Space flaps (hold to glide). Run up behind someone to peck them aside, or land on them to squash them.
- Controller: left stick steers, RT tucks, LT brakes, A flaps; when editing the stick moves the brush, hold A to draw, LB and RB change brush, right stick looks, B undoes, Y is done. Touch: hold the sides to steer, tap the middle to flap, Tuck and Brake buttons, drag to draw.
- The editor is bottom of the standings, not whoever lost one lap. They drag strokes of hedge, log, mud, ice, gale or ramp, or rake some away. With the builder's pass, their own work doesn't slow them on the next lap. If they idle or leave, the farmer draws instead.
- An edit that would leave no route down, without climbing, is refused. Finishing above last scores, and the last lap counts double.
- Each browser runs the race ahead of the server to hide lag (`predict.ts`), so anything that moves a chicken belongs in `physics.ts`.
- Courses are one data file each. See [adding a course](web/games/pecking-order/courses/README.md). The host's options (`SETTINGS`) are in `rules.ts`.

## Night Shift

<img src="web/games/night-shift/icon.svg" width="64" height="64" alt="">

One badger guards a dark museum with a flashlight. Everyone else is a raccoon who poses as a statue and steals the exhibits. Guarding takes turns from match to match.

- Raccoons: WASD or arrows, hold Space to steal or free the cell, E to pose on an empty plinth and hop down, Q to leave a decoy there. Guard: aim with the mouse, click or Space to grab, E or right click for room lights.
- Controller: sticks move and aim, A acts, X poses or works the lights, Y drops a decoy. Touch: thumbs and buttons.
- Raccoons win by carrying enough loot out. The guard wins by locking up everyone at once or lasting until dawn. Grabbing real art stuns the guard.
- The server sends the guard, and anyone watching, only what the light touches. Alarms and the loot count reach them late.
- The night manager, a robot, guards in practice and covers for a guard who leaves.
- Museums are one data file each. See [adding a museum](web/games/night-shift/maps/README.md). Rules and the host's options (`SETTINGS`) are in `web/games/night-shift/rules.ts`.

## Dead Weight

<img src="web/games/dead-weight/icon.svg" width="64" height="64" alt="">

Co-op furniture moving for 2 to 6, or practice alone. Everyone is roped to one ridiculous thing and wins or loses together.

- Walk with WASD or arrows. Space ties your rope to the nearest bit of the load, or lets go. Ropes only pull; stand still on a taut one to brake.
- Controller: left stick or D-pad walks, A, RB or RT ties on and lets go. Touch: drag on the left, tap Rope.
- Bumps cost condition. At 0%, or out of time, the job is lost and uses up a second chance. A job's score is its seconds plus its percent damage.
- Each browser runs the same physics ahead on its own player's keys, then settles with the server, so pulling feels immediate.
- Levels are one data file each. See [adding a level](web/games/dead-weight/levels/README.md).
- Rules and the host's options (`SETTINGS`) are in `web/games/dead-weight/rules.ts`; ropes and the load in `physics.ts`; loads in `loads.ts`.

## Repo Derby

<img src="web/games/repo-derby/icon.svg" width="64" height="64" alt="">

Tow trucks on a looping track fight over one prized wreck. Only laps completed while towing it score.

- W gas, S brake, A/D steer, Space fires the hook, Shift (or K or X) drifts, and letting go burns the gas that built up. T switches to pointing where to go. The view follows you but never turns.
- Controller: left stick steers, RT gas, LT brake, X or LB hook, RB or Y drift. Touch: left thumb steers with the gas always on, and there are Hook and Drift buttons.
- A loose wreck is hooked at once. A towed one takes a line that holds for 0.9 seconds, so it can be outrun or swung away. A thief is safe for 5 seconds (longer in a crowd) and the victim can't fire for 4.
- A lap starts wherever you hook the wreck. Lose it and you keep full quarters. A wreck nobody reaches is airlifted to where everyone has about as far to go. Whoever is hauling when time runs out may finish that lap if they hold on, with 5 seconds to come back if they drop out.
- Robots fill empty seats and give them up to people. Alone without them, it's a time trial.
- Songs are in `web/games/repo-derby/music.ts`. Engines and everything else that sounds continuously are in `rig.ts` and `engine.ts`, one-off sounds in `sounds.ts`.
- Each browser runs the race ahead of the server to hide lag (`predict.ts`), so anything that moves a truck belongs in `physics.ts`.
- Tracks are one data file each. See [adding a track](web/games/repo-derby/tracks/README.md). The host's options (`SETTINGS`) are in `rules.ts`.


## Crumple Zone

<img src="web/games/crumple-zone/icon.svg" width="64" height="64" alt="">

Demolition derby. Old cars smash each other to bits in a mud arena until one engine is left running, or score points for damage, or fight over a crown.

- W gas, S brake and reverse, A/D steer (arrows too), Space handbrake, H horn, C changes the camera (chase, hood, from the stands), hold Q to look back. Wrecked or watching, left and right change who is followed.
- Controller: RT gas, LT brake, left stick steers, A or RB handbrake, X horn, Y camera, B looks back. Touch: drag on the left to steer, with Gas, Brake, Hand brake and Horn on the right.
- Modes (`mode` in `rules.ts`): Last car running (one life; hulks stay where they died), Points for damage (engine percent taken from others, plus `WRECK_POINTS` a wreck; cars come back after `RESPAWN`), and Crown (wear it to score; a hard enough hit takes it).
- Damage (`damage.ts`) is the heart of it. Each hit's energy comes from the closing speed and the reduced mass, and is shared by how much each car gives where it was hit. It pushes in the body at 24 places round it (`crush`, capped by `MOST_CRUSH`), wears the parts near it (`PARTS` in `car.ts`), and takes engine by zone: the nose is a cheap ram but wears the radiator, the sides are worst, and the rear is fairly safe, so backing into people saves your engine and a T-bone is devastating. Crush shortens the body that collides, bent wheels pull, a lost wheel drags its corner, a hurt engine misfires, and a boiling radiator cooks the engine slowly.
- Arenas are data in `arenas.ts`: the Mud Bowl, The Crumble (its edge falls into a pit as the match goes on), the Figure Eight and the County Fair (ramps, oil and hay). `ground.ts` answers what the floor is like for both the physics and the drawing.
- Robots (`robot.ts`) take run-ups, aim for sides, back in once their nose is gone, and avoid the pit. `node web/games/crumple-zone/sim.ts` plays whole robot matches to tune them and the damage.
- Each browser runs every car ahead of the server (`predict.ts`), so anything that moves or bends a car belongs in `physics.ts` or `damage.ts`.
- It draws with three.js. Only `derby.ts`, `scene.ts`, `fx.ts`, `models.ts` and `deform.ts` may import it, and only `client.ts` may load `derby.ts`. The cars are built in `models.ts` and bent in `deform.ts` from the same crush and parts the physics keeps; the arenas and their surroundings are in `scene.ts`, and sparks, smoke, fire, glass and flying parts in `fx.ts`.

## Paintball

<img src="web/games/paintball/icon.svg" width="64" height="64" alt="">

Paintball, in first or third person, over eleven blocky maps full of tunnels, rooftops and ladders. Splat the other side, hold the hill, capture their flag, or be the last one in as the ring closes. Play it alone against robots for practice.

- Click the game to play. WASD moves, the mouse looks, click fires, Space jumps, C or Shift crouches, R reloads, 1 to 4 or Q select from the hotbar (1 is the gun, 2 grenades, 3 sentries, 4 thermal binoculars at night, and 1 again switches guns while there is a choice), E in your base puts up the guns to choose from, right-click or F uses it (guns zoom in, grenades are thrown, sentries are placed), hold Tab for scores while playing, and Y shows the map. V goes from first person to third person, then to facing yourself, and round again (`behind.ts`). Zooming in is always first person, and balls always leave from your eye, so the crosshair moves to where one would land. Esc opens the menu, which has look speed, field of view and what you wear (Pro, Trooper or Rookie, kept on that device and seen by everyone; robots each wear one by their id); `[` and `]` change look speed while playing.
- Controller: sticks move and look, RT fires, A jumps, B crouches, LT uses the selected item, LB selects the next, X reloads, Down changes the view, Y shows scores, the Menu button opens the menu, where left and right change what you wear. Touch: drag on the left to move and on the right to look, with buttons for the rest.
- Each life has one gun, the rifle, sniper, pistol or machine gun (`GUNS` in `rules.ts`), chosen from cards in the countdown, while out, or until you fire or first leave your base (without teams, until your shield is gone). Someone new starts with the Rifle, and the cards don't come up by themselves until they have been splatted out once in that browser (`first-gun.ts`). While out you watch whoever splatted you.
- Someone whose connection drops stays in play for `GRACE` (5 seconds, over a whole life, or `ONE_LIFE_GRACE`, 15 seconds, in Elimination, Last One Standing and Splashdown, where it comes back over a minute of being connected), standing still, and can be splatted. They let go of a flag and don't hold the hill. Back in time, they carry on. After that the life is over, without a splat or an out, and they come back after the usual wait. Leaving the game takes them out at once.
- Without teams everyone comes in at places all over the map (`free-for-all-spawn`), and nobody starts in a base. On teams each side comes in inside its base (`spawn-base`). Only that side can enter it, or anyone without teams, and no paint gets in or out. Every 3 splats in a row earn a grenade and every 10 a sentry (`gear.ts`), which the server alone runs. A sentry lasts 90 seconds, its splats don't add to the streak, and it can't be put near its own side's others or the other side's base. Robots throw grenades and put down sentries too.
- A base is for coming in, not for hiding. Anyone may spend `BASE_STAY` (12 seconds) in one, and it comes back at `BASE_BACK` (a third of a second for each second outside, so 36 seconds for all of it) and not at the door. A splat gives all of it back for the next life. The last `BASE_WARN` (5 seconds) count down on screen. When it runs out the base treats them as it does the other side: it puts them just outside its walls (`putOut` in `physics.ts`) and is solid to them until `BASE_LEAST` (4 seconds, so 12 outside) is back. The match says so in `Body.side`, so the browser's prediction and robots' routes follow it. It is the same without teams. Being away stops the count, since that life ends after `GRACE` anyway, and coming back from that gives only `BASE_LEAST`. Nobody is counted until they first move or fire in a match, so loading or reading the menu at the start costs nothing, and a robot that is still learning the map isn't either.
- When the clock runs out with the outcome still in play, the match goes into overtime (`open` in `match.ts`), for `OVERTIME` (60 seconds) at most, and ends the moment it is settled. On the hill modes that is while the hill is contested, or held by a side that is level or behind and has time to get ahead. In Capture the Flag it is while either flag is off its stand. In Team Battle and Free-for-All it is while the lead is shared, so the next splat that breaks it wins. Nobody splatted in overtime comes back, though anyone already waiting does, and whoever joins watches. At the limit the result stands as it is, ties included. Elimination has none: its ring is its ending.
- In Capture the Flag (`flags.ts`), touch the other side's flag to take it and bring it to your own stand, with your own flag there, to score. A carrier who is splatted, leaves or goes into a base drops it. Its own side sends it home by touching it, and it goes by itself after 20 seconds. Everyone sees where both flags are. Score to win is a fifth of the number chosen: 2, 5 or 10.
- Elimination (teams) and Last One Standing (no teams) give everyone one life (`isElimination` in `rules.ts`). A ring (`ring.ts`) takes in the whole map, then closes at `RING_PACE` (a slow walk) so that it is gone as the match length runs out, toward a random open spot in the middle half of the map. Only the map's size and the match length decide it, so every map has one. Outside it for `RING_OUT` (5 seconds) is out. The last side with anyone in wins, or those who went out last, together. Bases are ordinary ground (`fieldFor`), so a gun is chosen only until the first shot or the end of the shield. Anyone who joins after the countdown watches until the next match and takes no robot's place; the team scores are how many each side has left. Robots head inside before the ring reaches them.
- The host can make it night (`time` in `rules.ts`). Lanterns (`Kit.lantern`, `bracket`, `hang`, `post`) hang on every map and are lit only then. T, or Up on a controller, turns on a flashlight others can see, 4 takes out thermal binoculars, zooming the rifle turns on its light, and the sniper's scope has night vision. What can be made out in the dark is in `night.ts`, and how it looks in `scene.ts` and `shading.ts`.
- In the voice call, proximity chat is on unless the host turns it off: voices fade with distance (`Voices carry`: not far, some way or far) and are muffled by walls but not leaves (`earshot.ts`), and come from where the speaker stands. On teams a teammate out of earshot comes over a team radio, unless the host turns it off. Anyone out neither hears nor is heard. The host can change all three mid-match from Settings in the bar, under Match (`PROXIMITY` and `TEAM_RADIO` in `web/kit/proximity.ts`).
- How far a ball may stray depends on stance, speed, zoom and barrel heat (`looseOf` and `spreadOf` in `physics.ts`, numbers in `rules.ts`), and the crosshair shows it. Zoom is part of each control, so both sides agree on it.
- Balls are real and take time to arrive. Browsers draw everyone else `BEHIND` (in `rules.ts`) in the past, plus however long the network takes, and say with their controls which moment that was. The server tests balls against where everyone was then, from `REWIND` to `MOST_REWIND` in `match.ts`, following what each browser says only slowly. Grenades, sentries and robots have no lag, so theirs is always `REWIND`.
- Each browser runs its own player ahead of the server (`predict.ts`), so anything that moves a player or a ball belongs in `physics.ts`. What the two say to each other is in `protocol.ts`.
- It draws with three.js. `client.ts` loads `arena.ts` and all it imports the first time the game is opened. Nothing else may import `arena.ts`, `scene.ts`, what draws for them (`shading.ts`, `beams.ts`, `paintwork.ts`, `patches.ts`) or three.js, or everyone would download them.
- Robots (`robot.ts`) play by the same physics and rules, and see, hear and turn like people. How many play, robots included, is the host's None, Few, Normal or Lots (`fill` in `rules.ts`), as each level says in its `robots`; robots give their places to people who join. They find their way with `nav.ts`, which is slow to work out, so a match does it a few milliseconds at a time and keeps it for every room. `bot.ts` is only for tests. `node web/games/paintball/sim.ts` plays whole matches of them to tune the numbers in `rules.ts`, map by map and mode by mode: what each gun does and from how far, which side wins, how long until a fight, the hill, flags and rewards. Its arguments are matches, maps, modes, crowd, skill and guns, and `-` keeps the default: `sim.ts 40 small battle - - pistol-rifle` gives one side Pistols and the other Rifles on every small map, and `sim.ts 10 alpine hill 8` puts 8 on Alpine Pass.
- Each map has a song of recorded layers (`songs/`, made by `music/paintball`). The server's clock keeps everyone at the same moment of it, and `tension.ts` decides how many layers each player hears, from the state of the match, their streak, and the enemies near them. Its weights are at the top. Other games can do the same with `record` (`web/shared/client/stems.ts`) and `setIntensity` (`web/shared/client/audio.ts`).
- Splashdown's music (`web/games/splashdown/sound/`) is played in each browser instead, on recorded instruments, bar by bar on the server's clock, so that it can turn with where that player is on the island and what is going on. `node scripts/splashdown-sound.ts` in `web/` opens a page to hear all of it on. How to add a place, a moment or an instrument is in `music/splashdown/README.md`.
- Team games seat 24 on a large map and 16 elsewhere. Without teams the limit is 8 (`mostFor` in `rules.ts`). `LARGE` in `rules.ts` lists the same six fields as `isLarge` in `world.ts`. On hilly maps, `lieAt` gives the natural ground level at each point so the game can tell upstairs from underground.
  - Castle Creek (320 × 280 m) has a castle on the hill, a village on each bank and a Duck Fair.
  - Lakeside Camp (300 × 240 m) has two summer camps facing each other across a lake you can wade. Footbridges lead to the boathouse and the hill on the island. Treehouses stand in the woods at each end.
  - Alpine Pass (320 × 300 m) has a hospice in the old fort on the pass, a cableway between the village squares, galleries through the rock and a ladder climb over a col at each end. Turning the red half through 180 degrees makes the blue half.
  - Harbour Town (300 × 250 m) has two old towns facing each other across a harbour you can wade. Take the bridges, skirt the ends, slip through the culverts or cross by the lighthouse island, where the hill is.
  - Adventure Island (216 × 188 m) has a coaster, rainbow slides, a carnival and a haunted mansion.
  - Lantern Express (300 × 240 m) has a station between the two markets, a shrine walk and campsites under the cable cars.
- When time is up the whole screen goes the winner's colour (`ending` and `End` in `hud.ts`): who won and the score, the best three on a podium wearing what they wore, and everyone else after them, best first by points, then splats, then fewest outs. The host's buttons sit in a bar along the bottom.
- On a keyboard, the opening menu takes a tour of the field while you choose a gun. It returns to your own view when you take control or your protection is about to run out. Touch and controller players start in the field. In Explore, take your time. Try shooting a citrus cart in Old Town, the skull in Pirate Cove or the wind-up duck hidden on each map.
- At night the northern lights move over Alpine Pass. Their glow lights the mountains, the buildings and the players. Reduced motion and battery saver hold the light steady.
- The game computes local lighting while the field loads (`bake.ts`). High and Ultra also fetch the current map's precomputed daylight. See [Paintball levels](web/games/paintball/levels/README.md) for the pieces, scenery, opening cameras and lighting. After changing a map's appearance, run `npm run daylight` and then `npm run pictures` in `web/`. Check the settings pictures and commit them with the daylight files.

## Splashdown

A water fight for last one, or last side, dry on an island of national parks: jump out of a plane, look for water guns, and keep inside a ring that closes in stages. It runs on Paintball's engine in `web/games/paintball`, with an island and rules of its own in `web/games/splashdown`.

- One life each, up to 24 with robots. **Nobody goes out at the first hit**: each one soaks them more, by how much depending on the gun, they start to dry once left alone for 3 seconds, and soaked through they are out. A raincoat takes the first of it (`COAT`) and is then used up. The numbers are in `soak/rules.ts`.
- Standing in any water without firing fills what someone carries: the tank in hand (`FILLS`) and, more slowly, up to a jug's worth to spare for each gun (`TOPS`). Water jugs do it anywhere, and stack higher. The display shows a tank as a share of what it holds, and how many more there are to spare.
- Everyone has six slots, all alike (`slots.ts`): each holds a gun or some of one kind of thing to throw or set down, as many as `POCKET` says, and what is worn takes none. What is found goes in the first empty one, what is used up leaves a gap, and with every slot full G swaps what is in hand, though never someone's only gun. What is in which is on the body (`slots`), so the server and the browser both have it, and moving something is part of a control (`K.moving`). `arms/pocket.ts` has the counts and puts whatever comes and goes in its slot, and `paintball/hotbar.ts` is the bar that they are dragged about on.
- Paintball's five guns are the Soaker (`rifle` in the code), Long Jet (`sniper`), Squirter (`pistol`), Drencher (`machine`) and Balloon Launcher (`rpg`). A water jug is `paint`, a raincoat `smock` and water balloons `grenades`. `water.ts` says how they look, what they are called and how they sound, which Paintball's engine takes as `Extra.water`; without it everything there is paint.
- People land with a Squirter and little water. What lies where, the weather and season (`skies/`), what is odd about the day (`twists/days.ts`), who is visiting (`visitors/`), which places are not as you left them (`dress/`), who of the people who live there is about and what they would like done (`folk/`) and what everyone wears (`wardrobe/`) are dealt afresh for each match.
- **Everything else is a part** (`parts.ts`): the boats and carts (`fleet/`), zip lines, cable cars and cannons (`rides/`), the steam train (`railway/`), chests, supply drops, swimming and the sea bed (`sea/`), jetpack and grappling hook (`gadgets/`), odd guns and gadgets (`arms/`), animals and legends (`wildlife/`), animals to ride (`steeds/`), small animals that take to somebody and go along with them (`pals/`), what grows wild and what eating it does (`forage/`), things to soak (`toys/`), fishing and campfires (`parklife/`), the people who live on the island (`folk/`), instruments to play together and seats to sit on (`band/`), sketches of real spots with something buried at each (`hunt/`), the great wave (`wave/`), the twister and the avalanche (`tempest/`), ranger badges, the radio, the explorer's log, the field guide and the gull that whoever is out can fly. Each has a server's side, listed in `match.ts`, and a browser's, listed in `ride.ts` in the same order, and none knows of another. To add one, make a folder with both and name them there.
- **The railway** (`railway/`) runs round the island all match long. Its line is in `route.ts`, and where the train is follows from the match's ticks alone, so the server and every browser have it in the same place. For a twister or an avalanche the server says from when until when it stands still, and then it ploughs the snow off the line (`weather.ts`). Whatever puts something on the ground asks `inTheWay` (`line.ts`) first.
- **The field guide** (`guide/`) is kept in each browser. Whatever is alive and drawn calls `glimpse('its id', x, y, z, size)`, and once whoever is playing has looked at it from near by for a moment, its page is filled in. To add something, write a `Page`, or a `Chapter` of them, list it in `guide/chapters.ts`, and call `glimpse` where it is drawn. Its picture is painted from the model that its page draws.
- `node scripts/splashdown-island/build.mjs` in `web/` makes the island and everything placed on it, then tests it, in under a minute. Never edit `levels/island.json` or the tables it writes by hand.
- `node scripts/splashdown-band.ts` in `web/` writes what each of those instruments sounds like, alone and together, as `.wav` files, and says whether it is in key and in time. `node scripts/splashdown-band-looks.ts` draws them all, and every way of sitting.
- `node scripts/splashdown-visit.ts <folder> <plan>` plays it in a real browser and goes where a plan says, to look at something or measure the frame rate, and `node scripts/splashdown-soak.ts` plays whole matches of robots to see how long they last and what they cost. Both say how at the top. The other `scripts/splashdown-*.ts` draw the models, toys, animals, visitors, places dressed for the day, wave and pictures, and play the music.

## Hung Out to Dry

<img src="web/games/hung-out-to-dry/icon.svg" width="64" height="64" alt="">

Biplanes over a fjord island trail clotheslines. Take laundry from the lines strung around it, cut other people's, catch what falls, and fly it all through the hoop. Most delivered wins, alone or in two teams.

- WASD or arrows steer, Shift boosts, Space fires a clothespin, Q or E rolls. I inverts up and down, T steers with the mouse (click fires, right-click boosts). Both are kept on that device.
- Controller: left stick steers, A or RT boosts, X fires, LB, RB or B rolls, Menu inverts up and down. Touch: drag on the left to steer, with Boost, Pin and Roll on the right, and a button for options.
- A wing or a pin through a line drops everything behind it. Pins pass by someone who is rolling. Crashing drops the whole line. The hoop moves every `STAY` seconds and says where to `WARN` seconds before. On a team nobody can cut their own side's lines, and what a team has delivered outlasts whoever did. Teams are always even: a robot fills the gap, even with robots off (`robotsFor`, `even`), unless one person chose to fly alone. Which team starts at which end of the row is down to luck.
- A line goes exactly the way its plane went, out to its right (`line.ts`), so browsers work it out for themselves and are only told what hangs on it. Falling laundry is sent once, as how it started (`falling`).
- Each browser runs its own plane ahead of the server (`predict.ts`), so anything that moves a plane belongs in `physics.ts`, which has the flight feel at its top. The camera's is at the top of `flight.ts`. The ground, village, bridge and lines are in `land.ts`, the same on both sides.
- It draws with three.js. Only `flight.ts`, `scene.ts`, `craft.ts` and `paint.ts` may import it, and only `client.ts` may load `flight.ts`. The palette is in `look.ts`, and the paint and ink in `paint.ts`. What it should look like is in [docs/hung-out-to-dry](docs/hung-out-to-dry/README.md). A slow machine loses resolution first, then the brush, and never the ink (`pace.ts`).
- The tutorial draws the same island, planes and laundry flat (`sketch.ts`), and flies them by the same physics. Someone watching sees whatever `director.ts` finds most interesting.
- Robots (`robot.ts`) use the same controls and see what everyone is sent. `node web/games/hung-out-to-dry/sim.ts` plays whole matches of them to tune the numbers in `rules.ts` and how good each skill is (`sim.ts 40 5 mixed` has all three in one sky). The host's options (`SETTINGS`) are in `rules.ts`, and its songs in `music.ts`.

## JailBreak

<img src="web/games/jailbreak/icon.svg" width="64" height="64" alt="">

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
