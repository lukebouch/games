// The animals as a browser has them: what each is and is at, as the server says, and where that has it now.
import { lifted } from '../../forage/beasts.ts';
import type { World } from '../../../../engine/world.ts';
import { BALL_R } from '../../../../engine/numbers.ts';
import { onto } from '../../tempest/slide.ts';
import { newDrawn, type Drawn } from '../drawn.ts';
import { KINDS, YOUNG, kindOf, type Kind } from '../kinds.ts';
import type { Land } from '../land.ts';
import { meets } from '../meets.ts';
import { HIDE, newAt, where, type Act, type At } from '../way.ts';
import type { Told } from '../wildlife.ts';
import type { Voices } from './voices.ts';

export type Beast = {
  k: Kind;
  look: number;
  act: Act;
  at: At;
  d: Drawn;
  light: Float32Array;
  /** It has been told what light it stands in. */
  lit: boolean;
  /** How large it is beside a grown one. */
  size: number;
  coat: readonly number[];
  load: number;
  /** When it was last heard, and when it last sent somebody flying. */
  said: number;
  struck: number;
  wet: boolean;
  /** How far off the ground something it ate has it (forage/). */
  up: number;
};
/** No animal is met by a ball further from it than this, so most need no closer look. */
const REACH = Math.max(...KINDS.map(k => (k.size[0] + k.size[1]) / 2)) + BALL_R;

/** `n` is as Told.wild.kinds has it. */
const beastOf = (n: number, act: Act): Beast => ({
  k: kindOf(n >> 2),
  look: n & 3,
  act,
  at: newAt(),
  d: newDrawn(),
  light: new Float32Array([0.5, 0.5, 0.5, 1]),
  lit: false,
  size: (n & 3) === YOUNG ? 0.6 : 1,
  coat: [],
  load: 0,
  said: 0,
  struck: 0,
  wet: false,
  up: 0,
});
const same = (a: readonly number[], b: readonly number[]) =>
  a === b || (a.length === b.length && a.every((n, i) => n === b[i]));

export class Beasts {
  all: Beast[] = [];
  private kinds: readonly number[] | null = null;
  private readonly voices: Voices;

  constructor(voices: Voices) {
    this.voices = voices;
  }
  /** Whether they are others than those there were, which are then forgotten. */
  meet({ kinds, acts }: Told['wild']): boolean {
    const others = !this.kinds || !same(this.kinds, kinds);
    this.kinds = kinds;
    if (others) this.all = kinds.map((n, i) => beastOf(n, acts[i]));
    return others;
  }
  hear({ acts, coats, loads }: Told['wild']) {
    const { all, voices } = this;
    for (let i = 0; i < all.length; i++) {
      const b = all[i];
      if (b.act !== acts[i]) {
        const was = b.act;
        b.act = acts[i];
        if (b.d.seen) voices.changed(b, was);
      }
      if (b.coat !== coats[i]) {
        if (b.d.seen && coats[i].length) voices.hit(b);
        b.coat = coats[i];
      }
      b.load = 0;
    }
    for (let i = 0; i < loads.length; i += 2) {
      const b = all[loads[i]];
      if (b) b.load = loads[i + 1];
    }
  }
  /** Works out where one of them is at a tick, and leaves how far off the ground it is to `rise`. */
  place(i: number, land: Land, w: World, tick: number) {
    const b = this.all[i];
    where(land, b.k.needs, b.k.pace, b.act, i, tick, b.at);
    onto(w, b.at);
  }
  rise(i: number, grazed: readonly number[], tick: number) {
    const b = this.all[i];
    b.up = grazed.length ? lifted(grazed, i, tick) : 0;
    b.at.y += b.up;
  }
  /** How far along a ball's way the first of them in it is, if that is nearer than `near`. */
  blocks(near: number | null, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): number | null {
    const x0 = Math.min(ox, ox + dx) - REACH;
    const x1 = Math.max(ox, ox + dx) + REACH;
    const z0 = Math.min(oz, oz + dz) - REACH;
    const z1 = Math.max(oz, oz + dz) + REACH;
    for (const b of this.all) {
      const { x, z } = b.at;
      if (x < x0 || x > x1 || z < z0 || z > z1) continue;
      if (b.act[0] === HIDE && b.at.rest > 0) continue;
      const f = meets(b.at, b.k, b.size, ox, oy, oz, dx, dy, dz);
      if (f !== null && (near === null || f < near)) near = f;
    }
    return near;
  }
}
