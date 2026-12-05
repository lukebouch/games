# Paintball levels

One JSON file each, listed in `../maps/index.ts` and `../maps/files.ts`. A level is its size in metres (even numbers), its colours, its `surroundings`, and a list of pieces, one to a line:

```json
{"piece":"cottage","x":-9,"z":-32,"turn":2,"set":{"walls":"#a9d2e8"}}
```

- `surroundings` is what lies beyond the fence: `valley`, `alpine`, `canyon`, `coast` or `city`, or a flat meadow if left out. Each brings its own sky, fence and scenery, only to look at, and fits any size of map. They are in `../surroundings.ts`, and `../land.ts` draws them. A creek that leaves the map runs on into the valley and the peaks.
- `robots` is how many play, robots included, for each Robots setting: `{"few": 2, "normal": 6, "lots": 8}`. Robots fill up to it, no more than the map seats, and give their places to people who join. A level without it gets those numbers.
- `x` is east and `z` south, from the middle of the map. Pieces that dig stand on whole metres.
- `turn` is quarter turns clockwise, as seen from above. A piece's front is to the south until it is turned.
- `y` is how far above the ground under the piece's middle it stands, so when the land under it changes it goes with it. Leave it out for things on the ground (a lamp or a bridge left out hangs at its own height). Below 0 is sunk into the ground: anything underground has one, and so does a block sunk into a slope so no gap shows under its low side. Upstairs is above 0. The ground is as it is when the piece is put down, after the landforms and whatever was dug before it, but before anything dug under it.
- `set` changes any of the piece's fields. The pieces and their fields are in `../pieces/`.
- Landforms (`hill`, `ridge`, `rolling-ground`, `sculpt`, `valley`, `level-ground`) shape the land before anything else. A `sculpt` is ground shaped by hand: its `dabs` are `[x, z, size, height]`, round bumps (or, below 0, hollows) from where it stands. Heights add up, then valleys cut through them, then ground is levelled. The result is in half metre steps that can always be walked up, and comes down to 0 at the fence. A digging piece is dug from the ground under its middle, or `y` below or above it: a tunnel through a hill, from the hill's foot. A tunnel through a hill is roofed wherever there is headroom, and open where it comes out.
- Ground is made first, then what is dug under it, then what joins the two, then the rest, so order matters only among those.
- Tunnels and rooms join wherever they overlap, and take the ground above them as their roof. Nothing can be dug under anything else dug.

`judge.ts` checks a level: that it is written properly, all of it can be walked to and left, neither side is nearer the hill or the flags (`flag-stand`, one a side, out in the open) or sees the other's spawns, and a walker gets all over it. `level.test.ts` judges every level with it.

## Adding a level

Save it as `levels/<name>.json`, list it in `../maps/index.ts` and `../maps/files.ts`, add a line about it to `ABOUT` in `../manifest.ts`, run `node --test games/paintball/level.test.ts`, and run `npm run pictures` to draw its picture for the settings. Run `npm run pictures` again whenever a level changes.
