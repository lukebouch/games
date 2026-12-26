// The bigger swimmers, each on a round of its own that bends about whoever is in its way: rays, turtles, puffers, and an
// angler fish.
import { clamp } from '../../../kit/math.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { hash } from '../../../engine/kit.ts';
import { lights, nearest, push, shy, type Dweller, type Now, type Try } from './life-dwellers.ts';
import { RAYS, angler, puffer, ray, turtle } from './life-models.ts';
import { along, round, type Round, type Want } from './life-paths.ts';

const { sin, cos } = Math;
/** Where the round has got to beside the one being drawn (life-paths.ts along). */
const at = new Float32Array(8);
/**
 * How far the nose is up or down there: some of how steeply the round climbs, or a fat fish would stand on its head.
 */
const pitch = () => clamp(Math.atan(at[7]) * 0.8, -0.5, 0.5);

/** What sets one sort apart from another. */
type Sort = {
  /** How far past its round it reaches, and how far off it is seen, in metres. */ past: number;
  far: number;
  /** How far over it leans in a turn. */ lean: number;
  /** For where on its round it begins. */ salt: number;
  /** How many go one behind another. */ many?: number;
};

abstract class Roamer implements Dweller {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly r: number;
  readonly far: number;
  readonly light = lights();
  protected readonly round: Round;
  protected readonly start: number;
  private readonly lean: number;
  /**
   * How far each has gone round whoever is in its way, three numbers for each, kept from frame to frame so that it does
   * so smoothly.
   */
  private readonly off: Float32Array;

  constructor(q: Round, seed: number, { past, far, lean, salt, many = 1 }: Sort) {
    this.x = q.x;
    this.y = q.y;
    this.z = q.z;
    this.r = q.r + past;
    this.far = far;
    this.round = q;
    this.start = hash(seed, 9, salt) * q.long;
    this.lean = lean;
    this.off = new Float32Array(many * 3);
  }
  abstract draw(n: Now, k: number): void;

  /**
   * Sets the pencil down `s` metres along the round, nose along it, leaning into its turns, and gives the light there.
   * `i` is which of those that go together it is.
   */
  protected ride(n: Now, s: number, size: number, i = 0): Rig {
    const { off } = this;
    along(this.round, s + 1.2, at);
    const nx = at[5];
    const nz = at[6];
    along(this.round, s, at);
    const turn = at[5] * nz - at[6] * nx;
    const o = i * 3;
    this.giveWay(n, size, o);
    at[0] += off[o];
    at[1] += off[o + 1];
    at[2] += off[o + 2];
    n.solid.light = this.light;
    return n.solid.rig
      .reset()
      .move(at[0], at[1], at[2])
      .ry(Math.atan2(-at[5], -at[6]))
      .rx(pitch())
      .rz(clamp(-turn * this.lean, -0.7, 0.7))
      .scale(size);
  }
  /** Eases `off`, from `o` on, to where it is clear of whoever is near. */
  private giveWay(n: Now, size: number, o: number) {
    const { off } = this;
    const reach = 1.6 + 1.5 * size;
    const ease = Math.min(1, n.dt * 3.5);
    let x = 0;
    let y = 0;
    let z = 0;
    if (shy(n, at[0] + off[o] * 0.5, at[1] + off[o + 1] * 0.5, at[2] + off[o + 2] * 0.5, reach)) {
      // Off to a side, over or under, as far as is needed if the water there is clear, and otherwise only as far as
      // there is known to be room.
      const f = ((reach * push[3]) / (Math.hypot(push[0], push[1], push[2]) || 1)) * 1.3;
      x = push[0] * f;
      y = push[1] * f * 0.8;
      z = push[2] * f;
      if (!n.clear(at[0] + x, at[1] + y, at[2] + z, 0.5 * size, 0.25 * size)) {
        const m = Math.min(1, at[3] / (Math.hypot(x, z) || 1));
        x *= m;
        z *= m;
        y = clamp(y, -at[4], at[4]);
      }
    }
    off[o] += (x - off[o]) * ease;
    off[o + 1] += (y - off[o + 1]) * ease;
    off[o + 2] += (z - off[o + 2]) * ease;
  }
}

/** A ray, or a few of them one behind another. */
type GliderWish = Want & { is: keyof typeof RAYS; size: number; speed: number; n?: number; far?: number };
export const glider =
  (o: GliderWish): Try =>
  (w, go) => {
    const q = round(w, o, go);
    return q && new Glider(q, o);
  };
class Glider extends Roamer {
  private readonly o: GliderWish;
  constructor(q: Round, o: GliderWish) {
    super(q, o.seed, { past: o.size * 1.5, far: o.far ?? 40, lean: 2.6, salt: 331, many: o.n });
    this.o = o;
  }
  draw(n: Now, k: number) {
    const { is, size, speed, seed, n: many = 1 } = this.o;
    const manta = is === 'manta';
    for (let i = 0; i < many; i++) {
      const r = this.ride(n, this.start + n.t * speed - i * size * 2.4, size * k * (1 - 0.08 * i), i);
      ray(r, RAYS[is], n.t * (manta ? 0.45 : 0.8) + i * 0.7 + seed, manta);
    }
  }
}

/** A turtle. */
type PaddlerWish = Want & { size: number; speed: number };
export const paddler =
  (o: PaddlerWish): Try =>
  (w, go) => {
    const q = round(w, o, go);
    return q && new Paddler(q, o);
  };
class Paddler extends Roamer {
  private readonly o: PaddlerWish;
  constructor(q: Round, o: PaddlerWish) {
    super(q, o.seed, { past: 1.5, far: 38, lean: 2, salt: 332 });
    this.o = o;
  }
  draw(n: Now, k: number) {
    const { size, speed, seed } = this.o;
    turtle(this.ride(n, this.start + n.t * speed, size * k), n.t + seed);
  }
}

/** From somewhere dark, with its lamp out in front. */
type LamplitWish = Want & { speed: number };
export const lamplit =
  (o: LamplitWish): Try =>
  (w, go) => {
    const q = round(w, o, go);
    return q && new Lamplit(q, o);
  };
class Lamplit extends Roamer {
  private readonly o: LamplitWish;
  constructor(q: Round, o: LamplitWish) {
    super(q, o.seed, { past: 1, far: 28, lean: 2, salt: 333 });
    this.o = o;
  }
  draw(n: Now, k: number) {
    const q = this.round;
    const d = nearest(n, q.x, q.y, q.z);
    const s = this.start + n.t * this.o.speed;
    angler(this.ride(n, s, k), n.t, d < q.r + 3 ? 0.8 : 0.2 + 0.2 * sin(n.t * 0.8));
    // The lamp is on the end of the rod, whichever way that tips.
    const p = pitch();
    const out = (0.64 * cos(p) - 0.55 * sin(p)) * k;
    const x = at[0] + at[5] * out;
    const y = at[1] + (0.64 * sin(p) + 0.55 * cos(p)) * k;
    const z = at[2] + at[6] * out;
    n.motes.add(x, y, z, 0.11 * k, 0.11 * k, 0.75, 1, 0.86, 0.5 + 0.12 * sin(n.t * 3), 0);
    n.motes.add(x, y, z, 0.26 * k, 0.26 * k, 0.2, 0.75, 0.6, 0.4, 0);
  }
}

/** A puffer fish, which stops and blows itself up at whoever comes close. */
export const worrier =
  (o: Want): Try =>
  (w, go) => {
    const q = round(w, o, go);
    return q && new Worrier(q, o.seed);
  };
class Worrier extends Roamer {
  /** How far it has blown itself up, 0 to 1, how far along its round it is, and when it was last drawn. */
  private big = 0;
  private s: number;
  private was = 0;
  constructor(q: Round, seed: number) {
    super(q, seed, { past: 1, far: 24, lean: 1, salt: 334 });
    this.s = this.start;
  }
  draw(n: Now, k: number) {
    along(this.round, this.s, at);
    const want = nearest(n, at[0], at[1], at[2]) < 2.8 ? 1 : 0;
    this.big += (want - this.big) * Math.min(1, n.dt * (want ? 9 : 0.5));
    this.s += (n.t - this.was) * 0.5 * (1 - this.big) * (this.was ? 1 : 0);
    this.was = n.t;
    puffer(this.ride(n, this.s, k).rz(this.big * 0.25 * sin(n.t * 3)), n.t, this.big);
  }
}
