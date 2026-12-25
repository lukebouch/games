// A map as robots know it, with what a match adds to it: the hill, and in Elimination the ring and the ways in to its
// middle.
import type { Guide } from '../../engine/nav.ts';
import { columnAt, nodeAt, outwardSteps } from '../../engine/nav.ts';
import { LEARN } from '../../engine/robots/crew.ts';
import { Ground } from '../../engine/robots/ground.ts';
import { lieAt } from '../../engine/world.ts';
import type { PaintballMatch } from './match.ts';

type Spot = { x: number; y: number; z: number };

export class Field extends Ground {
  private readonly m: PaintballMatch;
  /** How far out the way in to the ring's middle goes from each node, once `learnRing` has worked it out. */
  private out: Float32Array | null = null;
  private outing: Generator<void, Float32Array> | null = null;
  constructor(guide: Guide, m: PaintballMatch, rnd: () => number) {
    super(guide, m.world, rnd);
    this.m = m;
  }
  /** Somewhere to wander to, not too near, or a place on the hill. */
  override somewhere(b: Spot): number {
    if (this.m.onHill && this.rnd() < 0.8) {
      const node = this.onHill();
      if (node >= 0) return node;
    }
    return super.somewhere(b);
  }
  /** A place on the hill. */
  hill(): number {
    const node = this.onHill();
    return node >= 0 ? node : this.node(this.m.world.zone);
  }
  private onHill() {
    const { nav, good } = this.guide;
    const { x, y, z, w, d } = this.m.world.zone;
    const node = nodeAt(nav, x + (this.rnd() - 0.5) * (w - 1), y, z + (this.rnd() - 0.5) * (d - 1));
    return node >= 0 && good[node] ? node : -1;
  }

  /** Works out the ways in to the ring's middle, a bit each tick. */
  learnRing() {
    const { ring } = this.m;
    if (!ring || this.out) return;
    this.outing ??= outwardSteps(this.guide.nav, ring.x, ring.z);
    const end = performance.now() + LEARN;
    for (let i = 0; i < 40 && performance.now() < end; i++) {
      const step = this.outing.next();
      if (!step.done) continue;
      this.out = step.value;
      this.outing = null;
      break;
    }
  }
  /**
   * The furthest from the ring's middle a way in to it goes from a node or a place: as the crow flies until that is
   * worked out, or for somewhere with no node.
   */
  outward(s: number | Spot): number {
    const { nav } = this.guide;
    const ring = this.m.ring!;
    const node = typeof s === 'number' ? s : nodeAt(nav, s.x, s.y, s.z);
    if (node < 0) return Math.hypot((s as Spot).x - ring.x, (s as Spot).z - ring.z);
    const far = Math.hypot(nav.x[node] - ring.x, nav.z[node] - ring.z);
    return this.out ? Math.max(far, this.out[node]) : far;
  }
  /**
   * Somewhere within `r` of the ring's middle with the way in from it within `r` too: about where `b` would be brought
   * in straight towards the middle, or nearer the middle failing that.
   */
  inward(b: Spot, r: number): number {
    const ring = this.m.ring!;
    const d = Math.max(1, Math.hypot(b.x - ring.x, b.z - ring.z));
    const k = Math.min(1, r / d);
    const x = ring.x + (b.x - ring.x) * k;
    const z = ring.z + (b.z - ring.z) * k;
    for (let i = 0; i < 48; i++) {
      const u = i / 48;
      const a = this.rnd() * 6.283;
      const stray = i ? (2 + r * 0.4) * this.rnd() * (1 - u) : 0;
      const px = x + (ring.x - x) * u + Math.cos(a) * stray;
      const pz = z + (ring.z - z) * u + Math.sin(a) * stray;
      const node = this.levelWith(b.y, px, pz, r);
      if (node >= 0) return node;
    }
    return this.node({ x: ring.x, y: lieAt(this.world, ring.x, ring.z), z: ring.z });
  }
  /** Of the places to stand there with a way in within `r`, the one nearest that height, or -1. */
  private levelWith(y: number, x: number, z: number, r: number) {
    const { nav, good } = this.guide;
    const [from, to] = columnAt(nav, x, z);
    let best = -1;
    for (let i = from; i < to; i++) {
      if (!good[i] || nav.off[i] || nav.low[i] || nav.wet[i] || this.outward(i) >= r) continue;
      if (best < 0 || Math.abs(nav.y[i] - y) < Math.abs(nav.y[best] - y)) best = i;
    }
    return best;
  }
}
