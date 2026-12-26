// A toy that belongs in gardens, farms and little towns: a frog that spits.
import { ball, both, drum, during, ease, GOLD, INK, LEAF, PINK, STONE, WHITE } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

/** Seconds until it has done spitting. */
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
  hear: (_, fx) => fx.play(sounds.after([0, sounds.croak], [0.35, sounds.gush(SPIT - 0.4, 0.6)]), 1.1, 55),
  runs(s, fx) {
    if (during(s.age, 0.7, SPIT)) fx.wet(0, 0, 3.9, 0.4);
  },
};
