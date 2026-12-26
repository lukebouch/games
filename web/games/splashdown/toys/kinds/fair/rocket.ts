// A toy that belongs at a fair, by a road or out at sea: the rocket ride.
import { both, CREAM, GOLD, INK, IRON, ORANGE, PARTY, RED, STEEL, TEAL, WHITE, YELLOW } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

/** Seconds that a ride takes. */
const RIDES = 7;

export const rocket: Kind = {
  name: 'rocket ride',
  where: [
    { n: 2, at: ['Boardwalk Park', 'Dry Gulch', 'Stilt Town', 'Granite Valley'], room: 0.95, tall: 2.2, ways: 2 },
  ],
  holds: [[0, 1, 0, 0.9, 1.5, 1.9]],
  solid: [
    [0, 0.35, 0.45, 1.5],
    [0, -0.35, 0.45, 1.5],
  ],
  rest: RIDES,
  size: 1.3,
  shade: 2,
  gives: { odds: 0.5, of: ['paint', 'grenades', 'jets', 'boots'] },
  look(r, s) {
    const on = s.age < RIDES;
    const k = on ? Math.min(1, s.age * 2) * Math.min(1, (RIDES - s.age) * 2) : 0;
    const c = s.is ? TEAL : RED;
    r.up(0.9, 0.24, 1.3, IRON)
      .up(0.96, 0.07, 1.36, YELLOW, 0, 0.12, 0)
      .up(0.2, 0.3, 0.2, STEEL, 0, 0.24, 0)
      .up(0.24, 0.85, 0.2, IRON, 0.36, 0.2, -0.6)
      .box(0.16, 0.12, 0.03, YELLOW, 0.36, 0.9, -0.49)
      .box(0.02, 0.07, 0.03, INK, 0.36, 0.9, -0.48);
    r.push()
      .move(0, 0.95 + Math.sin(s.age * 4.4) * 0.12 * k, 0)
      .rx(-0.12 + Math.sin(s.age * 4.4 + 1) * 0.22 * k)
      .rz(Math.sin(s.age * 2.2) * 0.12 * k);
    r.box(0.56, 0.5, 1.2, WHITE)
      .box(0.42, 0.62, 1.1, WHITE)
      .box(0.44, 0.44, 0.34, c, 0, 0, 0.74)
      .box(0.28, 0.28, 0.26, c, 0, 0, 0.98)
      .box(0.12, 0.12, 0.2, c, 0, 0, 1.16)
      .box(0.6, 0.12, 0.14, c, 0, -0.05, 0.3)
      .box(0.3, 0.16, 0.44, INK, 0, 0.28, -0.05)
      .box(0.34, 0.26, 0.08, c, 0, 0.42, -0.3)
      .push()
      .move(0, 0.42, 0.22)
      .rx(0.5)
      .box(0.32, 0.22, 0.03, '#a9dcec')
      .pop();
    for (const x of both) {
      r.push()
        .move(x * 0.3, -0.12, -0.5)
        .rz(-x * 0.5)
        .box(0.5, 0.07, 0.4, c, x * 0.2, 0, -0.08)
        .pop();
      r.box(0.02, 0.2, 0.2, '#a9dcec', x * 0.285, 0.05, 0.1).box(0.05, 0.05, 0.05, GOLD, x * 0.36, 0.28, 0.12);
    }
    r.box(0.07, 0.42, 0.36, c, 0, 0.4, -0.55).box(0.36, 0.36, 0.14, IRON, 0, 0, -0.66);
    if (k) {
      s.lit(true);
      for (let i = 0; i < 7; i++) {
        const f = (i / 7 + s.age * 2.6) % 1;
        const q = 0.3 * (1 - f) * k;
        r.box(q, q, q, i % 3 ? ORANGE : YELLOW, Math.sin(i * 4 + s.age * 20) * 0.06, 0, -0.74 - f * 0.7);
      }
      for (let i = 0; i < 6; i++)
        r.box(0.06, 0.06, 0.03, Math.floor(s.age * 6 + i) % 3 ? CREAM : PARTY[i], (i - 2.5) * 0.14, 0.12, 0.66);
      s.lit(false);
    }
    r.pop();
  },
  hear: (_, fx) =>
    fx.play(
      sounds.after(
        [0, sounds.clunk],
        [0.2, sounds.whoosh],
        ...[0, 2, 4, 5, 4, 2, 0, 2, 4, 5, 7, 5, 4, 2, 0, 0].map((n, i) => [0.3 + i * 0.4, sounds.ding(n + 2)] as const),
        [RIDES - 0.2, sounds.clunk],
      ),
      0.9,
      60,
    ),
};
