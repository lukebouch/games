// What eating something does to the look of whoever did, from outside: what grows on their head, what becomes of their
// boots and gloves, and what they have about them. It goes on over whatever clothes they wear.
import type { Rig } from '../../../kit/three/rig.ts';
import type { Outfit } from '../screen/models.ts';
import { TAU, ball, both, disc, hash } from '../toys/craft.ts';
import {
  FROG,
  FROST,
  GLOW,
  HEAD,
  HICCUP,
  HONK,
  HOP,
  HOT,
  ITCH,
  LIGHT,
  LUNGS,
  RAINBOW,
  REEK,
  SLIP,
  STUCK,
  type Effect,
} from './plants.ts';

/**
 * How it is with someone now. There is one of these a person, changed as they do. `on` is how much of it shows, from 0
 * as it begins and to 0 again as it ends; `t` is seconds, `air` whether they are off the ground, and `jolt` 1 as
 * something shakes them and less from there.
 */
export type Worn = {
  k: Effect;
  id: number;
  on: number;
  t: number;
  air: boolean;
  jolt: number;
  /** Called with what lights the boxes after it: itself, or the day. */ shine(on: boolean): void;
};

/** What their gloves turn, which is all of it that they see of themselves. */
const GLOVES: Partial<Record<Effect, readonly [c: string, fore: string | null]>> = {
  [HOT]: ['#ff5a2a', null],
  [GLOW]: ['#8ffbe0', null],
  [LIGHT]: ['#f7f9f2', null],
  [REEK]: ['#a9c24a', null],
  [STUCK]: ['#ffb52e', null],
  [LUNGS]: ['#b9a8ff', null],
  [HOP]: ['#d98a3a', null],
  [SLIP]: ['#c98542', null],
  [FROST]: ['#bfeeff', '#e8fbff'],
  [FROG]: ['#6fc93f', '#57ad34'],
  [HONK]: ['#fffaf0', '#ffffff'],
  [ITCH]: ['#ff8f98', null],
  [HEAD]: ['#ffa6cf', null],
  [HICCUP]: ['#c9aaff', null],
};
export const BANDS = ['#f0503c', '#ff8a1f', '#ffd23c', '#4fbf4a', '#2f7de0', '#8f5be8'] as const;
/** The colour of the rainbow for a time or a place along it. */
export const hue = (n: number) => BANDS[((Math.floor(n) % BANDS.length) + BANDS.length) % BANDS.length];

/**
 * Their clothes as they are with it. The same `q` is read each time they are drawn, so it is made once a person and a
 * meal.
 */
export function altered(o: Outfit, q: Worn): Outfit {
  const face = -(o.face ?? 0.28);
  return {
    ...o,
    sleeve(c) {
      const s = o.sleeve(c);
      if (q.on < 0.3) return s;
      if (q.k === RAINBOW) return { ...s, glove: hue(q.t * 3), pad: hue(q.t * 3 + 2) };
      const [glove, fore] = GLOVES[q.k] ?? [];
      return { ...s, ...(glove && { glove }), ...(fore && { fore }) };
    },
    foot(r, c, s) {
      o.foot(r, c, s);
      if (q.on > 0.15) BOOTS[q.k]?.(r, q, s);
    },
    torso(r, c, team) {
      o.torso(r, c, team);
      if (q.on <= 0.05) return;
      TORSOS[q.k]?.(r, q, c);
    },
    head(r, c, team) {
      const k = headOf(q);
      if (k !== 1) {
        r.push().scale(k);
        o.head(r, c, team);
        r.pop();
      } else {
        o.head(r, c, team);
      }
      if (q.on > 0.05) CROWNS[q.k]?.(r, q, face, o.eyes);
    },
  };
}

/** How many times as big their head is. */
function headOf({ k, on, t, jolt }: Worn) {
  if (k === HEAD) return 1 + 1.05 * on + 0.07 * Math.sin(t * 7) * on;
  if (k === LUNGS) return 1 + 0.12 * on;
  return k === HICCUP ? 1 + 0.28 * jolt : 1;
}

/** What is on their body, `c` being the colour of it. */
const TORSOS: Partial<Record<Effect, (r: Rig, q: Worn, c: string) => void>> = {
  /** Room for a very large breath. */
  [LUNGS](r, q, c) {
    const k = q.on * (1 + 0.03 * Math.sin(q.t * 1.4));
    r.box(0.6 + 0.24 * k, 0.42 + 0.06 * k, 0.32 + 0.34 * k, c, 0, 0.42, 0).box(
      0.5 + 0.2 * k,
      0.5 + 0.1 * k,
      0.28 + 0.26 * k,
      c,
      0,
      0.42,
      0,
    );
    for (const y of [0.32, 0.42, 0.52]) r.box(0.05, 0.05, 0.03, '#fffaf0', 0, y, -(0.16 + 0.17 * k) - 0.01);
  },
  /** A tail. */
  [HONK](r, q) {
    for (let i = 0; i < 5; i++)
      r.push()
        .move((i - 2) * 0.07, 0.08, 0.2)
        .rx(0.75 + 0.35 * q.jolt)
        .ry((i - 2) * 0.16)
        .box(0.1, 0.05, (0.34 - Math.abs(i - 2) * 0.05) * q.on, i % 2 ? '#f4ecd6' : '#ffffff', 0, 0, 0.12)
        .pop();
  },
  [GLOW](r, q) {
    q.shine(true);
    for (let i = 0; i < 9; i++) {
      const a = hash(i, 3);
      const b = hash(i, 5);
      const s = i % 2 ? 1 : -1;
      r.box(
        0.05 + 0.05 * a,
        0.05 + 0.05 * a,
        0.012,
        i % 3 ? '#7ffbe0' : '#d6fff2',
        (b - 0.5) * 0.5,
        0.18 + 0.44 * a,
        s * 0.185,
      );
    }
    q.shine(false);
  },
};

/** What is on one of their boots, whose ankle is at the rig, with `side` -1 or 1. The sole is at -0.39. */
const BOOTS: Partial<Record<Effect, (r: Rig, q: Worn, side: number) => void>> = {
  [HOT](r, q, side) {
    const { on, t } = q;
    q.shine(true);
    for (let i = 0; i < 4; i++) {
      const f = (t * 3.1 + i * 0.25 + side * 0.13) % 1;
      const w = 0.13 * (1 - f) * on;
      r.push()
        .move((hash(i, side + 3) - 0.5) * 0.2, -0.34 + f * 0.42, 0.06 + (hash(i, 9) - 0.5) * 0.28)
        .ry(i)
        .rz(0.4 * Math.sin(t * 9 + i))
        .box(w, w * 1.7, w, f < 0.35 ? '#ffe27a' : f < 0.7 ? '#ff9a2e' : '#f0501e')
        .pop();
    }
    r.box(0.25, 0.05, 0.35, '#ff7a22', 0, -0.375, -0.05);
    q.shine(false);
  },
  [STUCK](r, _q, side) {
    r.box(0.29, 0.1, 0.4, '#ffb52e', 0, -0.35, -0.05)
      .box(0.26, 0.05, 0.36, '#ffd267', 0, -0.29, -0.05)
      .box(0.07, 0.17, 0.04, '#ffb52e', side * 0.07, -0.25, -0.225)
      .box(0.05, 0.11, 0.04, '#e8951c', -side * 0.06, -0.27, -0.225);
  },
  [HOP](r, q) {
    const { on } = q;
    // A coil under each, let out in the air and pressed flat on the ground.
    const long = (q.air ? 0.34 : 0.07) * on;
    for (let i = 0; i < 4; i++)
      r.push()
        .move(0, -0.4 - (long * i) / 3.4, -0.04)
        .ry(i * 0.8)
        .rz(i % 2 ? 0.16 : -0.16)
        .box(0.24, 0.035, 0.24, i % 2 ? '#d98a3a' : '#f0b04c')
        .pop();
  },
  [FROG](r, q) {
    const { on } = q;
    r.box(0.3, 0.06, 0.3, '#57ad34', 0, -0.36, -0.1);
    for (const a of [-1, 0, 1])
      r.push()
        .move(0, -0.365, -0.18)
        .ry(-a * 0.45)
        .box(0.11, 0.045, 0.34 * on, '#6fc93f', 0, 0, -0.12 * on)
        .box(0.09, 0.06, 0.07, '#a4e36e', 0, 0, -0.3 * on)
        .pop();
  },
  [HONK](r, q) {
    const { on } = q;
    r.box(0.26, 0.06, 0.28, '#f08a1c', 0, -0.36, -0.06);
    for (const a of [-1, 0, 1])
      r.push()
        .move(0, -0.37, -0.15)
        .ry(-a * 0.38)
        .box(0.13, 0.035, 0.26 * on, '#ff9f2e', 0, 0, -0.1 * on)
        .pop();
  },
  [FROST](r, q) {
    const { on } = q;
    r.box(0.27, 0.05, 0.38, '#e8fbff', 0, -0.36, -0.05);
    for (let i = 0; i < 3; i++)
      r.push()
        .move((i - 1) * 0.08, -0.24, 0.14)
        .rz((i - 1) * -0.3)
        .box(0.045, 0.2 * on, 0.045, i % 2 ? '#bfeeff' : '#8fdcff')
        .pop();
  },
  [SLIP](r, _q, side) {
    r.box(0.27, 0.07, 0.4, '#a8642c', 0, -0.36, -0.06)
      .box(0.1, 0.03, 0.12, '#f0c08a', side * 0.05, -0.32, -0.18)
      .box(0.05, 0.12, 0.05, '#c98542', -side * 0.1, -0.28, 0.1);
  },
  [GLOW](r, q) {
    q.shine(true);
    r.box(0.25, 0.045, 0.35, '#8ffbe0', 0, -0.37, -0.05);
    q.shine(false);
  },
  [RAINBOW](r, q, side) {
    r.box(0.25, 0.05, 0.35, hue(q.t * 3 + side), 0, -0.375, -0.05);
  },
};

/** What is on or about their head, from the bottom of the neck. Their face is `face` in front, and their eyes `eyes` up. */
const CROWNS: Partial<Record<Effect, (r: Rig, q: Worn, face: number, eyes: number) => void>> = {
  [HOT](r, q, face, eyes) {
    const { on, t } = q;
    // As red as the pepper, with steam out of both ears that comes in puffs.
    for (const s of both) {
      r.box(0.05, 0.12, 0.12, '#f0501e', s * 0.225, eyes - 0.02, 0);
      for (let i = 0; i < 3; i++) {
        const f = (t * 1.7 + i / 3) % 1;
        const w = (0.07 + 0.15 * f) * (1 - f * f) * on;
        r.push()
          .move(s * (0.27 + f * 0.5), eyes + f * 0.22, 0.02)
          .rz(f * 2 + i)
          .box(w, w, w, '#f4f2ee')
          .pop();
      }
    }
    r.box(0.17, 0.11, 0.02, '#c21d14', 0, eyes - 0.17, face - 0.012);
    q.shine(true);
    r.box(0.12, 0.06, 0.02, '#ff8a2a', 0, eyes - 0.17, face - 0.02);
    q.shine(false);
  },
  [GLOW](r, q, face, eyes) {
    const { on, t } = q;
    // A little one of its own has come up through their hat.
    r.push()
      .move(0.06, 0.5, 0.02)
      .rz(-0.12 + 0.05 * Math.sin(t * 1.7))
      .scale(on * 1.25);
    q.shine(true);
    r.up(0.07, 0.24, 0.07, '#a7f5df')
      .box(0.34, 0.05, 0.34, '#d6fff2', 0, 0.24, 0)
      .push()
      .ry(0.785)
      .box(0.33, 0.05, 0.33, '#d6fff2', 0, 0.243, 0)
      .pop();
    q.shine(false);
    r.box(0.4, 0.08, 0.4, '#1d8f8a', 0, 0.3, 0)
      .push()
      .ry(0.785)
      .box(0.39, 0.08, 0.39, '#1d8f8a', 0, 0.3, 0)
      .box(0.28, 0.08, 0.28, '#24a59c', 0, 0.37, 0)
      .pop()
      .box(0.16, 0.06, 0.16, '#3cbcae', 0, 0.43, 0);
    q.shine(true);
    for (const s of both)
      r.box(0.06, 0.03, 0.06, '#c8fff0', s * 0.12, 0.345, -s * 0.1).box(
        0.075,
        0.075,
        0.02,
        '#eafff8',
        s * 0.1,
        eyes,
        face - 0.012,
      );
    q.shine(false);
    r.pop();
  },
  [LIGHT](r, q) {
    const { on, t } = q;
    // One seed of the clock, as big as a parasol, and they are what hangs from it.
    const open = on * (q.air ? 1 : 0.82);
    const sway = 0.06 * Math.sin(t * 1.6);
    r.push()
      .move(0, 0.42, 0.1)
      .rz(sway)
      .rx(-sway)
      .up(0.035, 0.92, 0.035, '#cfd6b8')
      .box(0.1, 0.08, 0.1, '#b9a878', 0, 0.02, 0)
      .move(0, 0.92, 0);
    q.shine(true);
    for (let i = 0; i < 11; i++) {
      r.push()
        .ry((i * TAU) / 11)
        .rx(0.42 + 0.05 * Math.sin(t * 2.1 + i));
      const l = 0.95 * open;
      r.box(0.022, 0.022, l, '#ffffff', 0, 0, -l / 2)
        .box(0.13, 0.03, 0.2 * open, '#f7f9f2', 0, 0.01, -l)
        .box(0.2, 0.024, 0.1 * open, '#ffffff', 0, 0.012, -l * 0.8)
        .pop();
    }
    r.box(0.13, 0.05, 0.13, '#ffffff').pop();
    q.shine(false);
  },
  [REEK](r, q) {
    const { on, t } = q;
    // Leaves out of the top of their hat, a flower, and flies, who think the world of them.
    r.push().move(0, 0.52, 0.02).scale(1.3);
    for (let i = 0; i < 5; i++)
      r.push()
        .ry((i * TAU) / 5)
        .rx(-0.95)
        .box(0.1, 0.02, 0.3 * on, '#4f9a3a', 0, 0, 0.15)
        .move(0, 0, 0.29 * on)
        .rx(0.7)
        .box(0.07, 0.02, 0.18 * on, '#7cc255', 0, 0, 0.08)
        .pop();
    for (let i = 0; i < 5; i++)
      r.push()
        .move(0, 0.24, 0)
        .ry((i * TAU) / 5)
        .box(0.05, 0.03, 0.1, '#ffffff', 0, 0, 0.06)
        .pop();
    r.up(0.03, 0.24, 0.03, '#8bbf58').pop();
    for (let i = 0; i < 5; i++) {
      const a = t * (3 + i * 0.4) * (i % 2 ? 1 : -1) + i * 1.3;
      const d = 0.42 + 0.1 * Math.sin(t * 2.3 + i * 2);
      r.push()
        .move(Math.cos(a) * d, 0.32 + 0.24 * Math.sin(t * 3.7 + i * 1.9), Math.sin(a) * d)
        .ry(-a)
        .box(0.045, 0.035, 0.05, '#23233a')
        .box(0.02, 0.012, 0.11, '#dfe6ea', 0, 0.025, 0)
        .pop();
    }
  },
  [STUCK](r, q, face, eyes) {
    const { t } = q;
    // It ran down their chin.
    r.box(0.2, 0.06, 0.03, '#ffb52e', 0, eyes - 0.15, face - 0.012)
      .box(0.06, 0.15, 0.03, '#ffc64a', 0.05, eyes - 0.22, face - 0.014)
      .box(0.045, 0.09, 0.03, '#e8951c', -0.05, eyes - 0.19, face - 0.013)
      .box(
        0.05,
        0.05 + 0.04 * ((t * 0.5) % 1),
        0.03,
        '#ffd267',
        0.05,
        eyes - 0.31 - 0.03 * ((t * 0.5) % 1),
        face - 0.012,
      );
    for (let i = 0; i < 4; i++) {
      const a = t * (2.1 + i * 0.3) + i * 1.6;
      const d = 0.5 + 0.12 * Math.sin(t * 1.9 + i * 3);
      bee(
        r
          .push()
          .move(Math.cos(a) * d, 0.24 + 0.28 * Math.sin(t * 2.6 + i * 2.2), Math.sin(a) * d)
          .ry(-a),
        t + i,
      );
      r.pop();
    }
  },
  [LUNGS](r, q, face, eyes) {
    const { on, t } = q;
    const c = '#e79a8a';
    const w = (0.13 + 0.05 * Math.sin(t * 2.2)) * on;
    for (const s of both) ball(r, w, c, s * 0.15, eyes - 0.13, face + 0.05);
    r.box(0.07, 0.07, 0.03, '#a8483c', 0, eyes - 0.14, face - 0.03);
  },
  [HOP](r, q) {
    const { on, t } = q;
    // Where it is now, under their hat.
    const u = Math.abs(Math.sin(t * 7));
    const y = 0.5 + 0.17 * u;
    r.push()
      .move(0, y, 0)
      .rz(0.5 * Math.sin(t * 7))
      .box(0.17 * on, 0.12 * on, 0.12 * on, '#c9702a')
      .box(0.1 * on, 0.13 * on, 0.13 * on, '#d98a3a')
      .box(0.05, 0.03, 0.02, '#fff3d6', 0.02, 0.035, -0.066)
      .pop();
  },
  [SLIP](r, q) {
    const { on, t } = q;
    // A cap to match, on the slant, and running.
    r.push()
      .move(-0.03, 0.6, 0)
      .rz(0.2 + 0.05 * Math.sin(t * 2))
      .scale(on * 1.25);
    disc(r.push().rx(TAU / 4), 0.36, 0.1, '#a8642c').pop();
    disc(r.push().rx(TAU / 4), 0.27, 0.09, '#c98542', 0, 0, -0.08).pop();
    r.box(0.14, 0.02, 0.09, '#f6d8ae', -0.09, 0.14, -0.07).box(0.05, 0.02, 0.05, '#f6d8ae', 0.05, 0.14, -0.13);
    for (let i = 0; i < 3; i++)
      r.box(0.05, 0.1 + 0.07 * hash(i, 1), 0.05, '#c98542', -0.24 + i * 0.23, -0.1, -0.27 + 0.05 * i);
    r.pop();
  },
  [FROST](r, q, face, eyes) {
    const { on } = q;
    for (let i = 0; i < 7; i++) {
      const a = (i * TAU) / 7;
      r.push()
        .move(Math.cos(a) * 0.22, 0.44, Math.sin(a) * 0.22)
        .rz(-Math.cos(a) * 0.45)
        .rx(Math.sin(a) * 0.45)
        .box(0.085, (0.44 + 0.24 * hash(i, 2)) * on, 0.085, i % 3 ? '#bfeeff' : '#8fdcff', 0, 0.17 * on, 0)
        .box(0.045, 0.14 * on, 0.045, '#ffffff', 0, (0.42 + 0.12 * hash(i, 2)) * on, 0)
        .pop();
    }
    for (let i = 0; i < 4; i++)
      r.box(0.035, (0.09 + 0.09 * hash(i, 4)) * on, 0.03, '#d9f6ff', -0.12 + i * 0.08, eyes - 0.24, face + 0.03);
    r.box(0.07, 0.07, 0.06, '#6fb7ff', 0, eyes - 0.06, face - 0.02);
  },
  [FROG](r, q, face, eyes) {
    const { on, t } = q;
    const blink = t % 3.7 < 0.13;
    for (const s of both) {
      r.push()
        .move(s * 0.19, 0.47, -0.06)
        .scale(on);
      ball(r, 0.16, '#6fc93f');
      if (blink) r.box(0.21, 0.03, 0.02, '#3f8a24', 0, 0, -0.16);
      else
        r.box(0.2, 0.2, 0.04, '#fff6c8', 0, 0, -0.15)
          .box(0.1, 0.14, 0.03, '#23233a', -s * 0.02, 0, -0.172)
          .box(0.035, 0.035, 0.02, '#ffffff', 0.03, 0.04, -0.186);
      r.pop();
    }
    r.box(0.4, 0.035, 0.03, '#3f8a24', 0, eyes - 0.17, face - 0.015)
      .box(0.03, 0.07, 0.03, '#3f8a24', 0.2, eyes - 0.145, face - 0.015)
      .box(0.03, 0.07, 0.03, '#3f8a24', -0.2, eyes - 0.145, face - 0.015);
  },
  [HONK](r, q, face, eyes) {
    const { on } = q;
    const gape = 0.05 + 0.3 * q.jolt;
    r.push()
      .move(0, eyes - 0.09, face)
      .scale(on);
    r.push()
      .rx(gape * 0.6)
      .box(0.17, 0.07, 0.16, '#ff9f2e', 0, 0.03, -0.07)
      .box(0.2, 0.05, 0.16, '#ff9f2e', 0, 0.015, -0.2)
      .box(0.12, 0.05, 0.05, '#23233a', 0, 0.035, -0.012)
      .box(0.03, 0.02, 0.03, '#23233a', 0.04, 0.045, -0.19)
      .box(0.03, 0.02, 0.03, '#23233a', -0.04, 0.045, -0.19)
      .pop();
    r.push().rx(-gape).box(0.15, 0.04, 0.27, '#e8841a', 0, -0.03, -0.13).pop().pop();
    for (let i = 0; i < 5; i++)
      r.push()
        .move(0, 0.52, 0.12 - i * 0.05)
        .rx(0.9 - i * 0.3)
        .scale(1.35)
        .box(0.07, 0.22 * on, 0.03, i % 2 ? '#f4ecd6' : '#ffffff', ((i % 2) - 0.5) * 0.07, 0.08, 0)
        .pop();
  },
  [ITCH](r, q, face) {
    const { t } = q;
    for (let i = 0; i < 7; i++) {
      const s = 0.045 + 0.03 * hash(i, 6);
      r.box(s, s, 0.012, '#f0304a', (hash(i, 7) - 0.5) * 0.36, 0.06 + 0.32 * hash(i, 8), face - 0.006);
    }
    for (let i = 0; i < 6; i++) {
      const f = (t * 2.3 + i / 6) % 1;
      const a = (i * TAU) / 6;
      r.push()
        .move(Math.cos(a) * (0.33 + f * 0.16), 0.24 + 0.2 * Math.sin(i * 2), Math.sin(a) * (0.33 + f * 0.16))
        .ry(-a)
        .rz(i % 2 ? 0.7 : -0.7)
        .box(0.13 * (1 - f), 0.03, 0.03, '#ff5a6e')
        .pop();
    }
  },
  [HICCUP](r, q, face, eyes) {
    const { on, t } = q;
    for (let i = 0; i < 4; i++) {
      const f = (t * 0.7 + i / 4) % 1;
      const w = (0.05 + 0.13 * f) * on * (1 - f ** 6);
      r.push()
        .move(0.1 * Math.sin(i * 2.4 + t), eyes + 0.1 + f * 0.75, face - 0.08 - 0.1 * f)
        .rz(0.5 + f);
      bubble(r, w);
      r.pop();
    }
  },
  [RAINBOW](r, q) {
    const { on } = q;
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * (i + 0.5)) / 6;
      for (let b = 0; b < BANDS.length; b++) {
        const d = 0.52 - b * 0.04;
        r.push()
          .move(Math.cos(a) * d, 0.42 + Math.sin(a) * d * on, 0.05)
          .rz(a)
          .box(0.042, d * 0.54, 0.05, BANDS[b])
          .pop();
      }
    }
    for (const s of both) ball(r, 0.1 * on, '#ffffff', s * 0.42, 0.42, 0.05);
  },
};
/** Four thin edges and a glint: a soap bubble, seen from the front. */
function bubble(r: Rig, w: number) {
  const e = w * 0.12;
  for (const s of both)
    r.box(e, w * 0.7, e, '#e4d6ff', (s * w) / 2, 0, 0).box(w * 0.7, e, e, '#e4d6ff', 0, (s * w) / 2, 0);
  r.box(e * 1.6, e * 1.6, e, '#ffffff', -w * 0.2, w * 0.2, 0);
}
/** A fat one, looking along -z. */
export function bee(r: Rig, t: number) {
  r.box(0.07, 0.065, 0.045, '#ffc21a', 0, 0, -0.035)
    .box(0.075, 0.07, 0.03, '#23233a')
    .box(0.07, 0.065, 0.03, '#ffc21a', 0, 0, 0.03)
    .box(0.055, 0.05, 0.03, '#23233a', 0, 0, 0.058);
  const f = Math.sin(t * 55) * 0.5;
  for (const s of both)
    r.push()
      .move(s * 0.02, 0.035, 0)
      .rz(s * (0.5 + f))
      .box(0.075, 0.008, 0.045, '#eef6fa', s * 0.05, 0, 0)
      .pop();
}
