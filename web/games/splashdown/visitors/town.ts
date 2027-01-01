// Who is on the island for the day, where they have set up, and the island with them on it. The server deals it, and
// browsers work out all the rest from what they are told.
import { shuffle } from '../../../kit/math.ts';
import { finish } from '../../../kit/steps.ts';
import { Kit, spin } from '../../../engine/kit.ts';
import { indexWorld, type Bounds, type Mechanism, type World } from '../../../engine/world.ts';
import type { Kind } from '../gear.ts';
import { GROUNDS, WIDE, type Ground } from './grounds.ts';
import { overInSteps, type More } from './over.ts';
import type { Visitor } from './models/parts.ts';
import { VISITORS } from './visitors.ts';

/**
 * Three numbers for each lot of visitors: which of VISITORS, which of GROUNDS, and how many quarters round they face
 * from south.
 */
export type Town = readonly number[];
export const EACH = 3;
/** The chance of a second lot the same day, and how far apart they set up, in metres. */
const TWO = 0.65;
const APART = 120;
export type Party = { visitor: Visitor; ground: Ground; turn: number };

/** Whether they may set up on that sort of ground. */
export const suits = (v: Visitor, g: Ground) => !v.on || v.on === (g.bare ? 'sand' : 'grass');
/** Every match has someone. */
export function deal(rnd: () => number): number[] {
  const town: number[] = [];
  const who = shuffle(
    VISITORS.map((_, i) => i),
    rnd,
  );
  const where = shuffle(
    GROUNDS.map((_, i) => i),
    rnd,
  );
  for (const n of rnd() < TWO ? [0, 1] : [0]) {
    const v = who[n];
    const clear = (g: Ground) =>
      !town.length || Math.hypot(g.x - GROUNDS[town[1]].x, g.z - GROUNDS[town[1]].z) >= APART;
    const g = v === undefined ? -1 : (where.find(i => clear(GROUNDS[i]) && suits(VISITORS[v], GROUNDS[i])) ?? -1);
    if (g >= 0) town.push(v, g, Math.floor(rnd() * 4));
  }
  return town;
}
/** Leaves out any that this build of the game doesn't know. */
export function parties(town: Town | undefined): Party[] {
  const out: Party[] = [];
  for (let i = 0; town && i + EACH <= town.length; i += EACH) {
    const visitor = VISITORS[town[i]];
    const ground = GROUNDS[town[i + 1]];
    if (visitor && ground) out.push({ visitor, ground, turn: town[i + 2] & 3 });
  }
  return out;
}
/** A place of a visitor's own, on the island. */
export const placed = (
  { ground: g, turn }: Party,
  [x, y, z]: readonly [number, number, number],
): [x: number, y: number, z: number] => {
  const [i, j] = spin(x, z, turn);
  return [g.x + i, g.y + y, g.z + j];
};
/** What a party has to find, and where. */
export const findsOf = (p: Party): { at: [number, number, number]; kinds: readonly Kind[] }[] =>
  p.visitor.finds.map(([x, y, z, kinds]) => ({ at: placed(p, [x, y, z]), kinds }));

/** Each as it was built, round 0, 0 and facing south. Never changed. */
const built = new Map<Visitor, Kit>();
function kitOf(v: Visitor): Kit {
  let k = built.get(v);
  if (!k) {
    k = new Kit({ name: v.id, w: WIDE, d: WIDE });
    v.build(k);
    built.set(v, k);
  }
  return k;
}
/** Copies things, and gives the same copy each time it is asked for the same one, with `made` told of each new one. */
function copier<T extends object>(made: (copy: T) => void): (one: T) => T {
  const copies = new Map<T, T>();
  return one => {
    let copy = copies.get(one);
    if (!copy) {
      copies.set(one, (copy = { ...one }));
      made(copy);
    }
    return copy;
  };
}
/** All that one is made of, turned to face its way with its middle at x, y, z. */
export function standing(v: Visitor, turn: number, x: number, y: number, z: number): More {
  const from = kitOf(v);
  const k = new Kit({ name: v.id, w: 2, d: 2 });
  const axle = copier<Mechanism>(a => k['axles'].push(a));
  const panel = copier<Bounds>(p => k['panels'].push(p));
  k.placed(x, y, z, turn, () => {
    for (const b of from.boxes) {
      const c = { ...b };
      if (b.axle) c.axle = axle(b.axle);
      if (b.panel) c.panel = panel(b.panel);
      k.boxes.push(c);
    }
    for (const l of from.ladders) k.ladders.push({ ...l });
    for (const f of from.flags) k.flags.push({ ...f });
    for (const l of from.lamps) k.lamps.push({ ...l });
  });
  return { boxes: k.boxes, ladders: k.ladders, flags: k.flags, lamps: k.lamps };
}
/** How wide a piece of flat land each has when it is by itself, in metres. */
export const PLOT = 40;
/** One by itself on level ground, round 0, 0, under the same sky as `w`. */
export function plot(w: World, v: Visitor, turn: number, colour: string): World {
  const n = PLOT * PLOT;
  return indexWorld({
    ...standing(v, turn, 0, 0, 0),
    name: v.id,
    w: PLOT,
    d: PLOT,
    terrain: {
      w: PLOT,
      d: PLOT,
      h: new Float64Array(n),
      cap: new Array<string>(n).fill(colour),
      soil: new Array<string>(n).fill(colour),
    },
    water: [],
    zone: w.zone,
    spawns: [],
    scattered: [],
    bases: [],
    stands: [],
    palette: w.palette,
    backdrop: { trees: [], clouds: [], ground: [colour, colour] },
    ceiling: w.ceiling,
  });
}
/** The island with visitors on it. `w` itself is left as it is. */
export const withTown = (w: World, town: Town | undefined): World => finish(withTownInSteps(w, town));
/** The same, a little at a time. */
export function* withTownInSteps(w: World, town: Town | undefined): Generator<void, World> {
  const all = parties(town).map(p => standing(p.visitor, p.turn, p.ground.x, p.ground.y, p.ground.z));
  if (!all.length) return w;
  yield;
  return yield* overInSteps(w, {
    boxes: all.flatMap(m => m.boxes),
    ladders: all.flatMap(m => m.ladders),
    flags: all.flatMap(m => m.flags),
    lamps: all.flatMap(m => m.lamps),
  });
}
