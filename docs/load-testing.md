# Load testing

`npm run load-test` finds out how many rooms the server can run, on the computer you run it on. In `web/`, after `npm install` (no build needed):

```sh
npm run load-test -- --game paintball --rooms 10 --players 6
```

It starts a server of its own, opens the rooms, plays real matches in them over real WebSockets, prints how the server held up, and stops it again. `--players` is people in each room; the game's robots are extra. `--help` lists every option.

It can't be pointed at another server. Its server answers only this computer, on a free port, with a temporary log folder and none of your shell's keys. A run is limited to 200 rooms, 480 players and 10 minutes measured, within the server's own limits, and stops if the server takes half of the computer's memory. Ctrl+C stops everything.

## Finding the limit

1. Close other programs and plug in. Check that the test itself is well: a small run should be `HEALTHY`, with nothing about being short of computer.

   ```sh
   npm run load-test -- --rooms 2 --duration 20
   ```
2. Sweep. Rooms go from fewest to most, each on a fresh server, and a game's sweep ends at its first run that isn't healthy.

   ```sh
   npm run load-test -- --game paintball --rooms 5,10,20,40 --players 6
   ```
3. Sweep again between the last healthy number and the first that wasn't.
4. Repeat the last healthy one for longer (`--duration 300`), and with people coming and going (`--scenario churn`, then `storm`).
5. Plan for no more than 70% of the server's one thread, or of its busiest with `--room-workers`, and fewer rooms if step 4 was worse.

To compare games, name several, or `all`: `--game all --rooms 10 --players 6`. The table at the end has a line for each run. To compare a change, run the same command before and after it, a few times each, as two runs of the same code differ by a few percent.

To see what [more threads](../README.md#running-rooms-on-more-cores) do, name how many: `--room-workers 0,2,4` runs the same rooms on each. The players need cores as well, so on a small or busy computer the gain looks smaller than it is, or is lost.

| Scenario | What happens while it is measured |
| --- | --- |
| `steady` | Nobody comes or goes |
| `churn` | In each room, someone leaves for good and is replaced every 30 s, and someone's connection drops for 2 s every 20 s |
| `storm` | Every 20 s, everyone everywhere drops at once and comes back, as when the network blinks |

`--leave` and `--reconnect` change those times.

`--set` changes a game's settings, as the numbers in its `rules.ts`: `--set fill=3` is Lots of robots in Paintball and Splashdown, `--set map=3` is Castle Creek. Without it rooms have the game's defaults, except that what is a surprise each match (Paintball's and Night Shift's map, Splashdown's weather and surprise) goes round its choices room by room, so that every run plays the same ones.

## Reading the results

| Verdict | Meaning |
| --- | --- |
| `HEALTHY` | Within every limit below |
| `DEGRADED` | Players would notice. The lines with `!` say what was wrong |
| `INCONCLUSIVE` | Something was wrong, but the players or the whole computer had too much to do, so it may not be the server |
| `FAILED` | Nothing could be measured: the server crashed or no room got going |

| Line | What it is | Unhealthy |
| --- | --- | --- |
| Server | CPU and memory of the server's process alone. Every room runs on **its one thread**, so more cores don't help, unless `--room-workers` gives it more: then it is the busiest of them, with the one for connections apart. The rest is mostly clearing up memory | Memory over the live container's 4096 MB. Noted: CPU above 70%, and memory near that or near the 1024 MB heap, or a thread's share of it |
| Ticks | How often every room was moved on, and how long that took for all of them, sending included | Under 58 a second, more than 2% of seconds under 55, or 1 in 100 over 16.7 ms |
| Room, Player | Bytes of messages each second, from the server and to it | Never by itself. Compare with your connection's upload |
| Answer | The page's own question to the server and back | 1 in 20 over 50 ms |
| Control | From sending a control to the view that says it was run. Includes waiting for the next tick and the next view, up to about 50 ms when all is well | Not judged. Compare runs of one game |
| View gap | Between one view and the next, 33 ms when all is well | 1 in 100 over 100 ms, or under 28 a second |
| Test itself | The players' threads, CPU and memory, which are not the server's, and how busy the whole computer was | A thread over 80%, 1% of ticks missed, or the computer over 90% |

Lost connections, errors in the server's log, rooms that never start, and views left out for a slow connection also make a run `DEGRADED`.

What to do about it:

- **The thread is the limit**: find what a room costs with "a room's part" and compare games, maps and robots, or try `--room-workers`. A profile (`node --cpu-prof shared/server/main.ts`) says where it goes.
- **Long ticks at a low average**: one room holds up all the others. Look for "the dearest room", a match starting, or a big map's first use.
- **Memory is the limit**, as it is for many rooms, or many maps at once: compare `--set map=3` with every map, and fewer robots. In a long run `+` MB should flatten out after a few minutes, as each map is only built once. If it doesn't, something is kept that shouldn't be.
- **Bandwidth is high**: `npm run bytes` says which part of a view it is.

The JSON file (`logs/load-test/`, or `--out`) has everything, each second of the server, the computer it ran on, and the command that repeats each run. `--check` exits with 1 unless every run is healthy.

## One thread or several

Paintball with Lots of robots and 2 people in each room (`--game paintball --players 2 --set fill=3 --duration 20 --room-workers 0,2,4`), on a 10-core M-series Mac that was also busy with other work. 80 rooms were run twice, and the lines are averages. 140 rooms were run once.

| Rooms | `ROOM_WORKERS` | Busiest thread with rooms | Connections' thread | Ticks a second | 1 tick in 100 over | 1 answer in 20 over | Memory at most |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 80 | 0 | 76% | the same one | 60 | 20 ms | 13 ms | 1.5 GB |
| 80 | 2 | 45% | 20% | 60 | 15 ms | 10 ms | 2.3 GB |
| 80 | 4 | 30% | 20% | 60 | 12 ms | 8 ms | 3.3 GB |
| 140 | 0 | 98% | the same one | **51** | 39 ms | 134 ms | 1.9 GB |
| 140 | 2 | 71% | 31% | 60 | 24 ms | 19 ms | 2.7 GB |
| 140 | 4 | 45% | 31% | 60 | 22 ms | 15 ms | 4.1 GB |

**The memory in this table is from before what robots know of the maps shrank to a seventh**, and 80 and 140 rooms haven't been run since. The same with 20 rooms, run once each before and after, held 60 ticks a second every time:

| Rooms | `ROOM_WORKERS` | Memory at most, before | Now |
| --- | --- | --- | --- |
| 20 | 0 | 1.0 GB | 0.6 GB |
| 20 | 2 | 1.5 GB | 0.8 GB |
| 20 | 4 | 1.9 GB | 1.1 GB |

Threads cost more CPU in all (86% of a core became 122% with 2, for 80 rooms) and 0.1 to 0.15 GB each with 20 rooms on every map. They pay off once one thread is too busy, which on a slower computer is at fewer rooms.

## What it can't tell you

- **Nothing about the live server's number.** It is another CPU, and another system that counts memory its own way, with Docker's limits, a proxy and the internet in between. Compare runs from one computer, and leave plenty to spare.
- **The players share the computer.** They are other threads in another process, and are counted apart, but they compete for cores, heat and memory.
- **A room doesn't cost the same at every size.** Computers, Macs most of all, run slower while they have little to do, so a few rooms look dearer than each of many. Rooms also go round the maps, so 5 rooms are on 5 maps and 20 are on all of them; `--set map=3` keeps to one. That makes the estimate after a sweep a place to look next, and only a run there an answer.
- **There is no network.** No distance, loss or slow phones, so connections hardly ever back up, and times are the least they could be.
- **Bytes are the messages alone.** WebSocket, TCP and IP headers and encryption add roughly 50 to 100 bytes a message, which matters for small ones: 30 views a second to each player.
- **It isn't the same match twice.** The seed fixes what players mean to do and when they leave. Robots, and what everyone meets, still differ.
- **Players are simple.** In Paintball and Splashdown they run at whoever is near and shoot; in Boom Party and Night Shift they wander and press everything; in Hung Out to Dry and JailBreak they only fumble about, and get less far than people do. A match of Splashdown also begins with everyone in a plane, so measure it for at least 2 minutes.
- **Rooms don't do everything.** There are no page loads, voice calls, spectators, TVs or Quick Play. The admin page's monitoring is on, as it is live, and reading it costs a little.

## How it works

`web/scripts/load-test/`: `server.ts` starts `shared/server/main.ts` with `probe.ts` loaded first, in every one of its threads, which passes on what `Monitor` and `Traffic` measure for the admin page. `worker.ts` is a thread playing some of the rooms. Each `player.ts` is the page's own `Session`, so it joins, reconnects, asks and rebuilds views as a browser does, and plays with the scripts of `npm run bytes` (`scripts/bytes/plans.ts`). `report.ts` has the limits. A new game needs its script in `plans.ts`.
