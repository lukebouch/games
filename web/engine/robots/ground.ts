// A map once it is learnt, as somewhere to go: places to stand, somewhere to wander to and somewhere to hide.
import { clamp } from '../../kit/math.ts';
import { fits, type Body } from '../body.ts';
import { nodeAt, type Guide } from '../nav.ts';
import { LOW } from '../numbers.ts';
import { AFLOAT, cast, lieAt, sees, sunk, type World } from '../world.ts';
import type { Spot } from './spots.ts';

export class Ground {
  readonly guide: Guide;
  /** The match's own world, which may have more in it than the one that was learnt. */
  protected readonly world: World;
  protected readonly rnd: () => number;
  constructor(guide: Guide, world: World, rnd: () => number) {
    this.guide = guide;
    this.world = world;
    this.rnd = rnd;
  }
  at(node: number): Spot {
    const { nav } = this.guide;
    return { x: nav.x[node], y: nav.y[node], z: nav.z[node] };
  }
  /** Where to stand to be there, or failing that anywhere. */
  node(s: Spot): number {
    const { nav, good } = this.guide;
    const w = nav.world;
    const x = clamp(s.x, 1 - w.w / 2, w.w / 2 - 1);
    const z = clamp(s.z, 1 - w.d / 2, w.d / 2 - 1);
    let node = nodeAt(nav, x, s.y, z);
    // Somewhere only roughly known is on the ground, however high that is.
    if (node < 0) node = nodeAt(nav, x, lieAt(w, x, z), z);
    // Up in the air, it is whatever is below.
    if (node < 0) {
      const floor = cast(w, x, s.y, z, 0, -1, 0, 40);
      if (floor) node = nodeAt(nav, x, floor.y, z);
    }
    return node >= 0 && good[node] ? node : this.any();
  }
  private any() {
    const { under, up, ground } = this.guide;
    const u = this.rnd();
    let list = ground;
    if (u < 0.22 && under.length) list = under;
    else if (u < 0.5 && up.length) list = up;
    return list[Math.floor(this.rnd() * list.length)];
  }
  /** Somewhere to wander to, not too near. */
  somewhere(b: Spot): number {
    const { nav } = this.guide;
    let best = this.any();
    for (let i = 0; i < 6 && Math.hypot(nav.x[best] - b.x, nav.z[best] - b.z) < 12; i++) best = this.any();
    return best;
  }
  /** A place `far` metres from someone, looked at from where they are, that they can be sent to, or -1. */
  away(b: Body, yaw: number, far: number): number {
    const node = nodeAt(this.guide.nav, b.x - Math.sin(yaw) * far, b.y, b.z - Math.cos(yaw) * far);
    return node >= 0 && this.guide.good[node] ? node : -1;
  }
  /** Somewhere close that can't be seen from an eye at `from`, or -1. */
  cover(b: Body, from: Spot): number {
    const { nav, good } = this.guide;
    for (let i = 0; i < 8; i++) {
      const a = this.rnd() * 6.283;
      const d = 2 + this.rnd() * 5;
      const node = nodeAt(nav, b.x + Math.cos(a) * d, b.y, b.z + Math.sin(a) * d, 0.8);
      if (node < 0 || !good[node] || Math.abs(nav.y[node] - b.y) >= 1.5) continue;
      if (!sees(this.world, from.x, from.y, from.z, nav.x[node], nav.y[node] + 1, nav.z[node])) return node;
    }
    return -1;
  }
}

/** Whether there is room and floor for someone a step that way. */
export function isFloor(w: World, b: Body, x: number, z: number) {
  const l = Math.hypot(x, z);
  if (l < 0.05) return true;
  const px = b.x + (x / l) * 0.7;
  const pz = b.z + (z / l) * 0.7;
  return fits(w, px, b.y + 0.56, pz, LOW) && !fits(w, px, b.y - 0.7, pz, 0.6) && sunk(w, px, b.y - 0.5, pz) < AFLOAT;
}
