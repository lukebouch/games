// The three new spillways leave the rim in different directions. The crust piles up where
// the streams cross the two switchbacks of the Cinder Run and the west coast road.
import type { World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { ease } from '../exact.ts';
import { GUSH, ridesOf, RUMBLE } from '../rides/lines.ts';
import { CLOSING, LASTS } from './islands.ts';

export const PREHEAT = RUMBLE * TICK;
export const CRATER = { x: 7, y: 50, z: -31 };
export const FLOWS = [
  {
    cross: [83, -21],
    path: [
      [41, -14],
      [50, -16],
      [64, -17],
      [76, -21],
      [86, -21],
      [96, -18],
    ],
  },
  {
    cross: [86, 36],
    path: [
      [37, -1],
      [46, 6],
      [56, 13],
      [67, 19],
      [74, 27],
      [82, 34],
      [91, 38],
      [100, 39],
      [112, 46],
    ],
  },
  {
    cross: [-136, -28],
    path: [
      [-78, -22],
      [-84, -26],
      [-91, -34],
      [-101, -40],
      [-118, -35],
      [-131, -28],
      [-142, -28],
      [-149, -31],
    ],
  },
] as const;

const PILE = 3.4;
const SPEED = 4.5;
export type Cell = { x: number; z: number; c: number; when: number; depth: number; drop: number; edge: boolean };
export type Channel = { cells: Cell[]; at: number; x: number; z: number };

/** Each metre is visited only once. The resulting path fits the island's stairsteps exactly. */
function channel(w: World, { path, cross: [cx, cz] }: (typeof FLOWS)[number]): Channel {
  const cells = new Map<number, Cell>();
  let start = 0;
  let at = 0;
  for (let i = 1; i < path.length; i++) {
    const [x0, z0] = path[i - 1];
    const [x1, z1] = path[i];
    const dx = x1 - x0,
      dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    for (let x = Math.min(x0, x1) - 3; x < Math.max(x0, x1) + 3; x++) {
      for (let z = Math.min(z0, z1) - 3; z < Math.max(z0, z1) + 3; z++) {
        const along = Math.max(0, Math.min(len, ((x + 0.5 - x0) * dx + (z + 0.5 - z0) * dz) / len));
        const off = Math.hypot(x + 0.5 - x0 - (dx * along) / len, z + 0.5 - z0 - (dz * along) / len);
        const c = (z + w.d / 2) * w.w + x + w.w / 2;
        const r = 2.1 + ((c * 37) % 19) / 36;
        if (off > r || cells.has(c)) continue;
        const when = (start + along) / SPEED;
        const fromRoad = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
        if (x === cx && z === cz) at = when;
        const depth = PILE * ease((10 - fromRoad) / 3);
        cells.set(c, { x: x + 0.5, z: z + 0.5, c, when, depth, drop: 0, edge: off > r - 0.72 });
      }
    }
    start += len;
  }
  // Carry the lava down the faces of the big steps on the rim as well as over their tops.
  const h = w.terrain.h;
  for (const q of cells.values()) {
    for (const dc of [-1, 1, -w.w, w.w]) {
      const lower = cells.get(q.c + dc);
      if (lower && lower.when >= q.when) q.drop = Math.max(q.drop, h[q.c] - h[lower.c]);
    }
  }
  return { cells: [...cells.values()], at, x: cx, z: cz };
}

/** The whole front cools and subsides in the closing seconds. */
export const crustAt = (q: Cell, age: number) => q.depth * ease((age - q.when) / 2) * ease((LASTS - age) / CLOSING);

export class Eruption {
  readonly channels: Channel[];
  private readonly dams: Cell[];
  private readonly restore: () => void;
  private readonly world: World;
  private below?: Float64Array;
  private high?: Float64Array;

  constructor(w: World, start: number) {
    this.world = w;
    this.channels = FLOWS.map(flow => channel(w, flow));
    this.dams = this.channels.flatMap(q => q.cells.filter(c => c.depth > 0));
    // These objects belong to this match's world and are the very ones the rides draw and use.
    const geysers = ridesOf(w).geysers;
    const normal = geysers.map(g => ({ ...g }));
    const every = 12 / TICK;
    for (const [i, g] of geysers.entries()) {
      g.every = every;
      g.late = every - GUSH - start - (i * 2) / TICK;
      g.h += 35;
      g.v += 10;
    }
    this.restore = () => geysers.forEach((g, i) => Object.assign(g, normal[i]));
  }

  /** Keep any snow already on the mountain under the lava. A late arrival can meet the
   * snowpack for the first time a frame after being told of the eruption. */
  step(age: number) {
    const w = this.world;
    if (age < 0) return;
    if (!this.high || w.high !== this.high) {
      this.below = w.high;
      this.high = w.high = Float64Array.from(this.below ?? w.terrain.h);
    }
    const ground = this.below ?? w.terrain.h;
    for (const q of this.dams) this.high[q.c] = ground[q.c] + crustAt(q, age);
  }

  end() {
    this.restore();
    if (this.high && this.world.high === this.high) this.world.high = this.below;
  }
}
