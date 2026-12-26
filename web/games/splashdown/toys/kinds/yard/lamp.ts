// A toy that belongs in gardens, farms and little towns: lamps down the street.
import { sway, WET } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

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
  hear: (s, fx) => fx.play(sounds.after([0, sounds.ding((s.i % 5) + 2)], [0.02, sounds.tin]), 0.7, 46),
};
