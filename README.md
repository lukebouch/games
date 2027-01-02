# Bonus Room

Multiplayer browser games that friends play together in a room. The server runs the games; browsers only send inputs and draw.

- Run: in `web/`, `npm install && npm start`, then open http://localhost:3000 (set `PORT` to change it). Needs Node 26.15.1+.
- Test (in `web/`, like every `npm` command here): `npm test`, `npm run check`, `npm run lint` and `npm run e2e`, or `npm run verify` for everything CI runs plus e2e, from a clean install.
- Load test: `npm run load-test -- --game paintball --rooms 10 --players 6` plays real matches against a server of its own on this computer, and says how it held up. [How to find the limit and read the results](docs/load-testing.md).
- [Balance lab](docs/balance.md) runs seeded robot matches locally without a server. Try `npm run balance -- --game boom-party --runs 2`.
- Join room joins the room with that code, or starts one if nobody is using it. Create room makes up a code.
- Spectate on the front page (or a `?watch#CODE` link) shows a room on any screen without taking a seat: its lobby, then each match. Until someone creates the room, and again once it closes, a waiting screen shows. Up to 20 at once. They see only what isn't secret, so a second tab can't be used to cheat.
- For a TV, open `/tv` once in its browser (a Fire TV Stick's Silk works) and bookmark it. It shows a 4-letter code, which stays the same from night to night. Anyone in a room chooses Show on TV in the lobby and types it, and the TV follows that room, as a spectator, until it closes or Stop showing is pressed; then it shows its code again. Any press of the remote goes full screen. It keeps trying to reach the server, and reloads itself onto a new version. Spectators' screens stay awake (over `https` only) and hide the pointer when it stops moving.
- With more people than a game seats, it starts anyway: the rest watch, and go first in the next match.
- The host chooses a game, sets it up, and can end a match, switch games, or (from the lobby) make someone else the host. Someone signed in at `/admin` before they join can do all of that too in any room they play in, without being the host, except in Quick Play. Anyone can leave partway through a match, which carries on without them. Anyone who does nothing for 20 minutes is taken out of the room, so a forgotten tab doesn't hold it open. Keys, mouse, touch, a controller or talking in the call all count as doing something, and spectators and TVs are left alone. Sound has sliders for music and effects, remembered for each game and for the lobby. M and N turn either off and back on.
- Join call starts talking with everyone else in the room's call, which lasts from game to game until you hang up or leave. Return to the same room code under the same name in this browser within five minutes and you automatically rejoin or ask the host again, keeping your mute setting. Hang up before leaving to prevent this. J, or Mic on, mutes you. The host is in at once, as is an admin; anyone else asks, and waits (Cancel stops asking) until the host lets them in. The host is told whoever asks, in the lobby or mid-match, and answers from the button in the bar, L, or View on a controller. Let in once, you can rejoin without asking for as long as you stay in the room, reloads and new hosts included. Someone told no can't ask again for a minute, and twice as long each time after. The server enforces it: nobody else is told of someone not let in, and nothing of theirs is passed on. When the host leaves, the role goes to someone in the call first, and whoever is asking waits for the new host. During a call, Sound has a slider for each other person in it, which changes only what you hear and is remembered by their name. An admin also gets − and + there for each person, which turn them down or up for everyone. Even out voices, in Room settings, brings loud and quiet talkers closer together, up to 6 dB up or 12 dB down, and holds down sudden shouting; it goes only by talking, not by silence or background noise (`web/shared/client/speech.ts`). Browsers send the sound straight to each other (WebRTC, in `web/shared/client/voice.ts`), so each can see the others' network address, and the server only introduces them. Public STUN servers help them find each other, and nothing is relayed, so some networks can't connect. Microphones need `https` or `localhost`. Spectators aren't in the call.
- Xbox controllers plugged in over USB work on Windows and Mac: click into the page and press any button. Outside a match the stick moves, A selects, B goes back, and LB and RB change a setting. Browsers only allow controllers on `https` or `localhost`, and each player needs their own browser.
- On a Steam Deck, open Konsole in Desktop Mode and run `curl -fsSL https://games.lukebouch.com/steam-deck.sh | bash`. It installs Chrome if needed and adds Bonus Room to the Steam library, full screen. End the line with `| bash -s -- --uninstall` to remove it. The script is `web/shared/client/public/steam-deck.sh`, and names the site's address.
- Music is generated from a seed in `web/shared/music.ts` and played against the server's clock, so everyone hears the same thing at once.
- Each Boom Party match plays one of the songs in `web/shared/songs.ts`, or a generated one, never the same twice in a row.
- Gameplay uses a same-origin WebSocket at `/ws` (`wss` over HTTPS). In development, run `node shared/server/main.ts` and `npm run dev` in separate terminals in `web/` with the same `PORT` for Node and Vite’s proxy. Vite handles hot reload at `/`. In production, forward upgrades at `/ws` to the same Node server as HTTP. Keep forwarding upgrades at `/` while older pages may reconnect.
- Docker: `docker compose up -d --build`. Set `HOST_BIND=0.0.0.0` to allow other computers (add `TRUST_PROXY=1` only if a proxy is the only way in), and `HOST_PORT` to change the port.
- Deploy: run `scripts/deploy.sh`. See [Deploying](#deploying).
- Voice goes directly between browsers. For those that can't reach each other, as on some shared networks, set `TURN_KEY_ID` and `TURN_KEY_API_TOKEN` in `.env` (Cloudflare dashboard, Realtime > TURN Server) and Cloudflare relays it, still encrypted. The `voice` log lines show `relay` in `via` when it did.
- Logs: the server writes one JSON object per line to `logs/YYYY-MM-DD.jsonl` (UTC) in the main checkout, keeps 14 days, and prints the same to `docker compose logs game`. Each line has `t`, `level` and `event`: `server.start`, `release.live` (a new page, on a server that carried on), `release.failed` (a page it wouldn't take), `crash`, `room.open`, `room.close`, `room.crash`, `match.start`, `match.end`, `message.failed`, `http.failed`, `worker.crash` (a thread and the rooms that were on it), `workers.ignored` (a `ROOM_WORKERS` that makes no sense), `refused`, `relay.ready`, `relay.failed`, `client.error` (from browsers) and `voice` (how each voice connection went, and microphones that failed). No names or addresses: `who` is a hash of the address that changes every restart. For example, `jq 'select(.level == "error")' logs/*.jsonl`. Over 60 of one event in a minute are only counted, in `dropped`.
- Per-visitor connection and room limits are in `web/shared/server/limits.ts`.
- A page that falls behind in a match because its network is too slow moves to a compressed connection, if the server has one to spare. `MOST_COMPRESSED` in `.env` is how many there may be at once: 16 unless it says otherwise, or none with `ROOM_WORKERS` at `0`. `0` turns it off. Each takes about 0.5 MB and several times the work of a plain one. After changing it, `docker compose up -d` restarts the server with it. Traffic in `/admin` counts messages before compression.
- In Docker, rooms run on 2 threads of their own. `ROOM_WORKERS` in `.env` changes that. See [Running rooms on more cores](#running-rooms-on-more-cores).

## Running rooms on more cores

`ROOM_WORKERS` (up to 16) starts that many threads for rooms, and leaves connections, room codes, limits, TVs, logs and `/admin` to the main one. There is still one process, one port and one set of room codes, and pages can't tell the difference.

A new room goes to the thread with the fewest rooms and stays there until it closes. The one exception is a Quick Play group, which moves when the match it is best off in is on another thread. Each thread runs its own 60 ticks a second, so a heavy room slows only those that share its thread.

| `.env` | Default | |
| --- | --- | --- |
| `ROOM_WORKERS` | `2` | Threads for rooms. `0` runs them on the main thread, as does leaving it out when the server is started without Docker. Anything that isn't a whole number from 0 to 16 is logged as `workers.ignored` and counts as `0` |
| `GAME_HEAP_MB` | `1024` | JavaScript heap. The threads share it out evenly, but each gets at least 256 MB |
| `GAME_MEMORY` | `4g` | What Docker lets the container use |

- **How many**: leave a core for the main thread, so at most one fewer than the computer has.
- **Memory**: threads share nothing, so each has its own copy of the games, about 75 MB, of what robots know of every map played on it: 1 to 17 MB for each Paintball map, and 43 MB for Splashdown's main island, and of the next match of up to 3 waiting Splashdown rooms, about 50 MB each for at most 10 minutes. The defaults suit up to 2. For more, raise both, and watch the memory in `/admin`.
- **When a thread breaks** or says nothing for 30 seconds, its rooms are lost, as they are when the whole server crashes without threads. The rest carry on, and a new thread takes its place. One that runs out of heap is normally stopped by itself too, but Node can't promise that: it may end the process, and Docker then starts it again.
- **What it doesn't do**: split one room between cores, or move rooms once they are open. All messages still pass through the main thread.

[Load testing](docs/load-testing.md) has `--room-workers` to compare them.

## Deploying

`scripts/deploy.sh` pulls `main` into the main checkout, builds it in Docker and compares the build with what is running. It then does the least that is needed:

| What changed | What happens |
| --- | --- |
| Only what browsers get | The new page goes live at once. Node, connections and matches carry on. Idle pages refresh themselves. Pages in a match offer Reload and refresh once it ends. |
| Only the server | The container is swapped. The page keeps its build ID, so nobody reloads for the build. |
| Both, `PROTOCOL`, or it can't be sure | The container is swapped, and brings its own page. |
| Nothing that is live, such as this file | Nothing is swapped. |

- Exit codes: 0 deployed, 1 nothing changed live, 2 the new version failed and the script tried to put the old one back.
- A server swap happens straight after the build by default. It ends matches, and people come back into their rooms by themselves.
- `--when-empty` waits for all rooms to close before a server swap, and still lets people start new ones. A room normally stays open for a minute after its last player leaves. Persistent rooms also count until they close, so release them in **Admin → Rooms** if needed.
- `--drain` also waits, but pauses unused codes and new Quick Play matches after the build. People can keep playing, join, watch and reconnect, and Quick Play still fills eligible rooms. The script renews the pause every five seconds and releases it on exit. If the script disappears, the pause expires within two minutes.
- Neither flag holds up a page-only deploy, and `--drain` pauses nothing for one.
- To swap while it waits, sign in at `/admin`, return to the home page and confirm **Apply now** in the update banner. This ends active games. Ctrl-C calls the deploy off.
- `--full` replaces the server and page whatever changed.
- `--status` shows what is live and changes nothing. From inside the container, `docker compose exec -T game wget -qO- http://127.0.0.1:3000/status` gives `rooms`, `players`, `build` (the page), `server` and `protocol`. Anything outside the container gets a 404.

### How it tells

The build writes `dist/release.json` (`web/release.ts`):

- `build` names the page after the contents of every file browsers get.
- `server` is made from every file Node loads to run the server, found by following its imports, with its production packages and the Dockerfile. If a server file loads something its imports don't name, every source file counts instead and every change replaces the server. `npm test` fails if that happens.

Code that both use, such as a game's `rules.ts`, usually changes both. A comment in it changes only the server, as browsers get none. Settings in `compose.yaml` and `.env` are compared through Compose's own hash. The comparison is with the running container, not with a commit, so several commits, a rollback or a deploy by hand in between are all accounted for.

### Where pages live

`releases/` in the main checkout is mounted read-only in the container:

- `releases/<build>-<server>/` is one built page. It never changes. Files that are the same as the last one's are hard links.
- `releases/live/<server>` says which page that version of the server shows, and the one before it. The script replaces it with a rename, and the server looks every second.

A server only follows the file with its own name, and refuses a page made for another server or protocol. Without one it shows the page in its image, as with a plain `docker compose up -d --build`. Hashed files of every kept page can still be fetched, so a page opened before an update can load its later parts. Chunks import each other by names that stay the same, and an import map in each page says which files those are, so a deploy renames only the files that changed and returning players fetch only those (`steadyNames` in `web/vite.config.ts`). Browsers too old for that get a second set of the same scripts, and `chunkImportMap: false` there turns it all off. Pages that haven't been live for 14 days are removed at the next deploy, except the live one and the one to go back to.

`.git/deployed` is the last commit deployed. `.git/deployed-page` and `.git/deployed-server` are the commits that last changed each.

### First rollout

1. Merge to `main` and run `scripts/deploy.sh` as usual, with `--when-empty` or `--drain` to spare people playing. This swap replaces the server, whichever version of the script runs it.
2. Check `scripts/deploy.sh --status`. It should name a page and a server.
3. From the next deploy on, page-only changes leave the server running.

`releases/` comes with the pull, owned by whoever deploys. If Docker made it first, as root, the script stops and prints the `chown` to run.

### Going back

- `scripts/deploy.sh --rollback page` shows the page before, at once and without a restart. Only pages that this server has shown count.
- `scripts/deploy.sh --rollback server` swaps in the server before, with the page it last showed. `--when-empty` and `--drain` work with it. Use this after a deploy that replaced both.
- Running either again goes forward again. `main` and `.git/deployed` stay as they are, so revert or fix the change on `main`, or the next deploy brings it back.
- A server that doesn't start is put back with its page by the script. So is a page that the server doesn't take within about 20 seconds.
- If the script was killed or `releases/` is damaged: `rm releases/live/*` makes the server show the page in its image within a second or so. `scripts/deploy.sh --full` then starts afresh.
- Never edit files in `releases/<build>-<server>/`. Browsers keep hashed files for a year.

### Cloudflare

The page can be served by Cloudflare, with the game server behind it. This is off until it is set up in the dashboard. With `.env.edge` in the main checkout, `scripts/deploy.sh` also publishes the page there, just before the server shows it. [Rollout, checks and going back](docs/cloudflare.md).

## Updating browsers and servers

The build ID identifies the files to fetch. The WebSocket protocol decides whether they can play together. Bump `PROTOCOL` in `web/shared/protocol.ts` whenever an old page and new server (or the reverse) could disagree about messages, inputs, view deltas, game rules, settings, levels or available games. Optional fields with safe defaults and cosmetic changes can keep the version. Keep the entry messages and update error readable across versions.

Ship version 1 on servers and pages before making a breaking change. Every join, Quick Play, watch and TV connection checks again on reconnect. Missing versions always mean 1, so the first rollout works in either order. A malformed or different version fails. Legacy servers ignore the field and may already have reserved a seat before the new page rejects their reply. Legacy pages retain their old reload behavior.

For a later bump, deploy with `--when-empty` or `--drain`. A changed `PROTOCOL` always replaces the server and its page together, and a server never shows a page made for another protocol. Mixed versions cannot play together. Roll both back together with `--rollback server`. There is no negotiation or migration of active games. A forced restart still ends matches and restores rooms.

Compatible build updates wait for a match to finish. Idle pages, lobbies, waiting screens and unpaired TVs refresh automatically. A mismatch stops play and offers Reload even if the build ID is missing or unchanged. Automatic reload requires session storage and a different known build. If the page stays incompatible, wait for the rollout to finish and reload manually.

## Watching a game as an admin

Set `ADMIN_PASSWORD` on the game server and sign in at `/admin`. You can add this page to a phone's home screen. The top bar shows the last update and has a refresh button. The menu also has **Reload app** and **Sign out**. Without a password the server doesn't run the monitor or expose these routes.

- **Rooms** updates every second over server-sent events. Search for a player, room code or game. Open a room for the scoreboard, latest events, call status, settings and activity. Open a player for their frame rate, drawing settings, device, traffic and connection history. Selecting **Make host** asks for confirmation.
- **Create room** opens a room without joining it. Choose a code or leave it blank, add an optional lobby message and copy the invite link. A persistent room stays open even when empty for one or two hours from creation (two by default), or until you choose **Release room**. The first admin to join as a player becomes host. If the host leaves, another admin takes over or the room waits for one. You can still hand over the role explicitly. Releasing an empty room closes it immediately. Players already there can stay, and after release or expiry the room closes once it has been empty for a minute. **Standard** uses the usual one-minute cleanup and gives the first player the host role.
- **Help**, on a player's page, does things for them: reload their page, lower or restore their 3D graphics, let them into the call, mute them, ask them to unmute, reconnect their voice, rename them, show a message on their screen, or remove them from the room (they can join again). It also lists what their browser check found, from the lobby on, and **Send steps** shows them how to fix it. Nobody can be unmuted, or have their microphone turned on, for them.
- **Voice call**, on a room's page, shows who is in the call, which connections go through the relay, which couldn't be made, and whether the server has a relay at all. A player's page has each of their connections in both directions: how they hear the other person, and how that person hears them, with delay and loss. It also says when a microphone picks up nothing or the browser is blocking sound. Pages report every five seconds.
- **Voice levels**, below it, has − and + to turn someone down or up for everyone in the call, 3 dB at a time. It holds while the room is open, also if they leave and come back. It shows how loud each person talks and how loud the background behind them is, both compared with normal and before any change, and what Even out voices makes of it. A table shows who has whom turned down on their own slider, and charts show the last two minutes. None of it is kept with saved matches.
- **Mark issue** records the game clock and most recent log line as soon as you tap it. Add an optional note, then save. **Issues** also lists browser errors, disconnects, low FPS, server stalls and other warnings. Open one to copy a report or jump to the log. The recent list holds 200 issues since startup. Each room keeps its latest 60 for associating with saved matches.
- **Performance** shows the last two minutes. Choose one player or the whole room. Select a time to compare charts and jump to the corresponding log line. Traffic is WebSocket payload bytes from the server's perspective, including spectators and TVs in room totals. Page downloads, protocol overhead and voice audio are excluded. The server checks round trips every ten seconds. Browsers report FPS over roughly five seconds of visible play. A gap means no current reading.
- **Live log** follows the latest lines. Pause it to page back, or choose **Search log so far** to inspect a snapshot with frame reports while the game continues. **Match logs** has the original files and a reader with a timeline, player and event filters, search, field descriptions and links to individual lines. **Games** groups live rooms, problems and saved matches by game. **Server** shows simulation speed, CPU, memory and traffic.

With `LOG_DIR`, the latest 300 match files live in its `journals/` directory. A private `.admin` file beside each new log keeps performance samples, issues and notes. The original player download excludes this information. Quick Play logs are admin-only. Existing logs remain readable with the fields they originally captured. Without a directory the last 20 matches stay in memory until restart. Keep the directory outside the web root.

### Saved room performance

Open **Admin → Server → Room performance by game**. Dates are local save times. The comparison includes early stops and pools retained matches across builds. Missing readings stay blank (—). Older private files supply at most their final 120 samples when the companion fits within 512 KiB. Journals alone can supply duration. New private summaries cover the match with counters, a fixed histogram and one row per observed connected player count.

- Outbound is server WebSocket payload bytes per second per room, including TVs and spectators, excluding voice, assets and protocol overhead. KB means 1024 bytes. Mean and peak use approximately one-second readings, weighted equally. The first interval can include lobby traffic and the final partial interval can be absent. Player count is taken at sample end and includes connected people waiting for a seat. Typical size is the median of per-match mean counts. Duration is median recorded game time.
- Expand a game to compare traffic by player count. A match can contribute to multiple counts. Estimated extra bandwidth subtracts the previous count’s mean when both positive counts have at least two matches each. This is an observed difference, sensitive to audience, settings and match mix. It can be negative.
- Simulation measures elapsed time inside the game tick. Room time includes simulation, room maintenance and broadcasts. The ending tick can save before room timing completes. Means pool individual timings. Room p99 uses the upper edge of the bucket containing the nearest-rank 99th percentile, four buckets per doubling from about 1 µs through 1024 ms, then overflow. All rooms share the server’s 16.7 ms tick budget. These readings cannot establish simultaneous server load or a safe room limit.
- Connection percentages count measured matches with at least one player socket replacement (including refreshes) or at least one blocked view on any room socket (including spectators). Each uses the increase since match start. Older warnings are rate-limited and excluded.

## Locked games

Games listed in `LOCKED` in `web/games/shelf.ts` stay off the shelf until a room's host, or an admin playing in it, enters a game code under **Have a game code?** in the lobby. Everyone in that room can then play them without a code. The host's browser remembers the code and enters it by itself in the next room they host.

- Set the codes in `.env`, with commas between them: `GAME_CODES=first code,another`. Capitals and spaces don't matter. Any code opens every locked game. Without `GAME_CODES`, nobody can play them. Locally: `GAME_CODES=test npm start`.
- To take a code back, remove it and deploy. Browsers forget it the next time they try it. Rooms it already opened stay open to those games until they close.
- The server checks codes, and wrong ones count towards the same limit as wrong room codes.
- This decides who can play, not who can download. A locked game's name, art and files are still in the page that every browser gets, and anyone who looks can find them.

## Layout

Terms are defined in [CONTEXT.md](CONTEXT.md).

- `web/shared/`: rooms, joining, the game shelf, settings, results, sound, and the server.
- [`web/kit/`](web/kit/README.md): what games are made of: controls, canvas, cards, seats, robots, lag hiding, tests. It knows no game.
- `web/games/<name>/`: one folder per browser game. Everything the server and browsers run is under `web/`, with its own `package.json`.
- `playdate/<name>/`: one folder per Playdate game.

## Adding a game

1. `npm run new -- moon-race` copies a small whole game (`web/kit/template/`) to `web/games/moon-race/` and lists it in `web/games/server.ts`, the contract tests and the e2e tests. The lobby finds its `manifest.ts` by itself. Its place on the shelf is in `web/games/shelf.ts`.
2. Change its rules, art and [pieces from the kit](web/kit/README.md). The settings dialog, behind the gear beside Start, is built from `SETTINGS` in `rules.ts` (what holds whatever is played belongs in `ROOM_SETTINGS` in `web/shared/protocol.ts` instead), the card from `art.svg` (500x200), and how to play from `tutorial.ts`, drawn with the game's own art and rules.
3. `npm run dev` serves the page and reloads it as you work. Run `npm start` beside it for the server, and again after changing what the server runs.
4. `npm test`, `npm run check`, `npm run lint`, and `npm run e2e` (once `npx playwright install chromium` has been run).

## Button Bonk

<img src="web/games/button-bonk/icon.svg" width="64" height="64" alt="">

One to eight players flick sewing buttons across a felt table. Everyone aims in secret. When all the shots are in or the clock runs out, the buttons slide together.

- Drag anywhere in the direction you want to go. A longer drag hits harder. Release to lock in, or return to the start of the drag to cancel. You can change a shot until everyone is ready.
- With the arrow keys, WASD, the left stick or the D-pad, turn left and right and change power with up and down. Lock in with Space or A on a controller.
- The dotted line shows where a shot would stop on its own, including bounces off the rails and reels. Other buttons can still knock it off course. A button with no shot stays put until something hits it.
- Score where the center of your button stops. The rings are worth 5, 3 and 1 point from the inside out. Most points after 3, 5 or 7 rounds wins.
- Open felt has clear lanes. Spool slalom puts four reels between the starts. Pinwheel moves six reels each round. The host can also set the time to aim and how many robots play. Turn robots off to practice alone.

## Boom Party

<img src="web/games/boom-party/icon.svg" width="64" height="64" alt="">

Bomb your way out of your corner of a random brick-walled map and blow up everyone else.

- Drive with WASD or arrows, drop a timed bomb with Space. With the Shooting setting on, the turret follows the mouse and a click or F fires a shot that bounces up to twice. Turning off Bombs each makes it shooting only: no bricks, no ghosts, and turrets always on. Bombs set off every bomb their blast reaches. Dead players become ghosts: hold Space to aim a lob, release to throw.
- Controller: left stick or D-pad drives, A, LB or LT drops a bomb, right stick aims, RT or RB fires.
- Touch (iPad and iPhone): drag on the left to drive, tap the bomb to drop it (ghosts hold and release to lob), drag above it to aim and let go to fire. Drag back to the middle to call off a shot, or tap to fire where you last aimed. Works either way up; on maps too big for the screen the view follows your tank.
- Choose **Sun and Moon** under Sides for two teams. Look for the sun or crescent beside each name. People split as evenly as possible, then robots fill out both teams. With Friendly fire off you can drive through a teammate’s blast. With it on you can hit your teammates, and only enemy kills score. The last team standing wins. When time runs out, compare total lives left, then enemy kills including those by ghosts.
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

## Moon Market

Make a secret offer at one of three fruit stalls. Equal offers at the same stall cancel, even if three
or more people name that price. The highest offer left wins at its own price. Everyone else keeps their
coins. Each fruit earns its posted stars and every full set of three different fruit earns five more.

Choose a fruit with 1–3 or left and right, change your offer with up and down or + and −, then press
Enter or Space. On a controller, use the stick or D-pad and A. On a phone, tap the stall, set your price
and tap Bid. You can replace an offer until everyone has bid or time runs out.

One to eight people can play. By default robots fill the table to four shoppers, bidding lasts up to
15 seconds and there are seven auctions. You start with nine coins and get three more between auctions,
up to twelve. Most stars wins. Tied leaders share the win.

## Night Shift

<img src="web/games/night-shift/icon.svg" width="64" height="64" alt="">

One badger guards a dark museum with a flashlight. Everyone else is a raccoon who poses as a statue and steals the exhibits. Guarding takes turns from match to match.

- Raccoons: WASD or arrows, hold Space to steal or free the cell, E to pose on an empty plinth and hop down, Q to leave a decoy there. Guard: aim with the mouse, click or Space to grab, E or right click for room lights.
- Controller: sticks move and aim, A acts, X poses or works the lights, Y drops a decoy. Touch: thumbs and buttons.
- Raccoons win by carrying enough loot out. The guard wins by locking up everyone at once or lasting until dawn. Grabbing real art stuns the guard.
- The server sends the guard, and anyone watching, only what the light touches. Alarms and the loot count reach them late.
- The night manager, a robot, guards in practice and covers for a guard who leaves.
- Museums are one data file each. See [adding a museum](web/games/night-shift/maps/README.md). Rules and the host's options (`SETTINGS`) are in `web/games/night-shift/rules.ts`.

## Paintball

<img src="web/games/paintball/icon.svg" width="64" height="64" alt="">

Play Paintball in first or third person on eleven regular maps and five built for Attack & Defend. Splat the other side, hold the hill, capture their flag, storm a stronghold or be the last one in as the ring closes. Play alone against robots for practice.

- Click the game to play. WASD moves, the mouse looks, click fires, Space jumps, C or Shift crouches, R reloads, 1 to 4 or Q select from the hotbar (1 is the gun, 2 grenades, 3 sentries, 4 thermal binoculars at night, and 1 again switches guns while there is a choice), X uses the host’s chosen melee attack, E in your base puts up the guns to choose from, right-click or F uses it (guns zoom in, grenades are thrown, sentries are placed), hold Tab for scores while playing, and Y shows the map. V goes from first person to third person, then to facing yourself, and round again (`behind.ts`). Zooming in is always first person, and balls always leave from your eye, so the crosshair moves to where one would land. Esc opens the menu, which has look speed, field of view and what you wear (Pro, Trooper or Rookie, kept on that device and seen by everyone; robots each wear one by their id); `[` and `]` change look speed while playing.
- Controller: sticks move and look, RT fires, A jumps, B crouches, LT uses the selected item, LB selects the next, X reloads, pressing the right stick uses the same melee attack, Down changes the view, Y shows scores, the Menu button opens the menu, where left and right change what you wear. Touch: drag on the left to move and on the right to look, with buttons for the rest.
- Each life has one gun, the rifle, sniper, pistol or machine gun (`GUNS` in `rules.ts`), chosen from cards in the countdown, while out, or until you fire or first leave your base (without teams, until your shield is gone). Someone new starts with the Rifle, and the cards don't come up by themselves until they have been splatted out once in that browser (`first-gun.ts`). While out you watch whoever splatted you.
- The host chooses the melee attack. By default everyone has a bucket of paint (`BUCKET` and `SLOSH` in `rules.ts`), thrown with X, a click of the right stick or Slosh, whatever is in hand. It is a short, wide fan of balls that splats anyone within about 4 metres ahead, even on an empty hopper, but nothing else can be fired while it is swung and it takes 3 seconds to fill again.
- The other choice is a paintbrush (`brush.ts`, with its numbers as `BRUSH_` in `rules.ts`). A swipe splats whoever is nearest within about 2 m, leaves a streak on the walls there, and does as much to a sentry as `SENTRY_BRUSH` hits. It gives up a reload under way, and nothing can be fired until it is over. From behind it earns `POINTS.behind` more. Robots use it only right up close, and seldom on Easy.
- Someone whose connection drops stays in play for `GRACE` (5 seconds, over a whole life, or `ONE_LIFE_GRACE`, 15 seconds, in Elimination, Last One Standing and Splashdown, where it comes back over a minute of being connected), standing still, and can be splatted. They let go of a flag and don't hold the hill. Back in time, they carry on. After that the life is over, without a splat or an out, and they come back after the usual wait. Leaving the game takes them out at once. After 15 seconds the room gives up their place, but back in the same browser before the match ends they get their side, splats, points and kit again (`gone` in `match.ts`), and in Attack & Defend no more lives than they had.
- Without teams everyone comes in at places all over the map (`free-for-all-spawn`), and nobody starts in a base. In team modes with bases, each side comes in inside its own (`spawn-base`). Only that side can enter it, or anyone without teams, and no paint gets in or out. Every 3 splats in a row earn a grenade and every 10 a sentry (`gear.ts`), which the server alone runs. A sentry lasts 90 seconds, its splats don't add to the streak, and it can't be put near its own side's others or the other side's base. Robots throw grenades and put down sentries too.
- A base is for coming in, not for hiding. Anyone may spend `BASE_STAY` (12 seconds) in one, and it comes back at `BASE_BACK` (a third of a second for each second outside, so 36 seconds for all of it) and not at the door. A splat gives all of it back for the next life. The last `BASE_WARN` (5 seconds) count down on screen. When it runs out the base treats them as it does the other side: it puts them just outside its walls (`putOut` in `physics.ts`) and is solid to them until `BASE_LEAST` (4 seconds, so 12 outside) is back. The match says so in `Body.side`, so the browser's prediction and robots' routes follow it. It is the same without teams. Being away stops the count, since that life ends after `GRACE` anyway, and coming back from that gives only `BASE_LEAST`. Nobody is counted until they first move or fire in a match, so loading or reading the menu at the start costs nothing, and a robot that is still learning the map isn't either.
- When the clock runs out with the outcome still in play, the match goes into overtime (`open` in `match.ts`), for `OVERTIME` (60 seconds) at most, and ends the moment it is settled. On the hill modes that is while the hill is contested, or held by a side that is level or behind and has time to get ahead. In Capture the Flag it is while either flag is off its stand. In Team Battle and Free-for-All it is while the lead is shared, so the next splat that breaks it wins. Nobody splatted in overtime comes back, though anyone already waiting does, and whoever joins watches. At the limit the result stands as it is, ties included. Elimination has none: its ring is its ending.
- In Capture the Flag (`flags.ts`), touch the other side's flag to take it and bring it to your own stand, with your own flag there, to score. A carrier who is splatted, leaves or goes into a base drops it. Its own side sends it home by touching it, and it goes by itself after 20 seconds. Everyone sees where both flags are. Without their gun people run `BARE_PACE` (twice) as fast, but at normal speed (`LADEN_PACE`) while they carry a flag. Score to win is a fifth of the number chosen: 2, 5 or 10.
- Attack & Defend is played in sets of two rounds, in which each side attacks once (`hill.ts`). The faster capture wins the set, so the second attack lasts only as long as the first took. If nobody captures, the longer hold wins it. The first to win `SETS_TO_WIN` (2) of `SETS` (3) wins the match. Each defender has `DEFENDER_LIVES` (3) a round. While the point is being taken, defenders hear an alarm every second and its marker grows and flashes.
  - Attackers start on the approach. Defenders start at the point and return from cover behind it. Hold the point for seven uninterrupted seconds to capture it. Take the dragon egg in Dragon’s Keep, the sand throne in Operation Sandcastle, the launch console in Blast Off, the ship’s wheel in Deep Freeze or the main stage in Soundcheck.
- Elimination (teams) and Last One Standing (no teams) give everyone one life (`isElimination` in `rules.ts`). A ring (`ring.ts`) takes in the whole map, then closes at `RING_PACE` (a slow walk) so that it is gone as the match length runs out, toward a random open spot in the middle half of the map. Only the map's size and the match length decide it, so every map has one. Outside it for `RING_OUT` (5 seconds) is out. The last side with anyone in wins, or those who went out last, together. Bases are ordinary ground (`fieldFor`), so a gun is chosen only until the first shot or the end of the shield. Anyone who joins after the countdown watches until the next match and takes no robot's place; the team scores are how many each side has left. Robots head inside before the ring reaches them.
- The host can make it night (`time` in `rules.ts`). Lanterns (`Kit.lantern`, `bracket`, `hang`, `post`) hang on every map and are lit only then. T, or Up on a controller, turns on a flashlight others can see, 4 takes out thermal binoculars, zooming the rifle turns on its light, and the sniper's scope has night vision. What can be made out in the dark is in `night.ts`, and how it looks in `scene.ts` and `shading.ts`.
- In the voice call, proximity chat is on unless the host turns it off: voices fade with distance (`Voices carry`: not far, some way or far) and are muffled by walls but not leaves (`earshot.ts`), and come from where the speaker stands. On teams, team radio has teammates sound as in a plain call wherever they stand, unless the host turns it off. Anyone out neither hears nor is heard. All three are the room's settings, not the game's (`ROOM_SETTINGS` in `web/shared/protocol.ts`): the host changes them from Room settings in the lobby, or mid-match from Settings in the bar, under Room.
- How far a ball may stray depends on stance, speed, zoom and barrel heat (`looseOf` and `spreadOf` in `physics.ts`, numbers in `rules.ts`), and the crosshair shows it. Zoom is part of each control, so both sides agree on it.
- Balls are real and take time to arrive. Browsers draw everyone else `BEHIND` (in `rules.ts`) in the past, plus however long the network takes, and say with their controls which moment that was. The server tests balls against where everyone was then, from `REWIND` to `MOST_REWIND` in `match.ts`, following what each browser says only slowly. Grenades, sentries and robots have no lag, so theirs is always `REWIND`.
- Each browser runs its own player ahead of the server (`predict.ts`), so anything that moves a player or a ball belongs in `physics.ts`. What the two say to each other is in `protocol.ts`.
- It draws with three.js. `client.ts` loads `arena.ts` and all it imports the first time the game is opened. Nothing else may import `arena.ts`, `scene.ts`, what draws for them (`shading.ts`, `beams.ts`, `paintwork.ts`, `patches.ts`) or three.js, or everyone would download them.
- Robots (`robot.ts`) play by the same physics and rules, and see, hear and turn like people. How many play, robots included, is the host's None, Few, Normal or Lots (`fill` in `rules.ts`), as each level says in its `robots`; robots give their places to people who join. With people all on one team (`together`), a match that starts with over half its seats taken by them splits them between both teams instead (`crowded`), as there would be too few robots to play against; Splashdown does the same. They find their way with `nav.ts`, which is slow to work out, so a match does it a few milliseconds at a time and keeps it for every room. `bot.ts` is only for tests. `node web/games/paintball/sim.ts` plays whole matches of them to tune the numbers in `rules.ts`, map by map and mode by mode: what each gun does and from how far, which side wins, how long until a fight, the hill, flags and rewards. Its arguments are matches, maps, modes, crowd, skill and guns, and `-` keeps the default: `sim.ts 40 small battle - - pistol-rifle` gives one side Pistols and the other Rifles on every small map, and `sim.ts 10 alpine hill 8` puts 8 on Alpine Pass.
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
- At night the northern lights move over Alpine Pass, Dragon’s Keep and Deep Freeze. Their glow lights the mountains, the buildings and the players. Reduced motion and battery saver hold the light steady.
- The game computes local lighting while the field loads (`bake.ts`). High and Ultra also fetch the current map's precomputed daylight. See [Paintball levels](web/games/paintball/levels/README.md) for the pieces, scenery, opening cameras and lighting. After changing a map's appearance, run `npm run daylight` and then `npm run pictures` in `web/`. Check the settings pictures and commit them with the daylight files.

## Rapid Rescue

<img src="web/games/rapid-rescue/icon.svg" width="64" height="64" alt="">

Share a raft with up to seven friends. Bring home at least three in four otter pups on Pine Creek, Copper Falls or Firefly Gorge. Choose 8, 16 or 24 pups and a current from gentle to white water.

- Paddle with arrows, WASD, the left stick, D-pad or a drag on the left. The river runs up a tall screen or right across a wide one. Paddle upstream to slow down.
- The raft follows the average of everyone paddling. Let one person steer while the others throw, or steer together. Robot guides take over when everyone rests.
- Pass close to a pup to pick it up. Further away, throw when it glows. Press Space, click, press A or RT, or tap Throw. Each paddler has a ring and needs a moment to reel it back in.
- A missed pup or a hit on a rock breaks the streak. Everyone already in tow stays safe.

## Splashdown

Jump from a plane, hunt for water guns and stay inside a shrinking ring. The last player or side still dry wins. Splashdown lives in `web/games/splashdown` and shares the engine in `web/engine` with Paintball.

The host picks a map in settings. **Splashdown Island** has the national parks, the railway and Boardwalk Park. **Cinder Peak** has a crater lake, black beaches, hot springs and a cable car to the rim. **Parrot Keys** has a chain of islands around a lagoon, with rope bridges, hidden coves and sunken ships.

All three share one ocean. Only the selected island is playable in each match. The other two are small models built from the real terrain and landmarks, drawn with the rest of the horizon. The sky and the changed places of the next match are dealt while the room waits (`ahead.ts`), and once the settings have been left alone for 2 seconds each browser downloads that level and gets it ready a few milliseconds at a time (`screen/ahead.ts`), so that Start has little left to wait for. A hidden tab, one on battery saver, and a device short of memory (`screen/roomy.ts`) leave it for the match, and so does anything that goes wrong. A slow device doesn't do it while the results are up either, as the last match is still drawn behind them. The ships, steam and other distant movement follow the match clock and need no updates from the server.

- One life each, up to 24 with robots. **Nobody goes out at the first hit**: each one soaks them more, by how much depending on the gun, they start to dry once left alone for 3 seconds, and soaked through they are out. A raincoat takes the first of it (`COAT`) and is then used up. The numbers are in `soak/rules.ts`.
- **With sides, friends can bring you back** (`rescue/`). Whoever is soaked through goes down rather than out while anyone on their side is still up: they crawl, and can't shoot. A friend beside them holds E (RB, or the Dry off button) for 4 seconds to dry them off, and they get up half soaked with all they had. They are out if they are soaked again, if nobody comes in time (30 seconds, then 20, then 12), or if their whole side is down. The numbers are in `rescue/rules.ts`. Robots come to help, and some lie in wait by whoever is down.
- **Infection** (`mode` in `rules.ts`) has nobody out for being soaked through: they get up where they fell after 3 seconds (`LIES`), on the side that did it, with what everyone lands with. The ring, the sea and being away still put people out. The side that has everyone wins, or the biggest one once time is up. With every man standing, each begins a side of their own (`camps.ts`).
- Standing in any water without firing fills what someone carries: the tank in hand (`FILLS`) and, more slowly, up to a jug's worth to spare for each gun (`TOPS`). Water jugs do it anywhere, and stack higher. The display shows a tank as a share of what it holds, and how many more there are to spare.
- Everyone has six slots, all alike (`slots.ts`): each holds a gun or some of one kind of thing to throw or set down, as many as `POCKET` says, and what is worn takes none. They are always in the same order (`ORDER`), with the empty ones last. Q puts down what is in hand, or with every slot full swaps it for what lies there, though never someone's only gun. What is in which is on the body (`slots`), so the server and the browser both have it. `arms/pocket.ts` has the counts and puts whatever comes and goes in its slot, and `screen/hotbar.ts` is the bar that shows them.
- The five main guns are the Soaker (`rifle` in the code), Long Jet (`sniper`), Squirter (`pistol`), Drencher (`machine`) and Balloon Launcher (`rpg`). A water jug is `paint`, a raincoat `smock` and water balloons `grenades`. `water.ts` says how they look, what they are called and how they sound, which Paintball's engine takes as `Extra.water`; without it everything there is paint.
- People land with a Squirter and little water. What lies where, the weather and season (`skies/`), what is odd about the day (`twists/days.ts`), who is visiting (`visitors/`), which places are not as you left them (`dress/`), who of the people who live there is about and what they would like done (`folk/`) and what everyone wears (`wardrobe/`) are dealt afresh for each match.
- **Everything else is a part** (`parts.ts`): the boats and carts (`fleet/`), zip lines, cable cars and cannons (`rides/`), the steam train (`railway/`), chests, supply drops, swimming and the sea bed (`sea/`), jetpack and grappling hook (`gadgets/`), odd guns and gadgets (`arms/`), animals and legends (`wildlife/`), animals to ride (`steeds/`), small animals that take to somebody and go along with them (`pals/`), what grows wild and what eating it does (`forage/`), things to soak (`toys/`), fishing and campfires (`parklife/`), the people who live on the island (`folk/`), instruments to play together and seats to sit on (`band/`), sketches of real spots with something buried at each (`hunt/`), the great wave (`wave/`), the twister and the avalanche (`tempest/`), and the gull that whoever is out can fly. Each has a server's side, listed in `match.ts`, and a browser's, listed in `ride.ts` in the same order, and none knows of another. To add one, make a folder with both and name them there.
- **The railway** (`railway/`) runs round Splashdown Island all match long. Its line is in `route.ts`, and where the train is follows from the match's ticks alone, so the server and every browser have it in the same place. For a twister or an avalanche the server says from when until when it stands still, and then it ploughs the snow off the line (`weather.ts`). Whatever puts something on the ground asks `onTrack` (`line.ts`) first.
- `node scripts/splashdown-island/build.mjs` in `web/` makes Splashdown Island and everything placed on it, then tests it, in under a minute. Never edit `levels/island.json` or the tables it writes by hand.
- In `web/`, run `node scripts/splashdown-island/neighbours.mjs` to rebuild Cinder Peak and Parrot Keys, or add `cinder` or `parrot` to rebuild just one. The survey finds reachable ground for loot, supply drops and activities. Both island builders refresh the distant models in `horizon/coasts.json`. Run `node scripts/splashdown-island/pictures.ts` after a visual change to update the settings pictures.
- Set `MAP=island`, `MAP=cinder` or `MAP=parrot` for `scripts/splashdown-picture.ts`, `scripts/splashdown-visit.ts` and `scripts/splashdown-soak.ts`.
- `node scripts/splashdown-band.ts` in `web/` writes what each of those instruments sounds like, alone and together, as `.wav` files, and says whether it is in key and in time. `node scripts/splashdown-band-looks.ts` draws them all, and every way of sitting.
- `node scripts/splashdown-visit.ts <folder> <plan>` plays it in a real browser and goes where a plan says, to look at something or measure the frame rate, and `node scripts/splashdown-soak.ts` plays whole matches of robots to see how long they last and what they cost. Both say how at the top. The other `scripts/splashdown-*.ts` draw the models, toys, animals, visitors, places dressed for the day, wave and pictures, and play the music.

## Putter Cove

<img src="web/games/putter-cove/icon.svg" width="64" height="64" alt="">

Play one, three, six or nine holes, alone or with up to seven others. Choose a single hole and hit Rematch to practice the same green or settle a tie. Choose Sunny Shoals by day or Lantern Bay after dark. Each has its own nine greens, pars and scorecard. Everyone plays at once. Balls pass through one another.

- Tap or click where you want to stop on flat grass. For more control, pull back anywhere and release. Bring your finger back to its starting point to cancel.
- Left and right turn the putter. Up and down change power. Hold Shift to adjust finely. F faces the flag and Space putts. On a controller use the stick or D-pad, LB for precision, Y for the flag and A to putt.
- Bank off the wooden edge and the striped buoys. Sand slows you down. The blue tunnels take a ball from one mouth to the other with its speed and direction intact. Hit too hard and the ball can roll straight over the cup.
- Start at any tee. A three-hole round starting on eight plays holes 8, 9 and 1. Each course remembers its own starting tee in the room.
- Choose 30, 45 or 75 seconds per hole. A putt in motion gets to finish. Take up to six shots. An unfinished or missed hole scores seven. Lowest total wins.
- The aim guide shows a direction, the path up to a bounce or tunnel, or the whole putt. Only the player aiming sees it. A late arrival can take over a robot and its card.

## Moving Day

<img src="web/games/moving-day/icon.svg" width="64" height="64" alt="">

One to sixteen movers empty a house together before the truck leaves. A crew of nine or more, robots included, gets a bigger job: two houses side by side, about twice the furniture and a truck twice as long. The customer takes broken windows and battered furniture out of the pay.

- In The Orangery, split the crew between two staircases, carry a load straight out of either wing or meet on the orange tiles in the courtyard. The big windows cost $60 each if you take a shortcut.
- Walk with WASD or the arrows. Space, E or a click grabs or lets go. Shift, F or right-click heaves. Q and R or the mouse wheel turn what you carry.
- On a controller walk with the left stick or D-pad, grab with A, heave with X or RT and turn with LB or RB. On touch screens drag on the left to walk and tap Grab or Heave on the right. Turn appears when you carry something alone.
- Take opposite ends of a sofa. A second pair of hands makes it quicker to move. Hold Heave with a small thing and let go to throw it. Leave it at rest in the truck for it to count.
- Once half the job by value is aboard or only 45 seconds remain, grab the cab door to drive off. That gives everyone five seconds to get aboard or pull the driver out. The invoice shows the cost of leaving anyone behind.
- In `web/games/moving-day`, `rules.ts` has the settings and prices, `match.ts` deals the furniture and runs the clock, and `bill.ts` works out the pay. `robot.ts` drives the other movers and `pets.ts` looks after the animals.
- To add a house, follow `houses/number-9.ts`. Lay out the rooms, walls, openings and stairs with `houses/build.ts`, mark where each kind of furniture fits and link the routes to the truck. Append its name in `houses/names.ts` and its house in `houses/index.ts` in the same order. `houses/pair.ts` makes the pair for a big crew out of it, which needs a name in `PAIR_NAMES`. Check the routes with `houses.test.ts`.
- The server and `predict.ts` both step `physics.ts`. Keep it deterministic given the same world, house, controls and time step. Deal any surprises on the server and send them in the world.

## Signal Cabin

<img src="web/games/signal-cabin/icon.svg" width="64" height="64" alt="">

One to eight people run an island railway together. Deliver at least three quarters of the trains to their numbered platforms in one lap each.

- Tap a gold switch or press its letter to turn the arrow. The arrow keys and Space also work. A controller uses the stick or LB and RB to select, then A to turn.
- Trains leave the red roof clockwise. A, C, E and G are exits. They snap back to the loop after one train. B, D, F and H are forks that stay where you set them.
- A shift has 8, 16 or 24 trains. Sunday, Local and Express change how often they leave. Every block of eight trains visits each destination once.
- The crew splits the switches. Robot helpers can take some of them, and a dropped connection gets automatic cover until the player returns.

## Hung Out to Dry

<img src="web/games/hung-out-to-dry/icon.svg" width="64" height="64" alt="">

Biplanes over a fjord island trail clotheslines. Take laundry from the lines strung around it, cut other people's, catch what falls, and fly it all through the hoop. Most delivered wins, alone or in two teams.

- Choose **Fjord Rally** for a timed race around the island. Follow the gold marker through eleven gates in order, over the bridge and back down the west coast. Keep flying laps until time runs out. Most gates wins, with ties broken by who reached the last one first. Space, X or Retry restarts the leg from your previous gate after two seconds. The clock keeps running.
- WASD or arrows steer, Shift boosts, Space fires a clothespin, Q or E rolls. I swaps what up and down do, T steers with the mouse (click still fires). The game holds the mouse for as long as you fly, from the first key or click, and holding right-click looks around (`watching/glance.ts`); Esc lets it go until the next click. What I and T set is kept on that device, and is in the settings too.
- Controller: left stick steers, A or RT boosts, X fires, LB, RB or B rolls, Menu swaps up and down. Touch: drag on the left to steer, with Boost, Fire and Roll on the right.
- A wing or a pin through a line drops everything behind it. Pins pass by someone who is rolling. Crashing drops the whole line. The hoop moves every `STAY` seconds and says where to `WARN` seconds before. On a team nobody can cut their own side's lines, and what a team has delivered outlasts whoever did. Teams are always even: a robot fills the gap, even with robots off (`robotsFor`, `even`), unless one person chose to fly alone. Which team starts at which end of the row is down to luck.
- A line goes exactly the way its plane went, out to its right (`line/line.ts`), so browsers work it out for themselves and are only told what hangs on it. Falling laundry is sent once, as how it started (`falling`).
- Each browser runs its own plane ahead of the server (`flying/predict.ts`), so anything that moves a plane belongs in `physics.ts`, which has the flight feel at its top. Controls that reach the server late are flown again from when they were made, and a wing cuts a line where the one flying it saw the line, up to a quarter of a second ago (`USUAL`, `BACK` in `match.ts`). A robot flies for somebody whose page is still loading or has said nothing for 3 seconds (`GONE` in `flying/controls.ts`), until their next controls come. The ground, village, bridge and lines are in `land.ts`, the same on both sides.
- What is seen between one view and the next is worked out in `flying/aloft.ts`, without three.js, and `flying/aloft.test.ts` plays it over a bad connection to see that nothing shakes or jumps. What you take, catch and deliver shows before the server has said so, so a change to those rules in `match.ts` has to be made there too.
- It draws with three.js, which only `flight.ts` and what it loads may import, and only `client.ts` may load `flight.ts`. The palette is in `scene/look.ts`, the paint and ink in `scene/paint.ts` and `scene/painting.ts`, and the camera in `watching/camera.ts`. What it should look like is in [docs/hung-out-to-dry](docs/hung-out-to-dry/README.md). A slow machine loses resolution first, then the brush, and never the ink (`scene/pace.ts`).
- A browser that has never seen its shaders takes seconds over them, so the lobby gets the world of the first match ready in tiny slices (`ahead.ts`, `scene/ready.ts`) and the match goes on from however far it got. `ready` in `scene/scene.ts` compiles all of them beside the page, then draws one of everything very small, as a graphics card does the rest only for what is drawn. Anything added to the scene before a match is found by itself. All of it is only a head start: a browser that has seen the shaders in this build (`shaders.ts`), one that can't compile them beside the page, and one where anything goes wrong start the match without it. `scene/ready.test.ts` breaks it at each step to make sure, and notices if a new three.js has a match make shaders that `ready` didn't.
- What is written over the game hangs on washing lines (`hud/hud.ts`, `hud/gauges.ts`, `hud/board.ts`). `hud/signs.ts` says what to point out in the world, and `hud/tags.ts` finds room for it, so that no name covers another or a panel.
- The tutorial draws the same island, planes and laundry flat (`tutorial/`), and flies them by the same physics. Someone watching sees whatever `watching/director.ts` finds most interesting.
- There are three songs, each in four layers that come in the more is going on (`sound/tension.ts`). They are made in [music/hung-out-to-dry](music/hung-out-to-dry/README.md), and `music.ts` has their chords, so that every sound (`sound/sounds.ts`) is in tune with them.
- Robots (`flying/robot.ts`) use the same controls and see what everyone is sent. `node games/hung-out-to-dry/sim.ts` in `web/` plays whole matches of them to tune the numbers in `rules.ts` and how good each skill is (`sim.ts 40 5 mixed` has all three in one sky). The host's options (`SETTINGS`) are in `rules.ts`.
- `node scripts/hung-out-visit.ts <folder> <plan>` in `web/` plays it in a real browser and does what a plan says, to look at something, hear it or measure the frame rate. It says how at the top.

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

## Last Wizard Standing

<img src="web/games/last-wizard-standing/icon.svg" width="64" height="64" alt="">

A first-person battle of six against six between two of five peoples: gnomes, ghouls, elves, dwarfs and goblins. Each side has three wizards, a warrior, a hunter and an assassin. Soldiers come back, and wizards don't. Bring down all three enemy wizards, or have one of yours hold the enemy Wellspring.

- WASD or arrows run, the mouse looks, Space jumps, left click attacks (hold it to charge), right click is the class's second skill, 1 to 3 choose who to come back as, and Tab shows the scores. It needs a mouse and keyboard: on a phone or tablet a robot fights and its player watches.
- Up to 12 people. They are shared out evenly and given a class by chance, and robots fill every other place. One fights for anyone who is away or silent for 20 seconds.
- The host chooses the map, or leaves it to chance, and how good the robots are. A chosen or dealt map is fetched while the room waits (`ahead` in `match.ts`).
- The game was made on its own, in plain scripts, and is in `play/` as it came, with its own three.js, fonts, music and baked light. It isn't formatted or linted. Both halves run its rules from there: the server through `engine.ts`, and browsers in a frame that `screen.ts` opens in the stage.
- `fair.ts` is the rules with people's controls in them. It puts everyone back where a player saw them while that player strikes or shoots, for up to 0.3 seconds.
- `play/code/mirror.js` is a browser's own copy of the battle, which runs its own player ahead of the server. It expects rows of changes, and `feed.ts` makes those from the room's views.

## Tanks Rebirth

<img src="web/games/tanks-rebirth/icon.svg" width="64" height="64" alt="">

A 3D tabletop tank shooter ported from [TanksRebirth](https://github.com/RighteousRyan1/TanksRebirth) (Wii Play Tanks). Play **Campaign** (10 escalating co-op missions against all 9 classic enemy tank tiers) or **Versus** (free-for-all tabletop battles across 5 arenas). Up to 8 players.

- WASD or arrows drive, the mouse aims (with a dotted ricochet guide), left-click or F fires, and Space or right-click lays a mine.
- Controller: left stick drives, right stick aims, RT/RB fires, A/X lays a mine. Touch: left thumb drives, right thumb aims and fires on release, with Fire and Mine buttons.
- The board is the classic 22×17 tabletop grid with solid wooden blocks, destructible cork walls, holes (impassable to tanks, shells fly over), and paired teleporters.
- Player shells bounce once (up to 5 in flight) and destroy enemy shells on mid-air impact. Mines detonate on a timer, on enemy proximity, when shot, or in chain reactions, shattering nearby cork blocks.
- It draws with three.js. Only `arena.ts` and `scene.ts` import it, and only `client.ts` loads `arena.ts` via `kit/three/later.ts`.
