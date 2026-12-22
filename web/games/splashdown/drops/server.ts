// The server's side of supply drops: when each sets off, where it lands and what is in it.
import type { Stage } from '../../paintball/ring.ts';
import type { World } from '../../paintball/world.ts';
import type { Find, Kind } from '../gear.ts';
import { CRATES, FALL, contents, dueAt, landing, layout, type Crate } from './supply.ts';

/** What it goes by, and does. `lay` leaves something lying there and gives its Find's id. */
type Host = { world: World; ticks: number; left: number; stages: readonly Stage[] | undefined; dropped: readonly Find[]; rnd(): number; lay(kind: Kind, at: readonly [number, number, number]): number };
/** How far off a robot goes to one from, in metres. */
const DRAWN = 170;

export class Drops {
  crates: Crate[] = [];
  /** The golden gun each left as it landed, by the crate's id. */
  private readonly gold = new Map<number, number>();

  /** Sends the next off once it is due, and lays out what was in each as it lands. */
  tick(h: Host) {
    const n = this.crates.length;
    if (h.stages && n < CRATES && h.left <= dueAt(h.stages, n)) {
      const p = landing(h.world, h.stages[n + 1], this.crates, h.rnd);
      if (p) this.crates.push({ id: n + 1, p, at: h.ticks });
    }
    this.crates = this.crates.map(c => {
      const gun = this.gold.get(c.id);
      if (gun !== undefined) return c.done || h.dropped.some(f => f.id === gun) ? c : { ...c, done: 1 };
      if (h.ticks >= c.at + FALL) { const spots = layout(c.p); this.gold.set(c.id, contents(h.rnd).map((kind, i) => h.lay(kind, spots[i]))[0]); }
      return c;
    });
  }
  /** Where a robot at `x`, `z` makes for: a golden gun it wants, or where one still in the air will land. Null for nothing near that the ring leaves alone. */
  draw(x: number, z: number, dropped: readonly Find[], wants: (f: Find) => boolean, inside: (x: number, z: number) => boolean) {
    let near = DRAWN, best: { x: number; y: number; z: number } | null = null;
    for (const c of this.crates) {
      const d = Math.hypot(c.p[0] - x, c.p[2] - z), gun = this.gold.get(c.id), left = dropped.find(f => f.id === gun);
      if (c.done || d >= near || !inside(c.p[0], c.p[2]) || gun !== undefined && !(left && wants(left))) continue;
      const [px, py, pz] = left?.p ?? c.p;
      near = d; best = { x: px, y: py, z: pz };
    }
    return best;
  }
}
