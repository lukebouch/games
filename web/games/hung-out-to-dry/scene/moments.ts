// What everything that happens looks like: which smoke, bubbles, strokes and scraps mark it. The sounds, words and
// knocks are in flight.ts.
import * as rules from '../rules.ts';
import * as land from '../land.ts';
import * as physics from '../physics.ts';
import { handOver } from '../line/colors.ts';
import type { Drawn } from '../flying/drawn.ts';
import type { Pin } from '../line/pins.ts';
import { paintOf } from './look.ts';
import { DROP, FEATHER, LEAF, PEG, SPLINTER, THREAD, type Puffs } from './puffs.ts';
import type { World } from './scene.ts';
import { COLORS } from '../../../shared/protocol.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { clamp, lerp } from '../../../kit/math.ts';

const CREAM = '#fff3dc';
const SUN = '#ffe27a';
const FOAM = '#f0dfe8';
const SPRAY = '#a9cbe8';
const CREST = '#fff4e6';
const LINEN = ['#ffffff', '#ffe9b8', '#f6cdd6', '#cfe3f2'];
const GRASS = ['#8f9a35', '#5f7d33', '#c2a545'];
const any = <T>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
const off = (n: number) => (Math.random() - 0.5) * 2 * n;
/** The same luck each time for the same number, 0 to 1, so that a stroke stays as it was drawn. */
const hash = (n: number) => {
  const v = Math.sin(n * 127.1) * 43758.5;
  return v - Math.floor(v);
};
/** Between `b` and `c`, on a smooth way through all four. */
const curve = (a: number, b: number, c: number, d: number, t: number) =>
  b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
const pales = new Map<string, string>();
/** A color as suds take it. */
function pastel(c: string) {
  let p = pales.get(c);
  if (!p)
    pales.set(
      c,
      (p =
        '#' +
        [1, 3, 5]
          .map(i =>
            Math.round(parseInt(c.slice(i, i + 2), 16) * 0.5 + 127)
              .toString(16)
              .padStart(2, '0'),
          )
          .join('')),
    );
  return p;
}
/** Short strokes out from a place, as a pen marks a blow. */
type Rays = {
  x: number;
  y: number;
  z: number;
  n: number;
  from: number;
  to: number;
  wide: number;
  t: number;
  life: number;
  c: string;
  turn: number;
  fat: number;
};
/** One stroke where something was cut. */
type Slash = { x: number; y: number; z: number; dx: number; dy: number; dz: number; t: number };
/** What the air and sea behind one plane still show. */
type Wake = {
  /** Each wingtip and how strongly it showed, newest first: x, y, z, x, y, z, how much. */ tips: Float32Array;
  n: number;
  /** How many of them it is drawn through, which lets go little by little after a roll. */ long: number;
  k: number;
  sea: Float32Array;
  seas: number;
  smoke: number;
  x: number;
  y: number;
  z: number;
  side: number;
  safe: boolean;
  pop: number;
  life: number;
};
const TIPS = 46;
const SEA = 40;
const SLASH = 0.26;

export class Moments {
  private world: World;
  private puffs: Puffs;
  private rays: Rays[] = [];
  private slashes: Slash[] = [];
  private wakes = new Map<number, Wake>();
  private froth = 0;
  constructor(world: World) {
    this.world = world;
    this.puffs = world.puffs;
  }
  private ray(
    x: number,
    y: number,
    z: number,
    n: number,
    from: number,
    to: number,
    wide: number,
    life: number,
    c: string,
    fat = 0.075,
  ) {
    if (this.rays.length < 24)
      this.rays.push({ x, y, z, n, from, to, wide, t: 0, life, c, fat, turn: Math.random() * 6 });
  }

  /** Off a washing line, or `air` if it was caught as it fell, which is worth more of a show. */
  take([x, y, z]: rules.Vec, air: boolean) {
    const { puffs } = this;
    this.ray(
      x,
      y,
      z,
      air ? 9 : 6,
      air ? 1.8 : 1.4,
      air ? 5.2 : 3.4,
      air ? 0.3 : 0.2,
      air ? 0.34 : 0.26,
      air ? SUN : CREAM,
      0.13,
    );
    if (!air) {
      for (let i = 0; i < puffs.some(2); i++)
        puffs.bit(PEG, x + off(0.8), y, z + off(0.8), off(5), 6 + Math.random() * 5, off(5), 0.9, 0.9);
    } else {
      for (let i = 0; i < puffs.some(5); i++)
        puffs.bubble(
          x + off(1.5),
          y + off(1.5),
          z + off(1.5),
          off(7),
          off(5) + 2,
          off(7),
          0.3 + Math.random() * 0.35,
          0.5 + Math.random() * 0.6,
          SUN,
        );
    }
  }
  /** `by` is whoever's wing or pin did it, which way they were going being the way it is slashed. */
  cut([x, y, z]: rules.Vec, n: number, by: Drawn | undefined) {
    const { puffs } = this;
    const yaw = by?.yaw ?? 0;
    const a = by ? physics.lean(by) + 0.35 : 0.5;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    this.slashes.push({ x, y, z, dx: c * Math.cos(a), dy: Math.sin(a), dz: -s * Math.cos(a), t: 0 });
    this.ray(x, y, z, 8, 1.6, 6.5, 0.26, 0.26, SUN);
    for (let i = 0; i < puffs.some(6 + Math.min(6, n)); i++)
      puffs.bit(
        PEG,
        x + off(1),
        y + off(0.5),
        z + off(1),
        off(10) - s * 9,
        4 + Math.random() * 10,
        off(10) - c * 9,
        1 + Math.random() * 0.5,
        1.2 + Math.random() * 0.5,
      );
    for (let i = 0; i < puffs.some(9); i++)
      puffs.bit(
        THREAD,
        x + off(1),
        y + off(1),
        z + off(1),
        off(12),
        2 + Math.random() * 8,
        off(12),
        0.8 + Math.random() * 0.7,
        0.9 + Math.random() * 0.8,
        any(LINEN),
      );
    for (let i = 0; i < puffs.some(4); i++)
      puffs.puff(
        x + off(1.2),
        y + off(1.2),
        z + off(1.2),
        off(6),
        off(4),
        off(6),
        0.9 + Math.random() * 0.7,
        0.5 + Math.random() * 0.25,
        '#fff6e6',
      );
  }
  crash([x, y, z]: rules.Vec, id: number, n: number, d: Drawn | undefined, color: number, team: number) {
    const { puffs } = this;
    const [body, wings] = paintOf(color);
    const yaw = d?.yaw ?? 0;
    const home = land.blocked(x, y, z, 5) && land.ground(x, z) > 0.5 && y < 40;
    const wet = land.ground(x, z) < 0.2;
    const bridge = !home && land.blocked(x, y, z, 5);
    this.world.wreck.crash(id, x, y, z, yaw, team < 0 ? body : rules.TEAM_COLORS[team], wings);
    this.ray(x, y + 1, z, 11, 3, 12, 0.5, 0.32, SUN);
    for (let i = 0; i < Math.max(7, puffs.some(17)); i++) {
      const a = i * 2.4;
      const up = Math.random();
      const q = 5 + Math.random() * 13;
      puffs.puff(
        x + Math.cos(a) * 1.6,
        y + 0.8 + up * 2,
        z + Math.sin(a) * 1.6,
        Math.cos(a) * q * (1 - up * 0.6),
        3 + up * 15,
        Math.sin(a) * q * (1 - up * 0.6),
        1.9 + Math.random() * 1.9,
        0.7 + Math.random() * 0.6,
        i % 3 ? CREAM : home || bridge ? '#e7b9a0' : wet ? '#e4f4f2' : '#d8b07c',
      );
    }
    for (let i = 0; i < puffs.some(9); i++)
      puffs.bit(
        SPLINTER,
        x,
        y + 1,
        z,
        off(14),
        6 + Math.random() * 14,
        off(14),
        0.8 + Math.random() * 0.8,
        1.3 + Math.random() * 0.5,
        any([body, wings, '#8a5a3c']),
      );
    // Somebody's pillows, if it was a house.
    if (home) {
      for (let i = 0; i < puffs.some(34); i++)
        puffs.bit(
          FEATHER,
          x + off(2),
          y + 1 + Math.random() * 3,
          z + off(2),
          off(17),
          7 + Math.random() * 15,
          off(17),
          0.7 + Math.random() * 0.6,
          2.2 + Math.random() * 1.6,
          any(['#ffffff', '#fff3dc']),
        );
    } else if (!wet) {
      for (let i = 0; i < puffs.some(18); i++)
        puffs.bit(
          LEAF,
          x + off(2),
          y + 1,
          z + off(2),
          off(15),
          6 + Math.random() * 13,
          off(15),
          0.9 + Math.random() * 0.7,
          1.6 + Math.random(),
          any(GRASS),
        );
    }
    for (let i = 0; i < puffs.some(Math.min(10, n)); i++)
      puffs.bit(PEG, x, y + 1, z, off(12), 6 + Math.random() * 10, off(12), 1.1, 1.4);
    const w = this.wakes.get(id);
    if (w) w.n = w.seas = 0;
  }
  /**
   * `n` pieces through the hoop, by a plane that is `d`. The more, the more there is of it, and it goes along with them
   * for a while.
   */
  bank([x, y, z]: rules.Vec, n: number, d: Drawn | undefined, color: number, yaw: number) {
    const { puffs } = this;
    const c = COLORS[color];
    const pale = pastel(c);
    const big = Math.min(1, n / 14);
    const s = Math.sin(yaw);
    const q = Math.cos(yaw);
    const v = d ? d.v : physics.CRUISE;
    const fx = d ? -Math.sin(d.yaw) * v : 0;
    const fz = d ? -Math.cos(d.yaw) * v : 0;
    const R = land.HOOP - 2;
    this.world.hoops.ring(n);
    this.ray(x, y, z, 16, R * 1.05, R * (1.7 + big * 0.7), 0.42 + big * 0.25, 0.4, SUN);
    for (let i = 0; i < puffs.some(16 + Math.round(big * 56)); i++) {
      // From all round the rim, in toward whoever brought it and on with them.
      const a = Math.random() * 6.283;
      const r = R * (0.45 + Math.random() * 0.55);
      const cx = Math.cos(a) * r;
      const k = 0.55 + Math.random() * 0.75;
      puffs.bubble(
        x + cx * q,
        y + Math.sin(a) * r,
        z - cx * s,
        fx * k - Math.cos(a) * q * 4,
        Math.sin(a) * -3 + 2,
        fz * k + Math.cos(a) * s * 4,
        0.35 + Math.random() ** 2 * (1.1 + big),
        0.7 + Math.random() * 1.5,
        i % 3 ? c : '#ffffff',
      );
    }
    for (let i = 0, all = puffs.some(12 + Math.round(big * 14)); i < all; i++) {
      const a = (i / all) * 6.283 + Math.random() * 0.2;
      const cx = Math.cos(a) * R;
      const o = 5 + Math.random() * 7;
      puffs.puff(
        x + cx * q,
        y + Math.sin(a) * R,
        z - cx * s,
        Math.cos(a) * q * o + fx * 0.25,
        Math.sin(a) * o,
        -Math.cos(a) * s * o + fz * 0.25,
        1.3 + Math.random() * 1.6 + big,
        0.7 + Math.random() * 0.5,
        i % 3 ? '#ffffff' : pale,
      );
    }
  }
  pin([x, y, z]: rules.Vec, v: rules.Vec) {
    const { puffs } = this;
    const k = 5 / rules.PIN_SPEED;
    this.ray(x + v[0] * k, y + 2 + v[1] * k, z + v[2] * k, 7, 0.6, 3, 0.16, 0.2, SUN, 0.11);
    for (let i = 0; i < puffs.some(3); i++)
      puffs.puff(
        x + v[0] * k,
        y + 1.8 + v[1] * k,
        z + v[2] * k,
        v[0] * 0.36 + off(5),
        v[1] * 0.36 + 1 + off(3),
        v[2] * 0.36 + off(5),
        0.55,
        0.4,
        CREAM,
      );
  }
  /**
   * A pin in the air: the band it was on springs back, and the air closes behind it. It leaves from over the wing of
   * whoever fired it, `d`, where it can be seen, though it counts from the plane's middle.
   */
  twang(s: Pin, d: Drawn | undefined) {
    if (still()) return;
    const t = s.age;
    const out = Math.min(1, t * 12);
    const { strokes } = this.world;
    const [vx, vy, vz] = s.v;
    const x = s.x + vx * t;
    const y = s.y + vy * t + 1.8 * Math.exp(-t * 7);
    const z = s.z + vz * t;
    const l = (11 * out) / rules.PIN_SPEED;
    for (let i = 0; i < 6; i++) {
      const k = i / 5;
      strokes.to(x - vx * l * k, y - vy * l * k, z - vz * l * k, 0.13 * (1 - k));
    }
    strokes.draw('air', CREAM, 0.9);
    const u = t / 0.2;
    if (!d?.on || u >= 1) return;
    const fx = -Math.sin(d.yaw);
    const fz = -Math.cos(d.yaw);
    const long = 7 * (1 - u) * Math.min(1, u * 9);
    for (let i = 0; i < 16; i++) {
      const k = i / 15;
      const w = Math.sin(k * 9.4 + t * 70) * 0.55 * k * (1 - u);
      strokes.to(
        d.x + fx * (0.4 + long * k) - fz * w,
        d.y + 1.5 + w * 0.7 + k * 0.4,
        d.z + fz * (0.4 + long * k) + fx * w,
        0.075,
      );
    }
    strokes.draw('solid', CREAM);
  }
  scrape([x, y, z]: rules.Vec, d: Drawn | undefined) {
    const { puffs } = this;
    const vx = d ? -Math.sin(d.yaw) * d.v * 0.5 : 0;
    const vz = d ? -Math.cos(d.yaw) * d.v * 0.5 : 0;
    for (let i = 0; i < puffs.some(6); i++)
      puffs.puff(
        x + off(2.5),
        y - 1,
        z + off(2.5),
        vx + off(6),
        2 + Math.random() * 5,
        vz + off(6),
        1 + Math.random() * 1.1,
        0.5 + Math.random() * 0.35,
        i % 2 ? '#e2c391' : '#c9a470',
      );
    for (let i = 0; i < puffs.some(9); i++)
      puffs.bit(
        LEAF,
        x + off(2),
        y - 0.8,
        z + off(2),
        vx * 1.2 + off(9),
        5 + Math.random() * 9,
        vz * 1.2 + off(9),
        0.7 + Math.random() * 0.6,
        0.9 + Math.random() * 0.7,
        any(GRASS),
      );
  }
  splash([x, , z]: rules.Vec, d: Drawn | undefined) {
    const { puffs } = this;
    const s = d ? Math.sin(d.yaw) : 0;
    const c = d ? Math.cos(d.yaw) : 1;
    const v = d ? d.v * 0.7 : 0;
    for (let i = 0; i < puffs.some(18); i++) {
      const k = i % 2 ? 1 : -1;
      const o = 5 + Math.random() * 8;
      puffs.bit(
        DROP,
        x + c * k * 1.2,
        0.5,
        z - s * k * 1.2,
        c * k * o - s * v,
        6 + Math.random() * 10,
        -s * k * o - c * v,
        0.45 + Math.random() * 0.5,
        0.8 + Math.random() * 0.3,
        FOAM,
      );
    }
    for (let i = 0; i < puffs.some(6); i++) {
      const k = i % 2 ? 1 : -1;
      const o = 5 + Math.random() * 9;
      puffs.puff(
        x + c * k * 1.8,
        0.5,
        z - s * k * 1.8,
        c * k * o - s * v,
        1 + Math.random() * 2,
        -s * k * o - c * v,
        0.45 + Math.random() * 0.5,
        0.35 + Math.random() * 0.2,
        '#ffffff',
      );
    }
  }
  /** Bubbles off the rim of a hoop as it goes, or comes. */
  move(from: land.Spot, to: land.Spot) {
    const { puffs } = this;
    const R = land.HOOP - 2;
    for (const [s, n, out] of [
      [from, 30, 10],
      [to, 34, 5],
    ] as const) {
      for (let i = 0, all = puffs.some(n); i < all; i++) {
        const a = (i / all) * 6.283 + Math.random() * 0.3;
        const cx = Math.cos(a) * R;
        const k = out * (0.4 + Math.random());
        puffs.bubble(
          s.x + cx * Math.cos(s.yaw),
          s.y + Math.sin(a) * R,
          s.z - cx * Math.sin(s.yaw),
          Math.cos(a) * Math.cos(s.yaw) * k + off(2),
          Math.sin(a) * k + 3,
          -Math.cos(a) * Math.sin(s.yaw) * k + off(2),
          0.5 + Math.random() ** 2 * 2.1,
          0.8 + Math.random() * 2.2,
        );
      }
    }
  }
  /** Suds that come off the hoop while there is something to bring to it, `per` a second, and more before it goes. */
  lather(s: land.Spot, per: number, dt: number) {
    if (still()) return;
    this.froth += per * dt;
    for (; this.froth >= 1; this.froth--) {
      const a = Math.random() * 6.283;
      const cx = Math.cos(a) * (land.HOOP - 1.5);
      this.puffs.bubble(
        s.x + cx * Math.cos(s.yaw),
        s.y + Math.sin(a) * (land.HOOP - 1.5),
        s.z - cx * Math.sin(s.yaw),
        off(2.5),
        1 + Math.random() * 3,
        off(2.5),
        0.4 + Math.random() ** 2 * 1.3,
        1.4 + Math.random() * 2,
      );
    }
  }
  /** Bubbles in the air ahead of a place, for a lap of honor. */
  afloat(x: number, y: number, z: number, wide: number) {
    this.puffs.bubble(
      x + off(wide),
      y + off(wide * 0.5),
      z + off(wide),
      off(1.5),
      off(1),
      off(1.5),
      0.5 + Math.random() ** 2 * 1.8,
      2 + Math.random() * 2.5,
      any(['#ffffff', '#ffffff', SUN, '#e99ab0']),
    );
  }

  /**
   * Every frame, for a plane in the air: its smoke, its wingtips, its wake and its bubble. `near` if it is the one
   * watched from behind.
   */
  fly(id: number, d: Drawn, dt: number, fast: boolean, near: boolean) {
    const { puffs } = this;
    const { strokes } = this.world;
    let w = this.wakes.get(id);
    if (!w)
      this.wakes.set(
        id,
        (w = {
          tips: new Float32Array(TIPS * 7),
          n: 0,
          long: 0,
          k: 0,
          sea: new Float32Array(SEA * 4),
          seas: 0,
          smoke: 0,
          x: d.x,
          y: d.y,
          z: d.z,
          side: 1,
          safe: false,
          pop: 0,
          life: d.life,
        }),
      );
    const lean = physics.lean(d);
    const sy = Math.sin(d.yaw);
    const cy = Math.cos(d.yaw);
    const far = Math.hypot(d.x - w.x, d.y - w.y, d.z - w.z);
    const safe = !!(d.flags & rules.SAFE);
    if (w.life !== d.life || far > 40) {
      w.n = w.seas = 0;
      w.life = d.life;
      w.x = d.x;
      w.y = d.y;
      w.z = d.z;
      w.pop = 0;
      w.safe = false;
    }
    // The bubble round whoever can't be cut. It goes with a pop.
    if (safe) {
      w.safe = true;
      w.pop = 0;
    } else if (w.safe) {
      w.pop += dt / 0.2;
      if (w.pop >= 1) {
        w.safe = false;
        for (let i = 0; i < puffs.some(9); i++) {
          const a = i * 0.7;
          puffs.bubble(
            d.x + Math.cos(a) * cy * 4.5,
            d.y + Math.sin(a) * 4.5,
            d.z - Math.cos(a) * sy * 4.5,
            -sy * d.v * 0.8 + off(4),
            Math.sin(a) * 5,
            -cy * d.v * 0.8 + off(4),
            0.25 + Math.random() * 0.3,
            0.3 + Math.random() * 0.5,
          );
        }
      }
    }
    if (w.safe)
      puffs.held(d.x, d.y + 0.2, d.z, 5.7, id * 1.7, Math.max(0.001 * +!safe, w.pop), '#ffffff', w.pop ? 0.05 : 0.02);
    if (still()) return;
    const ca = Math.cos(lean);
    const sa = Math.sin(lean);
    const rolling = physics.rolling(d);
    const show = rolling ? 1.2 : fast ? 1 : clamp((Math.abs(d.w) / physics.TURN - 0.72) * 3, 0, 0.7);
    w.smoke += dt;
    // Two exhausts, by turns.
    if (fast) {
      if (w.smoke > 0.045) {
        w.smoke = 0;
        w.side *= -1;
        const k = w.side;
        const o = 1.1;
        puffs.puff(
          d.x + cy * k * o * ca + sy * 1.2,
          d.y - 0.5 + sa * k * o,
          d.z - sy * k * o * ca + cy * 1.2,
          -sy * d.v * 0.72 + cy * k * 7,
          Math.sin(d.pitch) * d.v * 0.7 - 2.5,
          -cy * d.v * 0.72 - sy * k * 7,
          near ? 0.5 : 1.1,
          near ? 0.3 : 0.55,
          CREAM,
        );
      }
    }
    if (far > 0.9) {
      const step = w.tips;
      step.copyWithin(7, 0, (TIPS - 1) * 7);
      w.n = Math.min(TIPS, w.n + 1);
      w.k++;
      w.x = d.x;
      w.y = d.y;
      w.z = d.z;
      const l = 4.45;
      const up = 0.95;
      step[0] = d.x - cy * l * ca - cy * up * sa;
      step[1] = d.y - sa * l + up * ca;
      step[2] = d.z + sy * l * ca + sy * up * sa;
      step[3] = d.x + cy * l * ca - cy * up * sa;
      step[4] = d.y + sa * l + up * ca;
      step[5] = d.z - sy * l * ca + sy * up * sa;
      step[6] = w.n > 1 ? lerp(step[13], show, 0.3) : 0;
      this.skim(w, d, puffs);
    }
    w.long = Math.max(rolling ? TIPS : near ? 12 : 26, w.long - dt * 40);
    const long = Math.min(w.n, Math.floor(w.long));
    const T = w.tips;
    for (const o of [0, 3]) {
      // Torn off here and there, as a dry brush leaves it, and drawn as one curve however few places it was seen in.
      for (let i = 0; i < long; i++) {
        const j = i * 7;
        const u = i / Math.max(1, long - 1);
        const torn = (w.k - i + o * 4) % 15 < 2 && T[j + 6] < 1.02 ? 0 : 1;
        const k = T[j + 6] * torn * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.88)) ** 0.7;
        if (k <= 0.01) {
          strokes.draw('air', CREAM, 0.9);
          continue;
        }
        const wide = (0.07 + 0.075 * Math.abs(Math.sin((w.k - i) * 0.33 + o))) * k;
        const a = Math.max(0, i - 1) * 7 + o;
        const b = j + o;
        const c = Math.min(long - 1, i + 1) * 7 + o;
        const d = Math.min(long - 1, i + 2) * 7 + o;
        const bent =
          Math.abs(T[a] - 2 * T[b] + T[c]) +
            Math.abs(T[a + 1] - 2 * T[b + 1] + T[c + 1]) +
            Math.abs(T[a + 2] - 2 * T[b + 2] + T[c + 2]) >
          0.08;
        for (let q = 0; q < (bent ? 3 : 1); q++) {
          const t = q / 3;
          strokes.to(
            curve(T[a], T[b], T[c], T[d], t),
            curve(T[a + 1], T[b + 1], T[c + 1], T[d + 1], t),
            curve(T[a + 2], T[b + 2], T[c + 2], T[d + 2], t),
            wide,
            1 - u,
          );
        }
      }
      strokes.draw('air', CREAM, 0.9);
    }
    for (let i = 0; i < w.seas; i++) w.sea[i * 4 + 2] += dt;
    if (w.seas > 1) {
      for (const s of [-1, 1]) this.wake(w, s, cy * s, -sy * s);
    }
  }
  /**
   * One side of what they leave on the water, which is to `X`, `Z` of them: dabs of foam that drift apart and thin as
   * they go, and lower still, spray thrown up beside them, which leaves its foam where it comes down.
   */
  private wake(w: Wake, s: number, X: number, Z: number) {
    const { strokes } = this.world;
    const { sea, seas } = w;
    for (let i = 0; i < seas; i++) {
      const j = i * 4;
      const age = sea[j + 2];
      const n = w.k - i;
      const a = Math.min(seas - 1, i + 1) * 4;
      const b = Math.max(0, i - 1) * 4;
      const dx = sea[b] - sea[a];
      const dz = sea[b + 1] - sea[a + 1];
      const l = Math.hypot(dx, dz) || 1;
      const up = clamp((sea[j + 3] - 0.72) * 20, 0, 1);
      const o = (1 + age * 6.5 + (hash(n * 1.7 + s) - 0.5) * 0.35) * s;
      const fade = clamp(1 - age / 1.5, 0, 1) * Math.min(1, i / 9) * (1 - up * clamp(3.1 - age * 5, 0, 1));
      const brush = hash(Math.floor(n / 4) + s * 3) < 0.3 ? 0 : 0.25 + 0.75 * hash(n + s * 5);
      if (fade * brush < 0.02 || !sea[j + 3]) {
        strokes.draw('foam', FOAM);
        continue;
      }
      strokes.to(sea[j] + (dz / l) * o, 0.22, sea[j + 1] - (dx / l) * o, (0.06 + 0.4 * fade) * sea[j + 3] * brush);
    }
    strokes.draw('foam', FOAM);
    // A sheet of water with foam breaking over it, both in lumps of every size that stay where they were thrown up, and
    // rise and sink one after another.
    for (const [high, out, often, c] of [
      [1.2, 1.16, 1.5, SPRAY],
      [1.8, 1.25, 2.3, CREST],
    ] as const) {
      for (let f = 0; f < seas - 1; f += 0.16) {
        const i = Math.floor(f);
        const t = f - i;
        const j = i * 4;
        const u = lerp(sea[j + 2], sea[j + 6], t) / 0.42;
        const k = clamp((lerp(sea[j + 3], sea[j + 7], t) - 0.72) * 4, 0, 1);
        if (u >= 1) break;
        const lump = (w.k - f) * often + s * 1.3 + high;
        const size = 0.35 + 0.65 * hash(Math.floor(lump / Math.PI) + s * 7);
        const h = high * k * Math.sin(Math.PI * u ** 0.6) * (0.3 + 0.7 * Math.abs(Math.sin(lump)) ** 0.7 * size) * 0.5;
        const o = (1 + u * 3.4) * out;
        strokes.to(
          lerp(sea[j], sea[j + 4], t) + X * (o + h * 0.7),
          h * 0.9,
          lerp(sea[j + 1], sea[j + 5], t) + Z * (o + h * 0.7),
          h * 1.2,
        );
      }
      strokes.draw('solid', c, 1, X * 0.55, 0.84, Z * 0.55);
    }
  }
  /** Low over the sea: it is blown apart behind them, and lower still it is thrown up. */
  private skim(w: Wake, d: Drawn, puffs: Puffs) {
    const over = land.ground(d.x, d.z) < -0.4;
    const k = over ? clamp((9 - d.y) / 6, 0, 1) : 0;
    if (!k && !w.seas) return;
    w.sea.copyWithin(4, 0, (SEA - 1) * 4);
    w.seas = Math.min(SEA, w.seas + 1);
    w.sea[0] = d.x;
    w.sea[1] = d.z;
    w.sea[2] = 0;
    w.sea[3] = k;
    while (w.seas && w.sea[w.seas * 4 - 2] > 1.5) w.seas--;
    if (k < 0.75 || w.k % 4) return;
    const s = Math.sin(d.yaw);
    const c = Math.cos(d.yaw);
    const v = d.v * 0.55;
    for (const q of [-1, 1]) {
      const o = 3 + Math.random() * 5;
      puffs.bit(
        DROP,
        d.x + c * q * 1.6 + s * 2,
        0.4,
        d.z - s * q * 1.6 + c * 2,
        c * q * o - s * v,
        4 + Math.random() * 6,
        -s * q * o - c * v,
        0.25 + Math.random() * 0.2,
        0.55,
        '#d8eef2',
      );
    }
  }
  /** A plane that is somebody else's from now on. */
  renamed(from: number, to: number) {
    handOver(this.wakes, from, to);
  }
  gone(id: number) {
    this.wakes.delete(id);
    this.world.wreck.gone(id, true);
  }

  /** Every frame, once the planes are in. */
  update(dt: number) {
    const { strokes, cam } = this.world;
    const e = cam.matrixWorld.elements;
    for (let i = this.rays.length - 1; i >= 0; i--) {
      const r = this.rays[i];
      if ((r.t += dt) >= r.life) {
        this.rays.splice(i, 1);
        continue;
      }
      const u = r.t / r.life;
      const out = 1 - (1 - u) ** 2.4;
      const head = lerp(r.from, r.to, out);
      const tail = lerp(r.from, r.to, Math.max(0, out * 1.5 - 0.5) ** 1.3);
      const wide = Math.min(r.wide, (head - tail) * r.fat);
      for (let k = 0; k < r.n; k++) {
        const a = r.turn + ((k + Math.sin(k * 7.3) * 0.3) / r.n) * 6.283;
        const c = Math.cos(a);
        const s = Math.sin(a);
        const l = 0.72 + 0.28 * Math.sin(k * 5.1 + r.turn);
        for (const q of [0, 0.35, 0.75, 1]) {
          const d = lerp(tail, r.from + (head - r.from) * l, q);
          strokes.to(
            r.x + (e[0] * c + e[4] * s) * d,
            r.y + (e[1] * c + e[5] * s) * d,
            r.z + (e[2] * c + e[6] * s) * d,
            wide * (q === 0 ? 0.1 : q === 1 ? 0.05 : 1) * (1 - u * u),
          );
        }
        strokes.draw('solid', r.c);
      }
    }
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      if ((s.t += dt) >= SLASH) {
        this.slashes.splice(i, 1);
        continue;
      }
      // Drawn from one end to the other, and taken away the same way.
      const u = s.t / SLASH;
      const a = Math.max(0, u * 2 - 1) ** 1.4;
      const b = Math.min(1, u * 3.2);
      const N = 14;
      for (const [c, wide, len] of [
        [SUN, 0.55, 10.5],
        ['#ffffff', 0.26, 9.4],
      ] as const) {
        for (let k = 0; k <= N; k++) {
          const f = lerp(a, b, k / N);
          const t = f * 2 - 1;
          const bow = (1 - t * t) * 2.6;
          const near = c === SUN ? 0 : 0.25;
          strokes.to(
            s.x + s.dx * t * len + e[4] * bow + e[8] * near,
            s.y + s.dy * t * len + e[5] * bow + e[9] * near,
            s.z + s.dz * t * len + e[6] * bow + e[10] * near,
            wide * Math.sin((Math.PI * k) / N) ** 1.2 * (1 - u * 0.5),
          );
        }
        strokes.draw('solid', c);
      }
    }
  }
}
