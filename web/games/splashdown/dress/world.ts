// The island with some of its places not as they usually are. The server and browsers each make it of the one number
// that says which (deal.ts).
import { Kit } from '../../../engine/kit.ts';
import { veilsOf, type Box, type Mark, type World } from '../../../engine/world.ts';
import { finish } from '../../../kit/steps.ts';
import { overInSteps, type More } from '../visitors/over.ts';
import { statesOf } from './deal.ts';
import { groundOf, type State } from './state.ts';

/** Each as it was built, the first time somebody finds it so. Never changed. */
const built = new Map<State, More & { marks: Mark[] }>();
export function partsOf(s: State, w: World): More & { marks: Mark[] } {
  let m = built.get(s);
  if (!m) {
    const k = new Kit({ name: s.id, w: 2, d: 2 });
    s.build(k, groundOf(w), w);
    built.set(s, (m = { boxes: k.boxes, ladders: k.ladders, flags: k.flags, lamps: k.lamps, marks: k.marks }));
  }
  return m;
}
/** Boxes gone through between one step and the next. */
const BOXES = 8192;
/** The island's own boxes as they are in states that change some of them. */
function* altered({ boxes }: World, all: readonly State[]): Generator<void, Box[]> {
  const out: Box[] = [];
  for (const [i, b] of boxes.entries()) {
    out.push(asIn(all, b));
    if (i % BOXES === BOXES - 1) yield;
  }
  return out;
}
function asIn(all: readonly State[], b: Box): Box {
  for (const s of all) {
    const [x, , z] = s.at;
    if (!b.deco || b.x1 < x - s.r || b.x0 > x + s.r || b.z1 < z - s.r || b.z0 > z + s.r) continue;
    const q = s.alters!(b);
    if (q !== b)
      return q ?? { x0: b.x0, y0: b.y0, z0: b.z0, x1: b.x0, y1: b.y0, z1: b.z0, c: b.c, deco: true, hide: true };
  }
  return b;
}
/**
 * The island in the states `code` says. `w` itself is left as it is, every box in it keeps its number, and no wall of
 * its own goes.
 */
export const withDress = (w: World, code: number | undefined): World => finish(withDressInSteps(w, code));
/** The same, a little at a time. */
export function* withDressInSteps(w: World, code: number | undefined): Generator<void, World> {
  const all = statesOf(code);
  if (!all.length) return w;
  let { boxes, water } = w;
  const alter = all.filter(s => s.alters);
  const dry = all.filter(s => s.dries);
  const floors = all.flatMap(s => s.floors ?? []);
  if (alter.length) boxes = yield* altered(w, alter);
  if (dry.length) water = water.filter(q => !dry.some(s => s.dries!(q)));
  if (all.some(s => s.wets)) water = [...water, ...all.flatMap(s => s.wets ?? [])];
  const more: ReturnType<typeof partsOf>[] = [];
  for (const s of all) {
    more.push(partsOf(s, w));
    yield;
  }
  const out = yield* overInSteps(
    { ...w, boxes, water },
    {
      boxes: more.flatMap(m => m.boxes),
      ladders: more.flatMap(m => m.ladders),
      flags: more.flatMap(m => m.flags),
      lamps: more.flatMap(m => m.lamps),
    },
  );
  yield;
  out.under = w.under ?? w;
  if (floors.length) out.floors = floors;
  // Zip lines and the like of its own come after the island's, whose numbers their parts go by.
  const marks = more.flatMap(m => m.marks);
  if (marks.length) out.marks = [...(w.marks ?? []), ...marks];
  const veils = yield* veilsOf(out.boxes, w.w, w.d);
  if (veils) out.veils = veils;
  return out;
}
