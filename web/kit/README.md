# Kit

Pieces shared by the games. Nothing in here imports `games/`, and every piece can be used without the others.

## Net, match, racing, audio, validate, game

`template/` is a small game made of all this, which `npm run new -- <name>` copies. The rest is in [input](input/README.md), [canvas](canvas/README.md), [ui](ui/README.md) and [three](three/README.md).

Type-only imports of `validate.ts` (and any file that uses it) are the most a browser may have. Everything else here is safe on both sides, though of `match/` only `standings.ts` is much use to a browser, and of `audio/` only `styles.ts` is any use to a server.

### `kit/game.ts`: one protocol, typed at both ends

```ts
defineGame<Settings, View, Own, Input>(info): Game
ServerContext<Settings>, Context<Settings, Input>   // what a match and a screen are given
game.server({ input: Parse<Input>, start(ctx): GameMatch<View, Own, Input> }): ParsedGame   // ctx.settings: Settings
game.client({ art, tutorial(settings), open(ctx: Context<Settings, Input>): Screen<View, Own> }): ClientGame
deliver(game, match, id, data): void   // what the room does with an input: parse, then match.input unless it was null
```

1. `input.ts` (server): `export const read = V.messages({...}); export type Input = V.Parsed<typeof read>;`
2. `rules.ts`: `import type { Input } from './input.ts'` and `export const GAME = defineGame<Settings, View, Own, Input>(INFO)`. Own is `null` if there is no `viewFor`.
3. `match.ts`: `class X implements GameMatch<G.View, G.Own, G.Input>` with `input(id, i: G.Input)`, and `export const x = G.GAME.server({ input: read, start: ctx => new X(ctx) })`. Delete the hand checks, but keep every check against the state of the match.
4. `client.ts`: `export const x = G.GAME.client({ art, tutorial, open })`, with `open(ctx: Context<G.Settings, G.Input>)`.

- Only `match.ts` imports `read`. Everything else has `import type`, or Zod ends up on the page.
- `rules.ts` must export `INFO` and load without the DOM: the build runs it to make the manifest.
- Take `a` and `seq` off a control before `inbox.push`: controls are spread into views.

Own is what `viewFor` returns, for spectators too. A heartbeat (`{}` or nothing) counts as news, so a game like that gives its own `Parse`.

A view whose patches would be mostly overhead can travel in another shape: give both halves the same `wire: { pack, unpack }` (`Wire` in shared/protocol.ts). The room sends `pack(view)`, the screen is handed `unpack` of what the browser rebuilt, and nothing else sees the difference. Paintball's `wire` in protocol.ts puts every player's place in one list, so that a view where everyone moved is one patch. The contract holds `unpack` to giving back exactly what was packed.

### A player's own settings: `ctx.options`

The settings dialog behind Settings in the bar holds everything a player sets for themselves: volume, the voice call, Show FPS, FPS cap and Battery saver for every game, the host's live settings mid-match, and, under the game's name, whatever the game on screen gives it. Put a game's own there, not in a menu or control of its own.

```ts
ctx.options([                          // until the game leaves the screen; calling again replaces them
  { kind: 'range', label: 'Look speed', min: 0.1, max: 4, step: 0.05, get, set, shown: n => n.toFixed(2) },
  { kind: 'switch', label: 'Raw mouse', get, set, hidden: () => device() !== 'keys' },
  { kind: 'choice', label: 'Lighting', choices: LIGHTING, get, set, locked: () => saving() && 'Battery saver uses low lighting' },
]);
ctx.openOptions()                      // for a Settings button in the game's own menu
```

- `Option` is in `kit/game.ts`. The dialog reads `get` each time it draws, and draws again after each `set`, so `hidden` and `locked` can follow other settings. Keep the value with `preference` from `kit/input/store.ts`.
- `title` is shown on hover, `keys` names a key that does the same. Paintball (`arena.ts`) and Iron Tide (`scene.ts`) are the examples.

### Live settings and `kit/proximity.ts`: who hears whom in the voice call

```ts
Setting.live: true                      // the host can change it mid-match, under Match in the settings dialog. Never with a `most`
match.configure?(settings)              // server: told of the change. Without it, the match keeps what it started with
ctx.settings                            // browser: always up to date. screen.settings?(settings) if it must act at once
ctx.hearing((id) => Hearing | null)     // shapes the voice call while the game is on screen; asked ~8 times a second
Hearing = number | { gain, pan?, muffle?, radio? }   // gain 0..1 on top of the listener's own level for them
PROXIMITY, TEAM_RADIO                   // live settings to spread into a game's own
hear(settings, ear | null, mouth | null, walls?): Hearing
```

- Paintball (`arena.ts`, `earshot.ts`) is the example: heads from where everyone is drawn, `sees` for walls.
- Spectators register nothing, so they hear everyone. Return 1 once the match is over.
- `null` for the ear hears everyone; `null` for the mouth (not in the match) is silent while proximity is on.
- Someone `out` neither hears nor is heard. A teammate out of earshot comes over the radio. Pass `{ team, radioOnly: true }` for a speaker waiting to respawn.

### `kit/validate.ts` (Zod, server only)

```ts
message(shape): Parse<Out>            // no `a`. Make parsers once, at the top of a file
messages({ a: shape }): Parse<Out>    // told apart by `a`; {} for a kind with no fields
type Parsed<typeof parser>
// forgive: wrong or missing becomes nothing pressed
step                 // -1 | 0 | 1, else 0 (typed as number)
axis(per)            // -1..1 to the nearest 1/per; out of range becomes 0
stick(per)           // the same, but out of range is clamped                 (repo-derby: 100)
flag                 // only true is true
aim                  // finite number, else null
raw                  // anything, for the game to read
// refuse: wrong or missing drops the message
seq, id              // safe integers
index(n)             // 0..n-1
dir                  // exactly -1, 0 or 1
finite, within(lo, hi)   // a finite number; within clamps it
oneOf(words), text(most)
```

`parse(data)` never throws and gives null for anything refused. Unlisted fields are dropped. Any Zod schema can be a field, but wrap an optional one as `z.x().optional()`: a missing key is refused otherwise. Avoid `.catch()` and `z.union`: they cost two to three times as much when the data is bad.

### `kit/net`

```ts
class Inbox<C>(idle: C, merge?: (next: C, skipped: C, last: C) => C)    // the five racers
  push(seq: unknown, k: C): void   next(): C   reset(): void   ack: number
class Metered<C>({ queue = 12, credit = 12, perTick = 2, cushion = 1, full = 'oldest' })   // boom-party, night-shift
  push(seq: unknown, k: C): void   drain(apply: (k: C) => void): void   drop(): void   reset(): void   ack
class Predictor<C>(limit = AHEAD /* 45 */)
  send(k: C, keep = true): C & { seq }    // numbers it and keeps it
  full: boolean                           // too far behind to guess further
  snap(ack: number, step: ((k: C & { seq }) => void) | null): void   // forget what is used, run the rest
  clear(): void   pending: readonly (C & { seq })[]   seq: number
class Smooth<Axis, Id = number>({ axes, angles?, angle?, jump?, across?, far?, rate })
  shift(id, was | null, now): void        // drawn at `was`, belongs at `now`; null forgets it
  shiftAll(was[], now[], on?): void       // by id; anything not `on` before and after has no offset
  get(id): Readonly<Record<Axis, number>> // never undefined, never to be written to
  has(id)   forget(id)   clear()   fade(dt)
```

```ts
class Ahead<B, K, H>({ step(bodies, mine, t): H[], smooth, shown? })   // Predictor and Smooth together, for a browser that runs everybody
  bodies: B[]   t   off: Smooth   keys: Predictor   find(id)
  snap(bodies, t, ack, going)   send(k, keep): k & { seq }   run(sent): H[]
pressing(me, mine, idle, bodies, seen?): (id) => K   // for `step`: ours for `me`, what the rest were last seen pressing (`seen`, else the body)
```

- Pecking-order and repo-derby: `predict.ts` is one function that makes an Ahead. The rest use the Predictor itself.
- `step` hands its physics `pressing(me, mine, P.IDLE, bodies)`; crumple-zone, whose cars keep theirs in `k`, adds `c => c.k`, and repo-derby passes its trucks alone.
- Spectators are never answered: `ahead.send(k, !ctx.spectating)`. `off.get(id)` is never undefined.
- Order for racers: `sent = p.send(k)`, then `if (!p.full) step(sent)`. Paintball reads `full` before `send`. Dead Weight (60), Boom Party and Night Shift never look, and call `clear()` when nothing moves.
- Where an original wrote `pending = []` it must still `clear()`. The racers never do.
- Merges: `edges('f')` (pecking-order) and `edges('f', 'j')` (repo-derby), as those answer to a key going down or coming up. Hung Out to Dry and the template go by what is down, so any press will do: `(next, skipped) => ({ ...next, dash: next.dash || skipped.dash })`.
- Smooth by game: repo-derby (`across: ['x', 'y', 'z']`) gives `angle: (o, w, c) => angle(o + w - c)`. paintball judges a jump by the correction alone, `far: (_, moved) => ...`. Things fading at different speeds, or with different axes, get a Smooth each. A repo-derby wreck is another body, with an id of its own.
- Inbox runs one control a tick. What a stall leaves waiting is skipped, one every other tick, until two are left. A merge sees every skip.
- `paintball/inbox.ts` stays as it is.

### `kit/robots.ts`, `kit/match`

```ts
// robots.ts, for both sides
robotId(n)  robotOf(id)  isRobot(id)  byId(a, b)  robotName(names, id)  freeName(names, taken, random?)
// seats.ts
class Seats<S extends { id; color }>(ctx, make: (id, color) => S, names = [])
  list: S[]   people: S[]   robots: S[]   find(id)   person(id)   connected(id)   here(id)   name(id)
  spare({ not?, but?, from? }): color | -1
  addPeople()   add(id, color): S   addRobot(color?): S   newRobotId(): number   drop(s)
  staff(want, { worst?, gone? })                // makes there be `want` robots
  newcomer(id, color, take?: (robots) => S | undefined, hand?: (s, fromId) => void): S
  vacate(s, hand?)                              // a robot takes their seat
// phase.ts
class Phases<P>(phase, left = 0): name  left  t  is(...phases)  enter(phase, left?)  tick(dt?): out of time  hurry(seconds): changed
  short(seconds): changed   restore(): changed   // a hurry that can be taken back
// away.ts
class Away(ctx)   start()  tick()  waits(id): boolean  nobody: boolean
// standings.ts (keys: higher is better)
ranked(list, ...keys): T[]   leaders(list, ...keys): T[]   placeOf(list, t, ...keys): number
outcome(names, { win?(a), pair?(a, b), tie?(n), none? }): string
// music.ts
endMusic(ctx, mode, { start?, seed?, fanfare? }): Cue   // the fanfare, then the lobby `fanfare` (4) seconds on
countIn(ctx, seconds, then = 'battle', { start?, seed? }): Cue
generated(random?): seed                        // always a generated song
shift(ctx, mode, from?: modes): boolean         // same song, next bar
cutTo(ctx, mode): Cue                           // new song, next bar
class NotTwice: pick(ctx, count, random?)  seed(ctx, seed, count, random?)  note(ctx, n)  last(ctx)
// events.ts
class Events<E>(most = 80): add(e)  must(...e)  latest(e)  take(): E[]  size
// journal.ts: what match.journal() gives
class Journal(legend, ticks: () => number, match = {}, most?): write(k, o)  end(o)  ended  text()
r1(n)  r2(n)                                    // rounded to a tenth, a hundredth
// diary.ts: what most journal.ts have in common
journalOf(legend, m: { time }, match?): Journal  // on the match's own clock
comings({ join?, leave?, remove? })             // those three lines' meanings, in the usual words unless given. Spread in before `end`
who(id, name, more?)  xy(p): [x, y]             // robot: true last, for a robot; to a tenth
class Latest<K>: Map<K, string>   changed(id, key): boolean   // a robot's mind, what someone carries: write it only when this is true
class Tallies<T>(zero): Map<number, T>   of(id): T              // totals, made when first wanted
```

- Robots are negative, people positive, 0 nobody. Sort ties with `byId(a, b)`, as `a.id - b.id` puts robots first and newest first. `%` of a negative is negative: use `mod`.
- Make Seats in the constructor, after whatever its `make` reads.
- `connected(id)` is false for robots, so `!connected(id)` is "a robot drives". `here(id)` counts robots in.
- A race that restarts the same song at once is not `shift`, which waits for the bar line.
- Seats decides nothing about when. Policies: wait (call `newcomer` when the waiting is over), or replace (paintball, repo-derby: `drop` then `add`).
- `hand` runs after the seat has its new id and color. Move whatever else is filed under the old id there. `newcomer` trades colors with the robot taken over.
- A dropped player keeps their seat: run the bot when `!isRobot(id) && !connected(id)`.
- A headline with special cases (alone, nobody scored) checks those before calling `outcome`. Map names first if the game says 'Someone'.
- A journal is for working out afterwards how a match went, above all how robots played: the settings and who played, where everyone is every so often, what each robot decides as it changes its mind, everything that scores, and the result. `journal() { return this.diary.text(); }`. Paintball's `journal.ts` is the fullest.
- Latest and Tallies are Maps, so a seat changing hands can move what is filed under it (jailbreak's `moved`). Repo Derby counts its own ticks, so it makes its Journal itself, and Divot Derby, with no robots, keeps its own `who`.
- `events`: `add` for what physics makes, `must` for what a browser can't miss.
- Away gives someone who drops 5 seconds to come back (10 in all from one `start` to the next). `start` each race, `tick` every tick, and end early once there's nobody it `waits` for. While `nobody` is connected, return before `phase.tick()` and `away.tick()`: the room removes them 15 seconds on. Being removed counts at once.
- `const up = phase.tick()` comes first in `tick`, but for that. A view is `tidy({ ...body, ...control })` for each.

### `kit/racing`

```ts
// loop.ts. Curves: uniform, centripetal, straight, eased
sample(path: Row[], columns: Curve[], us = evenly(48)): Row[]   soften(rows, w, passes): Row[]   evenly(n)
class Loop(rows, step): n  step  length  X  Y  heading  bend  columns[]   i  j  f
  wrap(s)  gap(a, b)            // gap is from b forward to a
  seek(s, wrapped?)  read(column, s)  mix(column)  along(s)  facing()  point(s, d): { x, y, h }
  scan(x, y, mid?, reach?): sample      // nearest in a window, or anywhere
  walk(x, y, from, most?): sample       // nearest, downhill from a hint
// race.ts
grid(i, n, { start, row, wide, apart, stagger?, center? }): { s, d }   lapsDone(prog, length)   faster(a, b)
// curve.ts
eased(points, column?): f   table(n, cell, f): { values, at }   read(values, cells)
```

To the last digit, on every track there is:

- repo-derby: `new Loop(sample(path, [uniform, uniform, uniform]), 1)`, `walk(x, y, from, 60)`. It keeps its own TX and TY, and reads with `seek(s, s - Math.floor(s / length) * length)`. Its `gap(t, a, b)` is `loop.gap(b, a)`.
- Grids: repo-derby `{ start: -5, row: 7, wide: 4, apart: 3.2, center: true }`.
- Courses: pecking-order `table(n, 0.5, eased(edge, column))`.
- `scan` gives a sample outside 0..n on purpose. Wrapping it moves the last digit.
- What is left to a game: refining what `scan` or `walk` found, ramps, zones, walls and rises in the ground.

### `kit/audio`

```ts
// styles.ts, for a game's music.ts, both sides
recorded(seed => { bpm, root, scale }): Style        // a recorded song: no notes, only a key to be in tune with
inKey(bpm, key: seed => Key, notes(key, step)): Style // a line-up or a fanfare in the key of the seed's song
// stems.ts, for recordings.ts
songs(files, seed => { name, loop }, name => [from, to][], play, end, { gain?, pad? })   // a recorded song a seed, and its fanfare
always(url): Layer   once(url, gain = GAIN): Recording   GAIN
// engine.ts: a V8 made in the browser
v8(rate, rpm, rnd, V8): samples   blend(loops, rpm): gains   buffer(c, samples)   perContext(c => T): c => T
// rig.ts
sounds(bed, signal): { set, start, end, voice(buffers, q), turn(voice, loops, rpm, note, gains), quiet(voice), wash(type, hz, q?, panned?), puff(type, from, to, len, vol, after?, pan?) }
```

- `songs` wants `import.meta.glob<string>('./songs/*.mp3', { eager: true, import: 'default', query: '?url' })` from the game itself: Vite only finds files from there.
- A V8 is a list of numbers, so two engines are told apart by them alone: crumple-zone's `V8` and repo-derby's `TRUCK`. Each loop is made from `random(seed)`, the same in every browser, once a context. The gearbox, which says how fast it turns, is the game's own.
- Everything `sounds` starts stops 0.3 seconds after `signal`. A puff given no `pan` has no panner, and so is a little louder than one at 0, which crumple-zone passes.
- Hung Out to Dry's engine is oscillators, not loops, and stays its own.

### `kit/math.ts`, `kit/format.ts`

```ts
clamp(v, lo, hi)  lerp(a, b, f)  mod(v, n)  gap(a, b, len)  turn(a)  angle(a)  toward(v, to, by)
round(n, per = 1000)  tidy(o, per = 1000)  shuffle(list, random?)  pick(list, random?)  seeded(seed)
mmss(seconds, whole = Math.ceil)  nth(n)  plural(n, one, many?)  list(names)
```

`shuffle` gives back a copy. `turn` and `angle` agree but for the last digit: physics keeps whichever it had.

### `kit/testing`

```ts
testMatch(game, people, settings?, { seed?, firstId?, music? })
  m  people  music  view()  own(id)  seen(...ids)  time  ticks  over
  tick(n?)  run(seconds)  until(m => bool, seconds?)  input(id, raw)  join(id?, color?)  leave(id)  remove(id)  watch()  lucky(f)
lagged(t, { id: { view, tick } }, { delay, jitter?, stall? }).run(seconds, each?)
```

Raw junk goes to `t.input`, never `m.input`. People are p1, p2 and so on. `time`, `ticks` and `over` are getters, so a spread copy keeps their old values. Luck is seeded: pass `{ seed }` rather than replacing `Math.random`.

`m` is the game's own class. Time stops once there is a result. `music` is another match's, for a rematch in the same room.
