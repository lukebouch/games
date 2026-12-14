# Gold Rush Gulch: the buildable design

For three agents who have not read the engine: two piece builders working at the same time (Package A and Package B, section 4), then one level author. Read section 1 first, whoever you are. Paths are from the repo root unless they start with `/tmp`. `P/` means `games/paintball/`.

What exists already, outside the repo:

| File | What it is |
| --- | --- |
| `/tmp/gold-rush-gulch/skeleton.json` | The level's structure from pieces the repo already has. It passes the judge and the per-map tests (section 3.10). The level author starts from it. |
| `/tmp/gold-rush-gulch/tools/skeleton.ts` | Writes the skeleton. Every structural piece is put down with its twin by one call, so the sides cannot drift apart. Edit this and regenerate, or edit the JSON by hand: your choice. |
| `/tmp/gold-rush-gulch/tools/judge.ts` | Runs the repo's real judge on any level file and prints the fairness numbers. |
| `/tmp/gold-rush-gulch/tools/tests.sh` | Runs the repo's per-map tests on a level that is not in the repo's lists. |
| `/tmp/gold-rush-gulch/tools/shoot.ts` | Pictures of any level file: floor plan, overview, first-person shots, by day and night. |
| `/tmp/gold-rush-gulch/tools/height.ts`, `ffa.ts`, `ascii.ts`, `catalogue.ts` | Heights at a place (for `y`); spawn finder; text plan; every piece with its fields and ranges. |
| `/tmp/gold-rush-gulch/shots/` | Pictures of the skeleton taken with `shoot.ts` (`plan.png` is the accurate plan). |

All tools are run from the repo root with plain `node` (Node strips the types itself). None of them writes in the repo.

---

## 1. Engine cheat sheet

### 1.1 Space, and the level file

- `x` is east, `z` is south, `y` is up, metres, from the middle of the map. North is `-z`. (`P/levels/README.md`)
- A level is one JSON file: `name, w, d, ground, soil, lining, palette, surroundings, robots, pieces` (`P/level.ts:17-26`). A piece line is `{"piece":"id","x":..,"z":..,"y":..,"turn":..,"set":{..}}` (`P/level.ts:8-16`).
- `turn` is quarter turns clockwise seen from above. A piece is built round 0, 0 with its **front to the south**. A point `(x, z)` of the piece lands at `(-z, x)` after one turn (`spin`, `P/kit.ts:28`). So turn 1 faces west, 2 north, 3 east.
- `y` is how far above **the surface under the piece's middle** it stands (`standing`, `P/level.ts:33`). The surface is the ground under the sky there once landforms, pits and creeks are in: a pit's floor, a creek's bed, but for a tunnel the ground above it. Left out, it is the piece's own default (0 for most; a `bridge` 3, a `rope-bridge` 4.3, a `hanging-lantern` 3). **Anything over the gulch or in a tunnel needs an explicit `y`**; `tools/height.ts level.json x,z` prints the surface, and `y = wanted height - surface`.
- Build order is by group, then by the order in the file (`PHASES`, `P/pieces/piece.ts:32`): Landforms, Terrain and water, Underground, Connectors, then everything else. Within a phase the file's order matters: a pit is dug from the ground under its own middle as it is by then.
- Pieces that dig must stand on whole metres (`P/faults.ts:26`).
- Player: 0.6 m wide, 1.8 tall, eye at 1.65, steps up 0.55, jumps up 1.15, runs 6 m/s (`P/rules.ts:103-113`). Storeys are 3 m (`FLOOR`, `P/kit.ts:84`). Nothing may be built above 16 m over the land (`CEILING`).
- Not LARGE when `w * d <= 40,000` (`isLarge`, `P/world.ts:106`): 16 seats. LARGE is 24.

### 1.2 Pieces

- A piece is one call: `piece(group, layer, name, fields, build, y = 0)` (`P/pieces/piece.ts:46`). Its id is the name lower-cased with every run of other characters turned to `-` ("Frontier office" is `frontier-office`). Two pieces may not share a name. Groups are in `P/pieces/groups.ts`; only the four PHASES groups dig.
- Fields (`P/pieces/piece.ts:5-25`): `num(is, min, max, step)`, `colour(hex)`, `choice(is, ...of)`, `yes(is)`, `openings(...)` (doors and windows along a wall: `[at, width, bottom, top]`), `gaps(...)` (`[side, at, width]` in a railing), `points`, `dabs`. There is no text field: words on signs are a `choice`.
- A new file of pieces must be imported in `P/pieces/index.ts` (one line). That is the only shared file both packages must touch.
- `P/pieces.test.ts` builds **every piece at the least and most of every number, with every choice and both ways of every yes/no**, in an empty 100 x 100 field, and fails if any box comes out inside out (zero or negative size). Clamp anything derived from a field.
- `tools/catalogue.ts [word...]` lists every existing piece with its fields and ranges.

### 1.3 The kit (`P/kit.ts`): what a piece builds with

| Call | Line | What it makes |
| --- | --- | --- |
| `k.box(w, h, d, c, x, y, z, flags)` | 132 | Solid, and people may stand on it. `x, z` is the middle, `y` the bottom. |
| `k.off(...)` | 140 | Solid, but nobody is meant to stand on it: the judge does not mind that it cannot be reached. **Use it for every top nobody should reach** (roofs, rock tops, props). A plain `box` whose top cannot be walked to fails the judge. |
| `k.deco(...)` | 138 | Drawn only. Nothing touches it; people and paint pass through. |
| `k.barrier(w, h, d, x, y, z)` | 144 | Unseen, stops people only: paint and sight pass (for bars, rail fences). |
| `k.span(x0, y0, z0, x1, y1, z1, c, flags)` | 142 | A box by its corners. |
| `k.slab(rect, y, c, holes)` | 146 | A floor with holes. |
| `k.house(x, z, w, d, options)` | 331 | Walls with doors and windows, storeys, inside stairs (`flight`, 391), a gable (not walkable) or flat (walkable, with a parapet and `gaps`) roof, a lantern by each door. A flat roof or upper storey needs one wall 4.6 m long with no door for its stairs, or it throws "No wall for stairs" (the one error `pieces.test.ts` forgives). Its floor is a 0.04 m decoration: cut it with `hatch(k, [x0, z0, x1, z1])` (`P/pieces/parts.ts:21`) wherever a hole goes down. |
| `k.stairs(x, y, z, w, n, dir, c, rise, run)` | 260 | `n` solid steps climbing towards `dir`; `x, z` is the middle of the lowest. Rise at most 0.55. |
| `k.ladder(x, z, y0, y1, out)` | 265 | Rungs on the edge of an upper floor. Needs clear air in front up to `y1 + 1.8`, and a gap of 1.2 m in any railing. |
| `k.rail`, `k.railing` | 275 | Railings (`off`). |
| `k.bridge`, `k.rope` | 290, 295 | A plank deck with rails; a sagging rope bridge. |
| `k.tower(x, z, h, roof)` | 399 | The lookout: floor at `h + 0.3`, ladder, roof, lantern. |
| `k.moving(mechanism, draw)` | 476 | Everything `draw` makes (decorations only) turns as one about an axle. See 1.5. |
| `k.wheel(x, y, z, r, n)` | 486 | A mill wheel in the y-z plane (its axle runs east-west). |
| `k.lamp(x, y, z, i)` | 502 | A glowing block and a light that is always lit (underground, indoors). |
| `k.lantern`, `k.bracket`, `k.hang`, `k.post` | 504-520 | Lanterns: hung in the air, on a wall bracket, from a ceiling, on a post. They are lit **only in night games**. `k.lamps` is public: push `{x, y, z, i, night: true}` for a light with no lantern model (a campfire). |
| `k.tint(x0, z0, x1, z1, c)` | 192 | Colours the ground (whole cells). |
| `k.dig`, `k.sink`, `k.roof`, `k.unroof`, `k.tunnel`, `k.room`, `k.water` | 194-251 | Terrain: only pieces in the four digging groups should use them. |
| `k.rnd()` | 128 | Repeatable chance, **but one stream for the whole level**: a piece that calls it comes out different each time it is placed. Never use it for anything solid in a piece that has a twin. Hash your own fields instead. |

Flags on a box (`P/kit.ts:15`, `P/world.ts:16-35`): `deco, see, off, hide, glow` (drawn at full brightness, day and night), `breeze` (sways in the wind: a vertex shader, about 0.1 m times the number), `emit` (1.5), `rx, ry, rz` (decorations drawn turned).

Colours: `C` (`P/kit.ts:6`), rock strata `K1 #d98c5a, K2 #c97a4b, K3 #e6a36e, SEAM #b5693f, GOLD #f2c14a, IRON #6d7280` (`P/pieces/parts.ts:4`).

### 1.4 The land

- Landforms (`hill`, `ridge`, `sculpt`, `valley`, `level-ground`) are added up, then settled into half-metre steps no steeper than 0.5 m a metre, and **forced down to 0 at the fence** (`settle`, `P/kit.ts:160-175`). There can be no cliff or mesa made of land near the fence: mesas in the field are rock boxes.
- `pit` (`P/pieces/outdoors.ts:122`) sets the ground absolutely, up to 30 x 30 and 6 deep; `stepped: false` gives vertical walls. The wall shows the level's `soil` colour; the floor the pit's `c`.
- `creek` (`P/pieces/outdoors.ts:149`) runs west to east along `course` in its own frame, bed 1.3 below and water 0.6 below where it stands. Turned once it runs north to south, and each map point `(x, z)` is written `[z, -x]`.
- `tunnel`, `crawlway`, `room` (`P/pieces/underground.ts:8-10`): floor `depth` (3 to 6) below the ground under the piece's middle, roofed with the ground above. Where they overlap they join, deepest floor winning. A tunnel that runs into open ground lower than `depth - 2.3` (a pit) leaves it open (`P/kit.ts:220`), so **a tunnel at depth 4 walks straight out onto a pit floor at -4**. Nothing can be dug under anything else dug: no tunnel under the gulch.
- Under a hill a tunnel keeps its ceiling where it would be on the flat (`P/kit.ts:586`), but its floor is measured from the ground under its own middle: give it `y = -lie` there (the skeleton does, see `dug()` in `tools/skeleton.ts`).
- `ladder-shaft`, `mine-lift-shaft`, `manhole`, `well`, `stairwell`, `ramp`, `house-with-cellar` join the two layers (`P/pieces/underground.ts:17-36`).
- `P/tunnels.test.ts`: a body walks the middle line (0.3 m either side) of every `tunnel`, `crawlway` and `ramp` piece, both ways, without jumping, and fails on **any** box, solid or decoration, between 0.5 and 1.8 m above the floor. No dressing in the middle of a tunnel piece, no step over 0.55 m along it. Dress rooms instead, or the outer 0.5 m of a 4 m tunnel.

### 1.5 What moves, glows and sounds today

In the field:

| Thing | How | Where |
| --- | --- | --- |
| Sway | `breeze` on any box | `P/kit.ts:430` (trees), `P/pieces/park.ts:37` (flags) |
| Turning about a level axle | `k.moving({kind:'wheel', x, y, z, yaw, r}, ...)`: 0.48 rad/s about the axle, which runs east-west at `yaw` 0 | `P/scenery.ts:47`; spray where a wheel meets water (`:96-99`, `:127-134`) |
| Turning about an upright | `kind: 'carousel'` with `bob`: 0.4 rad/s, bobbing `0.46 * bob` m | `P/scenery.ts:25` |
| Along a track | `kind: 'train'` with `track: {points, times, step}` and `offset`: loops, can wait (the times need not be even) | `P/scenery.ts:29`, built in `P/pieces/rides.ts:53-83` (its helpers are not exported) |
| Big wheel, cabins | `ferris`, `gondola` | `P/scenery.ts:18-24` |
| Chimney smoke | a box with `emit: 'smoke'`: 7 puffs each | `P/scenery.ts:149` |
| Flames and sparks | `emit: 'embers'` | `P/scenery.ts:156` |
| Falling leaves by day, fireflies at night | `emit: 'leaves'`, within 32 m of the eye. Fall to `y0 - 4.8 * box width` | `P/scenery.ts:108-123` |
| Fountain spray | `emit: 'spray'`: a ring of 48 drops out to 4.7 m, within 65 m | `P/scenery.ts:137-144` |
| Fireworks and beams at night | `emit: 'show'` | `P/scenery.ts:171`, `P/scene.ts:1105-1110` |
| Two flocks of dark birds circling the whole field by day | every map, nothing to do | `flock`, `P/scenery.ts:67` |

Budgets: every drawn particle of the lot above is a box in one batch of **256** (`P/scene.ts:989`), smoke in one of **64** (`:990`): at most 9 smoking chimneys on the map, and count 48 for a spray, 13 for a fire, 12 for a wheel in water, about 40 for the birds. Each distinct axle is one more mesh to draw: keep moving things to a few dozen.

Beyond the fence (`P/surroundings.ts:15-33`, built in `P/land.ts:146-311`): `landmark` (your own model of blocks), `hill`, `mountain`, `ridge`, `mesa`, `lake`, `river`, `road`, `forest`, `crops`, `village` (style `frontier` exists), `towers`, `viaduct` (a timber trestle), `bridge`, `pier`, `boat`, `balloon`, `rocks`, `arch` (a rock arch), `farm`, `windmill`, `cableway`, `lighthouse`, `castle`, `water-tower`, `headframe`, `lodge`, `lookout`. Only `windmill` (sails), `boat`, `balloon` and `cableway` move (`P/bake.ts:10`, `P/scenery.ts:48-60`). A custom `landmark` cannot move.

Night (`P/scene.ts:1072-1125`): fog ends at **65 m** for a player (130 with the scope), so nothing beyond the fence shows at night unless its material has `fog: false`. The moon is the sun's place in the sky, a square of fixed size (`P/scene.ts:918`); stars are there (`:1212`); night colours are the same on every map (`NIGHT`, `:885`). Lanterns light up; window panes and `glow` boxes show.

Sound: **there is no ambient or per-map sound in Paintball.** Sounds are short synthesised one-shots (`Sound`, `P/sounds.ts:4`) played at a place by `sound(s, x, y, z, loud)` (`P/arena.ts:184`, heard to 46 m: `FAR`, `kit/three/sound.ts:44`) or in the listener's own ears by `tell(s, side, loud)` (`P/arena.ts:189`). Every ball of paint that lands goes through `impact()` (`P/arena.ts:311`), which knows where but not what it hit. Nothing in the world reacts to being shot. `shared/client/audio.ts:103` (`bed`) is there for sounds that never stop; Paintball does not use it.

### 1.6 The judge and the tests a map must pass

`judge(level)` (`P/judge.ts`), in order: **written** (`P/faults.ts`: known pieces, fields in range, diggers on whole metres, on the map, exactly one `hill-zone`, surroundings match the schema), builds, **spawns** (8 a side at least, on level undug ground, 2 m apart), **sight** (no red spawn sees a blue one), **reach** (every place to stand that is not `off` can be walked to from the spawns and left; every ladder works), **hill** (the sides' mean walking distance to it within 3 m of each other, nearest within 5, farthest within 8; every spawn between 25 and 110 m from it), **flags** (one `flag-stand` a side, 6 m from a base, own stand within 4 m between the sides, enemy's within 5), **storeys** (6 eight-metre squares with somewhere to stand over 1.3 m below the land, and 6 over 1.3 m above it), **walker**.

Per-map tests, all of which read the repo's list of maps (`P/maps/index.ts`):

| Test | Wants |
| --- | --- |
| `level.test.ts` | the judge finds nothing; `LARGE` matches the sizes; the files match the list |
| `base.test.ts` | a `spawn-base` a side with every team spawn inside it |
| `spawns.test.ts` | 16 `free-for-all-spawn`s at least, each with room, a way to the hill and back, out of the bases, 10 m from the hill; 8 picked one after another over 8 m apart and **out of each other's sight**, spread over 25 m of x and 20 of z |
| `night.test.ts` | 30 night lanterns at least, hanging in open air (not inside a box) |
| `ring.test.ts` | open ground in the middle half for the closing ring |
| `tunnels.test.ts` | 1.4 above |
| `behind.test.ts` | the third-person camera is not in a wall at any spawn |
| `flags.test.ts`, `robot.test.ts` | robots take a flag; three minutes of robots never stuck, and some robot goes underground and some upstairs |
| `land.test.ts`, `scenery.test.ts` | scenery keeps off the field, meets it level at the fence, under 700,000 triangles |
| `pieces.test.ts` | 1.2 above |
| `tension.test.ts` | as many songs as maps, each with its five MP3s |
| `nav.test.ts`, `pictures.test.ts` | names in order; a picture for every map |

---

## 2. Feasibility of the brief

"Exists" means no engine code. "Cheap" is under about 15 lines of engine code; sizes are my estimates from reading the code, not measured. New engine work is collected and sized in 4.3. Nothing is dropped here: where I recommend a change it says **Recommend**.

### 2.1 The story trail

| Beat | Verdict | How |
| --- | --- | --- |
| 1 Bank: open vault, bare shelves, one dropped gold bar, a hole in the vault floor | Exists (new piece) | `frontier-office` look `bank` (A3) with a `ladder-shaft` under it; the piece cuts its own floor with `hatch`. |
| 2 The dig: a hand-dug crawl tunnel under Main Street, up into the jail cell; spoon and dirt heap by the bunk | **Recommend a change** | It cannot be a crawl: tunnels are 3 to 6 m deep with standing headroom, robots do not crawl, and every tunnel floor has to be at -4 to meet the gulch floor. The dig is a slot **2 m wide and full height**, bare of beams, lit by a few lamps (`tunnel` with `w: 2, beams: false`). Dirt heaps and the spoon are in the cell and in rooms, never on a tunnel's middle line (1.4). |
| 3 Motherlode Mine: rails, ore seams, timber props, a boarded-up drift, the hoard cavern with gold, chest, lantern, bedroll, coffee pot, campfire | Exists | `rails`, `ore-seam`, `timber-prop`, `mine-frame`, `mine-cart`, `treasure-chest`, `campfire`, `bed` exist. New decoration: `gold-pile`, `bedroll`, `boarded-drift` (B). The boards are broken through and stand just inside the cavern, off the drift's middle line. |
| 4 Boot Hill: knoll, lone twisted tree, the open empty grave with a ladder down to the dig | Exists | `hill` landform, `twisted-tree`, `graves`, `ladder-shaft` with new dressing `open-grave` (B). One change to the geography: the ladder goes down into the **Old Lode**, played-out workings under Boot Hill that the dig breaks into (3.5). That is what makes one man and a spoon believable, and gives the west bank a gallery to match the Motherlode. |
| 5 Waterfall hiding the hoard's back door, a canoe behind the curtain | Exists, curtain is a substitute | The cavern opens through the gulch's north wall and the curtain is decoration, so you walk through it. There is no falling-water shader: the curtain is still sheets with `breeze` shimmer, `emit: 'spray'` at its foot, and a blocky rainbow (4.2 `falls-head`). `canoe` exists. An animated curtain would be new shader work (expensive): not recommended. |
| 6 One wink: the Golden duck on the hoard | Exists | `golden-duck`. |
| The trail as a whole | **Recommend a change** | No tunnel can pass under the gulch, so the trail is not one tunnel. It runs: bank, the dig, jail, the Old Lode, the grave, **out of the adit and up the creek** (he walked in the water to leave no tracks: a few dropped coins on the stepping stones), through the waterfall, the hoard, and on through the boarded drift into the Motherlode. Every leg is a real route (3.8). |

### 2.2 Districts and landmarks

| Item | Verdict | How |
| --- | --- | --- |
| Saloon: two storeys, balcony, swinging doors, bar, card table, player piano | New piece | A2. Doors and piano keys move with the new `rock` mechanism (cheap). |
| Bank, Sheriff's office and jail, General store | New piece | A3, one builder, four looks. |
| Hotel or barber | Both | Hotel is the saloon's twin (A2); barber is a `frontier-shop` (A1). |
| Church with a bell tower at one end | New piece | A4, closing the west end of Main Street. |
| Wooden water tower | New piece | The church's twin: the stage depot's tower (A4). |
| False fronts in mint, butter, salmon, sky blue, white trim; boardwalk porches | New pieces | A1 and A5. Boardwalks are flush with the street (a raised one would put every door on a step). |
| Hitching rails, horse troughs, barrels, wagons, bunting | New and existing | `hitching-rail`, `horse-trough` (A5); `wagon` (B); `barrel`, `banner`, `festival-lights` exist. |
| Crossroads with a well or clock for the hill | **Recommend a change** | The hill is on the **trestle where Main Street crosses the gulch**, round the town clock. A well cannot stand on a bridge, and the bridge is the one place all three lanes and both banks meet. `well` exists if you want one in the church square as dressing. |
| The gulch: red-rock ravine, turquoise creek | Exists | Five `pit`s and a `creek` (3.3). Wall strata are decoration (`gulch-wall`, B). |
| Timber trestle bridge | New piece | `trestle-bridge` (B). |
| Rope bridge | Exists | `rope-bridge`, one north and one south. |
| Stepping stones | Exists | `stepping-block`. |
| Waterfall with rainbow mist | New piece | `falls-head` look `falls` (B); mist is `emit: 'spray'`. |
| Wooden flume | New piece, decoration | `flume` (B), bracketed along the gulch wall under the rim, from the falls to the mill. |
| Water wheel driving a stamp mill | Exists and new | `water-wheel` exists (it turns, and sprays where it meets water); the mill is `falls-head` look `mill` (B). |
| Headframe and lift | **Recommend a change** | `mine-lift-shaft` is a ladder under a small headframe. A real lift (`k.lift`) is possible, but its twin is the grave, which must be a ladder: keep the ladder on both, and let a winding wheel turn over the headframe for show (`winding-wheel`, B). |
| Boot Hill: graves, twisted tree, vultures | Exists | `graves`, `twisted-tree`; vultures below. |
| Ranch: red barn with hayloft, corral, windmill pump, hay bales, chickens | Mostly exists | The barn is the existing `tall-house` with `finish: 'barn'` (its upper storey is the hayloft): no new piece needed. `hay-bale` exists. New: `corral-fence`, `windmill-pump`, `chickens` (B). |
| Camp: canvas tents, sluice boxes, campfire, assay hut, covered wagon | Mostly new | Mess tent is the barn's twin in canvas colours. New: `prospector-tent`, `sluice-box`, `wagon` (B). `campfire` exists. The assay office is on Main Street (A3); a `workmen-hut` can be the hut at camp. |
| Mesa rim: climbable rock, lookouts, cactus, sagebrush | Exists and new | `butte`, `climbable-butte`, `cactus` exist. New: `mesa`, `rock-outcrop`, `sagebrush` (B). |
| Beyond the fence: mesas, buttes | Exists | `canyon` base, `mesa` features, custom `landmark` models (5). No map uses `canyon` yet. |
| Long railway trestle | Exists | `viaduct` feature. |
| A steam train crossing it now and then | Cheap to medium (about 40 lines) | New feature kind `train` (4.3 E4). **Recommend keeping**: it is the one big moving thing on the horizon. Substitute if cut: a still train as a `landmark` model on the trestle. |
| Rock arch, wagon trail | Exists | `arch`, `road` features. |
| Far windmill | Exists, off theme | The `windmill` feature is a cream tower mill with sails. A prairie wind pump is a custom model, which cannot turn. **Recommend**: still pump far off, turning one on the ranch. |
| Green ground beyond the fence | **Needs a fix** (3 lines) | Not in the brief, but it breaks it: all low ground beyond the fence is drawn in one hard-coded lawn green (`P/land.ts:426`, `:649`), whatever `grass` says. See `shots/over-330-day.png`. 4.3 E1. |

### 2.3 Alive

| Item | Verdict | How |
| --- | --- | --- |
| Tumbleweeds rolling | Cheap (about 14 lines) | New `emit: 'tumbleweed'` drawn like the birds are (E3). Substitute: none convincing. |
| Saloon doors swinging | Cheap | `rock` mechanism (E2, about 5 lines for everything that uses it). |
| Windmill turning | Exists | The pump's fan on a `wheel` axle. |
| Water wheel turning | Exists | `water-wheel`. |
| Weather vane | Exists | A `carousel` axle with no bob: it turns steadily rather than veering. |
| Swaying signs and lanterns | Exists | `breeze` on sign boards and on hung lanterns' models (the light itself stays put). |
| Bunting | Exists | `banner`, `festival-lights`, `breeze`. |
| Vultures circling | Exists | The two dark flocks already circle every map by day. Over Boot Hill, `vulture` (B) on a `carousel` axle circles at its radius; one more sits on the twisted tree. |
| Chickens pecking | Cheap | `rock` (E2). |
| Campfire flicker, chimney smoke | Exists | `emit: 'embers'`, `'smoke'`. Mind the budgets (1.5). |
| Stamp-mill hammers | Cheap | `rock` with `axis: 'lift'` and staggered phases (E2). Without it: `carousel` with bob, all in step. |
| Mine cart trundling | Exists | A `train` axle on a short there-and-back track (`ore-tram`, B), on a raised tramway so nobody walks through the cart. |
| Piano keys | Cheap | `rock` lift (E2). |
| Sound: wind | Medium | E6: no ambient sound exists. Gusts as one-shots through `tell()`. |
| Sound: far train whistle | Medium | E6, timed with the train. |
| Sound: coyote at night | Medium | E6. |
| Sound: faint honky-tonk piano near the saloon | Medium | E6: short riffs from the piano's place through `sound()`. |
| Sound: creaking sign | Medium | E6. |
| Sound: church bell ringing when shot | Cheap once E6's field exists (about 6 lines) | A solid box flagged `voice: 'bell'`; `impact()` rings it when paint lands on it. Worth doing even if the rest of E6 is cut. |

E6 is the largest single item (about 110 lines with its six sounds). **Recommend**: keep it, but as the last of Package B's work and separable: the map is complete without it.

### 2.4 Night

| Item | Verdict | How |
| --- | --- | --- |
| Lantern-lit, glowing windows | Exists | Lanterns light in night games; panes and `glow` boxes show. |
| Big moon | Cheap (about 6 lines) | E5: `disc` in the palette scales the sun and the moon. A bigger low sun by day is a bonus. |
| Stars | Exists | |
| Fireflies along the creek | Exists | Trees with `emit: 'leaves'` along the banks (`cottonwood`, B, or the existing `tree`). |
| Gold glowing in the mine | Exists | `glow` boxes and `k.lamp`. |
| Campfire | Exists, plus a light | The existing `campfire` gives no light at night; push a night lamp beside it (1.3). |
| Meteor shower over the mesas | Medium (about 35 lines) | E7. Lowest value for its size, seen only in night games: **cut first if short**. |
| Ghostly glowing train on the far trestle | Cheap once E4 exists (about 6 lines) | The same train drawn fog-free and glowing at night. |

### 2.5 Light, play, music

| Item | Verdict |
| --- | --- |
| Golden hour, low warm sun, long shadows, peach-to-teal sky | Exists and **tried in the engine**: elevation 25, see `shots/street-day.png`. No other map goes below 42.5. Section 6. |
| Three lanes and a secret one, answerable height, indoor fighting against a long street, loops | Section 3. |
| Judge passes, robots play it | The skeleton does (3.10). |
| Mirror or rotate what matters, vary the dressing | Everything structural is turned half round about the middle (3.2). |
| Music: four layers and an ending | Outside this design. `music/paintball/fistful_of_paint.py` is already being written by another agent (untracked in the repo as of this writing). Registration in 7. |

---
## 3. Layout

### 3.1 Size and seats

- **192 x 144 m** (`x` -96 to 96, `z` -72 to 72): 27,648 m2, **not LARGE**, 16 seats. `robots: {few: 4, normal: 8, lots: 16}`, as Pirate Cove (172 x 132).
- Red comes in on the west (the ranch), blue on the east (the prospectors' camp). Spawn to hill is 88 m on foot for both (Pirate Cove 78, Mill Creek 104).
- The town stands on flat ground at 0, flush with the fence. All the relief is cut down (the gulch, 4 m) or stacked up in rock and timber (mesas 5 m, roofs 3 and 6 m, towers 7.3 m). The only landforms are two 2 m knolls. That is deliberate: land cannot stand above 0 at the fence (1.4), and one flat datum is what lets every tunnel walk out onto the gulch floor.

### 3.2 The fairness scheme

**Everything structural is turned half way round about the middle of the map**: a thing at `(x, z)` with turn `t` has a twin at `(-x, -z)` with turn `t + 2`. Team fields swap. Both come from one piece, so their solids are the same to the millimetre; what differs is the **look**: a `look` choice on the piece, colours, and decoration. The judge measures both sides' distances as identical (3.9).

It is a rotation, not a mirror, on purpose. The gulch is an S, so each bank has a wide outer quarter and a narrow one; red's wide quarter is north-west mesa country, blue's is south-east. Each team has one high crossing close to home and one far away. Standing on the trestle, the two banks do not look like reflections.

The twins, west then east:

| West bank (red's side: the town of law and money) | East bank (blue's side: the workings) | Same piece |
| --- | --- | --- |
| Ranch: spawn base, red barn with hayloft, windmill pump, corral | Prospectors' camp: spawn base, canvas mess tent, claim lookout, tents and sluices | `spawn-base`; `tall-house`; `windmill-pump` |
| Church and bell tower, closing the street | Stage depot and water tower, closing the street | `chapel` (A4) |
| Barber (north side) | Gazette (south side) | `frontier-shop` (A1) |
| **Bank** with its vault (north side) | **Assay office** with its strongroom (south side) | `frontier-office` (A3) |
| **Lucky Horseshoe saloon** (north side, by the gulch) | **Hotel** (south side, by the gulch) | `saloon` (A2) |
| Livery (south side) | Smithy (north side) | `frontier-shop` or `cottage` |
| **Sheriff's office and jail** (south side) | **General store** with its stock cage (north side) | `frontier-office` (A3) |
| Doc (south side, by the gulch) | Telegraph office (north side, by the gulch) | `frontier-shop` (A1) |
| The dig, under Main Street from vault to cell | The store drift, from strongroom to root cellar | `tunnel`, 2 m wide |
| The Old Lode under Boot Hill, and the open grave | The Motherlode under its knoll, and the headframe | `tunnel`, 4 m; `ladder-shaft` / `mine-lift-shaft` |
| The stamp mill on its rock at the foot of the gulch, wheel pit beneath | The waterfall on its rock at the head of the gulch, hoard cavern beneath | `falls-head` (B); `room` |
| North-west mesa walk (red's near high lane) | South-east mesa walk (blue's near high lane) | `mesa` (B) |

Whatever stands at the exact middle (the trestle, its clock, the hill, the creek) must look the same turned half round. `trestle-bridge` is built that way.

Rules for the level author, so it stays fair:

1. Put every solid thing down with its twin. Decoration (`deco`) is free: scatter it unevenly, that is where the two homes get their character.
2. A prop that is solid but small and off the routes (a barrel, a trough) may be unpaired if the judge's numbers do not move; run `tools/judge.ts` after each batch.
3. Never use a piece whose solids come from `k.rnd()` as one of a pair.

### 3.3 Plan

`shots/plan.png` is the accurate plan, with a 10 m grid (regenerate with `shoot.ts ... plan`). The same as text, one character 2 m across and 4 m down, north up (`tools/ascii.ts`, labels added by hand):

```
              -80       -60       -40       -20       0         20        40        60        80
  -72
                          M1           M2  (mesa walk) MFALLS ROCKM    ==                          *
  -64      *           MMMMMMMMMMMM  MMMMMMMMMMMMMMMMMMMM========MM    ==      ######
                    +MMMMMMMMMMMMMMMMMMMMMMMMMMMM      ::::::::::::    ==       ####
  -56                  MMMMMMMMMMMM  MMMMMMMMMMMM     ::::~:~~:~::::   ==                 ####
                                          LL*          :::~~~:~~::::   ==                 ####
  -48            ####                         MMM      ::::~~:::::::=====
                #####                         MMM     :::::~~:::::::===== headframe
  -40                                                :::::~~:::::::    =L#
            barn           ######               *    :::::~~:: *       ==                       claim
  -32      ######      *             ####            ::::~~::  ###     ==  MOTHERLODE###       LL
           ######                    ####            :::~~:::  rope bridge                     ##
  -24      ######                                   :::~~::::          ==                      *
                           barber  BANK  SALOON     :::~~::::  telegraph STORE smithy       b
  -16       *              MMMMM MMLMMM MMMMMMM     ::~~:::::MMMMMM  MM=LMM ######
                           MMMMM MM=MMM MMMMMMM     ::~~:::::MMMMMM  MM=MMM ######
   -8 RANCH      church            ==   * MMMM   ::::~~::::            ==            depot
         #RR#    ########L         ==        trestle-HH----            ==    *    L########    #BB#
    0    #RR#    ########L         ==            ----HH----            ==         L########    #BB#
                           ####*   ==            :::~~:::::   MMMM  *  ==
    8                     ###### +M=MMM  MMMMM::::::~~::     MMMMMMM +M=MMM MMMMM                CAMP
                           ####  MMLMMM  MMMMM::::::~~::     MMMMMMM MMMLMM MMMMM               *
   16           r                  ==          ::::~~:::     MMMMMM
                           livery SHERIFF doc  ::::~~:::       HOTEL  ASSAY gazette        ######
   24      ##*                     ==          :::~~:::            ####                    ######
           LL       ####          rope bridge  ::~~::::            ####              *     ######
   32    pump               BOOT HILL         ::~~:::::                    ######
                                   L=    ::::*:~~::::::     *                          ###mess tent
   40                       *      =====:::::::~~:::::     MMM                        #####
                              grave=====::::::~~:::::      MMM
   48         ####                 ==   ::::~~~~:~:::           *L
              ####                 ==   ::::~:~~:~::::     MMMMMMMMMMMM  MMMMMMMMMMMM
   56                  ######      ==    :::::==:::::      MMMMMMMMMMMMMMMMMMMMMMMMMMMM+
                        ####       ==    MM========MMMMMMMMMMMMMMMMMMMM  MMMMMMMMMMMM            *
   64    *                         ==    MM========MM             *
                                        MILL ROCK                    (mesa walk)
```

`~` water, `:` gulch floor (open, 4 m down), `=` tunnel or room, `#` building or rock nobody stands on, `M` roof or rock to stand on 3 m up or more, `-` bridge deck, `L` ladder, `RR`/`BB` spawn bases, `r`/`b` flag stands, `HH` the hill, `*` everyone-for-themselves spawn. Thin things (rope bridges, stairs, the drift at `z` 64) do not show at this scale.

### 3.4 The gulch and the creek

Five `pit`s, each `depth: 4, stepped: false` (vertical walls in the `soil` colour), listed north to south, then the pools, then the creek:

| Pit | Middle | `w` x `d` | Covers `x` | Covers `z` | What it is |
| --- | --- | --- | --- | --- | --- |
| G1 | 14, -48 | 26 x 20 | 1 to 27 | -58 to -38 | The head: plunge pool under the falls |
| G2 | 6, -24 | 18 x 28 | -3 to 15 | -38 to -10 | North reach |
| G3 | 0, 0 | 20 x 20 | -10 to 10 | -10 to 10 | Under the trestle |
| G4 | -6, 24 | 18 x 28 | -15 to 3 | 10 to 38 | South reach |
| G5 | -14, 48 | 26 x 20 | -27 to -1 | 38 to 58 | The foot: mill pond |

- `pond` 14 x 10 at (14, -51) and (-14, 51): the plunge pool and the mill pond, water at -4.6.
- `creek` at (0, 0), `turn: 1`, `w: 6`, standing on the gulch floor, so its bed is at -5.3 and its water at -4.6 (0.7 m to wade at the middle). Course on the map: (14, -56), (12, -40), (6, -26), (2, -12), (0, 0), (-2, 12), (-6, 26), (-12, 40), (-14, 56); in the piece's own frame each is written `[z, -x]`. It rises in the plunge pool and ends in the mill pond: it does not cross the fence.
- The gulch is a box canyon at both ends. The S means nobody sees more than about 40 m along the floor.
- Floor colour `#d99a62`, banks `#e6b877`, walls the level's `soil` `#c0633a`. Strata, rim rocks and the flume are decoration on top (B).

Ways down, all timber `stairs` (`h: 4, w: 2`), standing on the floor at -4 with the top step against the rim. West bank (each has its twin): (-10, -8) and (-10, 8) either side of the trestle, (-3, -32), (-15, 20), (1, -48); all `turn: 3` (they climb west). **Give stairs on the rim line an explicit `y`**: a point on the line is in the pit on one bank and on the rim on the other (the skeleton's `down`).

### 3.5 Underground: every tunnel, room and shaft

All floors at **-4**, level with the gulch floor. `depth: 4`, and `y = -lie` where the piece's middle is under a knoll. West bank; the east bank is the same turned half round.

| Piece | Middle, turn | Size | Covers | West: what it is | East: what it is |
| --- | --- | --- | --- | --- | --- |
| `tunnel` | -36, 8, turn 1 | `l: 44, w: 2` | `x` -37 to -35, `z` -14 to 30 | **The dig**: vault to cell to the old workings. `beams: false, lamps: true` | The store drift: timbered (`beams: true`) |
| `tunnel` | -36, 48, turn 1 | `l: 36, w: 4` | `x` -38 to -34, `z` 30 to 66 | **The Old Lode** gallery, abandoned | **The Motherlode** gallery, working |
| `tunnel` | -31, 44 | `l: 8, w: 4` | `x` -35 to -27, `z` 42 to 46 | The adit onto the mill pond | The adit onto the plunge pool |
| `tunnel` | -28, 64 | `l: 12, w: 2` | `x` -34 to -22, `z` 63 to 65 | The tail-race passage | **The boarded-up drift** |
| `room` | -14, 64 | `w: 16, d: 8` | `x` -22 to -6, `z` 60 to 68 | The wheel pit, under the mill rock | **The hoard cavern**, under the falls rock |
| `tunnel` | -14, 59, turn 1 | `l: 2, w: 4` | `x` -16 to -12, `z` 58 to 60 | The tail-race arch into the pond | **The back door**, behind the curtain |
| `ladder-shaft` | -36, -13 | `depth: 4` | hole `x` -37 to -35, `z` -14 to -12 | The hole in the bank's vault floor | The assay strongroom's trapdoor (36, 13) |
| `ladder-shaft` | -36, 13, turn 2 | `depth: 4` | hole `x` -37 to -35, `z` 12 to 14 | The hole in the jail cell. Turned half round because the jail faces north: in every office's own frame the hole is then at (0, -1) with the ladder on its west (4.1, A3) | The store's root-cellar hatch (36, -13), turn 0 |
| `ladder-shaft` | -37, 38 | `depth: 6` | hole `x` -38 to -36, `z` 37 to 39 | **The open grave** on Boot Hill (2 m of knoll, 4 of ground) | `mine-lift-shaft` at (37, -38), **not turned**: its ladder is on the other side, which is the same thing turned half round |

Where it surfaces, per bank: two buildings (through their floors), one shaft on a knoll, one adit level onto the gulch floor, one cavern mouth onto the gulch floor. Five ways in, and loops everywhere: dig to gallery to adit to gulch; gallery to drift to cavern to gulch. No dead ends.

The two banks' networks join **only on the gulch floor**: from the Old Lode's adit, along the creek under the trestle (stepping stones at (0, 3)), to the Motherlode's. That open-air middle is the secret lane's exposed stretch.

Boot Hill and the mine knoll: `hill` at (-40, 40) and (40, -40), `w: 22, d: 18, h: 2, top: 0.45` (the top is flat for about 5 m round the shaft).

### 3.6 Three lanes and a secret one

| Lane | Height | Runs | Crossing |
| --- | --- | --- | --- |
| **Mid: Main Street** | 0 | Base, round the church (north or south of it), down the street between the false fronts, over the trestle | The trestle, `x` -10 to 10, `z` -5 to 5: the hill |
| **Low: the gulch** | -4 | Down any of five stairs a bank; along the creek the whole length of the map | Anywhere: wade (slow) or the stepping stones |
| **High: roofs and rims** | 3 to 7.3 | Roofs of the street (3 m, 6 m on the saloon and hotel) joined by planks; balconies at 3; the mesa walks at 5; the towers at 7.3 | North: the mesa walk over the top of the falls. South: over the mill. Also the two rope bridges at street height, `z` -28 and 28 |
| **Secret: the dig and the mines** | -4 | 3.5 | The gulch floor |

The high lane in detail (north; the south is its twin):

- Stairs up at (-62, -58) from red's side of the scrub, climbing east (`turn: 1`, `h: 5`).
- Mesa M1 `x` -62 to -38, M2 `x` -34 to -10, both `z` -64 to -52, tops at 5; a 4.4 m `bridge` between them at (-36, -58).
- A `ladder` up M2's south face at (-22, -52).
- A 12.4 m `bridge` at (-4, -62) onto the **falls rock** (`x` 2 to 26, `z` -69 to -59, top at 5): the walk over the head of the gulch, with the whole of it laid out below.
- Stairs down at (26, -64) into the Motherlode's yard, on blue's bank.

So blue reaches the falls rock in a few seconds from the mine and red has a 90 m walk in the open to contest it; at the mill it is the other way round. Each team has a high crossing that is theirs to lose.

Other height: a `climbable-butte` (4 m, stairs) at (-12, -44) by the plunge pool's rim and its twin by the mill pond; the saloon's and hotel's balconies over the trestle; the windmill pump and the claim lookout at home (5.3 m).

### 3.7 Spawns, flags, hill

- `spawn-base` red (-86, 0) `turn: 3` (front east), blue (86, 0) `turn: 1`. 8 spawns each inside. The church and the depot stand between each base and the street, so no base sees down it.
- `flag-stand` red (-76, 17), blue (76, -17): in each home's yard, 21 m from its own spawns, 168 m from the enemy's.
- `hill-zone` at (0, 0), 8 x 8, on the trestle deck (`y` so the zone is at height 0: 5.3 in the skeleton, because the surface there is the creek bed).
- 24 `free-for-all-spawn`s, found by `tools/ffa.ts` so that **no two see each other**. Run it again after dressing: props change what sees what, and the test (1.6) is unforgiving.
- 71 night lanterns in the skeleton (30 needed): 17 `lantern-post`s a bank plus the houses' own.

### 3.8 The story trail on real routes

| Step | Where | Route a player takes |
| --- | --- | --- |
| 1 | Bank (-36, -12): the vault at the back, door ajar, shelves bare, one bar on the floor, a hole | In at the street door; the vault doorway is right of centre; down the ladder |
| 2 | The dig: 44 m south at -4, under Main Street | Walk; the cell's ladder comes down from above at (-36, 13): up it is the Sheriff's cell, bunk, spoon, dirt |
| 3 | The Old Lode under Boot Hill: wider, timbered, abandoned; a broken cart | Straight on from the dig at `z` 30 |
| 4 | The open grave at (-37, 38): daylight down a shaft, a ladder up to the knoll, the twisted tree, a vulture | Up the ladder (6 m) |
| 5 | The adit at (-27, 44): out onto the mill pond's bank. Wet boot prints, then nothing: he took to the water | East from the gallery |
| 6 | Up the creek, 100 m of gulch: under the south rope bridge, under the trestle (dropped coins on the stepping stones at (0, 3)), under the north rope bridge | The low lane |
| 7 | The waterfall at (14, -58): the curtain hides a 4 m opening; a canoe just inside | Walk through the curtain |
| 8 | The hoard cavern (14, -64): gold bars and coins, the chest, bedroll, coffee pot, a campfire, lantern light, and the Golden duck sitting on the pile | |
| 9 | The boarded-up drift east from the cavern, boards broken from the inside, into the Motherlode's gallery: rails, ore seams, props, carts, the lift ladder to the headframe | East, then north or up |

From the east the same trail reads backwards: a miner following a draught through loose boards.

### 3.9 Sightlines and their counters

| Line | Length | Counter |
| --- | --- | --- |
| Bell tower (-58.5, 0, floor 7.3) to water tower (58.5, 0), down the whole street | 117 m | The clock post stands on the line at the middle. Each perch is 3.6 m square with 0.7 m rails, reached by one exposed ladder facing the street; saloon and hotel roofs (6 m) flank each at 40 m; the far false fronts' sign panels (4.1) give street-level cover from it. Dress the street with wagons and troughs in twinned pairs at about `x` 46 and 24. |
| The hill on the trestle | seen from both balconies (15 to 25 m), both towers (58 m), the street | Four stairs come up from under it, 8 m from the zone; the clock head and the bridge's side trusses are cover; the deck hides anyone below from above. It is meant to be hard to hold. |
| Along the gulch floor | about 40 m at most, by the S | Rim walkers have no cover either; the trestle's shade and bents; alcoves at the adits. |
| Mesa walk over the north third | 30 to 60 m | Two cover rocks a mesa and nothing else; saloon roof and the mine knoll look back at it; three ways up, all slow. |
| Balcony to roof across the gulch | 30 m | Even: saloon and hotel are the same piece. |
| Indoors | under 10 m | The saloon, bank, jail and church are the close-quarters places: partitions, counters, stairs, the vault. |

Leave the rim of the gulch mostly open (a low rail with gaps): being able to fall or jump in anywhere is part of the low lane.

### 3.10 Proof that the skeleton judges

From the repo root:

```
node /tmp/gold-rush-gulch/tools/skeleton.ts          # writes skeleton.json (optional: it is already written)
node /tmp/gold-rush-gulch/tools/judge.ts             # the repo's judge on it, and the fairness numbers
sh /tmp/gold-rush-gulch/tools/tests.sh               # base, behind, spawns, night, ring, tunnels tests on it
sh /tmp/gold-rush-gulch/tools/tests.sh /tmp/gold-rush-gulch/skeleton.json games/paintball/land.test.ts games/paintball/scenery.test.ts games/paintball/flags.test.ts games/paintball/robot.test.ts
```

Last run:

```
Gold Rush Gulch: 192 x 144 m, 173 pieces, not large; judged in 0.9 s
PASSES: no problems
red: 8 spawns; to hill mean 88.2  min 86.4  max 89.5
  to red stand (-76, 0, 17): mean 20.8  min 18.0  max 23.8
  to blue stand (76, 0, -17): mean 167.7  min 165.0  max 169.7
blue: 8 spawns; to hill mean 88.2  min 86.4  max 89.5
  to red stand (-76, 0, 17): mean 167.8  min 165.0  max 169.7
  to blue stand (76, 0, -17): mean 20.8  min 18.0  max 23.8
standing places: 112825, reached 112825; 8 m squares underground 92, high up 117 (each needs 6)
boxes 3559 (solid 1255), lamps 140 (lanterns 71), ladders 12, water strips 114, ceiling 18
```

and all ten test files above: 113 tests, 113 pass (that count includes the repo's other eight maps; the lines to read are the ones naming Gold Rush Gulch or "every map"). Robots took flags, were never stuck, and went both underground and upstairs.

How the tests reach a level outside the repo: `tools/hook.mjs` answers every import of `P/maps/index.ts` with `tools/maps-index.ts`, the real list with the level in `$LEVEL` standing in Pirate Cove's place (the same size class). Nothing in the repo is touched. It was not possible to run `level.test.ts`, `nav.test.ts`, `pictures.test.ts` or `tension.test.ts` this way: they check the repo's own lists and files, which is section 7's business.

What the skeleton stands in for, so the level author knows what to swap (same place, same turn, unless noted):

| In the skeleton | Becomes |
| --- | --- |
| `block` deck 20 x 0.4 x 10, two rail `block`s, a 1 x 5 x 1 `block` at (0, 0) | `trestle-bridge` with `clock: true`, at (0, 0), deck top at height 0 |
| `flat-roof-house` 12 x 10 at (-36, -12) / (36, 12) | `frontier-office` look `bank` / `assay` |
| `flat-roof-house` 12 x 10 at (-36, 12) `turn: 2` / (36, -12) | `frontier-office` look `sheriff` / `store` |
| `tall-house` 13 x 11 at (-20.5, -12.5) and the `balcony` | `saloon` look `saloon` / `hotel` |
| `cottage` at (-67, 0) and `lookout-tower` at (-58.5, 0) | one `chapel` at (-67, 0) `turn: 3`, look `church` / `depot` |
| `flat-roof-house`s and `cottage`s on the other lots | `frontier-shop` |
| `tall-house` 10 x 12 at (-80, -26) | stays: `finish: 'barn'` west, canvas colours east |
| `lookout-tower` at (-84, 28) | `windmill-pump` look `windmill` / `claim` |
| `butte` 24 x 12 x 5 (M1, M2) | `mesa` |
| `butte` 24 x 10 x 5 at (14, -64) / (-14, 64) | `falls-head` look `falls` / `mill` |
| `block`s in rock colour, `standable: false` | `rock-outcrop` |
| `ladder-shaft` at (-37, 38) | stays, with `open-grave` on it; the east's `mine-lift-shaft` stays, with `winding-wheel` over it |

---
## 4. Pieces, in two packages

The two packages touch different files and can be built at the same time, after step 0.

| | Package A: the buildings | Package B: the gulch, its life, and the engine |
| --- | --- | --- |
| New file | `P/pieces/frontier.ts` | `P/pieces/gulch.ts`, `P/ambience.ts` |
| Shared file | `P/pieces/index.ts`: add `import './frontier.ts';` | `P/pieces/index.ts`: add `import './gulch.ts';` |
| Other edits | `P/pieces/park.ts:9`: put `export` before `const letters` (the 3 x 5 lettering table), or copy its six lines | Every engine file in 4.3 |
| Tests | `node --test games/paintball/pieces.test.ts` | the same, plus `scenery.test.ts`, `land.test.ts`, `night.test.ts`, and the new cases in 4.3 |

**Step 0, before either starts** (8 lines; the director, or Package B as its first act, announced): the shared types that pieces in both packages use. With these in, A's doors, piano and bell compile and simply stand still and silent until B's engine work lands.

- `P/world.ts:9-14`, add to the second group of `Mechanism`: `| { kind: 'rock'; axis: 'up' | 'along' | 'across' | 'lift'; swing: number; rate: number; phase?: number }`. It rocks to and fro: by `swing` radians about the upright, the axle (`along`) or across it; or, for `lift`, rises and falls by `swing` metres. `rate` is radians a second of the sine.
- `P/world.ts:32`, `emit`: add `| 'tumbleweed' | 'meteors'`.
- `P/world.ts`, in `Box`: `voice?: 'bell' | 'piano' | 'creak' | 'wind' | 'coyote' | 'whistle';` (what it sounds like; see E6).
- `P/world.ts:60`, in `Palette`: `disc?: number` (E5).
- `P/kit.ts:15`: add `'voice'` to the flags a box may be given.
- `P/scenery.ts:103`: `if (b.emit === 'show' || b.emit === 'meteors' || b.emit === 'tumbleweed') continue;`. Without this an unknown `emit` falls through to `plumes` and is drawn as a campfire.

Rules for both packages:

- Built round 0, 0, front to the south (`+z`), on ground at 0.
- **A `look` choice changes colours and decoration only.** The solid boxes (everything not `deco`) must be the same for every look of a piece, because looks are how the two banks differ while staying fair. Where two looks want different furniture, give both the same solid block and dress it differently.
- Tops nobody should reach are `off`. Anything thinner than 0.2 m that people would catch on is `deco`.
- No `k.rnd()` for anything solid (1.3).
- Words: only letters in `P/pieces/park.ts:9-14` exist (A to Z without Q and X, and space). Signs are a `choice` of words.
- Colours are in section 6.

### 4.1 Package A: `P/pieces/frontier.ts`

Sizes are metres in the piece's own frame: `x` across the front, `z` front (south, `+`) to back.

**A1 `frontier-shop`** ("Frontier shop", Buildings). Every ordinary lot on Main Street: barber, gazette, doc, telegraph, livery, smithy.

- Fields: `w: num(10, 6, 16, 0.5)`, `d: num(8, 6, 12, 0.5)`, `storeys: num(1, 1, 2, 1)`, `walls: colour(MINT)`, `trim: colour(WHITE)`, `sign: choice('none', 'none', 'BARBER', 'GAZETTE', 'DOC', 'TELEGRAPH', 'LIVERY', 'SMITHY', 'BATHS', 'STORE', 'HOTEL', 'SALOON', 'BANK', 'SHERIFF', 'ASSAY', 'DEPOT')`, `porch: yes()`, `stair: choice('any', 'any', 'n', 'e', 'w')`, `gaps: gaps()`, `n, e, s, west: openings(...)`, `upN, upE, upS, upWest: upstairs()` (copy the field set of `house` in `P/pieces/buildings.ts:8-14`).
- Footprint: body `x` -w/2 to w/2, `z` -d/2 to d/2 (front wall at `z = d/2`). Porch a further 2 m south, to `z = d/2 + 2`. In the level a lot's front wall is at `z = -7` or `7`, so the porch covers the boardwalk, `z` 5 to 7.
- Height: `k.house` with a flat roof: roof deck at `3 * storeys`, walkable, reached by the inside stairs and hatch; parapet 0.8 on the back and sides. On the front, the **false front**: parapet height (0.8) at the shoulders, and over the middle a sign panel `max(4, 0.45 * w)` wide rising 1.8 above the deck, 0.3 thick, `off`. People on the roof shoot over the shoulders and hide behind the panel; that is the point of stepping it.
- Entrances by default: door and window on the front, window each side, nothing at the back. Solid: walls, panel, parapets, porch posts. Walkable: floors and roof. With one storey the porch roof is an `off` slab at 2.7 on 0.18 m posts at `z = d/2 + 1.8` (none within 1 m of a door's middle). With two storeys it is a balcony: a deck at 3 with a 0.7 rail, and the upstairs front gets a door at its middle.
- Interior: stairs, one `k.lamp` a storey. Nothing else; the level furnishes.
- Look: clapboard lines on the front only (thin `deco` strips), corner boards and a cornice in `trim`, the word on the panel in `INK` (letter size `min(0.22, panel width / (4 * letters + 2))` m), boardwalk planks as a `k.tint` of `BOARD` under the porch.

**A2 `saloon`** ("Saloon", Buildings). The Lucky Horseshoe, and its twin the hotel. Story: the centre of town; its balcony looks down on the hill.

- Fields: `look: choice('saloon', 'saloon', 'hotel')`, `walls: colour(SALMON)`, `trim: colour(WHITE)`.
- Footprint: body 13 x 11 (`x` -6.5 to 6.5, `z` -5.5 to 5.5), two storeys, roof deck at 6, sign panel to 8.2. Porch and balcony `z` 5.5 to 7.5 across the whole front: deck at 3 (0.2 thick), 0.7 rail on its south edge and both ends, four posts at `z = 7.3`, `x = -6.3, -2.2, 2.2, 6.3`.
- Ground floor: front doorway 2.4 wide at `x = 0` with windows at `x = -4, 4`; east door 1.7 wide at `z = 1`; back door at `x = 4`; no openings on the west. Upstairs: a door at `x = 0` onto the balcony, windows at `-4, 4`; one window east, two north. `stair: 'w'` (the flight is against the west wall, `z` -1.5 to 1.5); the second flight goes up the east wall to the roof by itself.
- Solid furniture, the same in both looks (all `off`): a counter 6 x 1.1 x 0.8 along the back wall, `x` -2 to 4, `z` -4.3 to -3.5; a 1.4 x 0.8 x 1.4 table at (-1.5, 1.5) and another at (2.5, 2); an upright 1.5 wide, 1.3 high, 0.7 deep against the east wall at `z` 3 to 4.5. Upstairs two partitions 2.7 high, 0.2 thick, running north-south at `x = -2, 2` from the back wall to `z = 0`, each with a 1.2 m doorway: three small rooms off a landing; a bed-sized block (1.9 x 0.45 x 0.9) in each outer room.
- `saloon` look: the counter is the bar (bottles on a back shelf, `deco`); the upright is the **player piano** (`voice: 'piano'`; six keys as `deco` on `rock` axles, `axis: 'lift'`, `swing: 0.03`, staggered `phase`); **swing doors**: two `deco` leaves 1.1 wide, `y` 0.6 to 1.7, each on its own `rock` axle at its hinge (`axis: 'up'`, `swing: 0.5`, `rate: 1.3`, phases 0 and 2); "SALOON" on the panel; a golden horseshoe hung under the balcony with `breeze`; a stovepipe with `emit: 'smoke'`.
- `hotel` look: the counter is the front desk with a key rack; the upright is a luggage stack; a plain door stood open; "HOTEL"; beds made up, a rug.

**A3 `frontier-office`** ("Frontier office", Buildings). Four looks of one building: bank, assay office, sheriff's office and jail, general store. Story beats 1 and 2.

- Fields: `look: choice('bank', 'bank', 'assay', 'sheriff', 'store')`, `walls: colour(BUTTER)`, `trim: colour(WHITE)`.
- Footprint: body 12 x 10 (`x` -6 to 6, `z` -5 to 5), one storey, roof deck at 3 (walkable), sign panel to 4.8. Porch `z` 5 to 7.
- Openings: front door 1.7 at `x = 0`, windows at `x = -3.5, 3.5`; a window on the west at `z = 2`; none north or east. `stair: 'e'`: the flight to the roof is against the east wall, `z` -1.5 to 1.5.
- **The strongroom**, back centre: clear inside `x` -2 to 2, `z` -4.6 to 0.4. Walls 0.3 thick and 2.7 high at `x = -2.15` and `2.15` and across the front at `z = 0.55`, with a 1.4 m doorway at `x` 0.6 to 2.0 (right of centre, so nobody steps straight into the hole).
- **The hole**: the piece cuts its own floor with `hatch(k, [-1, -2, 1, 0])` and builds nothing there. The level puts a `ladder-shaft` (`depth: 4`) at the piece's (0, -1), turned as the building is: its ladder is then on the hole's west side. Strips 1 m wide are left east, west and north of the hole.
- Strongroom walls by pair, so each pair matches: `bank` and `assay` have solid walls; `sheriff` and `store` have **bars**: `deco` bars every 0.3 m and a rail, with a `k.barrier` so people are stopped and paint is not (as `cell-bars`, `P/pieces/underground.ts:50`).
- Solid furniture, the same in all looks (`off`): a counter 3.5 x 1.1 x 0.8 at `x` -5.6 to -2.1, `z` 1 to 1.8; a block 1.9 x 0.45 x 0.8 against the strongroom's back wall at `x` -1.9 to 0; a mound 0.8 x 0.5 x 0.6 at (1.5, -3.5).
- Looks. `bank`: teller's counter with a brass cage (`deco`); a round steel vault door swung open beside the doorway (`deco`); bare shelves; the block is an empty strongbox; **one gold bar on the floor** by the hole (`deco`, `glow`); "BANK". `assay`: bench with scales; ore sacks; an iron-strapped door; the mound is ore; "ASSAY". `sheriff`: desk; wanted posters; a rack of paint markers; the block is **the bunk**, the mound is **the dirt heap with a spoon stuck in it**; a star on the panel; "SHERIFF". `store`: shop counter; shelves of tins; the block is a crate, the mound sacks; "STORE".

**A4 `chapel`** ("Chapel", Buildings). The church that closes the west end of the street, and the stage depot that closes the east. Story: the bell that rings when shot; the tall perch at each end.

- Fields: `look: choice('church', 'church', 'depot')`, `walls: colour(WHITE)`, `roof: colour('#6f8fb0')`.
- Footprint: nave 10 x 12 (`x` -5 to 5, `z` -6 to 6), walls 3 m, gable roof (not walkable) with its ridge front to back. Tower 4 x 4 on the front: `x` -2 to 2, `z` 6 to 10. Placed at (-67, 0) `turn: 3`, the tower stands at (-59, 0), in the line of the street.
- Tower: four 0.4 m corner posts from the ground to 10.2 (`off`); **open at the ground**, so the way to the nave's front door is through it. Floor at 7.3 (a `box` 0.3 thick), 0.7 railing with a 1.4 m gap on the south; `k.ladder(0, 10, 0, 7.3, 's')` up the street face. Above head height, the **bell**: a solid box 0.9 x 0.8 x 0.9, bottom at 9.25, `voice: 'bell'`, brass `#d9a441`. Cap from 10.2 to about 12.
- Nave: front door 2 m wide at `x = 0`; back door at `x = 2.5` (no dead end); two tall windows a side. Solid (`off`), the same in both looks: four benches a side, each 3.2 x 0.5 x 0.6, leaving a 2 m aisle; a 1 x 1.1 x 0.8 block at (-2.5, -4.5).
- `church`: white boards, blue-grey roof, a pyramid cap, pews and a pulpit, a small cross on the gable. `depot`: peach boards, brown roof, the cap is a **water tank** (a 3.6 x 2.2 x 3.6 `off` box with hoops and a spout), waiting-room benches and a ticket desk, "DEPOT" on the gable, a chalk timetable. Its bell is the depot's bell and rings the same.

**A5 Building parts and furniture** (Building parts or Furniture), for dressing these and the lots built from existing houses:

| id | Fields | What |
| --- | --- | --- |
| `porch` | `w: num(8, 3, 16)`, `d: num(2, 1.5, 3)`, `h: num(2.7, 2.4, 3.2)`, `c` | Posts (`off`, 0.18) and an `off` roof slab, to stand against any wall. Origin at the wall, extending south. |
| `shop-sign` | `text: choice(...)` as A1, `c`, `board: colour`, `hung: yes(false)` | A lettered board, both faces. Default `y` 3.3. `hung`: on two chains with `breeze` and `voice: 'creak'`. All `deco`. |
| `swing-doors` | `w: num(2.4, 1.6, 3)` | The saloon's doors, for any doorway. `deco` on `rock` axles. |
| `hitching-rail` | `l: num(4, 2, 8)` | Two posts and a rail 1 m up. Posts `off`; rail `deco` with a `k.barrier` 1.05 high (people vault it by jumping; paint passes). |
| `horse-trough` | none | `off` 2.2 x 0.7 x 0.8, a blue `deco` top. Crouching cover. |
| `piano` | none | The upright by itself, as in A2. |
| `bar-counter` | `l: num(6, 2, 10)` | As A2's. |
| `wanted-poster` | none | `deco`, default `y` 1.4, for walls. |

Already there and enough for the rest: `table`, `bed`, `bookshelf`, `counter`, `bench`, `rug`, `barrel`, `crate`, `crate-stack`, `sack`, `storage-rack`, `cell-bars`, `awning`, `banner`, `flower-box`, `brick-chimney`, `stovepipe`, `outside-stairs`, `plank`, `balcony`. **The barn needs no new piece**: `tall-house` with `finish: 'barn'` (`P/pieces/buildings.ts:13`), and the same in canvas colours for the camp's mess tent.

### 4.2 Package B: `P/pieces/gulch.ts`

In order of importance. The first five are structure; the rest is life.

**B1 `trestle-bridge`** ("Trestle bridge", Getting about). Main Street over the gulch; the hill.

- Fields: `l: num(20, 8, 30, 2)`, `w: num(10, 4, 12, 2)`, `h: num(4, 2, 6, 0.5)`, `clock: yes(false)`.
- The piece's zero is the **deck's top**. Deck a `box` `l` x 0.4 x `w`, from -0.4 to 0. The level gives `y` so that zero is at height 0 (5.3 in the skeleton: the middle is over the creek bed).
- Side trusses: `off`, 1.0 high, 0.2 thick, along both long edges, unbroken. Bents: `off` posts 0.4 square from `-h` to -0.4 at `x = +-(l/2 - 1)` and `+-5`, `z = +-(w/2 - 0.6)` only: nothing under the middle of the deck, so the creek and the low lane run clear. X-braces and a rail cap are `deco`.
- `clock`: an `off` post 0.8 square to 4.2 and a 1.6 m clock head on it (four faces, `deco` hands), a lantern hung from each side.
- It must be the same turned half round: build it with `for (const s of [-1, 1])` loops.

**B2 `mesa`** ("Mesa", Nature and rock). The high lane's rock.

- Fields: `w: num(24, 6, 30)`, `d: num(12, 6, 24)`, `h: num(5, 3, 8, 0.5)`.
- Flat walkable top at `h`, the full `w` x `d`; sides flush all round, so bridges, ladders and stairs meet it (as `butte` with `straight: 'nesw'`, `P/pieces/parts.ts:9`). Strata in 1 m bands of `K1, K2, K3, SEAM`, with thin `deco` ledges for relief. On top, two `off` cover rocks 1.6 x 1.2 x 1.2 at `(+-w/4, 0)`.

**B3 `falls-head`** ("Falls head", Landmarks). The rock at each end of the gulch: the waterfall at the head, the stamp mill at the foot. Story beat 5.

- Fields: `look: choice('falls', 'falls', 'mill')`.
- Solids, the same in both looks: a rock 24 x 10 x 5 (`x` -12 to 12, `z` -5 to 5), flush sides, walkable top at 5: the high crossing. On top: a 0.6 high `off` kerb along the south edge with a 3 m gap at the middle; two `off` blocks 2 x 1.2 x 1.5 at `(-6, -2)` and `(6, -2)`. In front, standing on the gulch floor: an `off` fin 1 x 4.5 x 5, `x` 5 to 6, `z` 6 to 11, from -4 to 0.5.
- How it sits: its front is 1 m back from the pit's end wall. The cavern's mouth comes out of that wall at the piece's `x` -2 to 2, `z = 6`, at -4.
- `falls`: a spring pool on top and a channel to the lip; the **curtain**, 4 m wide, in two `deco` sheets with `breeze: 0.25`: from 5 down to 0 against the rock face (`z` 5.1), and from 0.4 down to -4.6 against the pit wall (`z` 6.1), striped white and `#7fe0e0`. It hangs across the cavern's mouth: walk through it. A 0.5 m `deco` box with `emit: 'spray'` at its foot (0, -4.5, 7.2). A rainbow of five `glow` bands arching 6 m over the pool at `z = 9`. The fin is a split of red rock.
- `mill`: the same rock with a stamp battery on it: the two blocks are ore bins; a mortar box and five stamps at the lip (`deco`, each on a `rock` axle, `axis: 'lift'`, `swing: 0.5`, `rate: 2.4`, phases a fifth of a turn apart); a cam shaft on a `wheel` axle; an open timber roof on thin `deco` posts, its `off` slab at 8.5 or higher. The fin is the wheel's timber pier: `k.wheel(6.6, -1.3, 8.5, 2.6)` turns against it and dips into the mill pond (spray is automatic, 1.5). The mouth is the tail race.

**B4 `rock-outcrop`** ("Rock outcrop", Nature and rock). Cover in the outer lanes.

- Fields: `w: num(8, 3, 16)`, `d: num(6, 3, 16)`, `h: num(3, 1.5, 8)`, `seed: num(1, 0, 9, 1)`.
- Stacked strata slabs, the bottom one the full `w` x `d`, each above inset a little by a hash of `seed` and its number (not `k.rnd()`). **Every box `off`**. (A plain `butte` has a top to stand on and no way up, and the judge refuses it.)

**B5 `gulch-wall`** ("Gulch wall", Nature and rock). Strata on the pit walls.

- Fields: `l: num(10, 2, 30, 1)`, `h: num(4, 1, 6, 0.5)`.
- A facing 0.25 thick along `x`, its face to the south, standing on the gulch floor: bands of `K1, K2, K3, SEAM` with 0.1 m of relief. **All `deco`**: it must not narrow the floor or block the stairs. The raw wall behind is already terracotta (`soil`).

**The life**, mostly small:

| id | Group | Fields | What, and what is solid |
| --- | --- | --- | --- |
| `flume` | Landmarks | `l: num(12, 4, 30)` | A timber trough on brackets with a strip of water, to run along a gulch wall 1.5 m under the rim. All `deco`. Default `y` -1.5. |
| `open-grave` | Cover and props | none | Dressing for the `ladder-shaft` on Boot Hill. Four `off` things 0.35 square at `(+-1.4, +-1.5)`, where the mine lift's four posts are: a headboard 1.6 high lettered "R I P", a lantern post, two dirt mounds; a shovel and spoil heaps as `deco`. Story beat 4. |
| `winding-wheel` | Landmarks | `r: num(1.2, 0.6, 2)` | A sheave on a `wheel` axle and an A-frame, `deco`, to stand over `mine-lift-shaft` (its own headframe is 5.5 m). Default `y` 5.6. |
| `windmill-pump` | Landmarks | `h: num(5, 4, 8, 0.5)`, `look: choice('windmill', 'windmill', 'claim')` | A lookout: the solids of `k.tower` without its roof (legs, floor at `h + 0.3`, railing, ladder on the south). `windmill`: a mast to `h + 4`, twelve `deco` blades on a `wheel` axle (`r` 1.6), a tail vane, a pump rod on a `rock` lift. `claim`: a canvas awning and a claim flag with `breeze`. |
| `wagon` | Cover and props | `load: choice('canvas', 'canvas', 'coach', 'hay', 'open', 'ore')` | Bed `off` 3.4 x 1.5 x 1.7; for `canvas`, `coach`, `hay` an `off` top 3 x 1.3 x 1.6 on it. Wheels and shafts `deco`. Pair tall with tall and low with low across the banks. |
| `corral-fence` | Walls and forts | `l: num(8, 2, 30)`, `gate: yes(false)` | Posts `off`; two rails `deco` with a `k.barrier` 1.1 high: jumpable, and paint passes. `gate` leaves 2 m open at the middle. |
| `prospector-tent` | Buildings | `c: colour(CANVAS)` | An A-frame 3 x 3.4, open at both ends: two sides of stepped `off` slabs, 2 m clear inside. You can walk through it. |
| `sluice-box` | Cover and props | none | `off` 4 x 0.8 x 0.9 on legs, a strip of water (`deco`). |
| `gold-pile` | Cover and props | `n: num(1, 0.5, 2)` | Bars and coins, `deco` and `glow`, on an `off` core 1.2 x 0.6 x 0.9 times `n`. With `n` 0.5 or less, no core: a few loose bars for the trail. |
| `bedroll` | Furniture | none | Bedroll, coffee pot, tin cup. `deco`. |
| `dig-heap` | Mine and sewer dressing | none | An `off` mound 1.2 x 0.5 x 0.8 with a spoon. For the sides of rooms, not tunnels. |
| `boarded-drift` | Mine and sewer dressing | `w: num(2, 2, 6)` | Boards across an opening, broken through: planks from 1.9 up and a couple fallen below 0.4 (`deco`), jambs `off` at the sides. Put it 0.6 m inside the cavern, past the end of the drift's `tunnel` piece. Story beat 3. |
| `ore-tram` | Landmarks | `l: num(16, 6, 40, 2)`, `h: num(2.8, 2.4, 5)` | Rails on a low timber tramway at `h`, and a cart on a `train` axle that goes out, waits, and comes back. Build the `Track` by hand (`P/world.ts:8`): points 1 m apart out and back, times at 2 m/s with 4 s added at each end. All `deco`, overhead. |
| `tumbleweed` | Nature and rock | `l: num(40, 10, 120)` | A hidden box `l` long with `emit: 'tumbleweed'` (E3). Until E3 lands, also a still tumbleweed (`deco`, three crossed slabs in `#c9a66b`). |
| `sagebrush` | Nature and rock | `k: num(1, 0.5, 2)` | As `bush` (`P/kit.ts:441`) in sage. `off`, 0.9 high times `k`. |
| `cottonwood` | Nature and rock | `k: num(1.2, 0.6, 2)` | As `tree` (`P/kit.ts:428`) in yellow-green, its top box `emit: 'leaves'`: leaves by day, **fireflies at night**. For the creek's banks. |
| `vulture` | Nature and rock | `mode: choice('perched', 'perched', 'circling')`, `r: num(8, 3, 16)` | `perched`: a hunched 0.5 m bird, `deco`. `circling`: the bird set `r` from a `carousel` axle (`bob: 0.6`), wings spread. Default `y` 14. |
| `chickens` | Nature and rock | none | Three hens, `deco`, each on a `rock` axle (`axis: 'across'`, `swing: 0.5`, `rate: 3`, staggered). |
| `weather-vane` | Building parts | none | A rooster and arrow on a `carousel` axle (`bob: 0`). `deco`. |
| `rocking-chair` | Furniture | none | `deco` on a `rock` axle (`across`, `swing: 0.12`, `rate: 1.6`). |
| `camp-light` | Lights | none | Pushes one night-only lamp (`k.lamps`, 1.3) with no model: put it on a `campfire`. |
| `ambience` | Landmarks | `wind: yes()`, `coyote: yes()`, `whistle: yes()` | Hidden boxes with those `voice`s (E6). One on the map. |
| `meteor-shower` | Landmarks | none | A hidden box with `emit: 'meteors'` (E7). One on the map. |

Reused as they are: `golden-duck`, `treasure-chest`, `canoe`, `campfire`, `graves`, `twisted-tree`, `cactus`, `boulder`, `rubble-heap`, `mine-cart`, `rails`, `ore-seam`, `timber-prop`, `mine-frame`, `buffer-stop`, `barrel-store`, `hay-bale`, `log-pile`, `water-wheel`, `rope-bridge`, `stepping-block`, `lantern-post`, `hanging-lantern`, `festival-lights`, `well`.

### 4.3 Package B: the engine work

Sizes are estimates. In the order I would do them; E1 and E2 are the ones the map most needs.

| | What | Where | Lines |
| --- | --- | --- | --- |
| E1 | **Desert floor beyond the fence.** `floor: colour.optional()` in the surroundings; use it in place of the hard-coded green. | `P/surroundings.ts:40`; `P/land.ts:426` (`rgb(g.floor ?? C.grass)`) and `:649`; mention it in `P/levels/README.md` | 3 |
| E2 | **`rock` mechanism.** One case in `animate`: for `lift`, `position.y += swing * max(0, sin(rate * t + phase))`; else `setFromAxisAngle(up or along or across, swing * sin(...))`. Light its parts as a wheel's are, not as a fairground ride's. | `P/scenery.ts:47`; `P/bake.ts:418`; a case in `P/scenery.test.ts` like the wheel's (`:25`) | 5 + test |
| E3 | **Tumbleweeds.** `Outdoors` keeps the boxes with `emit: 'tumbleweed'`; `draw` rolls one along each box's long side at about 2.2 m/s with small hops, three crossed slabs turning by distance over radius, then starts it again. Day and night. | `P/scenery.ts:89-106`, `:108` | 14 |
| E4 | **The train on the far trestle.** A feature `{kind: 'train', x, z, turn, l, h}` set where the `viaduct` is: engine, tender, three cars, each a set of blocks with `motion = {...pivot, y: base + h + 1.2, kind: 'train', track, offset}`. The track is a straight line `l / 2 + 40` either way, out and back, with a long wait at each end out of sight behind the mesas (uneven `times`). `animate` already moves it (`P/scenery.ts:29`); `Motion` already allows it (`P/bake.ts:10`). **At night**, draw vista trains with a fog-free glowing material so the ghost train shows past the 65 m fog. | `P/surroundings.ts:32`; `P/land.ts:146` (new case), a steam puff as blocks above the stack; `P/scene.ts:1114-1117` (`night && kind === 'train'`: `MeshBasicMaterial({color: '#9fe8ff', transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false, fog: false})`); a case in `P/land.test.ts` | 40 + test |
| E5 | **A bigger sun and moon.** `disc` in the palette multiplies the disc's size. | `P/world.ts:60`; `P/scene.ts:889-918` (the `size` line) and where `skyDome` is called (`:1123`) | 6 |
| E6 | **Voices and the bell.** New `P/ambience.ts`: collects boxes with a `voice`; `tick(dt, ear, night)` counts each one down and plays it when due: `piano` and `creak` at their place through `sound()` when the ear is within 30 m; `wind`, `coyote` (night only) and `whistle` in the ears through `tell()`, panned; `hit(at)` returns the `bell` box that a point is on. Six new sounds. `arena.ts` builds it when the map is set, ticks it each frame, and in `impact()` rings the bell. | `P/ambience.ts` (new, about 45); `P/sounds.ts` (six sounds, about 50); `P/arena.ts:230`, `:311-316`, and the frame near `:612` (about 10); `P/ambience.test.ts` (new) | 110 + test |
| E7 | **Meteor shower.** A `Points` cloud like the fireworks' sparks (`nightShow`, `P/scenery.ts:171`), fog-free: every few seconds a streak with a short tail crosses a patch of sky. Only at night, only if the map has an `emit: 'meteors'` box. | `P/scenery.ts` (new function); `P/scene.ts:1105` | 35 |

About 215 lines in all, plus tests. If something must go: E7 first, then the far sounds of E6 (keep the bell and the piano), then E5.

After any of it: `node --test games/paintball/*.test.ts`, `npm run check`, `npm run lint`. E1, E4 and E5 change what other maps could look like only if they opt in; nothing existing should change, and `npm run pictures` should rewrite no other map's picture.

---
## 5. Surroundings

The whole block is already in `skeleton.json` and passes `land.test.ts` (under 700,000 triangles) and `scenery.test.ts` (keeps off the field, meets it level). Keep it; tune positions by looking (`shoot.ts ... over` and first-person shots from the trestle, the saloon balcony and the bell tower).

| Setting | Value | Why |
| --- | --- | --- |
| `base` | `canyon` | Stepped red-rock country rising away from the fence; ground above 3 m is banded in strata (`P/land.ts:9`, `:356`). |
| `seed` | `31` | Chosen by eye: low ground north and east, so the viaduct and the arch show. Any change moves every cliff: look again. |
| `water` | `-6` | Below everything: no sea. The only water is the creek. |
| `grass` | `#e0b070, #d9a866, #e6b877, #cf9a5a` | Required by the schema. **Not used for the far ground's colour today** (see `floor`). |
| `floor` (new, E1) | `#deae72` | The ground beyond the fence. Until E1 it is lawn green (`shots/over-330-day.png`), which is the worst thing in the skeleton's pictures. |
| `shore` | `#e6c58a` | |
| `rock`, `rock2` | `#c9683c`, `#b5693f` | Terracotta, and its shadowed seam. |
| `wild` | `cactus`, `thick: 0.3` | Saguaros, sparse. |
| `fence` | `post: 1.6, thick: 0.14, rails: [0.5, 1.1], c: '#8a5a36', wood: '#7a5232'` | A ranch's post-and-rail fence round the field. |

Custom models (`models`, blocks `[x, y, z, w, h, d, colour]`): `spire` (a 46 m rock needle), `mitten` (a 40 m butte with a thumb, after Monument Valley), `pump` (a still windmill pump with a tank), `wagon` (a covered wagon).

Features, by where they are seen from:

| Where | Features | Seen from |
| --- | --- | --- |
| North (the wow view up the gulch) | Two `mesa`s (-150, -215) and (165, -215) with a gap between; **`viaduct`** (8, -205), `l: 190, h: 18`: the far trestle, spanning the gap; `water-tower` (-98, -168) beside the line; `spire` and `mitten` beyond, in the gap | The trestle, both rope bridges, the gulch floor, the falls rock |
| East (the mine's side) | `arch` (175, -110), `headframe` (150, -165), a wagon `road` out of the east gate, a `wagon` on it, `spire`, `mitten`, a big `mesa` (330, 130) | The depot's tower, the camp |
| South | `village` (-30, 185), `style: 'frontier'`, 7 houses, no church: the next town down the creek; a `mesa`, a `spire` | The mill rock, Boot Hill |
| West (the ranch's side) | A wagon `road` out of the west gate, `pump` (-140, 60) and a `crops` field of wheat: the ranch's far pasture; `mitten`, `spire`, a long `mesa` | The bell tower, the ranch |
| Close in | Three `rocks` fields | Everywhere |

What moves out there:

- Today: nothing but the two flocks of dark birds every map gets by day (`P/scenery.ts:67`): they are the brief's distant vultures, for free. The `pump` is a still model on purpose: a `windmill` feature has four broad sails and reads as Dutch.
- With E4: add `{"kind":"train","x":8,"z":-205,"l":190,"h":18}` on the viaduct. By day a short freight crosses every minute or so; by night it is the ghost train (2.4).
- With E3 and Package B's pieces in the field: tumbleweeds across the street and the outer lanes; smoke from chimneys and campfires; the mill's wheel and stamps; the ranch's windmill; the ore tram.

Do not add: a `lighthouse`, `windmill`, `boat` or `balloon` (wrong place), or a second village in the north (it would crowd the view).

---

## 6. Palette and light

Golden hour: a low sun from the south-west, long shadows across the street, peach haze at the horizon under a still-blue sky. Tried in the engine, not guessed (`shots/street-day.png`).

| Field | Value | The nearest existing map | The difference |
| --- | --- | --- | --- |
| `sky` | `#58b7d8` | Castle Creek `#58b4ec`, Pirate Cove `#37baf0` | Dustier and greener: a warm evening sky, not a noon one |
| `fog` | `#ffd9b0` | Every other map is pale blue (`#b8ebff` to `#cfe4f2`) | **Peach.** The single biggest change: far mesas fade into warm haze |
| `sun` | `#ffd49a` | `#fff0d2` to `#fff3dc` everywhere else | Twice as amber |
| `hemiSky` | `#bfe3f2` | Pirate Cove `#c3e6ff` | Much the same: shadows stay blue and readable |
| `hemiGround` | `#e8a070` | Pirate Cove `#c5997b` | Stronger bounce from red earth: undersides glow |
| `azimuth` | `232` | Pirate Cove 222, default 239 (`SUNNY`, `P/kit.ts:9`) | South-west |
| `elevation` | `25` | **Every other map is 42.5 or more** | Shadows 2.1 times as long as the thing is tall: a 6 m saloon throws 13 m |
| `deep`, `shallow` | `#0c9fb0`, `#52e3d2` | Pirate Cove `#008fba`, `#4ce6cf` | Turquoise creek against terracotta: the complementary pair that carries the map |
| `disc` (E5) | `1.6` | none | A bigger sun, and a big moon |

Why 232 and 25: I also tried 262 at 27 (the sun straight down the street). The church tower's shadow then lies along the whole street and every shop front is in shade. At 232 the north row's fronts (bank, saloon) are lit, the south row's are in open shade with lit roofs, and shadows cross the street on a diagonal. Below about 22 the shadow map starts to streak on the flat ground. Fairness: the sun is behind red's left shoulder and in blue's right eye when each looks down the street; Pirate Cove (222) has the same lean and nobody minds, but it is in section 8.

Night needs nothing: `NIGHT` (`P/scene.ts:885`) is shared by all maps. The map's part is its lamps (2.4).

Ground and rock:

| Name | Hex | Use |
| --- | --- | --- |
| `ground` | `#e2a86a`, `#dcb072` | The field's two sands |
| `soil` | `#c0633a` | Pit and creek walls: the gulch is terracotta without any dressing |
| `lining` | `#a8603c` | Tunnel walls |
| FLOOR | `#d99a62` | Gulch floor, tunnel floors |
| STREET | `#dcae78` | Main Street (`road-or-plaza`) |
| BOARD | `#b98352` | Boardwalks, the trestle's deck |
| ROCK | `#c9683c` | Outcrops and mesas, with `K1 #d98c5a, K2 #c97a4b, K3 #e6a36e, SEAM #b5693f` for strata (`P/pieces/parts.ts:4`) |
| TIMBER | `#7a5232`, dark `#5e3f28` | Trestle, headframe, fences |
| SAGE | `#9fb08a`; cottonwood `#c9d86a`; saguaro `#5fa06a` | Plants |
| BRASS, GOLD | `#d9a441`, `#f2c14a` (glowing) | Bell, the trail |
| INK | `#4a3628` | Sign lettering |

Buildings, pastel and each lot its own, so every front is a landmark:

| West bank | Colour | East bank (its twin) | Colour |
| --- | --- | --- | --- |
| Church | WHITE `#f7f1e3`, roof `#6f8fb0` | Depot | PEACH `#f7c59f`, roof `#8a5f3c` |
| Barber | SKYBLUE `#a4d4ee` | Smithy | LILAC `#cbb6e6` |
| Bank | BUTTER `#f6dc8a` | Assay office | MINT `#a8e0c4` |
| Saloon | SALMON `#f4a58c` | Hotel | SKYBLUE `#a4d4ee` |
| Livery | PEACH `#f7c59f` | Telegraph | BUTTER `#f6dc8a` |
| Sheriff | MINT `#a8e0c4` | General store | SALMON `#f4a58c` |
| Doc | LILAC `#cbb6e6` | Gazette | WHITE `#f7f1e3` |
| Barn | BARN `#c8402f`, white trim | Mess tent | CANVAS `#efe3c2` |

Trim is WHITE everywhere. The one saturated red is the barn; the one saturated cool is the water. Team colours appear only on the bases' own banners.

---

## 7. Registration checklist

In this order. Steps 1 to 3 are the builders'; the rest is the level author's. `N` is the map's place in the lists: **9** (the tenth), unless Lantern Express has landed first, in which case it is 10 and every list gains its line after that map's.

1. **Step 0** shared types (4, top), then Package A and Package B. Each adds its line to `P/pieces/index.ts:2-11`.
2. Each package: `node --test games/paintball/pieces.test.ts games/paintball/scenery.test.ts games/paintball/land.test.ts`, `npm run check`, `npm run lint`.
3. Package B, after its engine work: the whole of `node --test games/paintball/*.test.ts`.
4. `P/levels/gold-rush-gulch.json`: from `/tmp/gold-rush-gulch/skeleton.json`. Swap the stand-ins for the new pieces (3.10's table), dress, add `floor` and the `train` feature to the surroundings, `disc` to the palette. While it is still outside the lists, check as you go: `node /tmp/gold-rush-gulch/tools/judge.ts games/paintball/levels/gold-rush-gulch.json` and `sh /tmp/gold-rush-gulch/tools/tests.sh games/paintball/levels/gold-rush-gulch.json`.
5. `P/maps/index.ts`: `import goldRushGulch from '../levels/gold-rush-gulch.json' with { type: 'json' };` after line 11, and `goldRushGulch` at the end of `levels` (line 14).
6. `P/maps/files.ts:2`: `'gold-rush-gulch'` at the end of `FILES`.
7. `P/rules.ts:8`: `'Gold Rush Gulch'` at the end of `MAP_NAMES`. **Leave `LARGE` (line 10) alone**: 192 x 144 is 27,648 m2, not large, 16 seats. `INFO.about` at `:37` says "ten blocky maps ... four of them huge": it is already out of date (nine maps, five large) and becomes true as to the count; mention this map in it if the director wants.
8. `P/music.ts:10-26`: a line at the end of `SONGS`: `{ name: 'fistful-of-paint', bpm, root, loop: SAMPLES / 44100, scale }`. The numbers are the composer's: `bpm`, key and scale from `music/paintball/fistful_of_paint.py`; `SAMPLES` is the loop length the renderer prints (`music/paintball/README.md:9`), and it must match to the sample. `layersFor` (`:30`) needs a case only if the song's layers come in at other levels than the default.
9. `P/songs/fistful-of-paint-1.mp3`, `-2`, `-3`, `-4`, `-end.mp3`: they are in the folder now, untracked (the composer's). `P/recordings.ts:5` finds them by glob. `tension.test.ts:80` fails if `SONGS` and `MAP_NAMES` differ in length or a file is missing: **if the song is not ready, point the new line at an existing song** (`warpath`), as four maps already share songs.
10. `P/songs/CREDITS.md`: add the song if it uses instruments not already credited (ask the composer).
11. `P/manifest.ts:9-19`: a line at the end of `ABOUT`, for example `'A gold-rush town either side of a turquoise gulch, with a bank job to follow underground'`.
12. `npm run pictures -- gold-rush-gulch` (about 2 minutes for one map; needs a graphics card): writes `P/maps/pictures/gold-rush-gulch.webp`. Open it. If the default view from the south-east hides the gulch, add an entry to `OWN` in `scripts/paintball-pictures.ts:18` (try `{ yaw: 0.35, el: 0.6 }`). `pictures.test.ts` fails without the file.
13. `npm run bytes`: rewrites `docs/bytes.json` (the size scoreboard). Commit it.
14. All of: `npm run check`; `npm run lint`; `node --test games/paintball/*.test.ts` (about 3 minutes: `robot.test.ts` and `flags.test.ts` are the slow ones); then `npm test`; and `npm run e2e` if the director wants the browser run (`e2e/load.spec.ts` walks every map in `MAP_NAMES` and `FILES`).

Which test catches what, for the level:

| Test | Fails when |
| --- | --- |
| `level.test.ts` | The file does not match the schema, a piece or field is unknown or out of range, `MAPS` and `FILES` disagree (`:134`), or the judge finds a problem |
| `nav.test.ts` | `MAPS` names differ from `MAP_NAMES` (`:65`); the robots' paths break |
| `base.test.ts`, `behind.test.ts`, `spawns.test.ts` | A base is blocked or overlooked; a spawn can be shot from behind cover it cannot see; fewer than 16 everyone-for-themselves spawns, or eight picked in turn see each other |
| `night.test.ts` | Fewer than 30 lanterns in the open air; a lantern inside something solid |
| `ring.test.ts` | The closing ring (last-team-standing) strands anybody |
| `tunnels.test.ts` | **Anything**, solid or decoration, between 0.5 and 1.8 m up within 0.3 m of the centre line of a `tunnel`, `crawlway` or `ramp`. Dress tunnels on their walls and overhead only |
| `flags.test.ts`, `robot.test.ts` | Robots cannot take a flag home, get stuck, or never go underground and upstairs |
| `land.test.ts`, `scenery.test.ts` | Over 700,000 triangles; scenery inside the field or a step at the fence |
| `tension.test.ts`, `pictures.test.ts` | A song or its files, or the picture, is missing |

---

## 8. Risks and open questions

Things that will bite, most likely first:

1. **Dressing breaks the spawns.** The 24 everyone-for-themselves spawns were chosen so that none sees another across the bare skeleton. New buildings mostly help, but swapping stand-ins moves things. Run `tests.sh` after each batch; if `spawns.test` fails, `node /tmp/gold-rush-gulch/tools/ffa.ts LEVEL.json` finds a fresh set (it prints the west half; `skeleton.ts` shows how they are twinned).
2. **`y` over the gulch and under the knolls.** `y` is measured from the surface under the piece's middle (1.1). Over the creek that is the bed, about -5.3, and it differs by a few centimetres from cell to cell; under Boot Hill it is the knoll. Never copy a `y` from one place to another: `node /tmp/gold-rush-gulch/tools/height.ts LEVEL.json x,z`. The creek's bed can also come out one cell different between the banks where a course point falls exactly on a cell edge; the judge's numbers have shown no effect, but re-check after touching the `creek`'s course.
3. **The solids of twinned looks must match** (4, rules). The judge will not catch a bar counter on one bank and none on the other: only the fairness numbers drifting will. After the stand-ins are swapped, `judge.ts` should still print the same mean distance to the hill for both teams to a tenth of a metre. It is 88.2 and 88.2 now.
4. **`pieces.test.ts` at the extremes.** Every number at its least and most with every `look`. The stepped false front and the porch posts are where a box will come out with no width: clamp.
5. **Step 0 is a dependency between the packages.** If it is not in first, Package A cannot use `rock` axles or `voice`. Fallback: A leaves the doors, keys and bell still, and B adds the three flags afterwards (six lines in `frontier.ts`).
6. **E6 is the largest and least certain engine item**: there is no ambient or positional looping sound today, and six sounds have to be synthesised to sit with recorded music. It is separable: the bell alone is about 20 lines (`impact()` hook and one sound). Decide before Package B starts whether the rest is in.
7. **The night fog ends at 65 m** (`P/scene.ts:1072`). Nothing beyond the fence is seen at night unless it is drawn fog-free: the ghost train (E4) and meteors (E7) are; the mesas are silhouettes against the stars only where they break the skyline. Do not promise more of the night vista than that.
8. **The far trestle is partly hidden by the canyon's own cliffs from some places on the ground** (seed 31). It reads from the trestle, the rope bridges and anything 3 m up; from the street it is hidden by the falls rock, which is right (the reveal comes as you step onto the bridge). If the level author moves the falls rock or changes the seed, look again.
9. **Particle and axle budgets.** Leaves, fireflies, spray and tumbleweeds share one batch of 256 boxes (`P/scene.ts:989`), smoke one of 64 (`:990`): at most nine smoking chimneys in sight, and keep `cottonwood`s to about eight. Every axle is its own draw call: chickens, keys and stamps add up. Aim for under 60 axles on the map.
10. **The sun slightly favours red** down the street (6). If playtests show it, raise `azimuth` to 250: the shadows shorten across the street but the glare evens out.
11. **`k.rnd()`** is one stream a level: any piece that uses it for something solid differs between twins. `boulder`, `rubble-heap` and `cactus` are existing pieces to check before pairing them as cover; `rock-outcrop` (B4) exists because of this.
12. **Triangles.** The surroundings are at about 60 per cent of `land.test.ts`'s limit. The `train` feature is small; more mesas are not.
13. **`docs/bytes.json` and the first-load size.** New piece files are in every player's first download whatever map they play. The lettering table is reused, not copied, for this reason.
14. **Lantern Express.** The other map has a walk-through train. Here the only train is 200 m away on a bridge and the depot is a stagecoach stop. The overlap to watch is in shared files: `P/pieces/index.ts`, `P/maps/index.ts`, `P/maps/files.ts`, `P/rules.ts`, `P/music.ts`, `P/manifest.ts`, `P/world.ts`. Every edit here is one appended line, to keep merges trivial; whoever lands second takes place 10.
15. **The scratch pictures are not the game.** `shoot.ts` at night draws a stray white wedge near the middle of the map (the torch beam of a player who is not there), has no players, and its overview lifts the fog. Judge night by the first-person shots.

Open questions for the director:

- **The crawl.** The brief's dig is a crawl; here it is a 2 m slot to walk (2.1). A true `crawlway` exists (1.2 m high) but robots treat it as slow and it makes the secret lane a trap. Say so if the crawl matters more than the lane.
- **The hill on the trestle** round the town clock, not at a well (2.2). The well can stand in the ranch yard as dressing.
- **The headframe keeps a ladder**, with a winding wheel turning for show, in place of a working cage (2.2): it is the twin of the open grave, and a lift on one bank only cannot be made fair.
- **Is E6 in, and E7?** (4.3.) My advice: bell and piano in, the far sounds if there is time, meteors cut.
- **Ten maps in the settings.** Nothing in the code limits the count, but the showcase has not been looked at with ten (or eleven with Lantern Express).
- **The name of the saloon and the bank** on signs is limited to the lettering there is (no Q, X or digits): "LUCKY HORSESHOE" fits only on the 13 m front at 0.2 m letters; "SALOON" reads better. I have specified the short words.

---

## Appendix: the tools, exactly

All from the repo root. None writes in the repo.

```sh
# Regenerate the skeleton (only if you keep the generator as the source)
node /tmp/gold-rush-gulch/tools/skeleton.ts

# The judge: problems, fairness numbers, what was reached. 1 second.
node /tmp/gold-rush-gulch/tools/judge.ts [LEVEL.json]

# The repo's per-map tests on a level outside the repo's lists (it takes Pirate Cove's place in a scratch copy of maps/index.ts)
sh /tmp/gold-rush-gulch/tools/tests.sh [LEVEL.json]                       # base, behind, spawns, night, ring, tunnels: 20 s
sh /tmp/gold-rush-gulch/tools/tests.sh LEVEL.json games/paintball/land.test.ts games/paintball/scenery.test.ts games/paintball/flags.test.ts games/paintball/robot.test.ts   # 1 minute

# Pictures, each by day and by night, into /tmp/gold-rush-gulch/shots/ (--out DIR to change; --day or --night for one; --size 1920x1080)
node /tmp/gold-rush-gulch/tools/shoot.ts LEVEL.json plan plan:2.5          # floor plan with a 10 m grid; cut at 2.5 m to see inside
node /tmp/gold-rush-gulch/tools/shoot.ts LEVEL.json over over:20           # the whole map from the air, looking north-west (330) or along a compass heading
node /tmp/gold-rush-gulch/tools/shoot.ts LEVEL.json street@-30,0,90 belfry@-58.5,0,90,-8,7.3
#   NAME@x,z,heading[,pitch[,feet height[,fov]]]: through a player's eyes. heading 0 north, 90 east; pitch up is positive;
#   feet height defaults to the bare ground there (give -4 underground, 3 on a roof).

# Heights at a place (for y), a fresh set of spawns, a text plan, the piece catalogue
node /tmp/gold-rush-gulch/tools/height.ts LEVEL.json -36,13 0,0
node /tmp/gold-rush-gulch/tools/ffa.ts LEVEL.json
node /tmp/gold-rush-gulch/tools/ascii.ts LEVEL.json
node /tmp/gold-rush-gulch/tools/catalogue.ts tunnel ladder
```

`shoot.ts` starts the repo's own Vite server on a spare port, opens the repo's Playwright Chromium on the graphics card, and draws the level with the game's real `scene.ts` and `bake.ts`: what it shows is what the game draws, without players or the screen's overlays. About 5 seconds a run whatever the number of shots. The official map picture is a different, path-traced thing (`npm run pictures`, section 7).
