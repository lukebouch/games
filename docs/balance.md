# Bonus Room balance lab

Run from `web/` with the repository's Node version and dependencies. These trials call the server match code in a fresh local process and advance a simulated clock. They use no network, accounts, browser, or live server. They measure what these robots do. Human players can use different tactics and respond differently to settings.

## Start small

```sh
npm run balance -- --help
npm run balance -- --game boom-party --runs 2 --out logs/boom
npm run balance -- --game night-shift --players 2,4,6 --seed 40 --runs 3 --set map=0
npm run balance -- --game paintball --players 8 --runs 4 --set map=1 --set minutes=3
npm run balance -- --game splashdown --players 8 --set party=2 --set minutes=7
npm run balance -- --game hung-out-to-dry --players 4 --set mode=1
npm run balance -- --game moving-day --players 3 --set house=0 --set notes=0
npm run balance -- --game jailbreak --players 3 --seconds 180
npm run balance -- --game button-bonk --players 2,4,8 --set table=2 --runs 12
npm run balance -- --game moon-market --players 3,5,7 --set rounds=9 --runs 12
```

Omit `--game` to cover all nine supported games. The default is four seats, except Night Shift runs two and four, and Splashdown runs eight. One run per roster starts at seed 1. Each additional run increases the seed by one. A comma-separated roster list reuses the same seeds for each count. Choose a specific game to override settings. Use numeric entries from its rules file, one `--set key=value` per change. Use `--players` for the total roster including the guard. The harness can request exact robot counts beyond the host menu's presets. Splashdown supports 8, 18 or 24. Hung Out to Dry teams require even counts. The game still applies its own conditional settings and mode rules.

The lab runs one process at a time. Each trial has a 1,200-second simulated limit by default, configurable from 1 to 3,600. A batch allows at most 1,000 trials. Each worker has a 10-minute wall timeout, 1,536 MiB V8 old-space limit and 8 MiB output limit. These do not cap total resident memory. Large islands and navigation can be costly. Use a short single-game run before scaling up. A worker error or timeout stops the batch.

## Read and reproduce a run

Use a fresh output directory. By default the lab writes under `logs/balance-<timestamp>/`.

- `trials.jsonl` begins with the revision, Node version and plan. Each subsequent line records one returned match. If interrupted, inspect complete lines and rerun missing seeds in a fresh directory. A failed worker can leave a failure record.
- `results.json` contains the versioned batch and per-match observations. Use its game, players, seed, seconds and set fields to replay one row with the same checkout and Node version. A dirty revision cannot identify local edits by itself.
- `report.txt` summarizes the batch. Open `report.html` locally for the same numbers and sample plots. Each group keeps spatial data from its first seed. Bright cells indicate more position samples. Trails connect the first 120 recorded positions per robot, including jumps across respawns. Axes follow game coordinates with x right and y or z down. Distances use eliminations with a recorded attacker range.

To regenerate a report without starting a match, use `npm run balance -- --from logs/boom/results.json --out logs/review`. Both `--from` and `--against` also accept `trials.jsonl`. Checkpoint reports show how many planned trials were recovered. They skip failed workers and an unfinished last line. A partial batch can be biased if the slowest matches are missing.

The seeded test harness controls match randomness and music time. The worker freezes the navigation timer so map learning does not vary with system load. This can front-load pathfinding and differs from a live room. There is no network latency, rendering or view generation. Wall time is unsuitable for performance comparisons.

## Compare revisions

In two checkouts containing this lab, run the first command on the baseline and the second on the candidate. Use new paths for each experiment.

```sh
npm run balance -- --game night-shift --players 2,4 --seed 20 --runs 5 --out /tmp/bonus-before
npm run balance -- --game night-shift --players 2,4 --seed 20 --runs 5 --against /tmp/bonus-before/results.json --out /tmp/bonus-after
```

Pairs require the same game, player count, simulation cap, resolved settings, seed, named map and recorded island weather and surprise. The lab rejects duplicate baseline keys and zero overlap. It reports unmatched counts. A matching seed cannot guarantee the same random draws after game logic changes. Keep Node and lab versions fixed.

Rates show wins or other events per eligible match and 95% Wilson intervals. Means show sample counts. Paired changes subtract the baseline from the candidate within each pair, then average. Rate changes use percentage points. Completion change counts additional completed matches among pairs. An exposure delta uses only pairs with that exposure on both sides, weighting each match equally. SE is the sample standard deviation divided by the square root of the number of matches or pairs. It needs at least two observations. Raw island exposure groups show robot counts only because robots in the same match share conditions. Small groups, multiple comparisons and correlated observations within a match limit inference.

Incomplete matches and truncated journals are excluded from outcome estimates. Jailbreak retains capped trials for progression. A time cap is not a loss. The report lists affected seeds so a longer rerun can distinguish slow play from a persistent stall.

## What to inspect

- **Button Bonk** reports the top score, margin, draws, five-point shots and misses. Wins by first seat follow each button from its opening coordinates even as seats rotate. A tie gives nobody a win.
- **Moon Market** reports stars, the winning margin and draws alongside the numbers of canceled offers, purchases and coins paid. A set needs one of each fruit. Use `--players` for the number of shoppers. Both table games take two to eight robots.
- **Paintball** rotates through fitting maps by seed when no map is fixed. Compare outright Red and Blue wins and draws within each team map. Split by roster and settings. A live robot within two horizontal metres of an anchor for 20 sampled seconds gets a possible stuck flag with time and location. Defending a position can trigger it too.
- **Splashdown** uses the normal island and allows a zero-human start to play until a side wins. Ordinary matches still stop when the last human is out. Survival runs from journal start through elimination or the end of observation. Each robot counts once per named landing, pickup or travel mode. Drivers count robots seen driving. Longer survival creates more chances to collect gear or ride vehicles. These associations do not establish a benefit.
- **Boom Party** groups wins by exact starting square. A draw gives nobody a win. The generated obstacles and opponents around a square vary. Expect sparse samples.
- **Night Shift** disconnects the guard at start, using the game's manager takeover delay and existing simulated thieves. Each roster includes one guard. Pin a museum to remove map mix from roster comparisons.
- **Hung Out to Dry** sums deliveries by pilot or team. Simultaneous banks count together. A new outright leader after a tie counts as a change only if different from the previous outright leader. Comebacks require a sole winner who previously trailed. The deficit is the largest gap overcome.
- **Moving Day** pairs trials by house and customer note. The invoice gives stars, pay and how many movers missed the truck. The report also counts how often everyone got aboard.
- **Jailbreak** tracks first harvest, successful trade, mining, boss, key and escape events when present, peak sampled cash, deaths, busts and first observed card levels. A 120-second gap without a new best card at cutoff flags a stall. The shipped robots only harvest and trade. Their failure to seek a card exposes a policy limit. Later stages need a more capable player policy before they can establish escape difficulty.

## Development observations

The default run on base `e0b8ef52` with local lab changes and Node 26.15.1 used seed 1. Six of seven scenarios finished. One match per configuration only checks that the instruments work. In particular, a single win has a 95% Wilson interval of 21–100%.

| Game | Seats | Simulated seconds | Observation |
| --- | ---: | ---: | --- |
| Boom Party | 4 | 21.23 | The winner started at (18.5, 1.5). |
| Hung Out to Dry | 4 | 189.03 | One lead change. The winner overcame a seven-point deficit. |
| Night Shift | 2 | 56.25 | The manager won after two deliveries in The Rotunda. |
| Night Shift | 4 | 64.22 | The manager won after five deliveries in The Rotunda. |
| Jailbreak | 4 | 1,200 | Capped with 2,287 harvests and 851 successful deals. Nobody acquired a card. |
| Paintball | 4 | 309 | Red won at Fort Paintball. There were 35 eliminations and no stationary flags. |
| Splashdown | 8 | 562.23 | Eight landings, one driver and 489.35 seconds mean observed survival. |

The default batch replayed with byte-identical `results.json`. An offline report recovered all seven checkpoint rows and paired them with the original results. Two Boom Party seeds also replayed against a saved earlier run with zero change in starting-square outcomes and durations. These checks used the same gameplay revision. The HTML report for the default batch contained seven pairs of heatmaps and trails.

Focused checks from `web/` follow.

```sh
node --test --test-concurrency=1 scripts/balance.test.ts
node --test --test-name-pattern='robot-only island|last person is out' games/splashdown/match.test.ts
```
