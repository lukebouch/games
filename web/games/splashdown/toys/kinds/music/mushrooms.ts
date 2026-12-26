// A toy that rings, chimes or plays: mushrooms to drum on.
import { clamp, CREAM, drum, during, hash, LEAF, sway, TAU, WHITE } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

/** Round a clearing: where each stands, how big it is and what colour. */
const CAPS = [
  [-0.85, 0.1, 0.5, '#e2483d'],
  [-0.2, -0.5, 0.42, '#e8662f'],
  [0.45, -0.25, 0.36, '#e2483d'],
  [0.95, 0.25, 0.3, '#d8407a'],
  [0.2, 0.55, 0.24, '#e8662f'],
] as const;

export const mushrooms: Kind = {
  name: 'mushrooms',
  where: [
    {
      n: 3,
      at: ['Giant Grove', 'Fern Gorge', 'Lost Temple', 'Thunder Peaks'],
      room: 1.2,
      tall: 1.2,
      ground: ['grass'],
    },
    { n: 1, by: 'woods', room: 1.2, tall: 1.2, ground: ['grass'] },
  ],
  holds: CAPS.map(([x, z, q]) => [x, q * 1.35, z, q * 2.1, q * 1.4, q * 2.1] as const),
  rest: 0.05,
  size: 1.6,
  shade: 0,
  clean: true,
  gives: { odds: 0.35, from: 8, of: ['paint', 'grenades'] },
  look(r, s) {
    CAPS.forEach(([x, z, q, c], i) => {
      const age = s.since(i);
      const flat = 1 - clamp(sway(age, 3.2, 5) * 1.2, -0.3, 0.5);
      const wide = 1 + (1 - flat) * 0.35;
      r.push()
        .move(x, 0, z)
        .rz((hash(i, 3) - 0.5) * 0.2)
        .up(q * 0.62, q * 1.5 * flat, q * 0.62, CREAM)
        .up(q * 0.8, q * 0.16, q * 0.8, '#e9dcc0');
      r.move(0, q * 1.2 * flat, 0);
      drum(r, q * wide, q * 0.42 * flat, c);
      drum(r, q * 0.74 * wide, q * 0.3 * flat, c, q * 0.4 * flat);
      drum(r, q * 1.02 * wide, q * 0.1, '#f7dcc0', -q * 0.06);
      for (let j = 0; j < 5; j++) {
        const a = (j * TAU) / 5 + i;
        const d = q * 0.62 * wide;
        r.box(q * 0.24, q * 0.12, q * 0.24, WHITE, Math.cos(a) * d, q * 0.45 * flat, Math.sin(a) * d);
      }
      r.box(q * 0.3, q * 0.1, q * 0.3, WHITE, 0, q * 0.72 * flat, 0).pop();
      // Spores, puffed out.
      if (during(age, 0, 1.4)) {
        for (let j = 0; j < 8; j++) {
          const a = hash(j, i) * TAU;
          const d = q + age * (0.4 + hash(i, j) * 0.5);
          const k = 0.05 * (1 - age / 1.4);
          r.box(k, k, k, '#fff2c8', x + Math.cos(a) * d, q * 1.4 + age * 0.8 * hash(j, 7), z + Math.sin(a) * d);
        }
      }
    });
    for (let i = 0; i < 6; i++)
      r.up(0.05, 0.2 + hash(i) * 0.14, 0.05, LEAF, Math.cos(i * 1.1) * 1.15, 0, Math.sin(i * 1.1) * 0.85);
  },
  hear: (s, fx) => fx.play(sounds.tub([-5, -3, -1, 1, 3][s.on]), 1, 75),
};
