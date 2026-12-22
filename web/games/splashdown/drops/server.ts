// The server's side of supply drops: when each sets off, where it lands and what is in it.
import type { Host, Part } from '../parts.ts';
import type { Find, Kind } from '../gear.ts';
import { CRATES, FALL, contents, dueAt, landing, layout, type Crate } from './supply.ts';

/** How far off a robot goes to one from, in metres. */
const DRAWN = 170;
export type Told = {
  /** Supply drops so far, those still coming down among them. */
  crates: Crate[];
};

export const drops = (h: Host): Part => {
  let crates: Crate[] = [];
  /** The golden gun each left as it landed, by the crate's id. */
  const gold = new Map<number, number>();
  return {
    /** Sends the next off once it is due, and lays out what was in each as it lands. */
    tick() {
      const n = crates.length, { stages } = h.ring;
      if (stages && n < CRATES && h.left <= dueAt(stages, n)) {
        const p = landing(h.world, stages[n + 1], crates, h.rnd);
        if (p) crates = [...crates, { id: n + 1, p, at: h.ticks }];
      }
      crates = crates.map(c => {
        const gun = gold.get(c.id);
        if (gun !== undefined) return c.done || h.lying.some(f => f.id === gun) ? c : { ...c, done: 1 };
        if (h.ticks >= c.at + FALL) { const spots = layout(c.p); gold.set(c.id, contents(h.rnd).map((kind: Kind, i) => h.lay(kind, spots[i]))[0]); }
        return c;
      });
    },
    /** Every other one makes for a golden gun it wants, or for where one still in the air will land, if that is near and the ring leaves it alone. */
    quest(p) {
      if (!(p.id & 1)) return null;
      let near = DRAWN, best: { x: number; y: number; z: number } | null = null;
      for (const c of crates) {
        const d = Math.hypot(c.p[0] - p.body.x, c.p[2] - p.body.z), gun = gold.get(c.id), left: Find | undefined = h.lying.find(f => f.id === gun);
        if (c.done || d >= near || !h.inside(c.p[0], c.p[2], 20) || gun !== undefined && !(left && h.wants(p, left))) continue;
        const [x, y, z] = left?.p ?? c.p;
        near = d; best = { x, y, z };
      }
      return best;
    },
    view: () => ({ crates }),
  };
};
