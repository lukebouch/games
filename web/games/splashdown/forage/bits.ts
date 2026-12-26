// Whatever comes off somebody who has eaten something, or off what grows: bits that fly and are gone, and marks they
// leave where they have been. There is a set number of both, made once, and the oldest give way.
import type { Rig } from '../../../kit/three/rig.ts';
import { hash } from '../toys/craft.ts';
import { BANDS } from './worn.ts';

/**
 * How a sort of bit is: seconds it lasts, how big it starts and how many times as big it ends, how hard it is pulled
 * down, in metres a second each second (below 0 is up), how soon the air stops it, whether it shines, and its colours,
 * one of them each, or the way it goes through them.
 */
type Sort = {
  life: number;
  s: number;
  grow: number;
  pull: number;
  drag: number;
  lit?: true;
  turns?: true;
  c: readonly string[];
  shape?: 'seed' | 'ring' | 'leaf';
};
export const SORTS = {
  steam: { life: 0.9, s: 0.1, grow: 2.6, pull: -1.4, drag: 2.2, c: ['#f4f2ee', '#e6e2dc'] },
  flame: {
    life: 0.42,
    s: 0.13,
    grow: 0.2,
    pull: -3.4,
    drag: 2,
    lit: true,
    turns: true,
    c: ['#ffe27a', '#ff9a2e', '#f0501e', '#8a3a2a'],
  },
  spore: { life: 2.6, s: 0.045, grow: 0.5, pull: -0.12, drag: 0.6, lit: true, c: ['#8ffbe0', '#d6fff2', '#5fe6c4'] },
  seed: { life: 5.5, s: 0.16, grow: 0.9, pull: 0.16, drag: 0.5, lit: true, shape: 'seed', c: ['#ffffff'] },
  whiff: { life: 1.7, s: 0.09, grow: 2, pull: -0.5, drag: 1, c: ['#a9c24a', '#c3d66a', '#8aa83a'] },
  drip: { life: 0.8, s: 0.06, grow: 0.7, pull: 9, drag: 0, c: ['#ffb52e', '#ffc64a', '#e8951c'] },
  bubble: { life: 1.8, s: 0.07, grow: 1.7, pull: -1.5, drag: 1.5, shape: 'ring', c: ['#d8f4ff', '#c9b8ff'] },
  dust: { life: 0.6, s: 0.1, grow: 1.8, pull: 0.6, drag: 3, c: ['#d9b98a', '#e6cfa6'] },
  frost: { life: 1.1, s: 0.05, grow: 0.4, pull: 1.6, drag: 1.4, c: ['#ffffff', '#bfeeff', '#8fdcff'] },
  feather: { life: 2.4, s: 0.13, grow: 0.9, pull: 1, drag: 2.4, shape: 'leaf', c: ['#ffffff', '#f4ecd6'] },
  slime: { life: 0.6, s: 0.08, grow: 0.6, pull: 11, drag: 0, c: ['#a8642c', '#c98542', '#f0c08a'] },
  spot: { life: 0.7, s: 0.07, grow: 0.3, pull: -0.4, drag: 2, c: ['#ff5a6e', '#ff8f98'] },
  dot: { life: 1.3, s: 0.1, grow: 0.4, pull: 1.2, drag: 1.2, c: BANDS },
  mote: {
    life: 2.2,
    s: 0.035,
    grow: 0.3,
    pull: -0.25,
    drag: 0.4,
    lit: true,
    c: ['#ffd23c', '#3fe0b0', '#ff7ac0', '#6fb7ff'],
  },
  glint: { life: 0.5, s: 0.07, grow: 0.1, pull: 0, drag: 0, lit: true, c: ['#ffffff'] },
} as const satisfies Record<string, Sort>;
export type SortId = keyof typeof SORTS;
type Bit = {
  k: Sort;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  at: number;
  s: number;
  n: number;
};
/**
 * What is left on the ground: a scorched foot, honey, a skid of slime, a sheet of ice on water, or a length of rainbow
 * that hangs behind them. Seconds each stays.
 */
export const SCORCH = 0;
export const HONEY = 1;
export const SKID = 2;
export const ICE = 3;
export const BOW = 4;
const STAYS = [16, 9, 7, 3.2, 1.5] as const;
const FADES = [5, 3, 3, 0.9, 1.1] as const;
type Mark = { kind: number; x: number; y: number; z: number; yaw: number; n: number; at: number };

const MOST = 230;
const MARKS = 190;
type Field = {
  cam: { position: { x: number; y: number; z: number } };
  things: { light: ArrayLike<number>; rig: Rig };
  inView(x: number, y: number, z: number, r: number): boolean;
};
const LIT = [0.75, 0.75, 0.75, 0] as const;

export class Bits {
  private readonly bits: Bit[] = Array.from({ length: MOST }, () => ({
    k: SORTS.dust,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    at: 9,
    s: 0,
    n: 0,
  }));
  private readonly marks: Mark[] = Array.from({ length: MARKS }, () => ({
    kind: 0,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    n: 0,
    at: 99,
  }));
  private next = 0;
  private last = 0;
  private count = 0;
  /** One more, going the way of `vx`, `vy`, `vz` in metres a second. */
  add(sort: SortId, x: number, y: number, z: number, vx = 0, vy = 0, vz = 0, k = 1) {
    const b = this.bits[this.next];
    this.next = (this.next + 1) % MOST;
    b.k = SORTS[sort];
    b.x = x;
    b.y = y;
    b.z = z;
    b.vx = vx;
    b.vy = vy;
    b.vz = vz;
    b.at = 0;
    b.n = this.count++;
    b.s = k * (0.75 + 0.5 * hash(b.n, 1));
  }
  mark(kind: number, x: number, y: number, z: number, yaw: number) {
    const m = this.marks[this.last];
    this.last = (this.last + 1) % MARKS;
    m.kind = kind;
    m.x = x;
    m.y = y;
    m.z = z;
    m.yaw = yaw;
    m.n = this.count++;
    m.at = 0;
  }
  /**
   * Moves and draws them all, lit as the day is unless they shine. `wind` is how fast it goes along x and z, in metres
   * a second.
   */
  draw(field: Field, dt: number, day: ArrayLike<number>, wind: readonly [number, number]) {
    const { things } = field;
    const r = things.rig;
    const eye = field.cam.position;
    for (const m of this.marks) {
      if (m.at >= STAYS[m.kind]) continue;
      m.at += dt;
      const left = Math.min(1, (STAYS[m.kind] - m.at) / FADES[m.kind]);
      if (left > 0.02 && field.inView(m.x, m.y, m.z, 1)) {
        things.light = day;
        mark(r.reset().move(m.x, m.y, m.z).ry(m.yaw), m, left, on => {
          things.light = on ? LIT : day;
        });
      }
    }
    for (const b of this.bits) {
      const { k } = b;
      if (b.at >= k.life) continue;
      b.at += dt;
      const e = Math.min(1, dt * k.drag);
      const blown = k.shape === 'seed' || k === SORTS.steam || k === SORTS.whiff ? 1 : 0;
      b.vx += (wind[0] * blown - b.vx) * e;
      b.vz += (wind[1] * blown - b.vz) * e;
      b.vy += k.shape ? (-k.pull - b.vy) * e : -k.pull * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      // What goes right by an eye would fill it.
      const u = b.at / k.life;
      const by = Math.hypot(b.x - eye.x, b.y - eye.y, b.z - eye.z);
      const s = k.s * b.s * (1 + (k.grow - 1) * u) * Math.min(1, (1 - u) * 4, Math.max(0, (by - 0.35) / 1.5));
      if (s < 0.004 || !field.inView(b.x, b.y, b.z, 0.4)) continue;
      things.light = k.lit ? LIT : day;
      const c = k.c[k.turns ? Math.min(k.c.length - 1, Math.floor(u * k.c.length)) : b.n % k.c.length];
      r.reset().move(b.x, b.y, b.z);
      if (k.shape === 'seed') {
        r.ry(b.n)
          .rz(0.3 * Math.sin(b.at * 2 + b.n))
          .box(s * 0.08, s * 0.9, s * 0.08, '#cfd6b8', 0, -s * 0.45, 0)
          .box(s * 0.14, s * 0.22, s * 0.14, '#8a7a50', 0, -s * 0.9, 0)
          .box(s, s * 0.07, s * 0.16, c)
          .box(s * 0.16, s * 0.07, s, c);
      } else if (k.shape === 'ring') {
        const w = s * 0.14;
        r.box(w, s * 0.7, s * 0.7, c, -s / 2)
          .box(w, s * 0.7, s * 0.7, c, s / 2)
          .box(s * 0.7, w, s * 0.7, c, 0, s / 2)
          .box(w * 1.6, w * 1.6, s * 1.06, '#ffffff', -s * 0.2, s * 0.22, 0);
      } else if (k.shape === 'leaf')
        r.ry(b.n + b.at * 2)
          .rz(0.7 * Math.sin(b.at * 4 + b.n))
          .box(s, s * 0.09, s * 0.36, c);
      else
        r.ry(b.n * 1.7 + b.at)
          .rx(b.n)
          .box(s, s, s, c);
    }
    things.light = day;
  }
}

/** One of them, flat on what it is on. `left` is how much of it there still is. */
function mark(r: Rig, m: Mark, left: number, shine: (on: boolean) => void) {
  const { kind, n, at } = m;
  if (kind === SCORCH) {
    const hot = Math.max(0, 1 - at / 1.6);
    r.box(0.17 * left, 0.014, 0.21 * left, '#3a2c26', 0, 0.012, -0.08)
      .box(0.14 * left, 0.014, 0.11 * left, '#3a2c26', 0, 0.012, 0.13)
      .box(0.27 * left, 0.008, 0.46 * left, '#6e5644', 0, 0.008, 0);
    if (hot > 0.05) {
      shine(true);
      r.box(0.11 * hot, 0.014, 0.15 * hot, '#ff7a22', 0, 0.018, -0.08).box(
        0.08 * hot,
        0.014,
        0.07 * hot,
        '#ff7a22',
        0,
        0.018,
        0.13,
      );
      shine(false);
    }
  } else if (kind === HONEY)
    r.box(0.24 * left, 0.02, 0.36 * left, '#ffb52e', 0, 0.014, 0)
      .box(0.1 * left, 0.02, 0.12 * left, '#ffd267', -0.03, 0.022, -0.08)
      .box(0.12 * left, 0.02, 0.12 * left, '#e8951c', 0.12, 0.01, 0.16);
  else if (kind === SKID)
    r.box(0.34 * left, 0.014, 0.66, '#a8642c', 0, 0.01, 0).box(0.07 * left, 0.014, 0.4, '#e8b67c', -0.08, 0.016, 0.06);
  else if (kind === ICE) {
    // It comes up out of the water at once, and goes under again bit by bit.
    const k = Math.min(1, at * 9) * (0.55 + 0.45 * left);
    const a = 0.95 + 0.4 * hash(n, 2);
    const sink = (1 - left) * 0.12;
    r.box(a * k, 0.09, a * 0.8 * k, '#d9f4ff', 0, -0.035 - sink, 0)
      .ry(0.7 + hash(n, 3))
      .box(a * 0.86 * k, 0.09, a * 0.86 * k, '#c4ecfd', 0, -0.04 - sink, 0)
      .box(a * 0.4 * k, 0.012, 0.05, '#ffffff', 0.1, 0.012 - sink, 0.12)
      .box(0.04, 0.012, a * 0.34 * k, '#ffffff', -0.14, 0.012 - sink, -0.06);
  } else if (kind === BOW) {
    for (let i = 0; i < BANDS.length; i++)
      r.box(0.05, 0.1 * left, 0.5, BANDS[i], 0, 1.25 - i * 0.1 + 0.05 * Math.sin(at * 7 + n * 0.8), 0);
  }
}
