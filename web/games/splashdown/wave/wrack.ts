// What the wave leaves along the line it got to: driftwood, weed, shells, and fish that flap about for a while. It
// stays for the rest of the match. Only for looks: each browser lays it out from the wave's own number.
import type { Rig } from '../../../kit/three/rig.ts';
import { groundAt, overlaps, type World } from '../../../engine/world.ts';
import type { Scout } from './scout.ts';
import { CELL } from './water.ts';

type Kind = 'log' | 'weed' | 'fish' | 'shell' | 'star';
type Thing = {
  kind: Kind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  size: number;
  n: number;
  /** The cell it lies in. */ c: number;
  /** Seconds since it was left there, or -1 before that. */ dry: number;
};
/** How many there are, and how far off they are drawn, in metres. */
const MANY = 260;
const SEEN = 85;
/** Which it is, by a number from 0 to 1 that is under this. */
const KIND: readonly (readonly [below: number, Kind])[] = [
  [0.3, 'log'],
  [0.62, 'weed'],
  [0.8, 'fish'],
  [0.92, 'shell'],
  [1, 'star'],
];
/** For how many seconds a fish goes on flapping. */
const FLAPS = 45;
const WOOD = ['#b9a68c', '#a08c74', '#c9bba4'];
const WEED = ['#3f5a2c', '#54703a', '#6b5a2a'];
const FISH = [
  ['#9fc3d4', '#e8f3f6'],
  ['#ff9b4a', '#ffd9a8'],
  ['#7fb8a4', '#e4f4e6'],
];
const SHELL = ['#ffe3cf', '#f9c7b5', '#fff6e0'];

export class Wrack {
  readonly things: Thing[] = [];
  constructor(w: World, s: Scout, rnd: () => number) {
    const { nx, nz, x0, z0, still } = s.bed;
    const edge: number[] = [];
    const over: number[] = [];
    for (let k = 1; k < nz - 1; k++) {
      for (let i = 1; i < nx - 1; i++) {
        const c = k * nx + i;
        if (s.when[c] < 0) continue;
        over.push(c);
        if ([c - 1, c + 1, c - nx, c + nx].some(o => still[o] <= 0 && s.when[o] < 0)) edge.push(c);
      }
    }
    for (let i = 0; i < MANY * 3 && this.things.length < MANY && edge.length; i++) {
      // Most of it along the very edge, and some wherever the water has been.
      const all = rnd() < 0.72 ? edge : over;
      const c = all[Math.floor(rnd() * all.length)];
      const x = x0 + ((c % nx) + rnd()) * CELL;
      const z = z0 + (Math.floor(c / nx) + rnd()) * CELL;
      if (Math.abs(x) > w.w / 2 - 2 || Math.abs(z) > w.d / 2 - 2) continue;
      const y = groundAt(w, x, z);
      const n = rnd();
      if (y < s.bed.sea || overlaps(w, x - 0.3, y + 0.02, z - 0.3, x + 0.3, y + 0.5, z + 0.3)) continue;
      this.things.push({
        kind: KIND.find(([below]) => n < below)![1],
        x,
        y,
        z,
        yaw: rnd() * 6.283,
        size: 0.7 + rnd() * 0.8,
        n: i,
        c,
        dry: -1,
      });
    }
  }
  /** `lies` is whether there is water in a cell now, or null once it is all over. */
  move(dt: number, lies: ((c: number) => boolean) | null, been: (c: number) => boolean) {
    for (const t of this.things) {
      if (t.dry >= 0) t.dry += dt;
      else if (!lies || (been(t.c) && !lies(t.c))) t.dry = 0;
    }
  }
  draw(
    r: Rig,
    eye: { x: number; z: number },
    now: number,
    sees: (x: number, y: number, z: number, r: number) => boolean,
  ) {
    for (const t of this.things) {
      if (t.dry < 0 || Math.hypot(t.x - eye.x, t.z - eye.z) > SEEN || !sees(t.x, t.y + 0.3, t.z, 2)) continue;
      r.reset().move(t.x, t.y, t.z).ry(t.yaw);
      DRAWN[t.kind](r, t, now);
    }
  }
}

type Drawn = (r: Rig, t: Thing, now: number) => void;
const log: Drawn = (r, { n, size: s }) => {
  const wood = WOOD[n % 3];
  const long = 1.9 * s;
  const d = 0.2 + 0.1 * s;
  r.box(d, d, long, wood, 0, d / 2);
  r.box(d * 0.8, d * 0.8, long * 0.3, WOOD[(n + 1) % 3], 0.03, d / 2 + 0.05, long * 0.42);
  r.push()
    .move(d * 0.4, d * 0.6, -long * 0.2)
    .ry(0.7)
    .rz(0.5)
    .box(0.5 * s, 0.1, 0.1, wood, 0.25 * s)
    .pop();
};
const weed: Drawn = (r, { n, size: s }) => {
  for (let i = 0; i < 5; i++)
    r.push()
      .ry(i * 1.25)
      .box(0.16, 0.035 + 0.02 * (i % 2), 0.55 * s, WEED[(n + i) % 3], 0, 0.02 + i * 0.012, 0.25 * s)
      .pop();
};
const shell: Drawn = (r, { n, size: s }) => {
  r.box(0.2 * s, 0.1 * s, 0.17 * s, SHELL[n % 3], 0, 0.05 * s);
  r.box(0.12 * s, 0.07 * s, 0.1 * s, SHELL[(n + 1) % 3], 0, 0.12 * s);
};
const star: Drawn = (r, { size: s }) => {
  for (let i = 0; i < 5; i++)
    r.push()
      .ry(i * 1.2566)
      .box(0.07, 0.05, 0.2 * s, '#ff7a4d', 0, 0.03, 0.1 * s)
      .pop();
};
/** It throws itself up now and then, less and less. */
const fish: Drawn = (r, { n, dry, size: s }, now) => {
  const [back, belly] = FISH[n % 3];
  const left = Math.max(0, 1 - dry / FLAPS);
  const hop = Math.max(0, Math.sin(now * 2.3 + n)) ** 6 * left;
  const wag = Math.sin(now * 26 + n) * (0.1 + 0.6 * hop) * left;
  r.move(0, 0.06 + 0.42 * hop, 0)
    .rz(1.35 * (1 - 0.5 * hop))
    .ry(wag);
  r.box(0.1 * s, 0.2 * s, 0.42 * s, back)
    .box(0.11 * s, 0.09 * s, 0.34 * s, belly, 0, -0.06 * s, 0)
    .box(0.112 * s, 0.035, 0.035, '#1d2433', 0, 0.03 * s, -0.14 * s);
  r.push()
    .move(0, 0, 0.21 * s)
    .ry(-wag * 2)
    .box(0.04, 0.24 * s, 0.15 * s, back, 0, 0, 0.07 * s)
    .pop();
};
const DRAWN: Record<Kind, Drawn> = { log, weed, shell, star, fish };
