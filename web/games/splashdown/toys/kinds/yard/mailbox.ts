// A toy that belongs in gardens, farms and little towns: a mailbox.
import {
  BLUE,
  BRASS,
  ease,
  GREEN,
  hash,
  INK,
  PARTY,
  RED,
  spring,
  sway,
  TEAL,
  WET,
  WHITE,
  WOOD,
  YELLOW,
} from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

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
    fx.play(sounds.after([0, sounds.tin], [0.05, sounds.squeal(2)], [0.1, sounds.rustle]), 0.9, 40);
    fx.burst(0, 1.1, 0.4, WET, 4, 0.5);
  },
};
