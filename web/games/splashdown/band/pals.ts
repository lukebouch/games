// Who has made friends, as a browser shows it: a ribbon in each other's colour.
import type { Rig } from '../../../kit/three/rig.ts';
import type { Sound } from '../../../engine/sounds.ts';
import { BACK } from '../screen/models.ts';
import type { Here } from './here.ts';

/** The most ribbons anybody wears. */
const MOST = 3;
/** Two friends: a third and then a sixth. */
const chime: Sound = ({ t, out, n, tone }) => {
  for (const [k, i] of [2, 4, 7].entries()) {
    tone({ wave: 'sine', from: n(i) * 2, t: t + k * 0.11, len: 0.9, vol: 0.12, out });
    tone({ wave: 'triangle', from: n(i) * 4, t: t + k * 0.11, len: 0.25, vol: 0.03, out });
  }
};
/** The other of the two at `i` in a list of friends, or 0 if `id` is neither. */
function otherOf(knots: readonly number[], i: number, id: number) {
  if (knots[i] === id) return knots[i + 1];
  return knots[i + 1] === id ? knots[i] : 0;
}

export class Pals {
  private readonly here: Here;
  /** Everybody's, two ids each, and which are yours. */
  private knots: readonly number[] = [];
  private readonly mine = new Set<number>();
  constructor(here: Here) {
    this.here = here;
  }
  /** `quiet` if they were made before you came. */
  view(knots: readonly number[], quiet: boolean) {
    if (knots === this.knots) return;
    this.knots = knots;
    const { stage } = this.here;
    for (let i = 0; i < knots.length; i += 2) {
      const other = otherOf(knots, i, stage.myId);
      if (!other || this.mine.has(other)) continue;
      this.mine.add(other);
      if (!quiet && stage.me()) stage.tell(chime, 0, 0.8);
    }
  }
  /** Ribbons in their friends' colours, tied round a shoulder. */
  wear(id: number, r: Rig) {
    let n = 0;
    for (let i = 0; i < this.knots.length && n < MOST; i += 2) {
      const other = otherOf(this.knots, i, id);
      if (!other) continue;
      const c = this.here.stage.colour(other);
      r.push();
      r.m.set(BACK);
      r.move(-0.27 + n * 0.09, 0.255, -0.2)
        .box(0.07, 0.05, 0.5, c)
        .box(0.13, 0.05, 0.07, c, 0, 0.035, -0.06)
        .box(0.05, 0.05, 0.05, '#fff6e0', 0, 0.045, -0.06)
        .box(0.045, 0.16, 0.02, c, -0.02, -0.07, -0.26)
        .pop();
      n++;
    }
  }
  /** Whether one of yours is there. */
  at(x: number, z: number) {
    for (const id of this.mine) {
      const p = this.here.where?.(id);
      if (p && Math.abs(p.x - x) < 1 && Math.abs(p.z - z) < 1) return true;
    }
    return false;
  }
}
