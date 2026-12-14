# Gold Rush Gulch: performance against the shipped Paintball maps

Report only; nothing in the repo was changed. Scripts, raw data and builds are in `/tmp/gold-rush-gulch/review-perf/` (`out/` data, `out/tables/` these tables, `sum-*.mjs` regenerate them).

## What was measured, and from which code

- Most measurements were taken from a frozen copy of the working tree made at about 12:13 (`build/branch`), minutes before it was committed as `460663c`. The commit differs from that copy in `pieces/gulch.ts` only (the stamp mill was redressed): 16,918 boxes against 16,517, 49 animated axles against 47, 134 lanterns against 131. The level file is byte-identical.
- Section 9 re-runs Gold Rush Gulch from `git archive 460663c` (`build/head`) alternately with the frozen copy: +1 to +2 draw calls, +1k to +5k triangles, frame times within 0.05 ms (inside the noise), load +4%. Every conclusion stands for the commit. Static counts (section 1) and bundle sizes (section 7) are given for `460663c`.
- `main` was built from `git archive main` (4a21762) in `build/main`.
- Machine: Apple M4, Chromium (Playwright) on the graphics card through ANGLE Metal, 1280x720, device pixel ratio 1, three.js r187. Other agents were running tests and screenshots throughout.

## Verdict

| Area | Within the range of shipped maps? | Gold Rush Gulch | Shipped maps |
| --- | --- | --- | --- |
| Draw: frame time | Yes | 0.75-1.00 ms first person, 1.19 fly-over (day, Medium) | 0.55-1.48 first person, 0.69-1.89 fly-over |
| Draw: triangles | Yes | 354k-460k in view, 481k fly-over | 157k-755k |
| Draw: draw calls | No, the most of any map | up to 112 by day (114 at `460663c`), 88 by night | up to 99 by day (Adventure Island), 24-48 by night except Adventure Island 92 |
| Load in the browser | Yes, third slowest of ten, slowest of the small maps | 2.45 s day, 2.62 s night | 1.14-4.11 s |
| Memory after load | Yes | 27 MB geometry, 82 MB array buffers, 17 MB shadow map | 10-44 MB, 42-122 MB, 17-67 MB |
| Download: the map's own files | Just outside on two | level 18.4 KB brotli (second largest); songs 5.65 MB (largest) | levels 2.9-25.8 KB; songs 3.76-5.14 MB |
| Download: first load of Paintball, any map | A 7.6% rise for everyone | 277.1 KB brotli | 257.6 KB on main |
| CPU a frame | Yes | 0.34-0.39 ms script in the rig, 0.57-0.77 in a real match | Pirate Cove 0.17-0.23 in the rig, 0.54-0.76 in a real match |
| Server tick | Yes | 0.24 ms mean, 1.8 ms 99th | 0.17-0.31 ms mean, 1.3-5.3 ms 99th |

Nothing measured is a reason not to ship. The one thing outside the range is draw calls, and it comes from 49 small animated groups that are each their own mesh and are never culled by distance.

## 1. Static counts (at `460663c`)

| Map | Size | Large | Pieces | Boxes | Solid | Decoration | Turned | Breeze | Axles (boxes) | Lamps (lanterns) | Level raw | gzip | brotli |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| old-town | 126x112 | no | 382 | 4358 | 1188 | 3170 | 38 | 46 | 0 (0) | 147 (75) | 32044 | 5157 | 4429 |
| fort-paintball | 150x164 | no | 557 | 7640 | 3162 | 4478 | 24 | 442 | 0 (0) | 245 (164) | 40513 | 6337 | 5310 |
| mill-creek | 128x110 | no | 315 | 4320 | 1109 | 3211 | 3 | 551 | 1 (51) | 108 (55) | 26296 | 4453 | 3825 |
| castle-creek | 320x280 | yes | 1365 | 11082 | 5327 | 5755 | 0 | 1812 | 2 (102) | 286 (164) | 93234 | 11384 | 9324 |
| lakeside-camp | 300x240 | yes | 774 | 6595 | 2679 | 3916 | 11 | 1150 | 0 (0) | 156 (105) | 52633 | 6809 | 5466 |
| alpine-pass | 320x300 | yes | 5444 | 11974 | 8284 | 3690 | 0 | 1458 | 0 (0) | 154 (86) | 543369 | 32830 | 25842 |
| harbour-town | 300x250 | yes | 436 | 8767 | 2373 | 6394 | 0 | 142 | 0 (0) | 256 (159) | 33590 | 4700 | 4020 |
| pirate-cove | 172x132 | no | 496 | 8822 | 914 | 7908 | 3309 | 3305 | 0 (0) | 119 (88) | 30276 | 3929 | 2940 |
| adventure-island | 216x188 | yes | 501 | 21019 | 1976 | 19043 | 7551 | 1911 | 31 (971) | 347 (236) | 32444 | 4053 | 3057 |
| gold-rush-gulch | 192x144 | no | 2331 | 16918 | 2037 | 14881 | 1249 | 1610 | 49 (494) | 209 (134) | 239367 | 23349 | 18374 |

- "Large" is `w*d > 40,000`: large maps get a 4096 shadow map, the rest 2048. Gold Rush Gulch is not large.
- Gold Rush Gulch's 49 axles: 38 `rock`, 5 `train`, 4 `wheel`, 2 `carousel`, 494 boxes in all. Emitters: 4 tumbleweed, 1 meteors, 1 spray, 2 smoke, 4 embers, 10 leaves. Voices: 2 bell, 1 piano, 1 wind, 1 coyote, 1 whistle.
- Collision grid: 1.26 boxes a column on average, 16 at most (other maps 0.42-1.53 on average, 8-38 at most).

## 2. Draw cost

Method: one page per map, all ten open at once and taken in turn; each cell is the median of 16 batches of 48 frames at 1x (4 rounds, order rotated) and 8 batches of 24 at 4x and 6x CPU throttle (DevTools protocol). A batch renders its frames back to back and then reads a pixel back, so the time includes the graphics card finishing. "Page's share" is the JavaScript time before the readback. Views on other maps were found by search: every spawn, stand and zone at 12 headings, heaviest by triangles; "fly-over" is the game's own fly-over camera at its worst angle.

Noise (interquartile range of a cell's batches over its median):

- 1x day: cells 81, interquartile range over median: median 15%, worst 27%; slowest batch over median: median 1.15x, worst 3.9x
- 1x night: cells 54, interquartile range over median: median 3%, worst 16%; slowest batch over median: median 1.04x, worst 1.4x
- 4x day: cells 81, interquartile range over median: median 11%, worst 62%; slowest batch over median: median 1.14x, worst 1.9x
- 4x night: cells 54, interquartile range over median: median 13%, worst 76%; slowest batch over median: median 1.19x, worst 2.2x
- 6x day: cells 81, interquartile range over median: median 25%, worst 128%; slowest batch over median: median 1.47x, worst 2.8x
- 6x night: cells 54, interquartile range over median: median 32%, worst 115%; slowest batch over median: median 1.64x, worst 2.3x

So differences under about 0.1 ms at 1x and 0.4 ms at 6x mean nothing. CPU throttling slows only the page's main thread; it says nothing about a phone's graphics chip.

Times are ms a frame.

### Day

| Map | View | Calls | Triangles | Low | Medium | High | page's share (Medium) | 4x Low | 4x Medium | 4x High | 6x Low | 6x Medium | 6x High | 
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | 
| old-town | most triangles | 57 | 157k | 0.54 | 0.55 | 0.55 | 0.10 | 0.96 | 0.91 | 0.90 | 1.35 | 1.64 | 1.40 |
| old-town | fly-over | 47 | 151k | 0.70 | 0.69 | 0.74 | 0.08 | 1.06 | 1.10 | 1.15 | 1.35 | 1.38 | 1.51 |
| fort-paintball | most triangles | 57 | 428k | 0.86 | 0.88 | 0.89 | 0.09 | 1.35 | 1.42 | 1.40 | 1.69 | 1.75 | 1.63 |
| fort-paintball | fly-over | 53 | 419k | 1.04 | 1.06 | 1.09 | 0.08 | 1.39 | 1.47 | 1.38 | 1.76 | 1.70 | 1.66 |
| mill-creek | most triangles | 56 | 274k | 0.69 | 0.68 | 0.70 | 0.09 | 1.25 | 0.96 | 1.07 | 1.35 | 1.20 | 1.78 |
| mill-creek | fly-over | 50 | 279k | 0.81 | 0.83 | 0.83 | 0.07 | 1.16 | 1.20 | 1.24 | 1.97 | 1.43 | 1.59 |
| castle-creek | most triangles | 94 | 702k | 1.29 | 1.31 | 1.32 | 0.14 | 1.90 | 1.79 | 1.67 | 2.60 | 2.27 | 2.26 |
| castle-creek | fly-over | 90 | 692k | 1.91 | 1.89 | 1.89 | 0.13 | 2.21 | 2.19 | 2.23 | 2.54 | 2.51 | 2.48 |
| lakeside-camp | most triangles | 91 | 516k | 1.04 | 1.07 | 1.06 | 0.13 | 1.46 | 1.44 | 1.38 | 1.83 | 1.85 | 2.00 |
| lakeside-camp | fly-over | 87 | 533k | 1.46 | 1.48 | 1.50 | 0.12 | 1.79 | 1.83 | 1.86 | 2.13 | 2.23 | 2.16 |
| alpine-pass | most triangles | 94 | 755k | 1.44 | 1.48 | 1.50 | 0.14 | 1.80 | 1.83 | 1.80 | 2.20 | 2.22 | 2.49 |
| alpine-pass | fly-over | 80 | 725k | 1.79 | 1.87 | 1.80 | 0.11 | 2.08 | 2.35 | 2.00 | 2.41 | 2.36 | 2.30 |
| harbour-town | most triangles | 90 | 322k | 0.85 | 0.86 | 0.87 | 0.14 | 1.44 | 1.46 | 1.40 | 1.94 | 1.74 | 2.23 |
| harbour-town | fly-over | 84 | 320k | 1.23 | 1.23 | 1.27 | 0.13 | 1.80 | 1.72 | 1.83 | 2.18 | 2.34 | 2.19 |
| pirate-cove | most triangles | 51 | 244k | 0.73 | 0.73 | 0.71 | 0.09 | 1.04 | 1.01 | 1.08 | 1.33 | 1.54 | 1.60 |
| pirate-cove | most draw calls | 53 | 244k | 0.72 | 0.72 | 0.73 | 0.09 | 1.12 | 1.16 | 1.27 | 1.45 | 1.61 | 1.56 |
| pirate-cove | fly-over | 51 | 244k | 0.96 | 0.95 | 1.02 | 0.08 | 1.33 | 1.34 | 1.38 | 2.69 | 1.84 | 1.71 |
| adventure-island | most triangles | 99 | 319k | 0.93 | 0.96 | 0.97 | 0.16 | 1.60 | 1.60 | 1.59 | 2.20 | 2.35 | 2.32 |
| adventure-island | fly-over | 98 | 316k | 1.19 | 1.17 | 1.24 | 0.16 | 1.88 | 1.92 | 2.05 | 2.24 | 2.41 | 2.45 |
| gold-rush-gulch | trestle north | 49 | 354k | 0.72 | 0.75 | 0.77 | 0.09 | 1.16 | 1.13 | 1.25 | 1.70 | 1.45 | 1.94 |
| gold-rush-gulch | bell tower | 83 | 401k | 1.00 | 1.00 | 1.02 | 0.13 | 1.60 | 1.62 | 1.60 | 1.86 | 2.15 | 2.83 |
| gold-rush-gulch | main street | 75 | 385k | 0.88 | 0.88 | 0.90 | 0.12 | 1.53 | 1.43 | 1.48 | 1.85 | 2.18 | 2.00 |
| gold-rush-gulch | gulch floor | 64 | 370k | 0.80 | 0.80 | 0.83 | 0.10 | 1.36 | 1.43 | 1.27 | 1.84 | 2.13 | 1.88 |
| gold-rush-gulch | in the saloon | 66 | 374k | 0.80 | 0.80 | 0.80 | 0.10 | 1.38 | 1.40 | 1.47 | 1.69 | 2.00 | 1.54 |
| gold-rush-gulch | most triangles | 110 | 460k | 0.94 | 0.97 | 0.97 | 0.14 | 1.62 | 1.87 | 1.72 | 2.72 | 2.57 | 2.12 |
| gold-rush-gulch | most draw calls | 112 | 454k | 0.97 | 0.94 | 0.95 | 0.16 | 1.68 | 1.71 | 1.77 | 2.36 | 2.15 | 2.20 |
| gold-rush-gulch | fly-over | 105 | 481k | 1.17 | 1.19 | 1.20 | 0.14 | 1.99 | 1.79 | 1.78 | 2.81 | 2.20 | 2.40 |

### Night

| Map | View | Calls | Triangles | Low | Medium | page's share (Medium) | 4x Low | 4x Medium | 6x Low | 6x Medium | 
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | 
| old-town | most triangles | 45 | 84k | 0.55 | 0.55 | 0.10 | 1.08 | 1.01 | 1.41 | 1.73 |
| old-town | fly-over | 35 | 81k | 0.71 | 0.72 | 0.08 | 1.09 | 1.19 | 1.79 | 1.51 |
| fort-paintball | most triangles | 41 | 172k | 0.69 | 0.70 | 0.09 | 1.23 | 1.25 | 1.53 | 1.60 |
| fort-paintball | fly-over | 32 | 145k | 0.81 | 0.82 | 0.07 | 1.37 | 1.53 | 1.47 | 1.53 |
| mill-creek | most triangles | 41 | 97k | 0.55 | 0.55 | 0.09 | 1.20 | 1.11 | 1.36 | 1.26 |
| mill-creek | fly-over | 35 | 85k | 0.65 | 0.66 | 0.07 | 1.23 | 1.30 | 1.48 | 1.42 |
| castle-creek | most triangles | 39 | 128k | 0.58 | 0.57 | 0.11 | 1.34 | 1.18 | 1.60 | 1.99 |
| castle-creek | fly-over | 30 | 99k | 0.56 | 0.56 | 0.10 | 1.28 | 1.15 | 1.51 | 1.54 |
| lakeside-camp | most triangles | 42 | 153k | 0.61 | 0.61 | 0.11 | 1.38 | 1.34 | 1.60 | 1.65 |
| lakeside-camp | fly-over | 24 | 117k | 0.85 | 0.84 | 0.08 | 1.45 | 1.36 | 1.74 | 1.80 |
| alpine-pass | most triangles | 41 | 92k | 0.58 | 0.58 | 0.11 | 1.16 | 1.17 | 1.72 | 2.08 |
| alpine-pass | fly-over | 27 | 122k | 0.63 | 0.63 | 0.08 | 1.17 | 1.32 | 1.64 | 1.66 |
| harbour-town | most triangles | 48 | 139k | 0.69 | 0.68 | 0.12 | 1.57 | 1.45 | 1.73 | 2.80 |
| harbour-town | fly-over | 33 | 104k | 0.95 | 0.94 | 0.10 | 1.56 | 1.64 | 2.21 | 2.09 |
| pirate-cove | most triangles | 39 | 165k | 0.74 | 0.75 | 0.09 | 1.19 | 1.19 | 1.54 | 1.60 |
| pirate-cove | most draw calls | 36 | 131k | 0.63 | 0.63 | 0.09 | 1.16 | 1.21 | 1.64 | 1.73 |
| pirate-cove | fly-over | 30 | 141k | 1.03 | 1.02 | 0.07 | 1.49 | 1.52 | 1.86 | 1.86 |
| adventure-island | most triangles | 92 | 291k | 1.34 | 1.33 | 0.22 | 2.19 | 2.39 | 3.33 | 3.32 |
| adventure-island | fly-over | 80 | 283k | 1.65 | 1.64 | 0.21 | 2.63 | 2.45 | 3.35 | 3.21 |
| gold-rush-gulch | trestle north | 41 | 171k | 0.76 | 0.77 | 0.10 | 1.16 | 1.17 | 1.56 | 1.44 |
| gold-rush-gulch | bell tower | 67 | 178k | 0.96 | 0.95 | 0.13 | 1.46 | 1.53 | 2.19 | 2.16 |
| gold-rush-gulch | main street | 62 | 171k | 0.86 | 0.87 | 0.13 | 1.59 | 1.65 | 2.17 | 2.26 |
| gold-rush-gulch | gulch floor | 56 | 189k | 0.88 | 0.88 | 0.11 | 1.58 | 1.64 | 2.06 | 1.87 |
| gold-rush-gulch | in the saloon | 56 | 197k | 0.90 | 0.90 | 0.11 | 1.67 | 1.59 | 2.05 | 2.00 |
| gold-rush-gulch | most triangles | 88 | 137k | 0.73 | 0.73 | 0.15 | 1.50 | 1.58 | 1.98 | 2.11 |
| gold-rush-gulch | most draw calls | 86 | 107k | 0.65 | 0.64 | 0.16 | 1.55 | 1.50 | 2.05 | 2.28 |
| gold-rush-gulch | fly-over | 82 | 130k | 0.82 | 0.84 | 0.15 | 1.76 | 1.69 | 2.16 | 2.15 |

- Low, Medium and High differ by 0.05 ms or less everywhere on this machine.
- Programmes: 17 by day and 25 by night on Gold Rush Gulch (others 17-18 and 19-27). Textures: 5-6 on every map.
- By night Gold Rush Gulch keeps 41-88 calls where every map but Adventure Island drops to 24-48: the fog cull hides far static and vista meshes but not moving ones.

### Where the calls and triangles go

**day: each map's view with most triangles**

| Map | Calls | Triangles | Static field: calls / triangles | Vista: calls / triangles | Animated axles: calls / triangles | Vista moving | Particles | Everything else: calls |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| old-town | 57 | 157k | 20 / 80k | 21 / 69k | 0 | 5 | 49 boxes | 9 |
| fort-paintball | 57 | 428k | 22 / 160k | 24 / 252k | 0 | 0 | 49 boxes | 10 |
| mill-creek | 56 | 274k | 20 / 78k | 22 / 182k | 1 / 1k | 3 | 62 boxes | 9 |
| castle-creek | 94 | 702k | 52 / 388k | 25 / 271k | 2 / 1k | 0 | 75 boxes | 14 |
| lakeside-camp | 91 | 516k | 52 / 184k | 24 / 253k | 0 | 2 | 68 boxes | 12 |
| alpine-pass | 94 | 755k | 52 / 412k | 24 / 338k | 0 | 4 | 55 boxes | 13 |
| harbour-town | 90 | 322k | 50 / 152k | 21 / 92k | 0 | 5 | 49 boxes | 13 |
| pirate-cove | 51 | 244k | 22 / 133k | 16 / 53k | 0 | 2 | 48 boxes | 10 |
| adventure-island | 99 | 319k | 36 / 271k | 17 / 22k | 26 / 11k | 5 | 48 boxes | 14 |
| gold-rush-gulch | 110 | 460k | 31 / 204k | 23 / 239k | 46 / 5k | 0 | 128 boxes | 8 |

**night: each map's view with most triangles**

| Map | Calls | Triangles | Static field: calls / triangles | Vista: calls / triangles | Animated axles: calls / triangles | Vista moving | Particles | Everything else: calls |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| old-town | 46 | 84k | 13 / 59k | 7 / 20k | 0 | 5 | 3 boxes | 19 |
| fort-paintball | 41 | 172k | 14 / 107k | 7 / 52k | 0 | 0 | 2 boxes | 19 |
| mill-creek | 41 | 97k | 14 / 69k | 5 / 16k | 1 / 1k | 3 | 14 boxes | 17 |
| castle-creek | 39 | 128k | 10 / 55k | 5 / 34k | 2 / 1k | 0 | 30 boxes | 21 |
| lakeside-camp | 42 | 153k | 13 / 51k | 5 / 26k | 0 | 2 | 18 boxes | 21 |
| alpine-pass | 41 | 92k | 13 / 66k | 3 / 25k | 0 | 4 | 7 boxes | 20 |
| harbour-town | 48 | 139k | 15 / 50k | 4 / 13k | 0 | 5 | 2 boxes | 23 |
| pirate-cove | 39 | 165k | 16 / 97k | 4 / 13k | 0 | 2 | 0 boxes | 17 |
| adventure-island | 92 | 291k | 26 / 266k | 3 / 1k | 26 / 11k | 5 | 2 boxes | 31 |
| gold-rush-gulch | 89 | 137k | 17 / 100k | 6 / 23k | 46 / 5k | 0 | 80 boxes | 18 |

**Gold Rush Gulch, day: draw calls / triangles by what they are for**

| Source | trestle north | bell tower | main street | gulch floor | in the saloon | most triangles | most draw calls | fly-over |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| static field | 13 / 158k | 22 / 202k | 20 / 189k | 15 / 174k | 19 / 182k | 23 / 202k | 23 / 202k | 22 / 202k |
| ground (textured plateaus) | 6 / 1k | 7 / 1k | 6 / 1k | 6 / 1k | 7 / 1k | 8 / 1k | 8 / 1k | 8 / 1k |
| water in the map | 1 / 7k | 1 / 7k | 1 / 7k | 1 / 7k | 1 / 7k | 1 / 7k | 1 / 7k | 1 / 7k |
| vista | 14 / 182k | 16 / 183k | 14 / 181k | 14 / 182k | 14 / 178k | 23 / 239k | 23 / 234k | 24 / 262k |
| axle: rock | 2 / 264 | 22 / 2k | 20 / 2k | 15 / 1k | 16 / 864 | 35 / 3k | 36 / 3k | 31 / 3k |
| axle: train | 5 / 492 | 5 / 492 | 5 / 492 | 5 / 492 | - | 5 / 492 | 5 / 492 | 5 / 492 |
| axle: wheel | 1 / 168 | 2 / 780 | 1 / 168 | 1 / 168 | 2 / 804 | 4 / 1k | 4 / 1k | 4 / 1k |
| axle: carousel | - | - | - | - | 1 / 180 | 2 / 288 | 2 / 288 | 2 / 288 |
| far train | 1 / 624 | - | - | 1 / 624 | - | 1 / 624 | - | 1 / 624 |
| particles (birds, leaves, embers, spray, tumbleweeds) | 1 / 2k | 1 / 1k | 1 / 2k | 1 / 2k | 1 / 2k | 1 / 2k | 1 / 1k | 1 / 2k |
| smoke | 1 / 168 | 1 / 168 | 1 / 168 | 1 / 168 | 1 / 168 | 1 / 168 | 1 / 168 | 1 / 168 |
| lamp halos | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 |
| clouds | 1 / 2k | 1 / 2k | 1 / 2k | 1 / 2k | 1 / 2k | 1 / 2k | 1 / 2k | 1 / 2k |
| sky dome | 1 / 720 | 1 / 720 | 1 / 720 | 1 / 720 | 1 / 720 | 1 / 720 | 1 / 720 | 1 / 720 |
| base shields | - | 2 / 24 | 2 / 24 | - | - | 2 / 24 | 4 / 48 | 2 / 24 |
| paint (one mesh, nothing drawn until paint lands) | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 |
| **all** | **49 / 354k** | **83 / 401k** | **75 / 385k** | **64 / 371k** | **66 / 374k** | **110 / 460k** | **112 / 454k** | **106 / 482k** |

**Gold Rush Gulch, night: draw calls / triangles by what they are for**

| Source | trestle north | bell tower | main street | gulch floor | in the saloon | most triangles | most draw calls | fly-over |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| static field | 11 / 159k | 13 / 164k | 13 / 158k | 12 / 175k | 13 / 183k | 12 / 99k | 8 / 74k | 11 / 99k |
| ground (textured plateaus) | 5 / 1k | 5 / 1k | 4 / 1k | 5 / 1k | 6 / 1k | 5 / 916 | 3 / 654 | 5 / 916 |
| water in the map | 1 / 7k | 1 / 7k | 1 / 7k | 1 / 7k | 1 / 7k | 1 / 7k | 1 / 7k | 1 / 7k |
| vista | - | - | - | 1 / 2k | 1 / 2k | 6 / 23k | 5 / 19k | 5 / 15k |
| axle: rock | 2 / 264 | 22 / 2k | 20 / 2k | 15 / 1k | 16 / 864 | 35 / 3k | 36 / 3k | 31 / 3k |
| axle: train | 5 / 492 | 5 / 492 | 5 / 492 | 5 / 492 | - | 5 / 492 | 5 / 492 | 5 / 492 |
| axle: wheel | 1 / 168 | 2 / 780 | 1 / 168 | 1 / 168 | 2 / 804 | 4 / 1k | 4 / 1k | 4 / 1k |
| axle: carousel | - | - | - | - | 1 / 180 | 2 / 288 | 2 / 288 | 2 / 288 |
| far train | 1 / 624 | - | - | 1 / 624 | - | 1 / 624 | - | 1 / 624 |
| particles (birds, leaves, embers, spray, tumbleweeds) | 1 / 2k | 1 / 768 | 1 / 972 | 1 / 972 | 1 / 2k | 1 / 960 | 1 / 768 | 1 / 1k |
| smoke | 1 / 168 | 1 / 168 | 1 / 168 | 1 / 168 | 1 / 168 | 1 / 168 | 1 / 168 | 1 / 168 |
| lamp halos | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 |
| meteors | 2 / 6 | 2 / 6 | 2 / 6 | 2 / 6 | 2 / 6 | 2 / 6 | 2 / 6 | 2 / 6 |
| stars | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 |
| clouds | 7 / 84 | 8 / 96 | 8 / 96 | 8 / 96 | 8 / 96 | 8 / 96 | 10 / 120 | 7 / 84 |
| sky dome | 1 / 720 | 1 / 720 | 1 / 720 | 1 / 720 | 1 / 720 | 1 / 720 | 1 / 720 | 1 / 720 |
| base shields | - | 2 / 24 | 2 / 24 | - | - | 2 / 24 | 4 / 48 | 2 / 24 |
| paint (one mesh, nothing drawn until paint lands) | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 |
| **all** | **41 / 171k** | **66 / 177k** | **62 / 171k** | **57 / 189k** | **56 / 197k** | **89 / 137k** | **86 / 107k** | **82 / 130k** |

Counts match `renderer.info` exactly. Transparent two-sided meshes (base shields, meteors) draw twice.

### The animated axles (frozen copy, 47; the commit adds a hoist bucket and makes the waterfall curtain one, 49)

| Kind | Meshes | Triangles | Radius, m |
| --- | ---: | ---: | --- |
| rock | 36 | 3,096 | 0.31-1.95 |
| train | 5 | 492 | 1.03-2.36 |
| wheel | 4 | 1,368 | 1.28-3.15 |
| carousel | 2 | 288 | 0.78-2.35 |
| far train (vista) | 1 | 624 | 36.75 |

- 5,244 triangles in 47 draw calls: about 110 triangles a call. Adventure Island: 31 axles, 11k triangles. Every other map: 2 or fewer.
- Groups that could be one mesh each: the piano, 6 groups at one pivot (-14.6, 0.8, -8.8), 132 triangles; hens, 12 groups in 4 flocks of 3, 96 triangles each; 5 stamps in a row at z=59.3, 36 triangles each; 4 `train` groups stacked at (14, -57.7).
- How many are drawn against how many are near:

| View | Axle draw calls | Axles within 30 m | Within 60 m |
| --- | ---: | ---: | ---: |
| trestle north | 8 | 9 | 21 |
| bell tower | 29 | 7 | 22 |
| main street | 26 | 9 | 21 |
| gulch floor | 21 | 10 | 24 |
| in the saloon | 19 | 10 | 21 |
| most triangles | 46 | 0 | 4 |
| most draw calls | 47 | 0 | 1 |
| fly-over | 42 | 0 | 4 |

In the two worst first-person views, 46 and 47 axles are drawn and none is within 30 m: a hen of radius 0.39 m at 150 m is under a pixel.

### What each source costs (Gold Rush Gulch, Medium; 20 batches at 1x, 12 at 6x, variants interleaved)

**bell tower, day** (Medium)

| Drawn | Calls | Triangles | ms a frame | page's share | at 6x: ms a frame | at 6x: page's share |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| everything | 84 | 401k | 0.86 | 0.11 | 1.60 | 0.72 |
| no animated axles | 55 | 398k | 0.82 (-0.05) | 0.08 (-0.03) | 1.38 (-0.22) | 0.53 (-0.20) |
| no animated axles, nor their poses | 55 | 398k | 0.81 (-0.06) | 0.08 (-0.04) | 1.28 (-0.32) | 0.49 (-0.23) |
| no far train | 83 | 401k | 0.86 (-0.01) | 0.11 (-0.00) | 1.58 (-0.03) | 0.72 (-0.00) |
| no particles | 82 | 400k | 0.84 (-0.03) | 0.10 (-0.01) | 1.49 (-0.11) | 0.63 (-0.09) |
| no lamp halos | 83 | 402k | 0.86 (-0.01) | 0.11 (-0.00) | 1.58 (-0.02) | 0.71 (-0.01) |
| no vista | 67 | 218k | 0.65 (-0.21) | 0.10 (-0.02) | 1.32 (-0.29) | 0.62 (-0.10) |
| static field and vista only | 51 | 396k | 0.78 (-0.08) | 0.06 (-0.05) | 1.29 (-0.31) | 0.42 (-0.31) |

**main street, day** (Medium)

| Drawn | Calls | Triangles | ms a frame | page's share | at 6x: ms a frame | at 6x: page's share |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| everything | 75 | 385k | 0.77 | 0.11 | 1.49 | 0.69 |
| no animated axles | 49 | 383k | 0.73 (-0.04) | 0.08 (-0.03) | 1.29 (-0.20) | 0.50 (-0.19) |
| no animated axles, nor their poses | 49 | 383k | 0.73 (-0.04) | 0.07 (-0.03) | 1.28 (-0.21) | 0.50 (-0.18) |
| no far train | 75 | 385k | 0.77 (-0.00) | 0.10 (-0.00) | 1.51 (+0.02) | 0.70 (+0.02) |
| no particles | 73 | 383k | 0.75 (-0.02) | 0.09 (-0.02) | 1.43 (-0.06) | 0.63 (-0.06) |
| no lamp halos | 75 | 386k | 0.77 (+0.00) | 0.11 (+0.00) | 1.50 (+0.01) | 0.67 (-0.01) |
| no vista | 62 | 205k | 0.59 (-0.19) | 0.09 (-0.01) | 1.28 (-0.21) | 0.60 (-0.09) |
| static field and vista only | 46 | 381k | 0.71 (-0.06) | 0.06 (-0.04) | 1.35 (-0.14) | 0.39 (-0.30) |

**most draw calls, day** (Medium)

| Drawn | Calls | Triangles | ms a frame | page's share | at 6x: ms a frame | at 6x: page's share |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| everything | 112 | 454k | 0.84 | 0.14 | 1.87 | 0.92 |
| no animated axles | 65 | 449k | 0.77 (-0.07) | 0.09 (-0.05) | 1.50 (-0.37) | 0.63 (-0.30) |
| no animated axles, nor their poses | 65 | 449k | 0.77 (-0.07) | 0.09 (-0.05) | 1.44 (-0.42) | 0.59 (-0.34) |
| no far train | 112 | 454k | 0.85 (+0.00) | 0.14 (+0.00) | 1.81 (-0.05) | 0.91 (-0.01) |
| no particles | 110 | 453k | 0.83 (-0.02) | 0.13 (-0.01) | 1.76 (-0.11) | 0.85 (-0.07) |
| no lamp halos | 111 | 454k | 0.84 (-0.00) | 0.14 (+0.00) | 1.81 (-0.05) | 0.90 (-0.02) |
| no vista | 89 | 220k | 0.61 (-0.24) | 0.13 (-0.02) | 1.44 (-0.43) | 0.80 (-0.12) |
| static field and vista only | 62 | 448k | 0.75 (-0.10) | 0.08 (-0.06) | 1.45 (-0.42) | 0.50 (-0.42) |

**fly-over, day** (Medium)

| Drawn | Calls | Triangles | ms a frame | page's share | at 6x: ms a frame | at 6x: page's share |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| everything | 105 | 481k | 1.05 | 0.13 | 1.95 | 0.84 |
| no animated axles | 63 | 476k | 0.99 (-0.07) | 0.09 (-0.04) | 1.57 (-0.38) | 0.56 (-0.28) |
| no animated axles, nor their poses | 63 | 476k | 0.98 (-0.07) | 0.08 (-0.05) | 1.52 (-0.43) | 0.54 (-0.30) |
| no far train | 105 | 481k | 1.06 (+0.01) | 0.13 (+0.00) | 1.80 (-0.14) | 0.84 (+0.00) |
| no particles | 103 | 479k | 1.03 (-0.02) | 0.12 (-0.01) | 1.72 (-0.23) | 0.75 (-0.10) |
| no lamp halos | 104 | 481k | 1.05 (-0.01) | 0.13 (-0.00) | 1.83 (-0.12) | 0.83 (-0.01) |
| no vista | 81 | 220k | 0.75 (-0.30) | 0.11 (-0.02) | 1.44 (-0.51) | 0.72 (-0.12) |
| static field and vista only | 60 | 475k | 0.96 (-0.10) | 0.07 (-0.06) | 1.46 (-0.48) | 0.44 (-0.40) |

**bell tower, night** (Medium)

| Drawn | Calls | Triangles | ms a frame | page's share | at 6x: ms a frame | at 6x: page's share |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| everything | 67 | 177k | 0.93 | 0.12 | 1.61 | 0.78 |
| no animated axles | 38 | 175k | 0.87 (-0.07) | 0.09 (-0.04) | 1.31 (-0.29) | 0.55 (-0.23) |
| no animated axles, nor their poses | 38 | 175k | 0.86 (-0.07) | 0.08 (-0.04) | 1.34 (-0.26) | 0.52 (-0.26) |
| no far train | 66 | 178k | 0.92 (-0.01) | 0.12 (-0.00) | 1.66 (+0.05) | 0.74 (-0.04) |
| no particles | 65 | 177k | 0.90 (-0.03) | 0.11 (-0.01) | 1.62 (+0.01) | 0.70 (-0.08) |
| no lamp halos | 66 | 178k | 0.92 (-0.02) | 0.12 (-0.00) | 1.66 (+0.06) | 0.75 (-0.03) |
| no vista | 66 | 177k | 0.92 (-0.01) | 0.12 (-0.00) | 1.60 (-0.01) | 0.75 (-0.03) |
| static field and vista only | 32 | 173k | 0.82 (-0.11) | 0.06 (-0.06) | 1.18 (-0.42) | 0.37 (-0.41) |
| no meteors | 64 | 177k | 0.91 (-0.02) | 0.11 (-0.01) | 1.58 (-0.03) | 0.70 (-0.08) |

**main street, night** (Medium)

| Drawn | Calls | Triangles | ms a frame | page's share | at 6x: ms a frame | at 6x: page's share |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| everything | 62 | 171k | 0.84 | 0.12 | 1.58 | 0.72 |
| no animated axles | 36 | 168k | 0.79 (-0.06) | 0.09 (-0.03) | 1.38 (-0.20) | 0.54 (-0.19) |
| no animated axles, nor their poses | 36 | 168k | 0.78 (-0.06) | 0.08 (-0.04) | 1.23 (-0.34) | 0.50 (-0.22) |
| no far train | 62 | 171k | 0.84 (-0.00) | 0.12 (+0.00) | 1.55 (-0.03) | 0.74 (+0.01) |
| no particles | 61 | 170k | 0.82 (-0.02) | 0.11 (-0.01) | 1.49 (-0.08) | 0.68 (-0.05) |
| no lamp halos | 62 | 171k | 0.84 (-0.01) | 0.12 (+0.00) | 1.61 (+0.03) | 0.73 (+0.01) |
| no vista | 62 | 171k | 0.84 (-0.00) | 0.12 (+0.00) | 1.67 (+0.09) | 0.75 (+0.03) |
| static field and vista only | 31 | 167k | 0.75 (-0.10) | 0.06 (-0.06) | 1.19 (-0.38) | 0.37 (-0.35) |
| no meteors | 61 | 171k | 0.83 (-0.01) | 0.11 (-0.01) | 1.59 (+0.01) | 0.66 (-0.06) |

**most draw calls, night** (Medium)

| Drawn | Calls | Triangles | ms a frame | page's share | at 6x: ms a frame | at 6x: page's share |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| everything | 86 | 107k | 0.63 | 0.15 | 1.58 | 0.95 |
| no animated axles | 39 | 102k | 0.53 (-0.10) | 0.10 (-0.05) | 1.30 (-0.27) | 0.59 (-0.37) |
| no animated axles, nor their poses | 39 | 102k | 0.53 (-0.10) | 0.09 (-0.06) | 1.20 (-0.38) | 0.57 (-0.38) |
| no far train | 86 | 107k | 0.63 (-0.00) | 0.15 (-0.00) | 1.69 (+0.11) | 0.96 (+0.01) |
| no particles | 84 | 106k | 0.61 (-0.02) | 0.14 (-0.01) | 1.53 (-0.05) | 0.92 (-0.04) |
| no lamp halos | 86 | 108k | 0.62 (-0.01) | 0.15 (-0.00) | 1.61 (+0.03) | 0.93 (-0.02) |
| no vista | 81 | 88k | 0.58 (-0.05) | 0.14 (-0.01) | 1.62 (+0.05) | 0.90 (-0.05) |
| static field and vista only | 34 | 101k | 0.50 (-0.13) | 0.07 (-0.08) | 1.03 (-0.54) | 0.45 (-0.50) |
| no meteors | 84 | 107k | 0.62 (-0.01) | 0.14 (-0.01) | 1.64 (+0.06) | 0.88 (-0.08) |

**fly-over, night** (Medium)

| Drawn | Calls | Triangles | ms a frame | page's share | at 6x: ms a frame | at 6x: page's share |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| everything | 81 | 129k | 0.81 | 0.14 | 1.84 | 0.86 |
| no animated axles | 39 | 124k | 0.72 (-0.09) | 0.09 (-0.05) | 1.43 (-0.41) | 0.55 (-0.31) |
| no animated axles, nor their poses | 39 | 124k | 0.71 (-0.11) | 0.08 (-0.05) | 1.47 (-0.37) | 0.52 (-0.34) |
| no far train | 81 | 129k | 0.82 (+0.00) | 0.14 (+0.00) | 1.78 (-0.06) | 0.86 (+0.00) |
| no particles | 80 | 128k | 0.80 (-0.01) | 0.13 (-0.01) | 1.69 (-0.15) | 0.79 (-0.07) |
| no lamp halos | 81 | 129k | 0.80 (-0.01) | 0.14 (+0.00) | 1.77 (-0.07) | 0.87 (+0.01) |
| no vista | 77 | 114k | 0.77 (-0.04) | 0.13 (-0.01) | 1.79 (-0.05) | 0.84 (-0.02) |
| static field and vista only | 34 | 123k | 0.68 (-0.13) | 0.06 (-0.07) | 1.27 (-0.57) | 0.40 (-0.46) |
| no meteors | 80 | 129k | 0.80 (-0.01) | 0.13 (-0.01) | 1.74 (-0.10) | 0.83 (-0.03) |

- Animated axles: 26-47 calls, 0.04-0.10 ms at 1x (5-16% of the frame), 0.20-0.42 ms at 6x, and about a third of the page's share of a frame at 6x (0.69-0.95 ms down to 0.50-0.63).
- Vista: 180k-260k triangles, 0.19-0.30 ms at 1x by day, about a quarter of the frame on this card. By night it is already fog-culled.
- Far train, lamp halos, meteors, particles: 0.03 ms or less each, inside the noise.

### Totals and the per-frame work of the new features, timed alone

`micro` runs each piece of per-frame work 3,000 times by itself: microseconds a frame.

| Map | Meshes (static patches + other) | Triangles in all | Vertices | Geometry bytes on the card | Shadow map | Programmes | Movers | micro: poses us/frame | particles us/frame (boxes) | ambience us/frame |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| old-town day | 20 + 38 | 169k | 302k | 10.0 MB | 2048 | 17 | 8 | 0.7 | 7.1 (48+42) | 0.03 |
| old-town night | 20 + 58 | 168k | 299k | 9.9 MB | 2048 | 22 | 7 | 0.5 | 3.8 (1+42) | 0.01 |
| fort-paintball day | 22 + 33 | 445k | 794k | 26.0 MB | 2048 | 17 | 3 | 0.2 | 3.6 (49+0) | 0.02 |
| fort-paintball night | 22 + 52 | 444k | 791k | 26.0 MB | 2048 | 21 | 1 | 0.1 | 0.5 (2+0) | 0.01 |
| mill-creek day | 20 + 37 | 307k | 547k | 17.8 MB | 2048 | 17 | 7 | 0.4 | 4.3 (61+0) | 0.02 |
| mill-creek night | 20 + 57 | 306k | 544k | 17.7 MB | 2048 | 21 | 6 | 0.2 | 1.2 (13+0) | 0.00 |
| castle-creek day | 52 + 36 | 701k | 1168k | 39.7 MB | 4096 | 18 | 4 | 0.4 | 7.6 (84+0) | 0.02 |
| castle-creek night | 52 + 55 | 700k | 1166k | 39.7 MB | 4096 | 22 | 2 | 0.2 | 4.2 (34+0) | 0.01 |
| lakeside-camp day | 52 + 36 | 533k | 868k | 29.7 MB | 4096 | 17 | 4 | 0.4 | 6.0 (66+0) | 0.02 |
| lakeside-camp night | 52 + 55 | 533k | 866k | 29.6 MB | 4096 | 22 | 2 | 0.2 | 2.9 (15+0) | 0.01 |
| alpine-pass day | 52 + 36 | 754k | 1345k | 44.2 MB | 4096 | 17 | 6 | 0.4 | 5.6 (56+0) | 0.02 |
| alpine-pass night | 52 + 55 | 753k | 1341k | 44.1 MB | 4096 | 19 | 4 | 0.1 | 2.5 (5+0) | 0.01 |
| harbour-town day | 52 + 40 | 339k | 505k | 18.2 MB | 4096 | 17 | 8 | 0.7 | 3.9 (49+0) | 0.02 |
| harbour-town night | 52 + 60 | 339k | 505k | 18.3 MB | 4096 | 22 | 7 | 0.4 | 0.8 (1+0) | 0.01 |
| pirate-cove day | 24 + 33 | 245k | 387k | 14.1 MB | 2048 | 18 | 7 | 0.6 | 3.2 (48+0) | 0.02 |
| pirate-cove night | 24 + 52 | 244k | 385k | 14.1 MB | 2048 | 22 | 5 | 0.3 | 0.0 (0+0) | 0.01 |
| adventure-island day | 40 + 71 | 327k | 580k | 20.3 MB | 4096 | 18 | 41 | 4.1 | 3.4 (48+0) | 0.02 |
| adventure-island night | 40 + 98 | 326k | 579k | 20.3 MB | 4096 | 27 | 43 | 11.5 | 0.4 (0+0) | 0.01 |
| gold-rush-gulch day | 32 + 78 | 481k | 818k | 27.3 MB | 2048 | 17 | 49 | 3.5 | 11.1 (112+14) | 0.07 |
| gold-rush-gulch night | 32 + 99 | 481k | 817k | 27.3 MB | 2048 | 25 | 49 | 3.6 | 8.3 (64+14) | 0.06 |

## 3. Load and build

### Node: `buildLevel` and the navigation guide

Seven fresh processes a map, maps interleaved, medians (least-most in brackets; the most is 2-3x the median, which is other agents' load).

| Map | Parse JSON ms | buildLevel cold ms (least-most) | buildLevel warm ms | World heap MB | Peak RSS after build MB | Navigation guide ms (least-most) | Guide heap MB | Nav nodes | Nav edges | Peak RSS after guide MB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| old-town | 0.27 | 42.4 (42-120) | 29.2 | 2.7 | 104 | 151 (141-289) | 12.3 | 64417 | 516335 | 244 |
| fort-paintball | 0.31 | 62.4 (61-183) | 44.8 | 5.1 | 106 | 350 (336-1032) | 24.4 | 125229 | 1035705 | 329 |
| mill-creek | 0.25 | 51.6 (49-165) | 37.8 | 2.6 | 103 | 156 (150-463) | 11.8 | 63678 | 515209 | 252 |
| castle-creek | 0.52 | 126.9 (124-203) | 109.6 | 8.2 | 117 | 932 (919-1755) | 75.4 | 415215 | 3410100 | 633 |
| lakeside-camp | 0.29 | 50.9 (50-154) | 35.6 | 5.7 | 109 | 575 (563-1353) | 61.7 | 324175 | 2658336 | 480 |
| alpine-pass | 1.66 | 80.7 (80-186) | 68.4 | 9.8 | 118 | 885 (872-1596) | 77.4 | 427005 | 3493762 | 640 |
| harbour-town | 0.26 | 44.9 (41-141) | 28.4 | 6.2 | 112 | 528 (514-1020) | 60.9 | 323562 | 2610458 | 496 |
| pirate-cove | 0.21 | 65.8 (64-168) | 44.8 | 4.0 | 105 | 209 (199-495) | 18.1 | 94899 | 773069 | 297 |
| adventure-island | 0.19 | 31.8 (30-90) | 14.5 | 8.5 | 119 | 371 (347-622) | 34.4 | 179576 | 1464111 | 426 |
| gold-rush-gulch | 0.93 | 34.6 (32-81) | 15.8 | 7.9 | 117 | 265 (261-494) | 24.0 | 124271 | 1015065 | 335 |

Building a match around the world takes about 6 ms on every map.

### Browser: from choosing the map to the first frame

A fresh page each time, five by day and three by night, maps interleaved; the level is served locally so the download itself is not in it. Repeatable to about 2%.

**Day** (median of 5 fresh pages; ms)

| Map | Fetch and parse | Build world | Bake (least to most) | Renderer | setWorld | First frame | All | Second frame | JS heap after | Array buffers after | Baked data kept | Geometry on the card | Ground textures | Shadow map |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| old-town | 2 | 41 | 852 (739-856) | 9 | 161 | 69 | **1139** | 3.2 | 7.5 MB | 41.5 MB | 12.0 MB | 10.0 MB | 0.2 MB | 16.8 MB |
| fort-paintball | 3 | 63 | 1779 (1556-1795) | 12 | 441 | 68 | **2374** | 3.7 | 8.3 MB | 76.9 MB | 30.8 MB | 26.0 MB | 0.3 MB | 16.8 MB |
| mill-creek | 3 | 49 | 945 (933-955) | 11 | 284 | 70 | **1363** | 3.4 | 7.5 MB | 58.2 MB | 20.9 MB | 17.8 MB | 0.2 MB | 16.8 MB |
| castle-creek | 3 | 125 | 3183 (3172-3212) | 14 | 667 | 78 | **4070** | 5.8 | 9.9 MB | 110.4 MB | 49.1 MB | 39.7 MB | 1.1 MB | 67.1 MB |
| lakeside-camp | 3 | 47 | 1499 (1488-1514) | 12 | 467 | 72 | **2097** | 4.8 | 8.7 MB | 83.9 MB | 33.3 MB | 29.7 MB | 0.9 MB | 67.1 MB |
| alpine-pass | 8 | 75 | 3200 (3178-3224) | 14 | 732 | 74 | **4109** | 4.9 | 10.0 MB | 121.7 MB | 55.5 MB | 44.2 MB | 1.2 MB | 67.1 MB |
| harbour-town | 3 | 40 | 1576 (1571-1588) | 12 | 299 | 74 | **2007** | 4.3 | 9.0 MB | 59.2 MB | 19.9 MB | 18.2 MB | 0.9 MB | 67.1 MB |
| pirate-cove | 3 | 66 | 1213 (1202-1225) | 12 | 225 | 70 | **1587** | 3.7 | 8.3 MB | 48.0 MB | 14.1 MB | 14.1 MB | 0.3 MB | 16.8 MB |
| adventure-island | 2 | 26 | 1373 (1370-1378) | 12 | 342 | 75 | **1832** | 4.5 | 11.0 MB | 65.0 MB | 24.0 MB | 20.3 MB | 0.5 MB | 67.1 MB |
| gold-rush-gulch | 5 | 30 | 1837 (1810-1843) | 12 | 491 | 74 | **2447** | 4.5 | 10.6 MB | 81.9 MB | 34.1 MB | 27.3 MB | 0.3 MB | 16.8 MB |

**Night** (median of 3 fresh pages; ms)

| Map | Fetch and parse | Build world | Bake (least to most) | Renderer | setWorld | First frame | All | Second frame | JS heap after | Array buffers after | Baked data kept | Geometry on the card | Ground textures | Shadow map |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| old-town | 3 | 41 | 924 (919-928) | 11 | 163 | 89 | **1226** | 3.7 | 7.6 MB | 41.5 MB | 12.0 MB | 9.9 MB | 0.2 MB | 16.8 MB |
| fort-paintball | 2 | 63 | 2016 (2012-2032) | 12 | 445 | 81 | **2623** | 3.6 | 8.3 MB | 76.9 MB | 30.9 MB | 26.0 MB | 0.3 MB | 16.8 MB |
| mill-creek | 3 | 50 | 994 (994-994) | 11 | 286 | 83 | **1426** | 3.7 | 7.6 MB | 58.2 MB | 20.9 MB | 17.7 MB | 0.2 MB | 16.8 MB |
| castle-creek | 3 | 125 | 3299 (3277-3306) | 14 | 675 | 90 | **4209** | 3.4 | 10.0 MB | 110.5 MB | 49.2 MB | 39.7 MB | 1.1 MB | 67.1 MB |
| lakeside-camp | 3 | 47 | 1572 (1546-1577) | 12 | 473 | 84 | **2191** | 3.8 | 8.7 MB | 84.0 MB | 33.4 MB | 29.6 MB | 0.9 MB | 67.1 MB |
| alpine-pass | 9 | 75 | 3262 (3257-3268) | 14 | 738 | 85 | **4187** | 3.3 | 10.0 MB | 121.7 MB | 55.6 MB | 44.1 MB | 1.2 MB | 67.1 MB |
| harbour-town | 3 | 42 | 1665 (1653-1667) | 12 | 301 | 87 | **2110** | 3.7 | 9.1 MB | 59.4 MB | 20.1 MB | 18.3 MB | 0.9 MB | 67.1 MB |
| pirate-cove | 3 | 66 | 1269 (1262-1271) | 11 | 229 | 85 | **1661** | 4.1 | 8.3 MB | 48.0 MB | 14.1 MB | 14.1 MB | 0.3 MB | 16.8 MB |
| adventure-island | 3 | 26 | 1492 (1490-1496) | 11 | 344 | 100 | **1980** | 5.7 | 11.2 MB | 65.1 MB | 24.2 MB | 20.3 MB | 0.5 MB | 67.1 MB |
| gold-rush-gulch | 4 | 30 | 1985 (1974-1989) | 12 | 497 | 93 | **2618** | 4.3 | 10.8 MB | 82.0 MB | 34.2 MB | 27.3 MB | 0.3 MB | 16.8 MB |

- The bake (ambient occlusion, lamp and bounce light into the merged mesh) is 75% of the load on every map. Gold Rush Gulch's is 1.84 s: more than Pirate Cove (1.21 s) and Adventure Island (1.37 s), less than Castle Creek and Alpine Pass (3.2 s).
- Later, on a quieter machine, the same load took 2.07 s (frozen copy) and 2.14 s (`460663c`).
- In a real match (production build, real server, real page), from Start to the menu: Gold Rush Gulch 2.36-2.60 s, Pirate Cove 1.68-2.0, Adventure Island 1.83-2.14, Castle Creek 4.1-4.8.

## 4. Per-frame CPU

Rig, heaviest view, 8 s at 60 frames a second, DevTools profiler: script time a frame is 0.343 ms by day and 0.389 by night on Gold Rush Gulch, 0.231 and 0.173 on Pirate Cove. The top self times are all three.js's cost per draw call (`renderBufferDirect` 0.039 ms, `projectObject` 0.018, `bindVertexArray` 0.017, `setProgram` 0.012). The new features: `Outdoors.draw` 0.008 ms, the axle pose closure 0.007, `rig.box` 0.006. Garbage collection 0.001 ms a frame.

Real match, 16 robots, walking forward and firing, two runs of 8 s each, script ms a frame:

| Map | Day | Night |
| --- | --- | --- |
| Gold Rush Gulch | 0.57-0.77 | 0.61-0.65 |
| Pirate Cove | 0.54-0.75 | 0.58-0.76 |
| Adventure Island | 0.65-0.82 | 1.00-1.19 |
| Castle Creek | 0.59-1.01 | 0.55-1.04 |

Run-to-run spread is larger than the difference between maps.

Reading the code for per-frame loops and allocation in the new features:

- No loop over all boxes on any frame; those are all in constructors.
- `meteors`: the mesh is never hidden, so it is 2 draw calls and two buffer uploads every night frame, with a closure and two small arrays, even when no meteor is lit.
- Tumbleweeds: a colour array literal for each of 16 boxes of each visible weed, every frame.
- `freight()` returns a new object on every call (pose, ghost opacity, ambience).
- `Ambience.tick` builds an array and a closure every frame; follow-sounds re-mix every 80 ms only while playing.
- All of it together is under 0.02 ms a frame.

## 5. Server tick

Headless matches through `kit/testing/match.ts`: 16 robots, 5 minutes, 3 seeds, maps interleaved. Seed to seed the mean varies up to 2x. The budget is 16.7 ms.

**frozen clock, Splat Battle, day** (16 robots, 5 minute match, 3 seeds)

| Map | ms a tick, mean (each seed) | median tick | 95th | 99th | worst tick | ticks over 3 ms | shots | view ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Gold Rush Gulch | 0.240 (0.287, 0.240, 0.142) | 0.074 | 1.09 | 1.83 | 19.2 | 42 of 18540 | 2478 | 0.013 |
| Pirate Cove | 0.183 (0.183, 0.210, 0.117) | 0.073 | 0.79 | 1.33 | 25.8 | 30 of 18540 | 2799 | 0.009 |
| Adventure Island | 0.178 (0.203, 0.178, 0.088) | 0.054 | 0.50 | 2.89 | 35.4 | 174 of 18540 | 2297 | 0.008 |
| Castle Creek | 0.215 (0.215, 0.265, 0.123) | 0.051 | 0.47 | 4.22 | 25.1 | 273 of 18540 | 1395 | 0.011 |
| Alpine Pass | 0.207 (0.207, 0.315, 0.159) | 0.045 | 0.45 | 4.39 | 18.0 | 304 of 18540 | 1772 | 0.009 |
| Old Town | 0.259 (0.206, 0.259, 0.266) | 0.083 | 0.91 | 1.93 | 35.0 | 56 of 18540 | 3071 | 0.009 |
| Fort Paintball | 0.246 (0.220, 0.246, 0.361) | 0.068 | 1.13 | 2.04 | 39.3 | 84 of 18540 | 1802 | 0.013 |
| Mill Creek | 0.314 (0.314, 0.289, 0.741) | 0.101 | 1.21 | 3.00 | 113.3 | 184 of 18540 | 3080 | 0.011 |
| Lakeside Camp | 0.167 (0.162, 0.167, 1.923) | 0.047 | 0.41 | 3.03 | 285.8 | 185 of 18540 | 2027 | 0.010 |
| Harbour Town | 0.278 (0.278, 0.226, 0.670) | 0.052 | 1.72 | 5.32 | 301.9 | 463 of 18540 | 1984 | 0.009 |

**frozen clock, Splat Battle, night** (16 robots, 5 minute match, 3 seeds)

| Map | ms a tick, mean (each seed) | median tick | 95th | 99th | worst tick | ticks over 3 ms | shots | view ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Gold Rush Gulch | 0.230 (0.230, 0.192, 0.246) | 0.080 | 0.97 | 1.58 | 15.1 | 25 of 18540 | 1977 | 0.010 |
| Pirate Cove | 0.183 (0.183, 0.197, 0.163) | 0.071 | 0.82 | 1.34 | 8.7 | 15 of 18540 | 2560 | 0.008 |
| Adventure Island | 0.154 (0.154, 0.159, 0.131) | 0.052 | 0.36 | 2.39 | 32.5 | 123 of 18540 | 1941 | 0.008 |
| Castle Creek | 0.170 (0.239, 0.170, 0.137) | 0.048 | 0.32 | 2.93 | 19.8 | 177 of 18540 | 1138 | 0.009 |
| Alpine Pass | 0.211 (0.238, 0.211, 0.141) | 0.040 | 0.57 | 4.21 | 18.4 | 311 of 18540 | 1183 | 0.007 |
| Old Town | 0.212 (0.214, 0.212, 0.136) | 0.076 | 0.96 | 1.49 | 13.5 | 6 of 18540 | 2442 | 0.009 |
| Fort Paintball | 0.189 (0.202, 0.189, 0.131) | 0.064 | 0.85 | 1.38 | 11.4 | 15 of 18540 | 1690 | 0.009 |
| Mill Creek | 0.226 (0.226, 0.259, 0.176) | 0.069 | 1.00 | 1.61 | 12.1 | 24 of 18540 | 3098 | 0.008 |
| Lakeside Camp | 0.155 (0.179, 0.155, 0.098) | 0.048 | 0.35 | 2.87 | 24.5 | 167 of 18540 | 1429 | 0.009 |
| Harbour Town | 0.207 (0.207, 0.220, 0.133) | 0.046 | 0.47 | 4.28 | 14.0 | 297 of 18540 | 1510 | 0.008 |

**frozen clock, King of the Hill, day** (16 robots, 5 minute match, 3 seeds)

| Map | ms a tick, mean (each seed) | median tick | 95th | 99th | worst tick | ticks over 3 ms | shots | view ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Gold Rush Gulch | 0.138 (0.144, 0.138, 0.080) | 0.059 | 0.46 | 1.09 | 12.7 | 7 of 18540 | 2665 | 0.010 |

**frozen clock, Capture the Flag, day** (16 robots, 5 minute match, 3 seeds)

| Map | ms a tick, mean (each seed) | median tick | 95th | 99th | worst tick | ticks over 3 ms | shots | view ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Gold Rush Gulch | 0.329 (0.329, 0.358, 0.224) | 0.108 | 1.15 | 1.98 | 26.2 | 69 of 18540 | 1653 | 0.008 |

**frozen clock, King of the Hill, day** (16 robots, 5 minute match, 3 seeds)

| Map | ms a tick, mean (each seed) | median tick | 95th | 99th | worst tick | ticks over 3 ms | shots | view ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Pirate Cove | 0.216 (0.216, 0.448, 0.107) | 0.074 | 0.68 | 1.97 | 123.6 | 117 of 18540 | 3216 | 0.009 |

**frozen clock, Capture the Flag, day** (16 robots, 5 minute match, 3 seeds)

| Map | ms a tick, mean (each seed) | median tick | 95th | 99th | worst tick | ticks over 3 ms | shots | view ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Pirate Cove | 0.455 (0.455, 0.627, 0.210) | 0.124 | 1.32 | 4.79 | 125.7 | 333 of 18788 | 2646 | 0.010 |

**frozen clock, King of the Hill, day** (16 robots, 5 minute match, 3 seeds)

| Map | ms a tick, mean (each seed) | median tick | 95th | 99th | worst tick | ticks over 3 ms | shots | view ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Adventure Island | 0.234 (0.160, 0.234, 1.504) | 0.063 | 0.45 | 3.33 | 216.7 | 196 of 18540 | 2759 | 0.014 |

**frozen clock, Capture the Flag, day** (16 robots, 5 minute match, 3 seeds)

| Map | ms a tick, mean (each seed) | median tick | 95th | 99th | worst tick | ticks over 3 ms | shots | view ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Adventure Island | 0.591 (0.255, 0.591, 0.806) | 0.080 | 1.79 | 12.16 | 366.4 | 689 of 18540 | 2447 | 0.024 |

**frozen clock, King of the Hill, day** (16 robots, 5 minute match, 3 seeds)

| Map | ms a tick, mean (each seed) | median tick | 95th | 99th | worst tick | ticks over 3 ms | shots | view ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Fort Paintball | 0.328 (0.264, 0.497, 0.328) | 0.081 | 1.10 | 4.39 | 45.1 | 265 of 18540 | 2236 | 0.015 |

**frozen clock, Capture the Flag, day** (16 robots, 5 minute match, 3 seeds)

| Map | ms a tick, mean (each seed) | median tick | 95th | 99th | worst tick | ticks over 3 ms | shots | view ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Fort Paintball | 0.400 (0.335, 0.408, 0.400) | 0.115 | 1.32 | 3.73 | 34.0 | 265 of 18540 | 1440 | 0.014 |

**real clock, Splat Battle, day** (16 robots, 5 minute match, 3 seeds)

| Map | ms a tick, mean (each seed) | median tick | 95th | 99th | worst tick | ticks over 3 ms | shots | view ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Gold Rush Gulch | 0.213 (0.260, 0.213, 0.211) | 0.065 | 0.98 | 1.72 | 22.4 | 64 of 18540 | 2491 | 0.012 |
| Pirate Cove | 0.166 (0.197, 0.166, 0.152) | 0.063 | 0.64 | 1.17 | 19.9 | 5 of 18540 | 2691 | 0.009 |
| Adventure Island | 0.150 (0.182, 0.150, 0.095) | 0.051 | 1.06 | 1.32 | 14.7 | 2 of 18540 | 2218 | 0.008 |
| Fort Paintball | 0.132 (0.194, 0.132, 0.129) | 0.044 | 0.49 | 0.90 | 16.9 | 1 of 18540 | 1991 | 0.007 |

**real clock, Splat Battle, night** (16 robots, 5 minute match, 3 seeds)

| Map | ms a tick, mean (each seed) | median tick | 95th | 99th | worst tick | ticks over 3 ms | shots | view ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Gold Rush Gulch | 0.145 (0.228, 0.145, 0.136) | 0.048 | 0.52 | 0.88 | 9.8 | 2 of 18540 | 2097 | 0.007 |
| Pirate Cove | 0.129 (0.201, 0.129, 0.112) | 0.048 | 0.48 | 0.84 | 11.2 | 1 of 18540 | 2519 | 0.006 |
| Adventure Island | 0.097 (0.202, 0.097, 0.085) | 0.038 | 0.35 | 1.11 | 16.7 | 1 of 18540 | 1844 | 0.005 |
| Fort Paintball | 0.118 (0.222, 0.115, 0.118) | 0.040 | 0.45 | 0.68 | 11.2 | 1 of 18540 | 1714 | 0.005 |

Real clock, Splat Battle, mean ms a tick: day Gold Rush Gulch 0.236, Pirate Cove 0.182, Adventure Island 0.166, Fort Paintball 0.163; night 0.187, 0.165, 0.150, 0.169.

Node CPU profile of a whole run:

```

Gold Rush Gulch: 3315 ms sampled (whole process: learning the map, then 18,540 ticks)
     605 ms  18.3%  pop nav.ts
     519 ms  15.6%  pathSteps nav.ts
     239 ms   7.2%  cast world.ts
     153 ms   4.6%  snug nav.ts
     123 ms   3.7%  touch nav.ts
     119 ms   3.6%  h nav.ts
      90 ms   2.7%  overlaps world.ts
      69 ms   2.1%  (garbage collector) 
      68 ms   2.0%  wadeDepth world.ts
      62 ms   1.9%  navSteps nav.ts
      58 ms   1.8%  (anonymous) match.ts
      55 ms   1.6%  straight nav.ts
      48 ms   1.4%  push nav.ts
      42 ms   1.3%  tick robot.ts

Pirate Cove: 2379 ms sampled (whole process: learning the map, then 18,540 ticks)
     304 ms  12.8%  pop nav.ts
     260 ms  10.9%  pathSteps nav.ts
     156 ms   6.6%  cast world.ts
      98 ms   4.1%  snug nav.ts
      80 ms   3.4%  wadeDepth world.ts
      66 ms   2.8%  h nav.ts
      58 ms   2.4%  navSteps nav.ts
      53 ms   2.2%  touch nav.ts
      53 ms   2.2%  (garbage collector) 
      51 ms   2.1%  overlaps world.ts
      49 ms   2.1%  straight nav.ts
      48 ms   2.0%  (anonymous) match.ts
      43 ms   1.8%  (anonymous) islands.ts
      38 ms   1.6%  tick robot.ts

Fort Paintball: 2785 ms sampled (whole process: learning the map, then 18,540 ticks)
     402 ms  14.5%  pop nav.ts
     377 ms  13.5%  pathSteps nav.ts
     199 ms   7.2%  cast world.ts
     119 ms   4.3%  overlaps world.ts
     119 ms   4.3%  snug nav.ts
      95 ms   3.4%  touch nav.ts
      88 ms   3.2%  h nav.ts
      87 ms   3.1%  navSteps nav.ts
      65 ms   2.3%  (garbage collector) 
      52 ms   1.9%  (anonymous) match.ts
      44 ms   1.6%  straight nav.ts
      42 ms   1.5%  push nav.ts
      39 ms   1.4%  wadeDepth world.ts
      38 ms   1.4%  tick robot.ts
```

The tick is robot pathfinding (`pop`, `pathSteps`: a third of the samples), not box collision (`cast` + `overlaps`: 10%). 2,037 solid boxes is mid-range (914-8,284), and the redressed mill added none.

## 6. Download: the map's own files

| File | Gold Rush Gulch | Shipped maps |
| --- | --- | --- |
| Level, raw / gzip / brotli | 239,367 / 23,349 / 18,374 B | 26-93 KB raw, 2.9-9.3 KB brotli; Alpine Pass 543,369 / 32,830 / 25,842 |
| Picture | 138,170 B | 151-264 KB |
| Songs, five MP3s | 5.65 MB (1.19, 1.45, 1.32, 1.59, 0.09) | 3.76 MB (big-top) to 5.14 MB (last-stand) |

The songs are the same bit rate as the others (about 166 kbps) with a longer loop (76.6 s), and are fetched only when the map is played. 1,479 of the level's 2,331 pieces are single `block`s. The new sounds are synthesized: no audio files.

## 7. Download: first load of Paintball, whichever map is played

`npm run build` of each, `BUILT_AT` pinned, sizes from the chunk list as `scripts/bytes/load.ts` counts them.

| | main | frozen copy | `460663c` |
| --- | ---: | ---: | ---: |
| Paintball first load, brotli | 257,561 | 275,911 | 277,065 (+19,504, +7.6%) |
| `arena.js` raw | 205,371 | 258,585 | 262,300 (+56,929) |
| `arena.js` gzip | 78,240 | 98,573 | 100,019 (+21,779) |
| `arena.js` brotli | 68,994 | 86,565 | 87,744 (+18,750) |
| `paintball.js` brotli | 54,109 | 54,879 | 54,849 |
| Lobby, brotli | 141,666 | 141,796 | 141,747 |

Where the rise comes from (frozen copy; each line is a build with that file emptied):

| Source | brotli bytes |
| --- | ---: |
| `pieces/gulch.ts` | 8,026 (about 9,200 at `460663c`) |
| `pieces/frontier.ts` | 6,374 |
| `pieces/air.ts` | 221 |
| the three together | 14,665 (about 15,850 at `460663c`) |
| additions to `sounds.ts` | 983 |
| `ambience.ts` | 588 |
| the rest (scenery, scene, land, park) | about 1,335 |

- This agrees with the code reviewer's 48.8 KB minified, 18.4 KB gzip for the three files.
- The seven older piece files cost 1.0-4.0 KB brotli each, at least 17.4 KB together: the new map's pieces are nearly as much again. The new piece source is 81 KB of 197 KB.
- Four pieces in `frontier.ts` are never placed by the level on their own (Shop sign, Swing doors, Piano, Bar counter), but each is a one-line wrapper around a helper the buildings use, so dropping them saves next to nothing.
- main's committed `docs/bytes.json` was stale against main's code, so main was rebuilt rather than read from it.

## 8. Not measured

- Any real phone, or any phone graphics chip. CPU throttling slows the page's main thread only. On a phone, triangles and fill will weigh more than here and the 239k-triangle vista is the first suspect.
- A night match with flashlights on (their shadow passes).
- Live multiplayer over a network, and download time itself.
- Sustained play and heat; the Auto tier's switching.
- The engine fixes other agents made after `460663c`.

## 9. Gold Rush Gulch at `460663c` against the frozen copy

Three runs of each, alternated, one page open; Medium; median of 18 batches at 1x, 12 at 6x.

| view | time | rate | calls b/h | tris b/h | ms branch | ms head | page share b | page share h |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| trestle north | day | 1x | 49/50 | 354k/355k | 0.70 | 0.74 | 0.10 | 0.10 |
| bell tower | day | 1x | 84/86 | 402k/406k | 0.89 | 0.94 | 0.12 | 0.13 |
| main street | day | 1x | 75/76 | 385k/389k | 0.79 | 0.79 | 0.12 | 0.12 |
| gulch floor | day | 1x | 64/65 | 371k/372k | 0.73 | 0.73 | 0.09 | 0.10 |
| in the saloon | day | 1x | 66/67 | 374k/378k | 0.71 | 0.72 | 0.10 | 0.10 |
| most triangles | day | 1x | 109/111 | 459k/464k | 0.85 | 0.86 | 0.14 | 0.14 |
| most draw calls | day | 1x | 112/114 | 454k/459k | 0.85 | 0.88 | 0.15 | 0.15 |
| fly-over | day | 1x | 105/107 | 481k/486k | 1.06 | 1.08 | 0.13 | 0.14 |
| trestle north | day | 6x | 48/49 | 353k/354k | 1.12 | 1.14 | 0.51 | 0.53 |
| bell tower | day | 6x | 83/85 | 401k/406k | 1.67 | 1.61 | 0.85 | 0.86 |
| main street | day | 6x | 76/77 | 386k/390k | 1.45 | 1.50 | 0.72 | 0.73 |
| gulch floor | day | 6x | 64/65 | 371k/372k | 1.32 | 1.34 | 0.57 | 0.63 |
| in the saloon | day | 6x | 66/67 | 374k/378k | 1.35 | 1.33 | 0.61 | 0.64 |
| most triangles | day | 6x | 109/111 | 459k/464k | 1.77 | 1.80 | 0.90 | 0.93 |
| most draw calls | day | 6x | 112/114 | 454k/459k | 1.76 | 1.81 | 0.93 | 0.96 |
| fly-over | day | 6x | 105/107 | 481k/486k | 1.95 | 1.98 | 0.83 | 0.86 |
| trestle north | night | 1x | 41/42 | 171k/172k | 0.79 | 0.79 | 0.11 | 0.11 |
| bell tower | night | 1x | 67/69 | 178k/182k | 0.94 | 0.96 | 0.13 | 0.13 |
| main street | night | 1x | 62/63 | 170k/175k | 0.86 | 0.87 | 0.13 | 0.13 |
| gulch floor | night | 1x | 57/58 | 189k/190k | 0.88 | 0.89 | 0.11 | 0.12 |
| in the saloon | night | 1x | 56/57 | 197k/201k | 0.90 | 0.92 | 0.11 | 0.12 |
| most triangles | night | 1x | 88/90 | 136k/141k | 0.71 | 0.74 | 0.15 | 0.15 |
| most draw calls | night | 1x | 86/88 | 107k/108k | 0.65 | 0.66 | 0.16 | 0.16 |
| fly-over | night | 1x | 81/83 | 129k/133k | 0.83 | 0.85 | 0.14 | 0.15 |
| trestle north | night | 6x | 40/41 | 170k/171k | 1.38 | 1.39 | 0.63 | 0.68 |
| bell tower | night | 6x | 66/68 | 177k/182k | 1.81 | 1.88 | 0.89 | 0.91 |
| main street | night | 6x | 63/64 | 171k/176k | 1.68 | 1.71 | 0.81 | 0.82 |
| gulch floor | night | 6x | 57/58 | 189k/190k | 1.65 | 1.61 | 0.73 | 0.75 |
| in the saloon | night | 6x | 56/57 | 197k/201k | 1.69 | 1.68 | 0.73 | 0.76 |
| most triangles | night | 6x | 88/90 | 137k/141k | 1.69 | 1.72 | 0.97 | 1.02 |
| most draw calls | night | 6x | 86/88 | 107k/108k | 1.66 | 1.67 | 1.02 | 1.03 |
| fly-over | night | 6x | 81/83 | 129k/133k | 1.95 | 1.81 | 0.94 | 0.94 |

Load, median of three: frozen copy 2,066 ms (bake 1,587, setWorld 376), `460663c` 2,144 ms (bake 1,646, setWorld 392). Geometry on the card 27.3 MB against 27.6 MB.

## 10. Savings, ranked

None is needed before shipping.

| # | What | Expected gain | |
| --- | --- | --- | --- |
| 1 | Cull moving meshes by distance (hide an axle whose radius over distance is under about a pixel, or simply beyond 60-80 m), and put them in the night fog cull | 25-45 draw calls in the worst views by day and night; 0.2-0.4 ms a frame at 6x CPU throttle, a third of the page's share of a frame. Helps Adventure Island equally | nice to have, the best value |
| 2 | Merge moving groups that share a pivot and motion: piano keys 6 to 1, each flock of hens 3 to 1 (or pose them as instances of one mesh), the 5 stamps | 13-17 calls where they are in view (main street, bell tower, saloon); about 0.1 ms at 6x | nice to have |
| 3 | Load `pieces/frontier.ts` and `pieces/gulch.ts` only with a level that uses them | about 15.5 KB brotli (6%) off first load for every other map | nice to have; matters more with each themed map added |
| 4 | Hide the meteor mesh and skip its uploads while none is lit; one pass | 2 draw calls and two uploads every night frame | nice to have, trivial |
| 5 | Thin the vista (mesas, landmarks: 239k of 460k triangles) | about a quarter of the frame on this card by day; only worth doing if a phone shows it | hold until a phone is measured |
| 6 | Shorten the song loop or lower its bit rate | up to about 0.5 MB to match the next largest | optional |
