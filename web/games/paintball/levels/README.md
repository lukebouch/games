# Paintball levels

One JSON file each, listed in `../maps/index.ts` and `../maps/files.ts`. A level is its size in metres (even numbers), its colours, its `surroundings`, and a list of pieces, one to a line:

```json
{"piece":"cottage","x":-9,"z":-32,"turn":2,"set":{"walls":"#a9d2e8"}}
```

- `palette` sets the sky, fog, sun, ambient light and water colours (`deep` and `shallow`). The sun's `azimuth` runs clockwise in degrees from north, and `elevation` is in degrees above the horizon, between 0 and 90. `disc` draws the sun and the moon that many times their usual size. Omitted settings come from `SUNNY` in `../../../engine/kit.ts`.
- `ground` gives two colours that blend across the field and continue past the fence. Roads and paving keep their own colours.
- `soil` colours the sides of the ground where it steps or is dug. `turf`, if set, colours the top 0.6 m of each side under the field's own grass, so low terraces look green rather than striped; soil shows below it, under rock, snow and roads, in anything dug, and in tunnels and rooms.
- `surroundings` describes the scenery beyond the fence. Leave it out for a flat meadow.
- `robots` is how many play, robots included, for each Robots setting: `{"few": 2, "normal": 6, "lots": 8}`. Robots fill up to it, no more than the map seats, and give their places to people who join. A level without it gets those numbers.
- `x` is east and `z` south, from the middle of the map. Pieces that dig stand on whole metres.
- `turn` is quarter turns clockwise, as seen from above. A piece's front is to the south until it is turned.
- `y` is how far above the ground under the piece's middle it stands, so when the land under it changes it goes with it. Leave it out for things on the ground (a lamp or a bridge left out hangs at its own height). Below 0 is sunk into the ground: anything underground has one, and so does a block sunk into a slope so no gap shows under its low side. Upstairs is above 0. The ground is as it is when the piece is put down, after the landforms and whatever was dug before it, but before anything dug under it.
- `set` changes any of the piece's fields. The pieces and their fields are in `../pieces/`.
- Landforms (`hill`, `ridge`, `rolling-ground`, `sculpt`, `valley`, `level-ground`) shape the land before anything else. A `sculpt` is ground shaped by hand: its `dabs` are `[x, z, size, height]`, round bumps (or, below 0, hollows) from where it stands. Heights add up, then valleys cut through them, then ground is levelled. The result is in half metre steps that can always be walked up, and comes down to 0 at the fence. A digging piece is dug from the ground under its middle, or `y` below or above it: a tunnel through a hill, from the hill's foot. A tunnel through a hill is roofed wherever there is headroom, and open where it comes out.
- A `lagoon` fills its rectangle with wading water around a set of islands. Each entry in `islands` is `[x, z, radius, height]` relative to the lagoon. Overlap circles to shape a shoreline. Height 0 gives a flat island with sand at the edges. In Pirate Cove the seabed is 1.3 m below the beach, so the wreck's deck and the gangways at 3.8 m above the bed meet stairs 2.5 m high on the beach.
- Three pieces in `../pieces/air.ts` are seen or heard but never stood on. A `tumbleweed` rolls down a run `l` metres long and 3 wide, west to east, or north to south when turned a quarter either way (a half turn does not send it back): lay it over clear, flat ground. An `ambience` brings a gust of wind, a far train whistle and, at night, a coyote every so often (`wind`, `whistle` and `coyote` turn each off). A `meteor-shower` sends shooting stars at night across the sky on the side of the map it stands on.
- Ground is made first, then what is dug under it, then what joins the two, then the rest, so order matters only among those.
- Tunnels and rooms join wherever they overlap, and take the ground above them as their roof. Nothing can be dug under anything else dug.

`judge.ts` checks a level: that it is written properly, all of it can be walked to and left, neither side is nearer the hill or the flags (`flag-stand`, one a side, out in the open) or sees the other's spawns, and a walker gets all over it. `level.test.ts` judges every level with it.

## Beyond the fence

The playable buildings and props in `pieces` are shared across maps. For scenery, mix the shared features in `../../../engine/surroundings.ts` with models defined in this level. The browser draws them with `../../../engine/land.ts`. Scenery has no collision or navigation.

Start with the `surroundings` object from a similar level. Choose a `base` terrain algorithm (`valley`, `alpine`, `canyon`, `coast` or `city`) and a `seed`. Set the water height, four grass colours, shore and rock colours, the `floor` colour of the ground beyond the fence where that is not green, wild tree type and density (`thick`), fence and optional daylight `mist` from 0 to 1. On a `coast`, set `island` to true to surround the field with sea on every side. Where `water` is at least -1, creeks that cross the fence continue automatically.

Edit `features` in the same coordinates as the playable pieces. A road or river takes a `course` of absolute `[x,z]` points. Other features take an `x` and `z` and can be turned in quarter turns. If you resize a level, move its scenery to clear the new fence.

For islands kilometres out to sea, give an `island` a `far`: how far off the sea is lost in the haze (`clear`, in metres) and the islands `seen`, each a kind from `sight` in `../../../engine/surroundings.ts` with its middle's `x` and `z` and its size. They face the middle of the map, or are turned from that by `turn` radians. `../far/` draws them. Paintball's own maps have none; Splashdown's are in `scripts/splashdown-island/horizon.mjs`.

Windmill sails turn, balloons drift and scenery boats bob. The `cableway` feature in Alpine Pass runs four cars along two cables. Place it by its middle tower and allow 128 metres on each side along the x axis before turning it. A `train` feature with the same `x`, `z`, `l`, `h` and `turn` as a `viaduct` sends a freight train over it about once a minute, there and then back. The far whistle of an `ambience` piece then blows as the train comes out from either end, instead of every so often. At night it is a ghost. The in-game renderer animates these features and the settings pictures show their starting positions: the train half way over.

For a custom landmark, define a model once and place it as many times as needed. This example puts two beacons in the same level's `surroundings` object.

```json
{
  "models": {
    "beacon": {
      "pad": 3,
      "blocks": [[0,-1,0,2,13,2,"#495363"], [0,12,0,3,2,3,"#ffb638",true]]
    }
  },
  "features": [
    {"kind":"landmark","model":"beacon","x":-100,"z":20},
    {"kind":"landmark","model":"beacon","x":100,"z":20,"scale":1.5}
  ]
}
```

Each block is `[x, bottom, z, width, height, depth, colour, glow?]` relative to the model's origin. The optional `pad` levels a circle of that radius under the model. A placement scales and turns the entire model. Its `anchor` defaults to `ground`. Use `water` for boats or `level` for a fixed elevation across uneven terrain, then add an optional `y` offset in metres. See `castle-creek.json` for an aqueduct made from repeated spans, and for tents and wagons placed as models.

## Adding a level

1. Save `levels/<name>.json`. Append it in the same position in `../maps/index.ts`, `../maps/files.ts`, `MAP_NAMES` in `../rules.ts`, and `ABOUT` in `../manifest.ts`. The position is the map ID. Add it to `LARGE` if the field is over 40,000 square metres.
2. Append the song in `../music.ts`. For an original score, see [the music renderer](../../../../music/paintball/README.md). All four layers must loop together, and the ending can start at any point in the loop.
3. Give the field two opening shots in `VISITS` in `../arrival.ts`. Each needs a start and end position, a point to look at and a vertical field of view in degrees. Supply a final look point for a pan. Use `NIGHTS` when the night landmark is different. Frame the settings picture separately in `OWN` in `../../../scripts/paintball-pictures.ts`. Its focus point sets the centre and the distance of sharp focus.
4. Run `node --test games/paintball/level.test.ts games/paintball/land.test.ts games/paintball/arrival.test.ts`. After the last visual change, run `npm run daylight -- <name>` and then `npm run pictures -- <name>`. Check the picture and commit it and the [daylight bake](#ultra-daylight) with the level.

For Attack & Defend, put the map in `DEFENSE_ONLY` in `../rules.ts` and place one `hill-zone`. Set the name of the point, the starting posts and the return paths in `../maps/defense.ts`. Cover each return from the point. A guard already on the way can interrupt a capture, but one splatted at the start of the hold needs longer to return. Test both sides with `node --test games/paintball/defense.test.ts`.

Register the capture scene in `../capture-scene.ts`. Its camera and drawing use the time left in the break between rounds. Leave room for the tally on the right, or below on a phone. Give reduced motion a still pose. If part of the scenery moves during the scene, draw it in its usual pose with `landmark` for play, the opening menu and the settings picture. Keep its collision in the level.

## Life on the field

Keep new trim and little figures decorative so the same surfaces still catch paint and stop players. The passing vehicles and people in `../../../engine/neighbours.ts` follow routes outside the fence. For a moving exhibit, the station railway in `../pieces/station-railway.ts` shows how to keep a `miniature` track separate from rideable cars.

Paint hits carry a point and face normal. `Outdoors.startle` finds the existing box at that face. Mark the catch surface with `emit` set to `citrus` or `blossom` to spill fruit or petals. To add birds, give the perch and the solid faces that should wake its flock the same `roost` number, unique to that landmark. Set the perch's `emit` to `pigeons`, `macaws` or `gulls` and fit the seats in `../../../engine/roost.ts` to the ledge.

The first suitable `windup` or `bell` marker anchors a clockwork surprise. The lighthouse's `sweep` marker belongs at the lens. Check a new reaction from both sides and through a scope. Replaying a saved match should restore its paint without waking the scenery.

## Operation Sandcastle

Attackers wade in from the south on this 112 × 120 m field. The red shovel leads straight to the crown gate. Cross the blue shovel to reach the western arch and the side door. To the east, follow the gold coins under the moat and turn left at the treasure. The passage rises under a footbridge and comes out behind the throne.

Keep the two flank waypoints in `../maps/defense.ts` on the blue shovel and the tunnel floor. The guards start at the castle, then return from behind the outer sandworks. The throne and its umbrella mark the only capture point. The wave in `../screen/sandcastle.ts` runs during the capture recap and leaves the field dry for the next round.

## Blast Off

At sunrise on the salt flats, follow the fuel tankers along the western road, take the exhaust trench or climb the teal gantry to the east. The walk ends at the launch console. Defenders return from the two blockhouses behind the pad on this 96 × 112 m field.

The pad and tower stay put. The rocket, clamps and boarding arm in `../screen/blast-off.ts` move when the console is taken. Keep the rocket lined up with the pad at (0, −26) and check the trench crossings when moving the walk.

## Deep Freeze

The icebreaker Aurora lies broadside across a 100 × 108 m stretch of pack ice. Board at the bow in the west, climb the stern pier in the east or follow the crack in the ice into the hold. Both hatches lead up to the wheel on the open deck, six metres above the ice. The hull screens the returning guards.

The northern lights come out at night. On a capture, look out to sea for the whales in `../screen/deep-freeze.ts`.

## Gumball Grove

The machine at (0, -21) faces south into the square. Its static body and the wafers either side of the point are solid. The handle on its front and the sweets it drops during a capture are in `../screen/gumball.ts`. Keep the mouth and the handle lined up with the panel in `../pieces/gumball.ts`. The sweets bounce back from the inner faces of the wafers, 4.5 m either side.

The west flank follows the biscuit bridge above the stalls. The east flank follows the mint stripes under the shops. Both meet the road in front of the machine. `../gumball.test.ts` walks the direct and flanking routes from each of the eight starting posts and checks the sightlines into the square.

## Soundcheck

The stage faces east across a city park, with the gates to the south. Cross the lighting bridge from the mixing tower, slip through the road cases backstage or dash between the speakers on the lawn. The tour trailers shelter returning defenders on this 92 × 104 m field.

Keep the stage floor clear around the flag. The show in `../screen/soundcheck.ts` starts when the attackers take the stage.

## Lantern Express

The last train has brought the lanterns for tonight’s festival. Its departure bell is missing. From the empty crate, the fox tracks lead through the station underpass to the shrine. The bell rings when the match ends.

Each team has two courtyards on the 300 × 240 m field. The northern gate faces the shrine walk and a path up to the campsites under the cable cars. The southern gate opens onto the freight yards. Across the creek, stepping stones lead from the tea stalls to the blossom islands. The solo spawns on those islands and on the ridge follow the ground, so leave their height unset.

The fox lanterns carry the music out into the valley. The drummers face the campfire gathering under the gondolas. The flute players face each other from the islands across the tea stalls. In Elimination, half the rings close somewhere in the middle as usual. The rest close at the ridge or the tea promenade, giving both teams the same chance to get there. Keep each `ringEnds` point on clear, dry ground with room for a standing player.

Keep the clock visible from both market streets. The north walk overlooks the approach to the station, with screens limiting views across the hill to the flags. The gap between the two coaches lines up with the clock. The underpass comes back up near the centre so players can get out as the ring closes. The tea stall screens the hill from the middle creek bridge. From either outer covered bridge, a freight tunnel leads under the rails to the back of a flag platform. Its branch under the platform gives carriers a covered return, with a dash across open ground at the bell crate between the two branches.

## Castle Creek

It is the morning of the Duck Fair. A golden duck once led the first settlers up the creek to the spring under the hill, so the castle flies a gold duck on green, and every midsummer the red village on the west bank and the blue one on the east meet in the castle yard for a market, a tourney and a feast. The winner keeps the Golden Duck. This morning her plinth in the great hall holds only a feather: she has gone back to the old gold mine under the north hill to nest, and her ducklings are loose all over the valley. Paint makes a duck quack, and rings the bell in the keep's tower.

The 320 × 280 m field is the same after a half turn about the keep, so nearly every piece has a twin on the other side. Where twins have their own character they are one piece with two looks that are equally solid: the archery butts south-west of the castle and the jousting lists north-east, the minstrels and the puppet booth in the yard. The ducklings, the nests, the well and the parade have no twins and none of them is cover.

The hill is the great hall, on the keep's first floor. Stairs inside the keep, the two causeways from the wall walks and the tunnels under the castle hill all lead to it, and every team spawn has to stay under 165 m from it on foot, so check the judge after moving a way up.

The countryside is cover with a reason to be there. Drystone walls and vine rows hide a crouching player, hedges, haystacks and orchard trees a standing one, and wheat only from the eye. Keep the walls' gaps and the open ground between the creeks and the castle hill, so a flag carrier always has a dash to make.

## Alpine Pass

It is the first warm day of the year, and the pass is open. The two villages have dug the road out through the last of the snow up to the old fort in the saddle, which is the hospice now. Their herds are on the road in garlands, the meltwater is coming down off the crag, and the cableway runs from one village square to the other through the notch above the hospice.

The walk from a village to the saddle climbs through four bands, and what stands in each belongs to its height: chalets, the mill and leafy trees in the valley; flower meadows, larches, the herders' hut and its hay on the alp; scree, old snow, dwarf pine and firs under the rock; ibex, crosses and bare snow on the crag. Keep new things in the band they belong to.

Red's village is dairy farmers and blue's is woodcutters and carvers. They differ in dressing only (`look` on the chalets and the cellar shelves), so the cover is the same for both. Everything is put down for red and turned half round about the middle for blue: the fall, the tarn and the beck to the mill are at red's northern gallery and blue's southern one, and the alp at the other.

The five ways over are as they were: the gates, the two galleries, and the ladders over the col at each end, with a perch cut through the crest beside each col. The hatch in front of each hospice wing drops into the gallery under the yard, so the hill can be come at from below. The dog's prints lead to it, and down there he is minding the golden duck.

Yellow fingerposts stand where ways part, and red-and-white blazes mark the ways up. The hospice bell, the chapel bells, the cows' bells and the three alphorns by each flag sound when paint lands on them. The alphorns play the first, third and fifth notes of the song's scale.

The crag's rock is one `block` a column. Its snow, its darker beds and the turf on its lowest steps are colours given by height, not pieces to move.

## Old Town

Stone pines shade the market. Put the same trade on opposite sides of the square since the copper pot and canvas shade give different cover.

The hill is on the deck 5.5 m above the well. The market belfry stands on the plaza tower’s parapet at 6.3 m. Its roof begins at 11 m, clear of the hill flag. Paint rings the bell. Lay the market mosaic after the limestone lanes so its border meets the four streets.

## Ultra daylight

Every map in `../maps/files.ts` has precomputed daytime lighting in `../maps/light/`. After changing geometry, colours, sun, lamps, terrain or mesh packing, run `npm run daylight -- mill-creek castle-creek` with the affected file names, then `npm run pictures -- mill-creek castle-creek`. Omit the names to regenerate all maps. Inspect the pictures and commit them with the lighting and level changes.

The bake traces 96 paths per static vertex and per half-metre ground sample. Opaque collision boxes and terrain block the rays. Small decorations receive light but do not block it. Direct sun stays in the shadow map. The game checks the vertex layout and buffer sizes before applying the bake.

High and Ultra share the current map's daylight download. Both start with local lighting, which also covers a missing or incompatible bake. Auto adjusts to frame time without fetching a bake. Battery saver forces Low without changing the saved choice.

Medium and above add a finishing pass for sunlight and atmosphere. The opening view also uses depth of field, which switches off once play starts. High with baked daylight and Ultra add contact shading, wet paint and reflections. Water at the same height shares one mirrored view. Reflections skip hidden or tiny patches and exclude players, their shadows, thermal silhouettes and the ring.

Ultra adds volumetric clouds, mist, moving shadows and grass by day, and light from lamps at night. Lantern Express also gets rain and puddles at night. Alpine Pass, Dragon’s Keep and Deep Freeze have northern lights on every setting. Reduced motion and battery saver hold a steady sky and matching illumination near the average brightness of a moving display.
