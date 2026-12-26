// A toy that belongs at a fair, by a road or out at sea: the jack-in-the-box.
import {
  ball,
  BLUE,
  both,
  drum,
  ease,
  GOLD,
  GREEN,
  INK,
  IRON,
  PINK,
  PURPLE,
  RED,
  spring,
  STEEL,
  sway,
  TAU,
  TEAL,
  WHITE,
  YELLOW,
} from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

/** Seconds that he stays up, and that it winds for before that. */
const UP = 5.5;
const WIND = 1.5;

export const jack: Kind = {
  name: 'jack-in-the-box',
  where: [
    {
      n: 4,
      at: ['Boardwalk Park', 'The Maze', 'Lost Temple', 'Granite Valley', 'Sea Fort', 'Stilt Town', 'Fern Gorge'],
      room: 0.6,
      tall: 2.3,
      ways: 3,
    },
  ],
  holds: [
    [0, 0.42, 0, 0.9, 0.85, 0.9],
    [0, 1.5, 0, 0.7, 1.3, 0.7],
  ],
  solid: [[0, 0, 0.42, 0.8]],
  rest: UP + 1.4,
  size: 1,
  shade: 1.3,
  clean: true,
  gives: { odds: 0.45, of: ['grenades', 'paint', 'boots'] },
  look(r, s) {
    const c = [BLUE, PURPLE, RED][s.is % 3];
    const out = s.age >= WIND && s.age < WIND + UP;
    const a = s.age - WIND;
    const h = out ? Math.min(1.25, spring(a, 2.2, 2.4)) * (1 - ease(a, 0.35, UP - 0.35)) : 0;
    const wind = s.age < WIND;
    const jit = wind ? Math.sin(s.age * 40) * 0.012 : 0;
    r.push().move(jit, 0, 0);
    r.up(0.8, 0.74, 0.8, c, 0, 0.04, 0);
    for (const x of both) {
      for (const z of both) r.up(0.08, 0.8, 0.08, GOLD, x * 0.38, 0.01, z * 0.38);
    }
    for (const y of [0.04, 0.76]) r.box(0.86, 0.06, 0.86, GOLD, 0, y, 0);
    for (let i = 0; i < 4; i++)
      r.push()
        .ry((i * TAU) / 4)
        .move(0, 0.4, 0.405)
        .rz(0.785)
        .box(0.34, 0.34, 0.02, [YELLOW, PINK, YELLOW, PINK][i])
        .box(0.18, 0.18, 0.03, WHITE)
        .pop();
    r.push()
      .move(0.42, 0.4, 0)
      .rx(wind ? s.age * 9 : 0.4)
      .box(0.1, 0.05, 0.05, STEEL, 0.05, 0, 0)
      .box(0.04, 0.24, 0.05, STEEL, 0.1, 0.1, 0)
      .box(0.14, 0.07, 0.07, RED, 0.17, 0.21, 0)
      .pop();
    r.push()
      .move(0, 0.79, -0.4)
      .rx(h > 0.02 ? -Math.min(2.1, h * 3) : 0)
      .box(0.84, 0.05, 0.84, c, 0, 0.025, 0.4)
      .box(0.3, 0.02, 0.3, GOLD, 0, 0.055, 0.4)
      .pop();
    if (h > 0.02) {
      const tip = sway(a, 1.1, 0.5) * 0.7;
      r.push().move(0, 0.5, 0);
      const n = 7;
      for (let i = 0; i < n; i++) {
        r.rz(tip / n).move(0, 0.13 * h, 0);
        drum(r, 0.17, 0.045, i & 1 ? STEEL : IRON);
      }
      r.move(0, 0.06, 0);
      for (let i = 0; i < 6; i++)
        r.push()
          .ry((i * TAU) / 6)
          .box(0.12, 0.05, 0.3, i & 1 ? YELLOW : RED, 0, 0, 0.14)
          .pop();
      r.up(0.3, 0.16, 0.24, GREEN, 0, 0.02, 0);
      for (const x of both)
        r.push()
          .move(x * 0.16, 0.12, 0)
          .rz(-x * (1.2 + Math.sin(a * 9) * 0.5))
          .box(0.08, 0.3, 0.08, GREEN, 0, 0.14, 0)
          .box(0.12, 0.1, 0.1, WHITE, 0, 0.32, 0)
          .pop();
      ball(r, 0.2, WHITE, 0, 0.36, 0);
      r.box(0.09, 0.09, 0.09, RED, 0, 0.35, 0.21)
        .box(0.22, 0.06, 0.03, RED, 0, 0.25, 0.19)
        .box(0.15, 0.03, 0.035, WHITE, 0, 0.26, 0.19);
      for (const x of both)
        r.box(0.05, 0.09, 0.03, INK, x * 0.08, 0.43, 0.19)
          .box(0.09, 0.03, 0.03, BLUE, x * 0.09, 0.51, 0.18)
          .push()
          .move(x * 0.13, 0.5, 0)
          .rz(-x * 0.75)
          .up(0.14, 0.2, 0.14, x > 0 ? PURPLE : TEAL)
          .up(0.09, 0.12, 0.09, x > 0 ? PURPLE : TEAL, 0, 0.18, 0)
          .box(0.09, 0.09, 0.09, GOLD, 0, 0.34, 0)
          .pop();
      r.pop();
    }
    r.pop();
  },
  hear: (_, fx) =>
    fx.play(
      sounds.after(
        [0, sounds.winding(WIND - 0.1)],
        ...[0, 1, 2, 4, 2, 3].map((n, i) => [0.1 + i * 0.22, sounds.ding(n + 3)] as const),
        [WIND, sounds.boing],
        [WIND + 0.05, sounds.giggle],
        [WIND + UP, sounds.wood],
      ),
      1,
      65,
    ),
};
