// Toys that belong in gardens, farms and little towns: things that spring open, spit something out, get up and go, or
// chase you.
import { elsewhere } from '../place.ts';
import * as S from '../sounds.ts';
import type { Kind } from '../toy.ts';
import {
  BLUE,
  BOARD,
  BRASS,
  CREAM,
  DARK,
  GOLD,
  GREEN,
  INK,
  IRON,
  LEAF,
  MOSS,
  ORANGE,
  PARTY,
  PINK,
  PURPLE,
  RED,
  SKIN,
  STEEL,
  STONE,
  TAU,
  TEAL,
  WET,
  WHITE,
  WOOD,
  YELLOW,
  ball,
  both,
  clamp,
  disc,
  drum,
  during,
  ease,
  hash,
  hop,
  picture,
  spring,
  sway,
  word,
} from '../craft.ts';

const HATS = [RED, BLUE, PURPLE, TEAL, ORANGE, PINK];
const COATS = [BLUE, GREEN, YELLOW, RED, PURPLE, TEAL];
/** Splats a gnome puts up with before it hands something over and gives up gnoming. */
const PATIENCE = 3;
export const gnome: Kind = {
  name: 'gnome',
  where: [
    {
      n: 9,
      at: [
        'Harvest Farm',
        'Granite Valley',
        'Giant Grove',
        'Mirror Lake',
        'The Maze',
        'Maple Mill',
        'Fern Gorge',
        'Thunder Peaks',
        'Stilt Town',
        'Lighthouse Point',
      ],
      room: 0.35,
      tall: 0.9,
      ground: ['grass', 'sand', 'snow'],
      ways: 24,
    },
  ],
  holds: [[0, 0.42, 0, 0.5, 0.95, 0.46]],
  rest: 0.4,
  size: 0.6,
  shade: 0.55,
  clean: true,
  gives: { odds: 1, from: PATIENCE, of: ['grenades', 'paint', 'boots', 'smock'] },
  /** Off they go while nobody has their eye on them, and more so once they have been splatted. */
  turn(t, w) {
    if (t.n >= PATIENCE || !w.host.ticks || w.host.rnd() > (t.mind[0] ? 0.05 : 0.004)) return;
    const seen = (x: number, z: number, y: number) =>
      w.host.players.some(p => {
        const b = p.body;
        const dx = x - b.x;
        const dz = z - b.z;
        const d = Math.hypot(dx, dz);
        return (
          p.alive &&
          d < 60 &&
          Math.abs(y - b.y) < 40 &&
          (d < 5 || -dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw) > d * 0.55)
        );
      });
    if (seen(t.x, t.z, t.y)) return;
    const to = elsewhere(
      w.host.world,
      t,
      t.k.where[0],
      w.host.rnd,
      (x, y, z) => !seen(x, z, y) && w.toys.every(o => o === t || Math.hypot(o.x - x, o.z - z) > 2.5),
    );
    if (!to) return;
    // It turns up facing whoever is nearest, as if it had been there all along.
    const p = w.nearest(to, 80);
    t.mind[0] = 0;
    w.go(t, to, p ? Math.atan2(p.body.x - to.x, p.body.z - to.z) : w.host.rnd() * TAU);
  },
  does(t) {
    t.n++;
    t.mind[0] = 1;
  },
  look(r, s) {
    const hat = HATS[s.is % 6];
    const coat = COATS[(s.is >> 1) % 6];
    const job = s.is >> 2;
    const tired = s.n >= PATIENCE;
    const shake = during(s.age, 0, 1) ? Math.sin(s.age * 42) * 0.09 * (1 - s.age) : 0;
    r.push()
      .ry(shake * 2)
      .rz(shake)
      .scale(0.92);
    // Boots, a round coat with a belt, arms, a nose, and a beard down to the buckle.
    for (const x of both) r.up(0.15, 0.1, 0.24, DARK, x * 0.09, 0, 0.02);
    r.up(0.4, 0.3, 0.32, coat, 0, 0.09, 0)
      .up(0.34, 0.08, 0.28, coat, 0, 0.38, 0)
      .up(0.42, 0.055, 0.34, INK, 0, 0.17, 0)
      .box(0.09, 0.08, 0.02, GOLD, 0, 0.2, 0.175);
    r.up(0.27, 0.2, 0.26, SKIN, 0, 0.44, 0).box(0.08, 0.075, 0.08, '#e88a6c', 0, 0.53, 0.15);
    r.box(0.28, 0.13, 0.08, WHITE, 0, 0.46, 0.13)
      .box(0.21, 0.12, 0.07, WHITE, 0, 0.36, 0.17)
      .box(0.11, 0.1, 0.05, WHITE, 0, 0.27, 0.18)
      .box(0.12, 0.03, 0.02, WHITE, 0, 0.6, 0.135);
    for (const x of both) r.box(0.045, 0.1, 0.2, WHITE, x * 0.14, 0.51, 0.03);
    // Eyes that shut when it laughs.
    const laugh = during(s.age, 0, 0.9);
    for (const x of both) r.box(0.045, laugh ? 0.015 : 0.05, 0.02, INK, x * 0.065, 0.57, 0.135);
    const w = tired ? 0 : Math.sin(s.age * 26) * (during(s.age, 0, 0.8) ? 0.2 : 0);
    r.push()
      .move(0, 0.63, 0)
      .rz(0.05 + w)
      .rx(-0.08);
    r.up(0.36, 0.06, 0.34, hat)
      .up(0.27, 0.12, 0.26, hat, 0, 0.05, 0)
      .up(0.19, 0.12, 0.18, hat, 0, 0.16, 0.0)
      .up(0.12, 0.1, 0.11, hat, 0.012, 0.27, -0.01)
      .up(0.06, 0.08, 0.06, hat, 0.03, 0.36, -0.02)
      .pop();
    if (tired) {
      // A white flag, and it means it.
      r.push()
        .move(0.24, 0.3, 0.06)
        .rz(-0.25 + Math.sin(s.now * 3) * 0.12)
        .box(0.05, 0.05, 0.1, SKIN)
        .up(0.02, 0.62, 0.02, WOOD, 0, -0.05, 0.03)
        .box(0.26, 0.18, 0.015, WHITE, 0.14, 0.46, 0.03)
        .pop()
        .up(0.1, 0.22, 0.12, coat, -0.24, 0.13, 0.02);
    } else if (job % 4 === 0) {
      for (const x of both)
        r.push()
          .move(x * 0.23, 0.34, 0.03)
          .rx(-0.9)
          .box(0.09, 0.09, 0.24, coat, 0, 0, 0.06)
          .pop();
      r.push()
        .move(0, 0.3, 0.3)
        .rx(-0.5)
        .box(0.03, 0.9, 0.03, BOARD, 0.26, 0, 0)
        .box(0.14, 0.2, 0.03, STEEL, 0.26, -0.45, 0)
        .pop();
    } else if (job % 4 === 1) {
      for (const x of both) r.box(0.09, 0.09, 0.24, coat, x * 0.21, 0.3, 0.1);
      r.push().move(0, 0.26, 0.27).rx(0.4).up(0.13, 0.2, 0.13, STEEL).box(0.03, 0.03, 0.16, STEEL, 0, 0.12, 0.13).pop();
    } else if (job % 4 === 2) {
      for (const x of both)
        r.push()
          .move(x * 0.24, 0.3, 0)
          .rz(x * 0.5)
          .box(0.09, 0.24, 0.1, coat)
          .pop();
      r.push()
        .move(0.3, 0.2, 0.14)
        .rx(0.9)
        .box(0.02, 0.8, 0.02, BOARD, 0, 0.35, 0)
        .pop()
        .box(0.012, 0.34, 0.012, WHITE, 0.3, 0.42, 0.72)
        .box(0.07, 0.16, 0.05, ORANGE, 0.3, 0.2, 0.72);
    } else {
      for (const x of both)
        r.push()
          .move(x * 0.24, 0.32, 0.02)
          .rz(x * 2.5)
          .box(0.09, 0.24, 0.1, coat, 0, 0.08, 0)
          .pop();
    }
    r.pop();
  },
  hear(s, fx) {
    fx.play(s.n >= PATIENCE ? S.grumble : S.giggle, 1, 46);
    fx.burst(0, 0.6, 0, WET, 5, 0.5);
  },
};

export const scarecrow: Kind = {
  name: 'scarecrow',
  where: [
    {
      n: 3,
      at: ['Harvest Farm', 'Maple Mill', 'Granite Valley', 'The Maze'],
      room: 0.6,
      tall: 2.4,
      ground: ['grass'],
      ways: 3,
    },
  ],
  holds: [
    [0, 1.45, 0, 1.6, 0.36, 0.4],
    [0, 1.95, 0, 0.55, 0.7, 0.55],
    [0, 0.95, 0, 0.6, 0.8, 0.4],
  ],
  rest: 0.7,
  shade: 0.8,
  clean: true,
  gives: { odds: 0.5, from: 1, of: ['paint', 'grenades', 'boots'] },
  look(r, s) {
    const shirt = [RED, '#4a78b8', '#c8823a'][s.is % 3];
    const spin =
      s.n % 3 === 2 || (s.n % 3 === 0 && s.n)
        ? (1 - Math.exp(-Math.min(s.age, 9) * 1.4)) * TAU * 3
        : sway(s.age, 1.6, 1.6) * 0.7;
    r.up(0.09, 2.2, 0.09, WOOD)
      .push()
      .ry(spin)
      .rz(sway(s.age, 2, 1.8) * 0.16);
    r.box(1.7, 0.08, 0.08, WOOD, 0, 1.5, 0)
      .up(0.5, 0.62, 0.26, shirt, 0, 1.02, 0)
      .up(0.46, 0.5, 0.24, '#3f5f8f', 0, 0.56, 0)
      .box(0.18, 0.18, 0.02, YELLOW, 0.1, 0.76, 0.13)
      .box(0.16, 0.16, 0.02, '#8fb8e0', -0.12, 1.2, 0.14)
      .box(0.52, 0.06, 0.28, DARK, 0, 1.03, 0);
    for (const x of both) {
      r.box(0.52, 0.2, 0.22, shirt, x * 0.46, 1.5, 0).box(0.05, 0.22, 0.24, CREAM, x * 0.7, 1.5, 0);
      for (let i = 0; i < 3; i++)
        r.push()
          .move(x * 0.78, 1.5, 0)
          .rz(x * (i - 1) * 0.4)
          .rx((i - 1) * 0.3)
          .box(0.18, 0.04, 0.04, '#e8c45a', x * 0.05, 0, 0)
          .pop();
      for (let i = 0; i < 2; i++)
        r.push()
          .move(x * (0.09 + i * 0.08), 0.56, 0)
          .rz(x * (0.1 + i * 0.2))
          .box(0.04, 0.2, 0.05, '#e8c45a', 0, -0.06, 0)
          .pop();
    }
    r.box(0.34, 0.1, 0.3, RED, 0, 1.68, 0).push().move(0.1, 1.6, 0.16).rz(0.4).box(0.1, 0.2, 0.03, RED).pop();
    // A sack for a head, a carrot for a nose and a stitched grin.
    const h = 1.9;
    r.box(0.4, 0.4, 0.36, '#e2c48c', 0, h, 0)
      .box(0.32, 0.46, 0.3, '#e2c48c', 0, h, 0)
      .box(0.06, 0.06, 0.24, ORANGE, 0, h, 0.26)
      .box(0.24, 0.025, 0.02, INK, 0, h - 0.1, 0.19);
    for (let i = 0; i < 4; i++) r.box(0.02, 0.07, 0.02, INK, (i - 1.5) * 0.07, h - 0.1, 0.19);
    for (const x of both)
      r.push()
        .move(x * 0.1, h + 0.07, 0.19)
        .rz(0.785)
        .box(0.09, 0.025, 0.02, INK)
        .box(0.025, 0.09, 0.02, INK)
        .pop();
    // Off flies the hat, and back down onto its head.
    const long = 1.7;
    const up = during(s.age, 0, long) ? 4 * (s.age / long) * (1 - s.age / long) : 0;
    r.push()
      .move(up * 0.25, h + 0.21 + up * 2.6, 0)
      .rz(up * 0.6)
      .ry(up ? s.age * 13 : 0);
    drum(r, 0.42, 0.05, '#c89a4a');
    drum(r, 0.22, 0.2, '#d8ab58', 0.04);
    drum(r, 0.23, 0.06, RED, 0.06);
    r.push().move(0.2, 0.16, 0).rz(-0.5).up(0.03, 0.24, 0.07, TEAL).pop().pop().pop();
  },
  hear(s, fx) {
    fx.play(S.after([0, S.rustle], [0.05, S.boing]), 1, 60);
    fx.burst(0, 1.7, 0, '#e8c45a', 12, 1.3);
    fx.burst(0, 1.4, 0, WET, 5, 0.8);
  },
};

/** How many tins a machine holds, and how many splats it takes to be rid of them. */
const TINS = 3;
export const vending: Kind = {
  name: 'vending machine',
  where: [
    {
      n: 4,
      at: [
        'Boardwalk Park',
        'Dry Gulch',
        'Geyser Basin',
        'Granite Valley',
        'Maple Mill',
        'Smugglers’ Cove',
        'Sea Fort',
        'Lighthouse Point',
      ],
      room: 0.55,
      tall: 2.1,
      by: 'wall',
      ways: 3,
    },
  ],
  holds: [[0, 1, 0, 1.1, 2, 0.85]],
  solid: [
    [-0.2, 0, 0.42, 2],
    [0.2, 0, 0.42, 2],
  ],
  rest: 1.5,
  shade: 1.5,
  does(t, _, __, w) {
    t.n++;
    if (t.n > TINS) return;
    w.later(0.85, () =>
      w.pay(
        t,
        t.n === TINS && !t.gave++ && w.host.rnd() < 0.35
          ? w.pick(['smock', 'boots', 'radar'] as const)
          : w.pick(['paint', 'paint', 'grenades'] as const),
      ),
    );
  },
  look(r, s) {
    const c = [RED, TEAL, PURPLE][s.is % 3];
    const out = s.n > TINS;
    const k = during(s.age, 0, 0.85) ? Math.sin(s.age * 60) * 0.014 : 0;
    r.push()
      .move(k, 0, 0)
      .rz(sway(s.age, 5, 6) * 0.03);
    r.up(1.02, 1.88, 0.76, c, 0, 0.08, 0)
      .up(0.94, 0.08, 0.7, INK)
      .up(1.06, 0.06, 0.8, WHITE, 0, 1.93, 0)
      .box(1.03, 0.09, 0.78, WHITE, 0, 0.66, 0);
    s.lit(!out);
    r.box(0.9, 0.24, 0.05, out ? '#8a8f9a' : WHITE, 0, 1.78, 0.38);
    s.lit(false);
    word(r, out ? 'EMPTY' : 'WATER', 0, 1.78, 0.41, 0.034, out ? CREAM : c);
    // Rows of tins behind the glass, fewer as they go.
    r.box(0.66, 0.92, 0.04, '#26303f', -0.13, 1.2, 0.375);
    s.lit(!out).box(0.62, 0.03, 0.05, out ? '#5b6478' : '#fff0c0', -0.13, 1.63, 0.385);
    s.lit(false);
    for (let j = 0; j < 3; j++) {
      r.box(0.62, 0.025, 0.05, STEEL, -0.13, 0.83 + j * 0.28, 0.4);
      for (let i = 0; i < 4; i++) {
        if (!out && j * 4 + i >= Math.min(s.n, TINS) * 3)
          r.box(0.1, 0.16, 0.05, PARTY[(i + j * 3 + s.is) % 8], -0.34 + i * 0.14, 0.93 + j * 0.28, 0.4).box(
            0.105,
            0.03,
            0.055,
            WHITE,
            -0.34 + i * 0.14,
            0.93 + j * 0.28,
            0.4,
          );
      }
    }
    for (let i = 0; i < 4; i++)
      r.box(0.12, 0.07, 0.03, i === s.n % 4 && s.age < 1 ? YELLOW : CREAM, 0.36, 1.5 - i * 0.11, 0.385);
    r.box(0.03, 0.12, 0.02, INK, 0.36, 0.98, 0.385).box(0.1, 0.06, 0.02, BRASS, 0.36, 0.86, 0.385);
    const flap = during(s.age, 0.7, 1.2) ? 0.9 : 0;
    r.box(0.62, 0.24, 0.03, INK, -0.05, 0.36, 0.38)
      .push()
      .move(-0.05, 0.48, 0.4)
      .rx(-flap)
      .box(0.58, 0.2, 0.02, STEEL, 0, -0.1, 0)
      .pop();
    r.pop();
  },
  hear: (s, fx) => fx.play(s.n > TINS ? S.nope : S.vend, 1, 60),
};

const JET = 6;
export const hydrant: Kind = {
  name: 'hydrant',
  where: [
    {
      n: 5,
      by: 'road',
      room: 0.45,
      tall: 1,
      at: [
        'Boardwalk Park',
        'Dry Gulch',
        'Maple Mill',
        'Granite Valley',
        'Harvest Farm',
        'Geyser Basin',
        'Red Canyon',
        'Lighthouse Point',
      ],
    },
  ],
  holds: [[0, 0.45, 0, 0.55, 0.95, 0.5]],
  solid: [[0, 0, 0.2, 0.86]],
  rest: 1,
  size: 0.6,
  shade: 0.6,
  seen: 80,
  gives: { odds: 0.25, of: ['paint', 'grenades'] },
  look(r, s) {
    const on = during(s.age, 0, JET);
    const k = on ? Math.min(1, s.age * 4) * Math.min(1, (JET - s.age) * 1.2) : 0;
    r.push().rz(on ? Math.sin(s.age * 50) * 0.012 : 0);
    drum(r, 0.24, 0.09, STEEL);
    drum(r, 0.17, 0.5, RED, 0.07);
    drum(r, 0.21, 0.07, '#c43a2c', 0.48);
    r.box(0.5, 0.14, 0.14, RED, 0, 0.36, 0).box(0.14, 0.17, 0.16, RED, 0, 0.36, 0.17);
    for (const x of both) r.box(0.05, 0.19, 0.19, GOLD, x * 0.25, 0.36, 0);
    disc(r, 0.09, 0.05, GOLD, 0, 0.36, 0.26);
    // Its cap goes up on the water and clanks back down.
    const up = k * (1.3 + Math.sin(s.age * 9) * 0.12 + Math.sin(s.age * 23) * 0.05);
    r.push()
      .move(Math.sin(s.age * 7) * 0.05 * k, 0.55 + up, 0)
      .rz(k * Math.sin(s.age * 11) * 0.3)
      .ry(k ? s.age * 6 : 0);
    drum(r, 0.18, 0.08, RED);
    drum(r, 0.12, 0.08, '#c43a2c', 0.08);
    r.up(0.07, 0.07, 0.07, GOLD, 0, 0.16, 0).pop();
    if (k) {
      s.lit(true);
      for (let i = 0; i < 9; i++) {
        const f = (i / 9 + s.age * 2.2) % 1;
        r.box(
          0.2 - f * 0.05,
          0.2,
          0.2 - f * 0.05,
          i & 1 ? '#d8f4ff' : '#8fdcf6',
          Math.sin(i * 9 + s.age * 20) * 0.03,
          0.55 + f * up,
          0,
        );
      }
      for (let i = 0; i < 26; i++) {
        const f = (hash(i) + s.age * 1.35) % 1;
        const a = i * 2.4;
        const d = f * (0.5 + hash(i, 1) * 1.1);
        const y = 0.6 + up + f * 0.7 - f * f * (up + 1.3);
        const q = 0.1 * (1 - f * 0.4) * k;
        if (y > 0) r.box(q, q * 1.4, q, i % 3 ? '#b8ecfb' : WHITE, Math.cos(a) * d, y, Math.sin(a) * d);
      }
      s.lit(false);
      for (let i = 0; i < 10; i++) {
        const a = (i * TAU) / 10 + 0.2;
        const d = 0.7 + 0.35 * Math.sin(i * 5);
        r.box(0.4 * k, 0.015, 0.4 * k, '#9ddcee', Math.cos(a) * d, 0.01, Math.sin(a) * d);
      }
    }
    r.pop();
  },
  hear: (_, fx) => fx.play(S.after([0, S.tin], [0.05, S.gush(JET, 1)], [JET - 0.1, S.tin]), 1, 75),
  runs(s, fx) {
    if (s.age < JET) fx.wet(0, 0, 0, 0.5);
  },
};

/**
 * Lamps down the street, already part of the island. They glow blue once they are wet, so that anybody can see that
 * somebody has been by.
 */
export const lamp: Kind = {
  name: 'street lamp',
  where: [{ n: 60, on: 'street-lamp', room: 0, tall: 0 }],
  holds: [[0, 3.4, 0, 0.62, 0.62, 0.62]],
  rest: 0.1,
  size: 0.6,
  shade: 0,
  seen: 130,
  clean: true,
  look(r, s) {
    if (!s.n) return;
    const k = 1 + sway(s.age, 3, 3) * 0.12;
    s.lit(true).box(0.56 * k, 0.44 * k, 0.56 * k, WET, 0, 3.4, 0);
    // A pool of it on the pavement, and moths of light about it.
    if (s.far < 70) {
      r.box(2.2, 0.012, 2.2, WET, 0, 0.012, 0)
        .box(1.6, 0.014, 2.9, WET, 0, 0.012, 0)
        .box(2.9, 0.014, 1.6, WET, 0, 0.012, 0);
    }
    s.lit(false);
  },
  hear: (s, fx) => fx.play(S.after([0, S.ding((s.i % 5) + 2)], [0.02, S.tin]), 0.7, 46),
};

const SWARM = 7;
export const beehive: Kind = {
  name: 'beehive',
  where: [
    {
      n: 4,
      at: ['Harvest Farm', 'Giant Grove', 'Fern Gorge', 'Mirror Lake', 'The Maze', 'Maple Mill'],
      room: 0.5,
      tall: 1.4,
      ground: ['grass'],
      ways: 3,
    },
  ],
  holds: [[0, 0.62, 0, 0.72, 1.15, 0.72]],
  solid: [[0, 0, 0.3, 1.1]],
  rest: SWARM + 1,
  size: 1,
  shade: 0.8,
  gives: { odds: 0.35, of: ['paint', 'smock'] },
  /** They go for whoever is nearest, whoever it was that splatted them. */
  does(t, by, _, w) {
    t.n++;
    t.on = (w.nearest(t, 25) ?? by).id;
  },
  look(r, s) {
    const buzz = s.age < SWARM ? Math.sin(s.age * 70) * 0.012 : 0;
    for (const x of both) {
      for (const z of both) r.up(0.08, 0.26, 0.08, WOOD, x * 0.24, 0, z * 0.24);
    }
    r.push().move(buzz, 0, 0);
    const c = [CREAM, '#f5d98a', '#bfe0e6'][s.is % 3];
    r.up(0.68, 0.06, 0.68, BOARD, 0, 0.25, 0)
      .up(0.6, 0.27, 0.6, c, 0, 0.31, 0)
      .up(0.62, 0.03, 0.62, BOARD, 0, 0.57, 0)
      .up(0.6, 0.27, 0.6, WHITE, 0, 0.6, 0)
      .up(0.7, 0.05, 0.7, STEEL, 0, 0.9 + (s.age < SWARM ? Math.abs(Math.sin(s.age * 14)) * 0.05 : 0), 0);
    r.box(0.34, 0.05, 0.03, INK, 0, 0.36, 0.3)
      .box(0.4, 0.02, 0.14, BOARD, 0, 0.32, 0.36)
      .box(0.16, 0.03, 0.04, BOARD, 0, 0.74, 0.31);
    picture(r, ['.yky.'], { y: YELLOW, k: INK }, 0, 0.48, 0.31, 0.05);
    r.pop();
    // Jars of honey left on top.
    r.up(0.14, 0.14, 0.14, '#f0a020', 0.18, 0.95, 0.1).up(0.12, 0.04, 0.12, WHITE, 0.18, 1.09, 0.1);
    const p = s.age < SWARM ? s.who(s.on) : null;
    const go = p ? ease(s.age, 0.9, 0.1) * (1 - ease(s.age, 0.9, SWARM - 0.9)) : 0;
    const n = p ? 16 : 3;
    for (let i = 0; i < n; i++) {
      const a = s.now * (2.2 + hash(i) * 2.4) + i * 2.4;
      const q = (p ? 0.55 : 0.5) + hash(i, 2) * 0.35;
      const x = Math.cos(a) * q + (p ? p.x * go : 0);
      const z = Math.sin(a) * q + (p ? p.z * go : 0);
      const y = (p ? 0.8 + (p.y + 1.35 - 0.8) * go : 0.8) + Math.sin(a * 1.7 + i) * 0.35;
      r.push()
        .move(x, y, z)
        .ry(-a)
        .box(0.06, 0.06, 0.05, INK)
        .box(0.065, 0.065, 0.045, YELLOW, 0, 0, 0.04)
        .box(0.06, 0.06, 0.03, INK, 0, 0, -0.05)
        .box(0.16, 0.012, 0.05, WHITE, 0, 0.045 + Math.sin(s.now * 90 + i) * 0.02, 0.01)
        .pop();
    }
  },
  hear: (s, fx) => {
    fx.play(S.after([0, S.wood], [0.1, S.bees(SWARM)]), 0.9, 40, s.on);
    fx.burst(0, 1, 0, INK, 8, 0.8);
  },
};

export const snowman: Kind = {
  name: 'snowman',
  where: [{ n: 3, at: ['Thunder Peaks'], room: 0.55, tall: 1.9, ground: ['snow'], ways: 3 }],
  holds: [
    [0, 0.45, 0, 1.05, 0.95, 1.05],
    [0, 1.08, 0, 0.75, 0.55, 0.75],
    [0, 1.62, 0, 0.6, 0.75, 0.6],
  ],
  solid: [[0, 0, 0.42, 1.8]],
  rest: 0.8,
  size: 1,
  shade: 1.3,
  clean: true,
  gives: { odds: 0.6, of: ['paint', 'grenades', 'hook', 'smock'] },
  look(r, s) {
    // The head goes round and up at every splat, and at every third it swaps its hat for another.
    const c = '#f7fbff';
    const c2 = '#dfeaf4';
    const k = sway(s.age, 2.2, 2.4);
    const up = hop(s.age, 0.75, 2) ?? 0;
    const scarf = PARTY[(s.is + s.n) % 8];
    for (const [q, h, y] of [
      [0.44, 0.16, 0],
      [0.55, 0.42, 0.14],
      [0.44, 0.2, 0.52],
    ])
      drum(r, q, h, y ? c : c2, y);
    r.push()
      .move(0, 0.7, 0)
      .rz(k * 0.08);
    for (const [q, h, y] of [
      [0.32, 0.14, 0],
      [0.39, 0.34, 0.12],
      [0.31, 0.18, 0.42],
    ])
      drum(r, q, h, c, y);
    for (let i = 0; i < 3; i++) r.box(0.07, 0.07, 0.04, INK, 0, 0.16 + i * 0.13, 0.37);
    for (const x of both)
      r.push()
        .move(x * 0.34, 0.38, 0)
        .rz(x * -(0.35 + (s.age < 1.2 ? Math.sin(s.age * 16) * 0.5 : 0)))
        .box(0.56, 0.04, 0.04, DARK, x * 0.28, 0, 0)
        .push()
        .move(x * 0.42, 0, 0)
        .rz(x * 0.8)
        .box(0.2, 0.03, 0.03, DARK, x * 0.08, 0, 0)
        .pop()
        .pop();
    r.up(0.52, 0.1, 0.52, scarf, 0, 0.6, 0)
      .box(0.13, 0.36, 0.06, scarf, 0.17, 0.46, 0.31)
      .box(0.13, 0.06, 0.065, WHITE, 0.17, 0.36, 0.312);
    r.push()
      .move(0, 0.68 + up, 0)
      .ry(up || s.age < 1.4 ? ease(s.age, 1.2) * TAU : 0);
    for (const [q, h, y] of [
      [0.24, 0.1, -0.04],
      [0.3, 0.32, 0.04],
      [0.23, 0.12, 0.34],
    ])
      drum(r, q, h, c, y);
    r.box(0.07, 0.07, 0.3, ORANGE, 0, 0.22, 0.34).box(0.05, 0.05, 0.06, ORANGE, 0, 0.22, 0.51);
    for (const x of both) r.box(0.06, 0.07, 0.03, INK, x * 0.1, 0.31, 0.27);
    for (let i = 0; i < 5; i++) r.box(0.035, 0.035, 0.03, INK, (i - 2) * 0.06, 0.1 + Math.abs(i - 2) * 0.018, 0.27);
    const hat = (s.is + Math.floor(s.n / 3)) % 4;
    r.push().move(0, 0.46, 0).rz(-0.1);
    if (hat === 0) {
      drum(r, 0.3, 0.04, INK);
      drum(r, 0.19, 0.3, INK, 0.03);
      drum(r, 0.196, 0.06, RED, 0.05);
    } else if (hat === 1) {
      r.up(0.44, 0.1, 0.44, WHITE).up(0.38, 0.16, 0.38, BLUE, 0, 0.08, 0).up(0.26, 0.08, 0.26, BLUE, 0, 0.22, 0);
      ball(r, 0.09, WHITE, 0, 0.34, 0);
    } else if (hat === 2) {
      r.up(0.3, 0.26, 0.3, STEEL, 0, 0, 0).up(0.34, 0.04, 0.34, IRON, 0, 0, 0);
      r.push().move(0.2, 0.12, 0).rz(-1).box(0.02, 0.24, 0.02, IRON).pop();
    } else {
      drum(r, 0.34, 0.05, '#c89a4a');
      drum(r, 0.2, 0.15, '#d8ab58', 0.03);
    }
    r.pop().pop().pop();
  },
  hear(s, fx) {
    fx.play(S.after([0, S.poof], [0.05, S.boing], [1.05, S.thud]), 0.9, 55);
    fx.burst(0, 1.2, 0, '#f7fbff', 16, 1.1);
    fx.burst(0, 1.2, 0, WET, 5, 0.8);
  },
};

export const outhouse: Kind = {
  name: 'outhouse',
  where: [
    {
      n: 4,
      at: ['Harvest Farm', 'Dry Gulch', 'Red Canyon', 'Granite Valley', 'Giant Grove', 'Thunder Peaks', 'Mirror Lake'],
      room: 0.8,
      tall: 2.7,
      ways: 3,
    },
    { n: 1, by: 'woods', room: 0.8, tall: 2.7, ways: 3 },
  ],
  holds: [[0, 1.1, 0, 1.25, 2.2, 1.25]],
  solid: [
    [-0.25, -0.25, 0.42, 2.3],
    [0.25, -0.25, 0.42, 2.3],
    [-0.25, 0.25, 0.42, 2.3],
    [0.25, 0.25, 0.42, 2.3],
  ],
  rest: 1.2,
  shade: 2,
  gives: { odds: 0.7, from: 4, of: ['paint', 'grenades', 'smock', 'boots'] },
  look(r, s) {
    // Taken, taken, taken: whoever is in there throws the door open on the fourth, and it was a raccoon.
    const out = s.n > 0 && s.n % 4 === 0;
    const rock = during(s.age, 0, 1.1) ? Math.sin(s.age * 34) * 0.03 * (1.1 - s.age) : 0;
    const wide = out ? (ease(s.age, 0.16) - ease(s.age, 0.5, 4)) * 2 : 0;
    const w1 = '#a5764b';
    const w2 = '#8e6240';
    r.push().rz(rock);
    for (const x of both) {
      for (let i = 0; i < 4; i++) r.up(0.07, 2.1, 0.29, i & 1 ? w1 : w2, x * 0.55, 0, (i - 1.5) * 0.29);
      r.up(0.18, 2.1, 0.08, w1, x * 0.47, 0, 0.55);
      r.box(0.02, 0.36, 0.05, '#3a2a1e', x * 0.59, 1.75, 0);
    }
    for (let i = 0; i < 4; i++) r.up(0.28, 2.1, 0.07, i & 1 ? w2 : w1, (i - 1.5) * 0.29, 0, -0.55);
    r.up(1.16, 0.1, 1.16, DARK)
      .box(0.8, 0.2, 0.08, w1, 0, 2.03, 0.55)
      .up(0.9, 0.42, 0.5, w2, 0, 0.1, -0.28)
      .up(0.32, 0.03, 0.3, INK, 0, 0.52, -0.26);
    r.push().move(0, 2.24, 0).rx(0.14);
    r.box(1.5, 0.08, 1.6, '#7a4a34').box(1.52, 0.05, 0.12, '#c8623c', 0, 0, 0.78).pop();
    r.up(0.1, 0.6, 0.1, IRON, 0.36, 2.15, -0.4).up(0.18, 0.05, 0.18, IRON, 0.36, 2.75, -0.4);
    // The door, a moon cut in it and a sign.
    r.push().move(-0.38, 1, 0.6).ry(-wide);
    r.up(0.76, 1.84, 0.06, '#c08a56', 0.38, -0.9, 0);
    for (const y of [-0.62, 0.62]) r.box(0.7, 0.1, 0.03, w2, 0.38, y, 0.04);
    picture(r, ['.kk.', 'kk..', 'k...', 'kk..', '.kk.'], { k: '#2a2018' }, 0.38, 0.38, 0.035, 0.055);
    r.box(0.05, 0.12, 0.05, BRASS, 0.68, 0, 0.05);
    const free = !s.n && s.is % 3 === 0;
    r.box(0.46, 0.14, 0.03, WHITE, 0.38, 0.05, 0.045);
    word(r, free ? 'FREE' : 'TAKEN', 0.38, 0.05, 0.06, 0.02, free ? '#2f8f3a' : '#c42f24');
    r.pop();
    if (wide > 0.1) {
      // Paper at the ready.
      const y = 0.55 + Math.abs(Math.sin(s.age * 9)) * 0.06;
      r.box(0.34, 0.4, 0.26, '#8b8f9a', 0, y + 0.18, -0.12)
        .box(0.22, 0.26, 0.04, '#c8ccd4', 0, y + 0.16, 0.02)
        .box(0.36, 0.28, 0.3, '#8b8f9a', 0, y + 0.52, -0.04)
        .box(0.3, 0.09, 0.03, INK, 0, y + 0.56, 0.115)
        .box(0.14, 0.1, 0.1, '#e8ebf0', 0, y + 0.47, 0.15)
        .box(0.05, 0.04, 0.03, INK, 0, y + 0.5, 0.21);
      for (const x of both)
        r.box(0.05, 0.05, 0.02, WHITE, x * 0.08, y + 0.56, 0.13)
          .box(0.1, 0.1, 0.05, '#6b6f7a', x * 0.13, y + 0.7, -0.04)
          .push()
          .move(x * 0.2, y + 0.24, 0.06)
          .rx(-1.1 + Math.sin(s.age * 18) * 0.4)
          .box(0.09, 0.26, 0.09, '#6b6f7a', 0, -0.1, 0)
          .pop();
      r.box(0.16, 0.14, 0.14, WHITE, 0.24, y + 0.1, 0.24).box(0.12, 0.3, 0.01, WHITE, 0.24, y - 0.1, 0.31);
    }
    r.pop();
  },
  hear(s, fx) {
    const out = s.n % 4 === 0;
    fx.play(
      out
        ? S.after([0, S.creak], [0.15, S.wood], [0.25, S.gibber], [1.2, S.yelp], [4.4, S.wood])
        : S.after([0, S.wood], [0.14, S.wood], [0.4, S.oi]),
      1.1,
      60,
    );
    if (out) {
      for (let i = 0; i < 2; i++) fx.burst(0, 1.2, 0.6, WHITE, 10, 1.2);
    }
  },
};

export const mailbox: Kind = {
  name: 'mailbox',
  where: [
    {
      n: 5,
      by: 'road',
      room: 0.4,
      tall: 1.5,
      at: [
        'Harvest Farm',
        'Granite Valley',
        'Maple Mill',
        'Mirror Lake',
        'Stilt Town',
        'Dry Gulch',
        'Lighthouse Point',
      ],
      ways: 5,
    },
  ],
  holds: [[0, 1.08, 0, 0.5, 0.55, 0.8]],
  rest: 0.6,
  size: 0.7,
  shade: 0.5,
  gives: { odds: 0.45, of: ['paint', 'grenades', 'paint', 'radar'] },
  look(r, s) {
    const c = [BLUE, RED, GREEN, YELLOW, TEAL][s.is % 5];
    const open = s.n ? spring(s.age, 3, 5) * 2 - ease(s.age, 0.3, 5) * 2 : 0;
    r.up(0.12, 0.95, 0.12, WOOD)
      .box(0.1, 0.1, 0.42, WOOD, 0, 0.86, 0.1)
      .push()
      .move(0, 0, 0)
      .rz(sway(s.age, 4, 4) * 0.06);
    r.up(0.36, 0.2, 0.66, c, 0, 0.94, 0)
      .up(0.3, 0.1, 0.66, c, 0, 1.14, 0)
      .up(0.18, 0.05, 0.66, c, 0, 1.23, 0)
      .box(0.28, 0.24, 0.02, INK, 0, 1.08, 0.325);
    r.push()
      .move(0, 0.95, 0.35)
      .rx(open)
      .up(0.36, 0.2, 0.03, c)
      .up(0.3, 0.1, 0.03, c, 0, 0.2, 0)
      .up(0.18, 0.05, 0.03, c, 0, 0.29, 0)
      .box(0.06, 0.05, 0.05, BRASS, 0, 0.26, 0.03)
      .pop();
    r.push()
      .move(0.2, 1.05, -0.12)
      .rx(s.n ? -1.57 * (1 - spring(s.age, 2.5, 4)) : -1.57)
      .box(0.03, 0.34, 0.05, WHITE, 0, 0.14, 0)
      .box(0.03, 0.12, 0.18, RED, 0, 0.28, 0.08)
      .pop()
      .pop();
    // Out come the letters.
    if (s.n && s.age < 6) {
      for (let i = 0; i < 7; i++) {
        const a = (hash(i, s.n) - 0.5) * 1.6;
        const v = 1.2 + hash(i, 5) * 1.5;
        const t = Math.min(s.age, 0.55 + hash(i, 3) * 0.35);
        const y = Math.max(0.02, 1.08 + t * 1.6 - t * t * 4.2);
        const k = 1 - ease(s.age, 0.5, 5.4);
        r.push()
          .move(Math.sin(a) * v * t, y, 0.35 + Math.cos(a) * v * t)
          .ry(a * 3 + t * 5)
          .rx(y > 0.03 ? t * 9 : 0)
          .box(0.22 * k, 0.015, 0.15 * k, i % 3 ? WHITE : '#ffd9e4')
          .box(0.05 * k, 0.018, 0.05 * k, PARTY[i], 0.06, 0, -0.03)
          .pop();
      }
    }
  },
  hear(s, fx) {
    fx.play(S.after([0, S.tin], [0.05, S.squeal(2)], [0.1, S.rustle]), 0.9, 40);
    fx.burst(0, 1.1, 0.4, WET, 4, 0.5);
  },
};

/** Phones that are part of the island. Splat one and another, somewhere else, rings. */
export const RINGS = 9;
export const phone: Kind = {
  name: 'phone box',
  where: [{ n: 9, on: 'phone-box', room: 0, tall: 0 }],
  holds: [[0, 1.2, 0, 1.15, 2.4, 1.15]],
  rest: 1.5,
  shade: 0,
  seen: 90,
  does(t, _, on, w) {
    // Answered, if this is the one ringing: the caller is as surprised as anybody.
    if (t.mind[0] && w.host.ticks < t.mind[0]) {
      t.mind[0] = 0;
      t.n = 2;
      t.on = on;
      w.pay(t, w.pick(['grenades', 'paint', 'radar', 'hook'] as const));
      return;
    }
    t.n = 0;
    const others = w.toys.filter(o => o.k === t.k && o !== t);
    if (!others.length) return;
    const o = w.pick(others);
    w.later(1.2, () => {
      o.mind[0] = w.host.ticks + RINGS * 60;
      o.n = 1;
      o.on = on;
      o.by = t.by;
      o.t = w.host.ticks;
      w.tell(o);
    });
  },
  look(r, s) {
    if (s.n === 1 && s.age < RINGS) {
      const k = Math.sin(s.age * 60) * 0.05;
      const on = Math.floor(s.age * 6) & 1;
      s.lit(true);
      for (const a of [0, 1, 2, 3]) {
        r.push()
          .ry((a * TAU) / 4)
          .move(k, 2.55, 0.6);
        if (on) {
          for (const x of both)
            r.push()
              .move(x * 0.42, 0.1, 0)
              .rz(-x * 0.7)
              .box(0.06, 0.26, 0.05, YELLOW)
              .pop();
        }
        r.box(0.4, 0.07, 0.05, YELLOW, 0, 0.12, 0)
          .box(0.14, 0.1, 0.05, YELLOW, 0, 0.05, 0)
          .box(0.09, 0.12, 0.05, YELLOW, -0.18, 0.05, 0)
          .box(0.09, 0.12, 0.05, YELLOW, 0.18, 0.05, 0)
          .pop();
      }
      s.lit(false);
    }
  },
  hear(s, fx) {
    if (s.n === 1)
      fx.play(
        S.after([0, S.ringing], [1.5, S.ringing], [3, S.ringing], [4.5, S.ringing], [6, S.ringing], [7.5, S.ringing]),
        1.3,
        120,
      );
    else if (s.n === 2) fx.play(S.after([0, S.clunk], [0.3, S.gibber], [1.3, S.gibber]), 0.9, 40);
    else fx.play(S.after([0, S.clunk], [0.25, S.tick], [0.4, S.tick], [0.55, S.tick], [0.9, S.ringing]), 0.6, 35);
  },
};

const SPIT = 4.5;
export const frog: Kind = {
  name: 'frog fountain',
  where: [
    {
      n: 3,
      at: ['The Maze', 'Mirror Lake', 'Giant Grove', 'Granite Valley', 'Lost Temple', 'Fern Gorge'],
      room: 1,
      tall: 1.6,
      ways: 3,
    },
  ],
  holds: [
    [0, 0.95, 0, 1, 1, 1],
    [0, 0.25, 0, 1.75, 0.5, 1.75],
  ],
  solid: [
    [0, 0, 0.8, 0.5],
    [0, 0, 0.45, 1.5],
  ],
  rest: SPIT,
  size: 1.2,
  shade: 2.2,
  gives: { odds: 0.5, from: 2, of: ['fins', 'paint', 'grenades', 'scuba'] },
  look(r, s) {
    const on = during(s.age, 0.35, SPIT);
    const g = '#6fb04c';
    const g2 = '#4f8f3a';
    const puff = s.age < 0.35 ? ease(s.age, 0.35) : on ? 0.5 : 0;
    drum(r, 0.95, 0.12, '#8b9084');
    drum(r, 0.9, 0.4, STONE, 0.08);
    drum(r, 0.96, 0.08, '#c2c5b8', 0.46);
    drum(r, 0.78, 0.05, '#7fd0e6', 0.51);
    for (let i = 0; i < 3; i++) {
      const f = (i / 3 + s.now * 0.25) % 1;
      r.box(
        0.16,
        0.01,
        0.05,
        WHITE,
        Math.sin(i * 2.4 + 1) * (0.45 + f * 0.22),
        0.562,
        Math.cos(i * 2.4 + 1) * (0.45 + f * 0.22),
      );
    }
    drum(r, 0.4, 0.26, STONE, 0.5);
    r.box(0.3, 0.12, 0.12, LEAF, 0.62, 0.62, 0.3).box(0.12, 0.12, 0.12, PINK, 0.62, 0.7, 0.3);
    r.push()
      .move(0, 0.76, 0)
      .scale(1 + puff * 0.08);
    r.up(0.62, 0.36, 0.6, g)
      .up(0.5, 0.14, 0.5, g, 0, 0.34, 0.02)
      .box(0.4, 0.3, 0.06, '#dbe8a0', 0, 0.16, 0.3)
      .box(0.5 + puff * 0.14, 0.16 + puff * 0.14, 0.12, '#dbe8a0', 0, 0.34, 0.28);
    for (const x of both) {
      ball(r, 0.13, g, x * 0.19, 0.53, 0.1);
      r.box(0.12, 0.13, 0.05, WHITE, x * 0.19, 0.55, 0.21)
        .box(0.06, on || s.age < 0.35 ? 0.02 : 0.08, 0.03, INK, x * 0.19, 0.54, 0.235)
        .box(0.2, 0.22, 0.5, g2, x * 0.36, 0.1, -0.04)
        .box(0.2, 0.06, 0.3, g, x * 0.36, 0.03, 0.26)
        .box(0.1, 0.26, 0.1, g2, x * 0.2, 0.13, 0.32)
        .box(0.18, 0.05, 0.16, g, x * 0.2, 0.02, 0.38);
    }
    r.box(0.42, 0.03, 0.03, INK, 0, 0.42, 0.32);
    if (on) r.box(0.14, 0.09, 0.05, INK, 0, 0.42, 0.33);
    r.box(0.22, 0.05, 0.22, GOLD, 0, 0.63, -0.08);
    for (let i = 0; i < 4; i++)
      r.box(0.05, 0.1, 0.05, GOLD, i < 2 ? (i - 0.5) * 0.17 : 0, 0.69, i < 2 ? -0.08 : (i - 2.5) * 0.17 - 0.08);
    r.pop();
    if (on) {
      s.lit(true);
      for (let i = 0; i < 22; i++) {
        const f = (i / 22 + s.age * 1.7) % 1;
        const d = f * 3.6;
        const y = 1.2 + f * 1.9 - f * f * 3.1;
        const q = 0.11 + f * 0.05;
        r.box(q, q, q, i % 3 ? '#9fe2f5' : WHITE, Math.sin(i * 7) * 0.05 * f * 3, y, 0.4 + d);
      }
      s.lit(false);
    }
  },
  hear: (_, fx) => fx.play(S.after([0, S.croak], [0.35, S.gush(SPIT - 0.4, 0.6)]), 1.1, 55),
  runs(s, fx) {
    if (during(s.age, 0.7, SPIT)) fx.wet(0, 0, 3.9, 0.4);
  },
};

export const flamingo: Kind = {
  name: 'flamingos',
  where: [
    {
      n: 3,
      at: ['Stilt Town', 'Boardwalk Park', 'Lighthouse Point', 'Smugglers’ Cove', 'Granite Valley', 'Sea Fort'],
      room: 1.1,
      tall: 1.3,
      ground: ['grass', 'sand'],
    },
  ],
  holds: [
    [-0.75, 0.75, 0.2, 0.4, 0.9, 0.7],
    [0, 0.75, -0.25, 0.4, 0.9, 0.7],
    [0.75, 0.75, 0.25, 0.4, 0.9, 0.7],
  ],
  rest: 0.2,
  size: 1.3,
  shade: 0,
  clean: true,
  gives: { odds: 0.3, from: 3, of: ['paint', 'boots'] },
  look(r, s) {
    for (let i = 0; i < 3; i++) {
      // Each one ducks its head in the ground when splatted, then all the rest have to look.
      const age = s.since(i);
      const down = ease(age, 0.12) - ease(age, 0.4, 1.8);
      const glance = Math.min(s.since((i + 1) % 3), s.since((i + 2) % 3));
      const wob = sway(age, 3, 1.6) * 0.3 + sway(glance, 2, 2) * 0.1;
      r.push()
        .move((i - 1) * 0.75, 0, [0.2, -0.25, 0.25][i])
        .ry([0.5, -0.2, -0.7][i] + sway(glance, 0.4, 0.5) * 0.8)
        .rz(wob);
      r.up(0.025, 0.55, 0.025, STEEL, 0.05, 0, 0)
        .push()
        .move(-0.04, 0.42, 0)
        .rx(0.7)
        .box(0.025, 0.3, 0.025, STEEL, 0, 0, 0.1)
        .pop();
      r.box(0.22, 0.24, 0.46, PINK, 0, 0.66, 0)
        .box(0.16, 0.18, 0.2, '#ff86b8', 0, 0.7, -0.28)
        .box(0.05, 0.16, 0.34, '#e8407f', 0.12, 0.68, -0.04)
        .box(0.05, 0.16, 0.34, '#e8407f', -0.12, 0.68, -0.04);
      r.push()
        .move(0, 0.72, 0.2)
        .rx(down * 1.9)
        .box(0.08, 0.3, 0.09, PINK, 0, 0.13, 0.05)
        .box(0.08, 0.26, 0.09, PINK, 0, 0.36, 0.02)
        .box(0.13, 0.14, 0.16, PINK, 0, 0.53, 0.06)
        .box(0.06, 0.06, 0.12, WHITE, 0, 0.52, 0.19)
        .box(0.06, 0.09, 0.05, INK, 0, 0.48, 0.25);
      for (const x of both) r.box(0.02, 0.04, 0.04, INK, x * 0.066, 0.56, 0.08);
      r.pop().pop();
    }
  },
  hear(s, fx) {
    fx.play(S.squawk, 0.9, 50);
    fx.burst((s.on - 1) * 0.75, 0.8, 0, PINK, 9, 0.8);
  },
};

/** Its eyes follow whoever is nearest, and it says so when it is splatted. */
export const face: Kind = {
  name: 'stone face',
  where: [
    {
      n: 3,
      at: ['Lost Temple', 'Red Canyon', 'Fern Gorge', 'Giant Grove', 'Smugglers’ Cove'],
      room: 0.95,
      tall: 2.6,
      ways: 3,
    },
  ],
  holds: [[0, 1.2, 0, 1.4, 2.4, 1.2]],
  solid: [
    [-0.25, 0, 0.5, 2.4],
    [0.25, 0, 0.5, 2.4],
  ],
  rest: 1.6,
  size: 1.2,
  shade: 2.1,
  gives: { odds: 0.5, from: 3, of: ['paint', 'grenades', 'scuba', 'hook'] },
  turn(t, w) {
    if (w.host.ticks % 30 >= 10) return;
    const p = w.nearest(t, 40);
    const id = p?.id ?? 0;
    if (id !== t.on) {
      t.on = id;
      w.tell(t);
    }
  },
  does(t, by) {
    t.n++;
    t.on = by.id;
  },
  look(r, s) {
    const a = STONE;
    const b = '#8b9084';
    const d = '#6f7468';
    const talk = s.age < 1.5 ? Math.abs(Math.sin(s.age * 13)) : 0;
    const cross = s.age < 2.4 ? 1 : 0;
    r.push().rz(sway(s.age, 6, 5) * 0.02);
    r.up(1.3, 0.3, 1.1, d)
      .up(1.16, 0.75, 0.94, a, 0, 0.2, 0)
      .up(1.24, 1, 1, a, 0, 0.9, 0)
      .up(1.34, 0.26, 1.08, b, 0, 1.84, 0)
      .up(1.1, 0.24, 0.9, a, 0, 2.1, 0);
    for (let i = 0; i < 5; i++) r.box(0.16, 0.12, 0.05, b, (i - 2) * 0.26, 1.97, 0.55);
    // Brow, nose, ears, and lips that move.
    r.push().move(0, 1.68 - cross * 0.05, 0.52);
    for (const x of both)
      r.push()
        .move(x * 0.3, 0, 0)
        .rz(x * cross * 0.35)
        .box(0.5, 0.16, 0.24, b)
        .pop();
    r.pop();
    r.up(0.28, 0.62, 0.3, a, 0, 1.04, 0.56).up(0.38, 0.16, 0.3, b, 0, 1, 0.58);
    for (const x of both) r.up(0.16, 0.6, 0.34, b, x * 0.68, 1.06, 0).box(0.1, 0.16, 0.36, GOLD, x * 0.69, 0.98, 0);
    r.box(0.66, 0.1, 0.16, b, 0, 0.8, 0.54)
      .box(0.6, 0.12 + talk * 0.12, 0.06, INK, 0, 0.7 - talk * 0.05, 0.48)
      .box(0.62, 0.12, 0.18, b, 0, 0.6 - talk * 0.14, 0.54);
    const p = s.who(s.on);
    const dx = p ? p.x : 0;
    const dz = p ? p.z : 9;
    const l = Math.hypot(dx, dz) || 1;
    const look = dz > -1 ? clamp(dx / l, -0.9, 0.9) : 0;
    const up = clamp((p ? p.y + 1 - 1.5 : 0) / l, -0.6, 0.6);
    for (const x of both) {
      r.box(0.36, 0.24, 0.06, INK, x * 0.3, 1.48, 0.49).box(0.3, 0.19, 0.04, CREAM, x * 0.3, 1.48, 0.515);
      s.lit(true).box(0.12, 0.15, 0.03, cross ? RED : TEAL, x * 0.3 + look * 0.1, 1.48 + up * 0.05, 0.54);
      s.lit(false);
    }
    r.box(0.6, 0.05, 0.3, MOSS, -0.2, 2.36, 0.1)
      .box(0.2, 0.26, 0.06, MOSS, -0.5, 1.85, 0.54)
      .box(0.3, 0.12, 0.5, MOSS, 0.5, 0.28, 0.2)
      .pop();
  },
  hear(s, fx) {
    fx.play(S.after([0, S.stone], [0.15, S.grumble]), 1.2, 60);
    fx.burst(0, 1.2, 0.7, STONE, 6, 0.6);
  },
};

export const sunflower: Kind = {
  name: 'sunflowers',
  where: [
    {
      n: 3,
      at: ['Harvest Farm', 'Maple Mill', 'Granite Valley', 'Mirror Lake'],
      room: 1,
      tall: 2.6,
      ground: ['grass'],
    },
  ],
  holds: [
    [-0.6, 1.75, 0.05, 0.75, 0.75, 0.4],
    [0.05, 2.15, -0.15, 0.75, 0.75, 0.4],
    [0.65, 1.5, 0.15, 0.75, 0.75, 0.4],
  ],
  rest: 0.25,
  size: 1.2,
  shade: 0,
  clean: true,
  gives: { odds: 0.35, from: 3, of: ['paint', 'grenades'] },
  look(r, s) {
    const wink = PARTY;
    for (let i = 0; i < 3; i++) {
      const age = s.since(i);
      const hit = age < 9;
      const h = [1.75, 2.15, 1.5][i];
      const c = age < 9 ? wink[(s.n + i) % 8] : YELLOW;
      const shut = ease(age, 0.15) - ease(age, 0.5, 0.9);
      const nod = Math.sin(s.now * 0.9 + i * 2) * 0.05;
      r.push()
        .move([-0.6, 0.05, 0.65][i], 0, [0.05, -0.15, 0.15][i])
        .rz(nod + sway(age, 2, 1.5) * 0.3);
      r.up(0.08, h - 0.1, 0.08, LEAF);
      for (const x of both)
        r.push()
          .move(0, h * (0.35 + 0.12 * x), 0)
          .rz(x * 0.7)
          .box(0.42, 0.04, 0.2, GREEN, x * 0.2, 0, 0)
          .pop();
      r.move(0, h, 0.08)
        .rx(-0.15 + shut * 0.5)
        .rz(age < 1.2 ? ease(age, 1.2) * TAU : 0);
      for (let j = 0; j < 8; j++)
        r.push()
          .rz((j * TAU) / 8)
          .move(0, 0.26 * (1 - shut * 0.6), 0)
          .rx(-shut * 1.2)
          .box(0.17, 0.24, 0.05, j & 1 ? c : hit && age < 9 ? c : '#ffb81f')
          .pop();
      disc(r, 0.2, 0.1, '#6b4426', 0, 0, 0.02);
      for (const x of both) r.box(0.045, 0.07, 0.02, WHITE, x * 0.07, 0.03, 0.08);
      r.box(0.12, 0.025, 0.02, WHITE, 0, -0.06, 0.08).pop();
    }
  },
  hear(s, fx) {
    fx.play(S.after([0, S.poof], [0.06, S.ding(s.on + 5)]), 0.7, 40);
    fx.burst([-0.6, 0.05, 0.65][s.on] ?? 0, [1.75, 2.15, 1.5][s.on] ?? 1.6, 0.2, YELLOW, 8, 0.8);
  },
};

/** A telly on a crate. One channel in four has something to say. */
export const television: Kind = {
  name: 'old telly',
  where: [
    {
      n: 3,
      at: ['Red Canyon', 'Dry Gulch', 'Smugglers’ Cove', 'Maple Mill', 'Stilt Town', 'Giant Grove', 'Sea Fort'],
      room: 0.65,
      tall: 1.6,
      ways: 5,
    },
  ],
  holds: [[0, 0.78, 0, 1, 0.8, 0.7]],
  solid: [[0, 0, 0.42, 1.1]],
  rest: 0.5,
  size: 1,
  shade: 1.2,
  gives: { odds: 0.35, from: 4, of: ['paint', 'radar', 'grenades'] },
  look(r, s) {
    r.up(0.86, 0.4, 0.62, BOARD);
    for (const y of [0.1, 0.3]) r.box(0.9, 0.08, 0.64, WOOD, 0, y, 0);
    r.push()
      .move(0, 0.4, 0)
      .rz(sway(s.age, 5, 5) * 0.05);
    r.up(0.96, 0.72, 0.6, '#8a5530', 0, 0.04, 0)
      .up(0.7, 0.5, 0.16, '#6b4426', 0, 0.12, -0.34)
      .up(1, 0.05, 0.64, DARK, 0, 0.74, 0)
      .box(0.68, 0.58, 0.03, INK, -0.11, 0.4, 0.3);
    for (const x of both) {
      r.push()
        .move(x * 0.08, 0.78, 0)
        .rz(-x * 0.55)
        .up(0.02, 0.6, 0.02, STEEL)
        .box(0.05, 0.05, 0.05, STEEL, 0, 0.6, 0)
        .pop();
      r.box(0.08, 0.08, 0.05, BRASS, 0.36, x > 0 ? 0.62 : 0.5, 0.31);
    }
    for (let i = 0; i < 4; i++) r.box(0.12, 0.02, 0.02, INK, 0.36, 0.2 + i * 0.05, 0.305);
    const on = (s.is + s.n) % 5;
    const z = 0.325;
    s.lit(true).push().move(-0.11, 0.4, z);
    if (!s.n) {
      r.box(0.6, 0.5, 0.01, '#2c3a4c').box(0.02 + 0.02, 0.03, 0.02, '#8fb8d0');
    } else if (s.age < 0.4 || on === 0) {
      const f = s.now ? Math.floor(s.now * 14) : 3;
      for (let j = 0; j < 7; j++) {
        for (let i = 0; i < 6; i++)
          r.box(
            0.1,
            0.0715,
            0.01,
            ['#e8ecf0', '#8f98a4', '#4a5260', '#c0c8d0'][Math.floor(hash(i + j * 6, f) * 4)],
            (i - 2.5) * 0.1,
            (j - 3) * 0.0715,
            0,
          );
      }
    } else if (on === 1) {
      [WHITE, YELLOW, '#3fd0d0', GREEN, PINK, RED, BLUE].forEach((c, i) => {
        r.box(0.086, 0.5, 0.01, c, (i - 3) * 0.086, 0, 0);
      });
      r.box(0.6, 0.1, 0.02, INK, 0, -0.17, 0);
    } else if (on === 2) {
      r.box(0.6, 0.5, 0.01, '#7fd0f0').box(0.6, 0.16, 0.015, GREEN, 0, -0.17, 0);
      const y = Math.abs(Math.sin(s.now * 4)) * 0.18;
      r.box(0.12, 0.16, 0.03, RED, Math.sin(s.now) * 0.18, -0.06 + y, 0).box(
        0.1,
        0.08,
        0.035,
        WHITE,
        Math.sin(s.now) * 0.18,
        0.02 + y,
        0,
      );
    } else if (on === 3) {
      r.box(0.6, 0.5, 0.01, '#f0a83c');
      r.push()
        .rz(s.now * 0.8)
        .box(0.5, 0.1, 0.012, YELLOW)
        .box(0.1, 0.5, 0.012, YELLOW)
        .pop();
      ball(r, 0.09, RED, 0, 0, 0);
      r.box(0.05, 0.05, 0.12, WHITE, -0.03, 0.03, 0);
    } else {
      r.box(0.6, 0.5, 0.01, '#1d2a4a');
      for (let i = 0; i < 8; i++) r.box(0.02, 0.02, 0.012, WHITE, (hash(i, 1) - 0.5) * 0.55, hash(i, 2) * 0.24, 0);
      picture(
        r,
        ['...ww...', '..wwww..', '.wbwwbw.', '.wwwwww.', '..w..w..', '.w....w.'],
        { w: '#8ff0a0', b: INK },
        0,
        -0.02 + Math.sin(s.now * 2) * 0.03,
        0.01,
        0.045,
      );
    }
    r.pop();
    s.lit(false).pop();
  },
  hear(s, fx) {
    const on = (s.is + s.n) % 5;
    fx.play(
      S.after(
        [0, S.clunk],
        [0.03, S.snow(0.4)],
        [0.45, on === 0 ? S.snow(1.4) : on === 1 ? S.ding(3) : on === 2 ? S.boing : on === 3 ? S.fanfare() : S.gibber],
      ),
      0.8,
      40,
    );
  },
};
