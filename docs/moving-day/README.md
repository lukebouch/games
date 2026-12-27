# Moving Day: design and build contract

Friends run an incompetent moving company. In three minutes, empty the house and pack the truck.

This is the brief for whoever builds it. Numbers are starting points to tune by playtest. Rules, names and types marked **contract** are what the parts agree on: change them only with everyone who uses them.

## What makes it funny

1. **Real shapes, simple hands.** Furniture is solid and awkward. All anyone can do is walk, grab and heave. The jokes come from two people steering one sofa.
2. **Every disaster is also a plan.** Out of the window is faster. So is through the wall. Each has a price, shown the moment it is paid.
3. **Nobody is ever stuck.** One person can always drag anything, slowly. Friends make it quick, never merely possible.
4. **Read it from the sofa.** One fixed camera shows the whole job, so a TV, a phone and a passer-by all see who is about to let go of the piano.

Everyone is on one crew. The rivalry is in the awards at the end.

## A match

| Phase | Seconds | What happens |
| --- | --- | --- |
| `ready` | 4 | The house, the customer's note and the count-in. Nobody moves. |
| `play` | 120, 180 or 240 | Carry, throw, pack. |
| `away` | 7 | The truck pulls off. Run for it and jump on. |
| `over` | 9 | Invoice, stars, customer's review, awards. |

The match goes from `play` to `away` when time runs out or when someone drives off. If nothing is left to load and everyone is aboard, it leaves at once.

## The world (**contract**)

`x` is east, `y` is south, `z` is up, in metres. Physics is 2D bodies in plan, each with a height. Houses are **split-level: no floor ever lies over another**. The upper floor is at the back (north), 2.4 m up, and the lower floor in front. One height for each `(x, y)` keeps physics cheap and hides nothing from the camera.

```ts
// house.ts: plain data and pure functions, no DOM, no three.js
type Rect = { x0: number; y0: number; x1: number; y1: number };
type Ground = Rect & { kind: 'floor' | 'stairs' | 'grass' | 'path' | 'road' | 'deck' | 'water'; paint: number;
  z: number; z2?: number; along?: 'x' | 'y' };           // a slope goes from z at x0 or y0 to z2 at x1 or y1
type Panel = Rect & { kind: 'brick' | 'plaster' | 'window' | 'rail' | 'riser'; z0: number; z1: number };
type Spot = { x: number; y: number; a: number; for: ItemKind[] };
type House = { name: string; w: number; h: number; ground: Ground[]; panels: Panel[]; spots: Spot[]; starts: {x,y}[];
  truck: { x: number; y: number }; pet: 'cat' | 'dog' | 'goose'; nav: Node[]; rooms: { name: string; at: Rect }[] };
heightAt(house, x, y): number
```

- A body hits a panel when their heights overlap by more than a 0.3 m step. A `riser` is the cliff under the upper floor's edge.
- A doorway is a gap 1.1 m wide with door-frame panels beside it. There are no hinged doors.
- Long plaster walls are cut into panels about 1.2 m long, so that a hole is a hole and not a missing wall.

| Panel | Hits to break | Costs |
| --- | --- | --- |
| `window` | 1 | $60 |
| `rail` | 1 hard or 2 soft | $80 |
| `plaster` | 3 hard. Cracks show after each | $40 a crack, $200 for the hole |
| `brick`, `riser` | never | $0 |

Broken panels are open to everyone and everything for the rest of the match.

### The truck

It stands in the street on the right, tail to the west, with an open-topped bed 5.4 by 2.5 m, 0.9 m up, walls on three sides, and a ramp 2 m long. The cab is at its east end, and it drives off east.

- Something is **aboard** when its middle is in the bed and it is resting. The bed holds about 1.4 times the floor space of a normal job, so careless packing runs out of room.
- Small items stack: in the bed they pass over furniture, collide only with one another and the walls, and are drawn on top.
- Letting go of something on wheels on the ramp or stairs lets it roll back down.

## Movers (**contract**)

```ts
type Control = { dx: number; dy: number; grab: boolean; heave: boolean; turn: number };  // dx, dy -1..1; grab and heave held; turn -1 | 0 | 1
```

| | Keyboard | Controller | Touch |
| --- | --- | --- | --- |
| Walk | WASD or arrows | Left stick, D-pad | Drag on the left |
| Grab, let go | Space, E or click | A | Grab |
| Heave | Shift, F or right click | X, RT | Heave |
| Turn it | Q and R, or the wheel | LB, RB | Turn, only while carrying alone |

- **Grab** is a press, not a hold. It takes the best thing within 0.9 m in front, and the hands stay at that point of its edge. Press again to let go. The thing about to be grabbed is outlined with how many it wants.
- **Heave** does what the moment needs. All of it is on one button because the same instinct lies behind each: *push harder*.
  - Small item: hold to wind up (0.7 s), let go to throw in an arc. At the far end of a wind-up it goes about 7 m.
  - Big item: everybody holding it shoves in the way they walk. Heaves within 0.35 s of each other add up, and "HEAVE!" grows with each. This frees jams, breaks walls and sends things down the stairs.
  - Empty hands: a shoulder barge that knocks movers loose and catches pets.
- Walking is 4.2 m/s, radius 0.35 m. Nobody runs faster than a thrown vase.
- **Flattened**: hit by something heavy and fast, or fallen from a height, a mover is out for 1.2 s, pancaked, then pops back up. Whatever they held is dropped. Nobody dies.

### Carrying

- One pair of hands on a light item: it is fixed in front of the mover and turns with them.
- Two or more: each is pinned to their own point, free to pivot. Where each walks decides how it swings.
- `need` is how many hands an item wants, never more than the crew has. With enough hands it is lifted. With too few it drags at 0.35 of the speed for each hand missing. Pips over it show `●○`.
- Speed also falls with weight, from 0.95 of a walk (a box) to 0.6 (a piano).
- The grip breaks if the item is dragged more than 0.6 m from the hands, or its holder is flattened.

### Jams

When something touches both sides of a gap, is being pushed, and has moved under 0.1 m in 0.5 s, it is **stuck**: the item shudders, "STUCK!" is stamped on it, and arrows show the way out. Backing off and straightening it always works. So does a heave from all holders, which pops it through for a cracked frame ($40) and a scuff on the item. A lone mover's second heave always works, so nobody is trapped behind a sofa.

## Things to move (**contract**)

Sizes are length by depth by height. `tough` is the impact in m/s it shrugs off, and `frail` the condition (of 100) lost for each m/s more.

| Kind | Size | Need | Worth | Tough | Frail | What is special |
| --- | --- | --- | --- | --- | --- | --- |
| `sofa` | 2.1 × .9 × .8 | 2 | 260 | 6 | 5 | Soft. Made for doorways 1.1 m wide, only straight |
| `mattress` | 2 × 1.3 × .3 | 1 | 120 | 99 | 0 | Soft. Things that land on it are unhurt and bounce |
| `piano` | 1.6 × .7 × 1.2 | 3 | 600 | 3 | 9 | Wheels. Each bump plays notes in the key of the song |
| `fridge` | .8 × .8 × 1.8 | 2 | 320 | 4 | 7 | Wheels. Door flaps, sheds food magnets |
| `wardrobe` | 1.3 × .65 × 2 | 2 | 220 | 4 | 7 | Topples flat on a heavy hit |
| `bath` | 1.7 × .8 × .6 | 3 | 280 | 8 | 3 | Best battering ram. Sloshes |
| `table` | 1.5 × .9 × .75 | 2 | 160 | 4 | 6 | |
| `clock` | .55 × .4 × 2 | 2 | 340 | 2 | 16 | Bongs |
| `tv` | 1.3 × .25 × .8 | 1 | 280 | 1.5 | 22 | Goes on showing something as it cracks |
| `mirror` | 1.1 × .12 × 1.5 | 1 | 180 | 1 | 40 | Seven years' bad luck |
| `rug` | 2.3 × .3 × .3 | 1 | 90 | 99 | 0 | Rolled up. Long and always in the way |
| `chair` | .55 × .55 × .9 | 1 | 50 | 4 | 6 | |
| `lamp` | .4 × .4 × 1.4 | 1 | 80 | 2 | 18 | Lit until it breaks |
| `box` | .5 × .4 × .4 | 1 | 40 | 5 | 5 | Small. Labelled with something daft |
| `vase` | .3 × .3 × .5 | 1 | 220 | .8 | 60 | Small |
| `fishbowl` | .35 × .35 × .35 | 1 | 200 | 1.5 | 30 | Small. The fish has opinions. It survives everything |
| `plant` | .4 × .4 × .9 | 1 | 50 | 3 | 12 | Small |
| `gnome` | .25 × .25 × .5 | 1 | 30 | 3 | 15 | Small. Turns to face whoever isn't looking |

- Condition pays: worth × condition. At 0 it is a wreck, worth a tenth, still to be moved.
- A 2.4 m fall lands at about 7 m/s, so a sofa scrapes through, a fridge suffers and a TV is finished, unless the mattress went first.
- Landing on something soft halves the impact on a sofa and removes it on a mattress.
- A job has 9 items for one, then 3 more a head up to 28, with one showpiece (piano, clock, bath or TV) for every two movers. Counted by the seats at the start, robots included. The bed is checked to have room.

## Pets

One a house, drawn from its data. Bring it to the cab for $150. If it gets off the lot it is gone, for −$150, and a "LOST" poster goes up.

- **Cat** sleeps on the furniture, adding nothing but judgement. A crash within 5 m sends it bolting for the nearest way out, doors, windows and new holes alike. It wriggles free after 6 s of being held.
- **Dog** wants to help: it takes small items and runs laps of the garden. Grab either end to get it back.
- **Goose** chases whoever carries the most valuable thing. A bite makes them let go. A barge sees it off for 8 s.

## Leaving early

- The keys come once half the job's worth is aboard, or in the last 45 s. Until then the cab says why not.
- Grab the cab door to get in. The engine coughs, the horn blows, and everyone sees "ANNA IS LEAVING! 5…" with the count. Grab again to get out. Anyone else can grab the door to haul the driver out, which also locks that person out of the cab for 10 s.
- At zero the truck goes. In `away`, what is aboard stays fixed to the bed, anything still on the ramp falls off, and movers can sprint after it and leap on, or throw one last box in.
- Time left pays 0.25% of the job's worth a second, but only with 80% of it aboard. Left behind costs $50 each and gets you a small sad figure in the road on the invoice.

## The bill

```
  goods delivered     worth × condition of what is aboard
+ speed               0.25% of the job a second, with 80% aboard
+ pet                 $150
− the house           panels and frames, capped at half the job's worth
− pet lost            $150
− crew left behind    $50 each
```

Stars go by the total over the job's worth: 5 from 0.90, 4 from 0.72, 3 from 0.52, 2 from 0.30, else 1. `result` is one short line, such as `★★★★☆ $2,140: “They left through the wall.”` The review is chosen from what really happened, worst or oddest first. The room's best for each house is kept from match to match and beaten with a "NEW RECORD" stamp.

Awards, one each at most, from tallies: Heavy Lifter, Butterfingers, Human Wrecking Ball, Interior Decorator (holes), Window Shopper, Doormat (flattened), Pet Person, Getaway Driver, Left Behind, Employee of the Month.

Prices pop up where they happen the moment they happen: green stickers as things go aboard, red as they break. The total is always on the clipboard.

## What makes the next match different

- Three houses, and spots dealt afresh from what each will take.
- A **customer's note** each match, on a card in `ready` and pinned to the clipboard after:
  - *Just mopped*: floors are slippery and let-go things slide.
  - *It's raining*: grass and road are slippery, and the way out matters.
  - *Grandma's vase*: one vase is worth $900.
  - *Walls like paper*: plaster breaks in one hit, at half the price.
  - *Light sleeper next door*: crashes over a limit bring the neighbour to stand in the front path for 8 s.
  - *Big tipper*: speed pays double.
  - *Collector*: twice the gnomes, and a bonus for all of them.

## Houses

Lots are about 28 by 18 m. In each: a slow safe way, a quick costly way, one obvious choke point, and two or more ways to every room once things are broken. The truck is always bottom right.

1. **Number 9.** The one to learn on. Bedroom, bathroom and study above. Hall, living room and kitchen below. One staircase down the middle to the front door. A landing rail to throw things over, and an east bedroom window above the lawn nearest the truck. Cat.
2. **The Long Thin House.** Rooms strung along a corridor 1.3 m wide with two right-angle turns, stairs at the far west end. Plaster between the rooms makes a straight line for anyone who will pay for it. A back alley runs along the north side, long but wide, reached by windows. Dog.
3. **The Houseboat.** Two decks, rails all round, and a gangplank 1.7 m wide to the quay. Things in the water come up on the slipway 3 s later, soaked, at 0.4 of their condition. Movers climb out there after 2 s. Goose.

### Big crews

A crew of nine or more at the start, robots included, gets a pair of the same house, 22 m apart on a lot of 50 by 21 m. `houses/pair.ts` makes it from the single house.

- Each house is dealt as a job for half the crew, so sixteen movers have 56 things to move. The bed is 10.8 m long, and each half of the deal is checked to fit half of it.
- The truck stands in the middle of the street, about as far from one front door as the other. There is one pet, one slipway and one of Grandma's vases.
- It is settled as the match starts. People who join later squeeze into the lot there is, up to sixteen.
- `View.house` counts the three houses and then the three pairs. Records are kept for each.

## Settings

`house` (Surprise me −1, then each), `time` (2, 3, 4 minutes; 3), `robots` (Fill the crew to three −1, None 0, 1, 2, 3, 7, Fill every seat 15; −1), `notes` (Surprise 1, None 0). Players 1 to 16.

## Look: a cardboard diorama

Someone built the whole street out of a cardboard box, on their desk, on a green cutting mat.

- **Ground**: teal-green cutting mat with a pale grid, ruler ticks along its edge, and a pencil, scissors and a roll of tape lying around it as scenery at the scale of a desk.
- **House**: walls of white-faced card, cut away at 1.0 m, whose top edge shows brown corrugation. Floors in flat coloured paper, one colour a room: coral, butter, mint, sky, lilac. Grass is torn green crepe. Water is blue cellophane.
- **Things**: folded card and paper with a little thickness, in saturated paint, each a silhouette that reads at 40 px. Repairs are strips of brown tape. Damage adds torn corners, tape crosses and then a crumpled wreck.
- **Movers**: cardboard-tube bodies in overalls of the seat's colour, a cap with a peak that shows which way they face, big mitten hands that really touch what they hold. Legs scurry. Under strain they lean and shake.
- **Truck**: a carton on wheels. Flaps for a tailgate, "FRAGILE" upside down on the side.
- **Light**: one warm desk lamp from the upper left with soft shadows, cool fill. No outlines, no gloss.
- **Words**: Stardos Stencil for stamps and Courier Prime for paperwork, both already installed. Shipping labels, a clipboard, an invoice with a rubber stamp. Never a rounded game panel.
- **Motion**: things are light, quick and a bit too springy. A broken panel tears and folds down. Honour reduced motion.

Brown stays in edges and tape. If a screenshot looks brown, it is wrong.

**Camera**: from the south, about 52° down, narrow field of view (28°). It holds the whole lot on anything 900 px wide or more, for spectators and TVs always. With a pair of houses a player's camera shows about 30 m of the street and follows them. On smaller screens it follows you, never nearer than showing 14 m across, with an arrow at the edge for the truck. No player turns it.

## Sound

Card, tape, squeaky shoes, grunts, and a piano that suffers in tune. Lopsided ragtime for two written songs (`writtenStyle` in `shared/music.ts`), with a faster, higher version for the last 30 s and for the truck pulling away. The horn, STUCK creak, glass, heave grunt and price stickers must each be told apart with eyes closed. All synthesized. No downloads.

## How it is built (**contract**)

The server owns everything. Browsers run the same `physics.ts` ahead of it on their own controls.

```ts
// physics.ts: pure and deterministic. No luck, no clock, nothing outside World, House and controls.
type Mover = { id; color; x; y; z; vx; vy; vz; face; hold: number /* item id or 0 */; hx; hy /* hands, in the item's frame */;
  wind; flat; rest; cab: boolean; aboard: boolean } & Control;
type Item = { id; kind: number; x; y; z; a; vx; vy; vz; w; hp; stuck; asleep: boolean; wet: number; aboard: boolean };
type Pet = { kind; x; y; z; vx; vy; face; mood; by: number };
type World = { movers: Mover[]; items: Item[]; panels: number[] /* hits taken; -1 broken */; pet: Pet | null; truck: { x: number; go: number }; mods: Mods };
step(world: World, house: House, control: (id: number) => Control, dt: number): Hit[]
```

- Circles and turned boxes against fixed boxes. Sequential impulses with position correction, two substeps, at most 8 passes. Contacts in a fixed order. Bodies at rest sleep and cost nothing. Hands are a pin joint, or a weld for one pair on a light item.
- `Hit` says what physics did (`thud`, `crack`, `break`, `fall`, `grab`, `drop`, `throw`, `heave`, `stuck`, `free`, `flat`, `splash`). `match.ts` turns hits into money and events.
- Predict the whole world with `Predictor` and `Smooth`, on a copy. `rounded` state from the wire must be enough to go on from. A budget: one step of a full house under 0.25 ms on average, and ten steps replayed within 4 ms in a browser. If that can't be met, predict only you, what you hold, who else holds it and what that touches.
- What costs money or can't be taken back, such as breaking a panel or losing condition, is shown when the server says so. Movement, grabs and lets-go show at once.
- Views carry everything, nothing is secret, and sleeping items don't change, so patches stay small. Aim for under 25 KB/s a player with 8 people. Use a `wire` only if measured to need it.
- Robots use the same controls and see what everyone is sent. In order: join a person whose item lacks hands and follow their lead, fetch what fits one pair, pair up on something big, get the pet, get on the truck in the last 10 s. They go by `house.nav`, line long things up before a doorway, back out when stuck for 2 s, never drive and never throw anything breakable. They also drive for whoever drops out.
- A newcomer takes over a robot, or gets a seat of their own if there is room. A dropped holder keeps holding until their robot takes over.
- three.js only in `street.ts` and what it loads, and only `client.ts` may load that.

### Files and who owns them

| Part | Owns, in `web/games/moving-day/` |
| --- | --- |
| **0. Contract** (alone, first) | `npm run new -- moving-day`, then `rules.ts`, `input.ts`, the types in `house.ts` and `physics.ts`, `items.ts`, stubs that type-check |
| **1. Simulation** | `physics.ts`, `match.ts`, `bill.ts`, `predict.ts`, `journal.ts` and their tests |
| **2. Places and minds** | `houses/*.ts`, `house.ts` functions, `robot.ts`, `pets.ts` and their tests |
| **3. Picture** | `street.ts`, `scene.ts`, `models.ts`, `paper.ts`, `camera.ts`, `client.ts` |
| **4. Page and sound** | `hud.ts`, `invoice.ts`, `style.css`, `sounds.ts`, `music.ts`, `tutorial.ts`, `icon.svg`, `art.svg` |
| **5. Integration** (after 1 to 4) | `games/server.ts`, `games/shelf.ts`, `shared/test/*`, `scripts/*` plans, `e2e/*`, the README's section |

Moving Day goes third on the shelf, after Splashdown.

### What has to be shown to work

- Every item in every house can be got from every spot it may be dealt to into the truck, without breaking anything. Tested by moving its shape along the way out, not by eye.
- The same world and controls give the same world, on the wire's rounding, over 60 s. Nothing is ever not a number, nobody ends up inside a wall, and nothing leaves the lot.
- A sofa taken square to a door goes through, one taken askew sticks, and a stuck one comes free both ways.
- A lone person with no robots can deliver any one item. Three robots alone earn 2 to 4 stars in each house.
- Two browsers at 80 ms ± 20 ms on one sofa agree in the end, and neither sees it jump more than 0.3 m.
- The contract tests, `check`, `lint`, the game's tests, and its e2e rows on keyboard, controller and touch, with a spectator.
- Looked at: 1000 × 700, a phone both ways up, and `/tv`. Played: one person with robots, then two browsers.

### Playtest questions

Did two people laugh at or shout about one item within 30 s? Did anyone wonder why something wouldn't move? Was a window or a wall ever the *right* choice, and ever the wrong one? Does leaving early start an argument? Does the invoice explain the stars?

## Working on it

This Mac is shared and has 16 GB. Check load and memory before anything heavy. Take `/tmp/bonus-room-heavy.lock` with `mkdir`, write the thread and PID inside, and remove only your own when done. One worker, one browser, targeted tests, small batches of simulated matches, and never a build, suite, install or render beside another. When told to hold, stop.

## Decisions

- Settings use minutes and zero-based house indices. Spots use item names, bodies use indices into `KINDS`. Mass is relative to a box. Angles run from east towards south in radians. Body z is the bottom.
- Later ground patches win. Navigation links index the house's node array. The truck position is the centre of the tail, with the cab door on the south side. Pass the current absolute tail x to geometry queries. Truck panels follow the house panels. `go` counts seconds since departure.
- `world.mods.note` is a key in `NOTES` or null. Vase is an item id, neighbour and cab lock are seconds remaining. Collector pays $150 extra. The neighbour reacts above 7 m/s. Zero means no mover or item. Pet ownership uses `pet.by`, the dog's cargo uses `pet.hold`.
- `loaded` counts undamaged face value for keys and speed. `total` is current pay. Invoice amounts are signed dollars, awards and stragglers use mover ids. A first score sets the best, a higher score earns the stamp.
- Street owns controls, prediction and sound dispatch. The HUD projects the drawn world in canvas-local CSS pixels and uses the server view for money, damage and events.
- After a bite or losing its cargo, the goose or dog rests for about 40 seconds. A pet in the bed when the truck leaves counts as saved.
- Only people seated at departure can be charged for being left behind. Robots ride free. Ejection locks out starting the truck for ten seconds. Anyone can still pull the driver out.
