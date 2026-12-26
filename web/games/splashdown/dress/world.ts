// The island with some of its places not as they usually are. The server and browsers each make it of the one number
// that says which (deal.ts).
import { Kit } from '../../../engine/kit.ts';
import { veilsOf, type Mark, type World } from '../../../engine/world.ts';
import { over, type More } from '../visitors/over.ts';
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
/**
 * The island in the states `code` says. `w` itself is left as it is, every box in it keeps its number, and no wall of
 * its own goes.
 */
export function withDress(w: World, code: number | undefined): World {
  const all = statesOf(code);
  if (!all.length) return w;
  let { boxes, water } = w;
  const alter = all.filter(s => s.alters);
  const dry = all.filter(s => s.dries);
  const floors = all.flatMap(s => s.floors ?? []);
  if (alter.length)
    boxes = boxes.map(b => {
      for (const s of alter) {
        const [x, , z] = s.at;
        if (!b.deco || b.x1 < x - s.r || b.x0 > x + s.r || b.z1 < z - s.r || b.z0 > z + s.r) continue;
        const q = s.alters!(b);
        if (q !== b)
          return q ?? { x0: b.x0, y0: b.y0, z0: b.z0, x1: b.x0, y1: b.y0, z1: b.z0, c: b.c, deco: true, hide: true };
      }
      return b;
    });
  if (dry.length) water = water.filter(q => !dry.some(s => s.dries!(q)));
  if (all.some(s => s.wets)) water = [...water, ...all.flatMap(s => s.wets ?? [])];
  const more = all.map(s => partsOf(s, w));
  const out = over(
    { ...w, boxes, water },
    {
      boxes: more.flatMap(m => m.boxes),
      ladders: more.flatMap(m => m.ladders),
      flags: more.flatMap(m => m.flags),
      lamps: more.flatMap(m => m.lamps),
    },
  );
  out.under = w.under ?? w;
  if (floors.length) out.floors = floors;
  // Zip lines and the like of its own come after the island's, whose numbers their parts go by.
  const marks = more.flatMap(m => m.marks);
  if (marks.length) out.marks = [...(w.marks ?? []), ...marks];
  const veils = veilsOf(out.boxes, w.w, w.d);
  if (veils) out.veils = veils;
  return out;
}
