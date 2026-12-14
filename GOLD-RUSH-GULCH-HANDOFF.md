# Gold Rush Gulch handoff

Written December 14, 2026 for whoever picks this up next. Branch `t3/new-paintball-map`, draft PR https://github.com/lukebouch/games/pull/35.

**Delete this file and `docs/gold-rush-gulch-handoff/` before the PR is merged.** They exist only to carry the work across sessions.

## What the owner asked for

In their words: "I want you to build me a new map for paintball. You have full control and I want you to see this map through completion. I want this map to wow me. Pull out every trick you have in the bag to make this map feel like a cohesive and well thought out map. Not just flashy and fancy features tacked on but really a whole story. I like the maps to feel alive and fresh, and inviting to play on. Players should want to explore and turn over every corner to find delightful things. The map should draw people in and cause them to keep coming back to play more. Don't skimp on the music. Having good music that goes along with the story is just as important as the visuals. I want you to orchestrate sub agents and not write code yourself."

So the lead agent directs and reviews; subagents write the code. The lead may run commands, look at pictures, commit and push.

Decisions the owner has made since:

- All the new engine features stay in, including the meteor shower and every sound.
- They listened to the revised score and like it. **Do not change the music.**
- Loading the new piece files only with levels that use them (see "Open question" below) has been offered as a separate PR; they have not answered.

## State of the branch

The map is built, registered as the tenth map (index 9), playable with `npm run dev`, and has its settings picture. Everything committed is pushed.

At the last commit: `npm run check` and `npm run lint` pass; `node --test games/paintball/*.test.ts` passes 542 of 542. `npm test` passed 1,471 of 1,472 when last run in full: the one failure was `games/crumple-zone/physics.test.ts` ("8 cars and 10 bales step in well under 0.3 ms", 0.93 ms), a timing test in another game that ran while review agents were loading the machine. It has not been rerun on a quiet machine. The browser tests (`npx playwright test e2e/paintball.spec.ts e2e/load.spec.ts --workers=1`) passed 15 of 15 before the last decoration changes and have not been rerun since.

Commits, oldest first:

| Commit | What |
| --- | --- |
| `e992efa`, `74209b0` | The score, "Fistful of Paint": `music/paintball/fistful_of_paint.py` and five MP3s in `games/paintball/songs/`. A minor, 126 bpm, loop 3,360,000 samples |
| `9ade8a3` | Engine: `rock` mechanism, tumbleweeds, the far `train` feature (a ghost train at night), meteor shower, `floor` and `disc`, and voices in the new `games/paintball/ambience.ts` (bell rung by paint, saloon piano, sign creak, wind, coyote, whistle). Three hidden pieces in `pieces/air.ts` |
| `b2cfdac` | Pieces: `pieces/frontier.ts` (shops, saloon, office, chapel, parts) and `pieces/gulch.ts` (trestle, mesa, falls head and mill, rock, props, wildlife) |
| `460663c` | The level `games/paintball/levels/gold-rush-gulch.json`, its registration (`maps/index.ts`, `maps/files.ts`, `rules.ts`, `music.ts`, `manifest.ts`), its picture, and small piece additions (`bunting`, `bunch-grass`, a `bleached` look for `twisted-tree`) |

## The concept in one paragraph

Paydirt: a candy-coloured storybook boomtown in a red-rock gulch at golden hour, left overnight when the bank's gold vanished. A gulch with a turquoise creek runs north to south; Main Street crosses it on a trestle bridge where the hill is. Red's home is a ranch in the west, blue's a prospectors' camp in the east. Everything structural is turned half round about the middle so it is fair, and each landmark's twin is dressed as something else (bank and assay office, saloon and hotel, waterfall and stamp mill, open grave and mine headframe). The story trail runs bank vault, a hand-dug tunnel to the sheriff's cell, the old mine under Boot Hill, out along the creek, through the waterfall to the hoard. The full creative brief is `docs/gold-rush-gulch-handoff/scratch/BRIEF.md` and the technical design, with an engine cheat sheet, the layout, coordinates and a registration checklist, is `scratch/DESIGN.md` beside it. Read both before changing anything.

## The scratch folder, and how the level is made

**The level JSON is generated. Do not edit it by hand.** The generator is `tools/level.ts` with its parts `level-base.ts`, `level-under.ts`, `level-homes.ts`, `level-wilds.ts`, `level-dress.ts`, `lib.ts` and `props.ts`. It was confirmed to reproduce the committed level exactly.

All the tools use absolute paths under `/tmp/gold-rush-gulch/` and to this worktree. That folder may still exist on this machine. If it does not, restore it from the copy in the repo:

```sh
mkdir -p /tmp/gold-rush-gulch && cp -R docs/gold-rush-gulch-handoff/scratch/. /tmp/gold-rush-gulch/
```

If the worktree path has changed, replace `/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64` in the tools with the new one. Then, from the repo root:

```sh
node /tmp/gold-rush-gulch/tools/level.ts                                   # writes games/paintball/levels/gold-rush-gulch.json
node /tmp/gold-rush-gulch/tools/judge.ts games/paintball/levels/gold-rush-gulch.json   # the judge and the fairness numbers
node /tmp/gold-rush-gulch/tools/shoot.ts LEVEL.json plan over street@-30,0,90 --out DIR  # pictures by day and night with the game's renderer
node /tmp/gold-rush-gulch/tools/height.ts LEVEL.json x,z                    # ground height, for y
node /tmp/gold-rush-gulch/tools/ffa.ts LEVEL.json                           # a fresh set of everyone-for-themselves spawns
```

`shoot.ts` takes `NAME@x,z,heading[,pitch[,feet height[,fov]]]` (heading 0 north, 90 east). `shootC.ts` shoots at chosen clock times, for judging motion. The appendix of `DESIGN.md` documents the rest. `tests.sh` and `hook.mjs` ran the repo's tests on a level outside the repo's lists; now the map is registered, the ordinary tests cover it.

Fairness numbers at the last commit: both teams 88.4 m to the hill, 21.0 m to their own stand, 170.7 m to the enemy's; all 108,488 standing places reached.

After any change to how the map looks, run `npm run pictures -- gold-rush-gulch` (about 2 minutes) and commit the picture, as `AGENTS.md` says.

## What is left, in the order I would do it

### 1. Finish the code-review fixes (started, not finished)

Two subagents were stopped part-way. Their uncommitted work is saved as `docs/gold-rush-gulch-handoff/wip-code-review-fixes.patch` and is **not applied**: applied as it stands it breaks four tests in `ambience.test.ts`, because `ambience.ts`'s function signatures changed and the tests were not updated. Use it as a starting point (`git apply`) or redo the work. The findings, from an independent code review:

1. **The bell dies under battery saver** (`ambience.ts`, `arena.ts` near line 613). The retrigger limiter's clock only advances in `tick()`, which arena skips while saving, and a hidden tab has no frames: the first hit rings and no later one does. Battery saver also silences every map voice although no neighbouring sound is gated by it. Both bells share one limiter. Fix: a clock that always advances, the last-rung time kept per bell, and a deliberate choice of what battery saver silences.
2. **Night fairness on the two rocks** (`pieces/gulch.ts`, `falls-head`). The `mill` look hangs 5 lanterns and the `falls` look none, and they are twins: by night one team's high crossing is lit (which shows players to robots at full range) and the other's is dark. Both looks must light the same standing places. The patch has a first attempt and a test in `pieces.test.ts` that twinned looks share solids and lamps.
3. **Cottonwood and sagebrush block sound like walls** (`night.ts`, `LEAVES`). Their canopy colours from `pieces/gulch.ts` are missing from `LEAVES`, which also governs thermal binoculars and voice-call occlusion. Add them, with a test so it cannot recur.
4. **The whistle ignores the train's `turn`** (`ambience.ts`). Latent, since the shipped train is turn 0. Also `levels/README.md` says a train runs "west to east until it is turned" (turns 2 and 3 cannot reverse it) and that the whistle "goes with" the train (it needs an `ambience` piece).
5. **`Ambience.tick` allocates an array and a closure every frame on all ten maps.** Skip it when a map has no voices and no train.
6. **Unverified**: `carousel` and `train` mechanism kinds take ride light at night (`bake.ts` near line 418), so the circling vulture, weather vane and ore cart may glow in the dark; tumbleweeds may be drawn with the fireflies' glow (`scenery.ts` near line 127). The patch's approach is a `lit` flag on the mechanism, set on Adventure Island's rides in `pieces/rides.ts`. Whatever is done, Adventure Island must draw exactly as before.
7. **Missing tests**: the bell with no frames ticking, the train's `turn`, `along` and `across` rocking under quarter turns.
8. **Cleanups**: `frontier.ts` and `gulch.ts` duplicate colours and helpers that belong in `pieces/parts.ts` (`TIMBER`, `DARK`, `BOARD`, `BRASS`, `INK`, `WHITE`, `both`, two lettering helpers, a `hash` beside the one in `land.ts`). `frontier.ts`'s header says solids match in every look, but the office's strongroom is solid for bank and assay and a paint-passing barrier for sheriff and store (paired like with like in the level, so fair today): correct the comment. The vulture's description says its head follows you; it only sways.

### 2. Apply the play-balance fixes (not started)

From about 2,900 robot-only matches (data in `scratch/review-play/`). The map is fair (west won 53.4% of 620 Team Battles, within noise), no spawn sees another, nothing gets stuck. These need doing in the generator, keeping every solid twinned:

1. **Capture the Flag barely scores**: 0.86 captures a match and 36% scoreless, against 1.77 to 3.48 and 3% to 13% on shipped maps, because the stands are 165 m apart. Move the flag stands to (-46, 23) and (46, -23). Tested over 200 matches: 2.36 captures, 3.5% scoreless, red 233 to blue 239. Redress around the new places so each stand is still out in the open.
2. **Main Street is one open firing lane**: 8.7% of hill splats come from over 60 m (2% to 3% on shipped maps). Add `wagon` at (-34, 0) turn 1 and (34, 0) turn 3, and at (-20, -2.6) and (20, 2.6) turn 2. Tested over 240 matches: 1.1%, the hill empty 38% of the time instead of 52%. Check they do not spoil the view down the street under the bunting.
3. **The tunnels lead away from every objective** (robots spend 0.3% of their time there). Add a `tunnel` at (-23, 0), `l` 26, `w` 2, depth 4, and its twin at (23, 0) turn 2: a drift from the dig to the gulch floor under the trestle, which puts the underground on the way to the hill. Modelled, not proven in matches. Dress its mouths, and keep the tunnels test passing (nothing between 0.5 and 1.8 m up near a tunnel's centre line).
4. **The Boot Hill tree trunk is a solid with no twin** (x -43.9 to -42.5, z 40.3 to 41.7, y 2 to 5.3). Give the mine knoll a matching solid at (43.2, -41) dressed as something that belongs to a mine, or make the trunk decoration.
5. **A 1 m ledge runs under the falls rock** (z -58.5, x 0.5 to 24.5) and its twin under the mill: an unplanned crossing. I would keep it and dress it as a deliberate goat path behind the falls.
6. **Known and left alone unless cheap**: parapets, false-front tops and porch roofs can be reached by a jump from any 3 m roof, and the chapel and depot roofs over the tower rail; robots cannot path there. Last One Standing runs long (median 69 s against 31 to 41 s).

After these, rerun `tools/ffa.ts`, the judge, all paintball tests, and a sample of robot matches (`scratch/review-play/harness.ts`) to confirm the numbers moved as the review predicted.

### 3. An art-direction review, then a dressing round (review stopped before reporting)

A fresh agent was looking at the finished map by taking pictures, against the owner's standard and against Adventure Island and Pirate Cove, and was stopped before it wrote anything. Run it again: it must build nothing, take well over a hundred views by day and night (a new player's walk from each base, an explorer in every building, roof, tunnel and corner, and someone following the story trail), and return the fifteen changes that would most raise the map, with coordinates.

Things I already suspect, for it to confirm or refute:

- Roofs are plain brown decks seen from the towers and mesas.
- The edges of the field are still bare sand.
- Shop interiors have one vignette each and a lot of bare floor; the smithy and barn are thinnest.
- The hay wagon is a plain yellow box up close.
- The wheel pit under the mill reads as abstract blocks.
- Footpaths are stair-stepped on diagonals.
- The town clock may sweep a light beam at night, or that may be the scratch tool's missing player's torch.
- By day the waterfall is less luminous than it should be; the falling streaks blink at the wrong height for one frame every few seconds.
- Mesa tops are still sparse.
- A builder thought the shared lettering's N reads as M on signs. It looked fine in the shots I opened. Changing the shared table changes other maps' signs.

Then have a level author act on the review in the generator.

### 4. Optional performance savings (nothing must be fixed)

Measured on an Apple M4 in Chromium; no real phone was measured. Frame time, load, server tick and script time are all inside the range of shipped maps. Draw calls are the highest of any map (114 by day against 99 at most) because each of the 49 moving parts is its own draw. The full report is `scratch/review-perf/REPORT.md`. Ranked savings:

1. Cull moving meshes by distance, and beyond the fog at night: 25 to 45 fewer draws in the worst views. Adventure Island gains too, and must look the same.
2. Hide the meteor mesh when no meteor is lit: 2 draws and two buffer uploads every night frame.
3. Merge moving groups that share a pivot and motion (piano keys, each hen flock, the five stamps). This loses the staggered motion that gives them charm, so I would not.

### 5. Finish

- `npm run pictures -- gold-rush-gulch`, and open the picture.
- `npm run bytes` and commit `docs/bytes.json`. The committed file was already stale before this branch, so its diff will be larger than this map alone.
- `npm run check`, `npm run lint`, `npm test` on a quiet machine, and the browser tests.
- `games/paintball/songs/CREDITS.md`: the composer said no new sample sources were used, but the reviser replaced the harmonica with "the library's real Hohner" and synthesised the whistle. Confirm the credits are still true.
- Delete this file and `docs/gold-rush-gulch-handoff/`.
- Rewrite the PR description for the finished map (it currently says work in progress and lists known problems) and mark it ready.

## Open question for the owner

The three new piece files add about 15.5 KB brotli (7.6%) to Paintball's first load for every map, the same way earlier maps' pieces were added. Loading them only with the levels that use them would remove that, but it is an engine change. I suggested a separate PR and have had no answer.

## Things worth knowing

- **Another thread is building a different map**, "Lantern Express" (a Japanese lantern-railway village, branch `t3/design-new-paintball-map`). This map stays clear of its theme. Whichever lands second takes the next place in the lists; every registration edit here is one appended line.
- **The music cannot be heard by an agent.** It was verified by measurement (loudness matched to Warpath and Salt and Rum within 0.2 LU, peaks, loop seams, tuning) and then the owner listened and approved. Previews for both versions are in `music/paintball/out/` (gitignored). The first version is kept in `/tmp/gold-rush-gulch/music2/v1/` on this machine only.
- **Rendering the music** needs the 3.3 GB sample library and a Python venv, which live in another checkout: `/Users/lukebouch/.t3/worktrees/games/t3-d16b41a3-584cdb120c52dfbd/music/paintball/` (`dl/` and `v/`). `music/paintball/dl` here is a directory of symlinks into it. A composer once overwrote that checkout's tracked `oct.json` by accident and restored it; never write into it.
- **The sun** is at azimuth 232, elevation 25, lower than any other map. At 250 it sits dead ahead for blue looking down Main Street, so 232 was kept. Robot matches showed no side advantage; whether it bothers human aim is unknown.
- **The scratch pictures are not the game**: no players, no screen overlays, and the overview lifts the fog. Judge night by first-person shots.
- **Subagents were cut off by usage limits four times.** Each resumed cleanly with a message telling it to check its files and carry on. If one is stopped mid-edit, check that the tree still type-checks before committing anything.
- **Budgets** the level is close to: about 60 moving axles (49 used), 256 particle boxes shared by leaves, fireflies, spray and tumbleweeds, 64 smoke boxes, 700,000 scenery triangles (262,896 used).
