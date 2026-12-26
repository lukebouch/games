// A toy that belongs in gardens, farms and little towns: a hydrant.
import { both, disc, drum, during, GOLD, hash, RED, STEEL, TAU, WHITE } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

/** Seconds that the water goes on for. */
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
  hear: (_, fx) => fx.play(sounds.after([0, sounds.tin], [0.05, sounds.gush(JET, 1)], [JET - 0.1, sounds.tin]), 1, 75),
  runs(s, fx) {
    if (s.age < JET) fx.wet(0, 0, 0, 0.5);
  },
};
