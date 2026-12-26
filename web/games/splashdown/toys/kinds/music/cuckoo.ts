// A toy that rings, chimes or plays: the cuckoo clock.
import {
  both,
  BRASS,
  CREAM,
  DARK,
  disc,
  ease,
  GOLD,
  INK,
  IRON,
  LEAF,
  ORANGE,
  RED,
  TAU,
  WHITE,
  WOOD,
  YELLOW,
} from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

/** Seconds until it first comes out, and from each time to the next. */
const COMES = 0.35;
const EACH = 0.95;

export const cuckoo: Kind = {
  name: 'cuckoo',
  where: [{ n: 3, at: ['Thunder Peaks', 'Granite Valley', 'Mirror Lake', 'Giant Grove'], room: 0.75, tall: 2.9 }],
  holds: [[0, 1.85, 0, 1.15, 1.5, 0.65]],
  solid: [[0, 0, 0.2, 2.6]],
  rest: 3.6,
  shade: 0.9,
  gives: { odds: 0.3, of: ['paint', 'smock'] },
  look(r, s) {
    r.up(0.24, 1.4, 0.24, DARK).up(0.6, 0.14, 0.6, DARK).box(0.4, 0.12, 0.3, WOOD, 0, 1.3, 0);
    r.up(0.92, 0.9, 0.46, '#8a5530', 0, 1.36, 0).up(1, 0.08, 0.54, DARK, 0, 1.34, 0);
    for (const x of both) r.up(0.07, 0.9, 0.5, DARK, x * 0.45, 1.36, 0);
    for (const x of both)
      r.push()
        .move(x * 0.33, 2.5, 0)
        .rz(-x * 0.78)
        .box(0.98, 0.09, 0.72, '#5f7f3a')
        .box(0.98, 0.05, 0.74, '#7fa04e', 0, 0.05, 0)
        .box(0.06, 0.12, 0.76, WHITE, x * 0.47, 0, 0)
        .pop();
    r.up(0.5, 0.36, 0.42, '#8a5530', 0, 2.24, 0).up(0.24, 0.3, 0.4, '#8a5530', 0, 2.5, 0);
    // The dial, a leaf at each corner, and the pendulum and its two fir cones.
    disc(r, 0.29, 0.05, CREAM, 0, 1.72, 0.24);
    disc(r, 0.33, 0.03, DARK, 0, 1.72, 0.232);
    for (let i = 0; i < 12; i++)
      r.box(0.03, 0.03, 0.02, INK, Math.sin((i * TAU) / 12) * 0.23, 1.72 + Math.cos((i * TAU) / 12) * 0.23, 0.275);
    const run = s.age < 3 ? s.age * 9 : 0;
    for (const [l, a] of [
      [0.2, s.now * 0.05 + run],
      [0.13, s.now * 0.004 + 2 + run / 12],
    ])
      r.push()
        .move(0, 1.72, 0.285)
        .rz(-a)
        .box(0.03, l, 0.015, INK, 0, l / 2, 0)
        .pop();
    for (const x of both)
      r.push()
        .move(x * 0.36, 1.46, 0.25)
        .rz(x * 0.6)
        .box(0.2, 0.1, 0.05, LEAF)
        .pop()
        .box(0.02, 0.5 - x * 0.12, 0.02, BRASS, x * 0.2, 1.1 + x * 0.06, 0.2)
        .box(0.1, 0.18, 0.1, '#6b4426', x * 0.2, 0.8 + x * 0.12, 0.2);
    r.push()
      .move(0, 1.36, 0.16)
      .rz(Math.sin(s.now * 3.4) * 0.22)
      .box(0.03, 0.44, 0.02, DARK, 0, -0.22, 0);
    disc(r, 0.1, 0.04, BRASS, 0, -0.46, 0);
    r.pop();
    // Out it comes, three times.
    let k = 0;
    for (let i = 0; i < 3; i++)
      k = Math.max(k, ease(s.age, 0.12, COMES + i * EACH - 0.1) - ease(s.age, 0.16, COMES + i * EACH + 0.55));
    const ajar = ease(s.age, 0.15, 0.1) - ease(s.age, 0.2, 3);
    r.box(0.3, 0.32, 0.02, '#3a2416', 0, 2.22, 0.23);
    for (const x of both)
      r.push()
        .move(x * 0.16, 2.22, 0.24)
        .ry(x * ajar * 2)
        .box(0.16, 0.32, 0.03, RED, -x * 0.08, 0, 0)
        .box(0.04, 0.04, 0.04, GOLD, -x * 0.13, 0, 0.02)
        .pop();
    if (k > 0.02) {
      r.push().move(0, 2.2, 0.08 + k * 0.5);
      r.box(0.04, 0.04, 0.6, IRON, 0, -0.1, -0.2)
        .box(0.16, 0.16, 0.24, YELLOW)
        .box(0.14, 0.14, 0.14, YELLOW, 0, 0.13, 0.08)
        .box(0.06, 0.05, 0.12, ORANGE, 0, 0.12, 0.2);
      for (const x of both)
        r.box(0.03, 0.04, 0.04, INK, x * 0.07, 0.17, 0.12)
          .push()
          .move(x * 0.09, 0.02, -0.02)
          .rz(-x * (0.4 + k * 0.9))
          .box(0.03, 0.14, 0.18, ORANGE, 0, -0.05, 0)
          .pop();
      r.pop();
    }
  },
  hear: (_, fx) => {
    fx.play(
      sounds.after(
        [0, sounds.clunk],
        [COMES, sounds.cuckoo],
        [COMES + EACH, sounds.cuckoo],
        [COMES + 2 * EACH, sounds.cuckoo],
        [3.05, sounds.clunk],
      ),
      1.3,
      90,
    );
  },
};
