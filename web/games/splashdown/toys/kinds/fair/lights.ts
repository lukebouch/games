// A toy that belongs at a fair, by a road or out at sea: the lost traffic lights.
import { disc, GREEN, INK, IRON, RED, sway, WHITE, YELLOW } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

/**
 * Lost, a long way from any crossing. Its colours still mean something to whoever is near, or would if anyone obeyed
 * them.
 */
export const lights: Kind = {
  name: 'traffic light',
  where: [{ n: 2, by: 'road', room: 0.4, tall: 3.4 }],
  holds: [[0, 2.65, 0, 0.6, 1.3, 0.5]],
  rest: 0.3,
  size: 0.8,
  shade: 0.6,
  seen: 100,
  does(t) {
    t.n = (t.n % 4) + 1;
  },
  look(r, s) {
    const all = s.n === 4;
    r.up(0.36, 0.14, 0.36, IRON).up(0.12, 2.1, 0.12, IRON);
    r.push()
      .move(0, 2.65, 0)
      .rz(sway(s.age, 3, 3) * 0.12);
    r.box(0.42, 1.16, 0.34, '#e8b21f').box(0.46, 0.06, 0.38, INK, 0, 0.59, 0).box(0.46, 0.06, 0.38, INK, 0, -0.59, 0);
    [RED, YELLOW, GREEN].forEach((c, i) => {
      const y = 0.36 - i * 0.36;
      const on = all ? (Math.floor(s.age * 7 + i) % 2 === 0 && s.age < 8) || s.age >= 8 : (s.n || 1) - 1 === i;
      s.lit(on);
      disc(r, 0.13, 0.05, on ? c : '#4a4436', 0, y, 0.17);
      if (on) disc(r, 0.07, 0.07, WHITE, 0, y, 0.17);
      s.lit(false);
      r.box(0.32, 0.04, 0.18, INK, 0, y + 0.15, 0.25);
    });
    r.pop();
  },
  hear: (s, fx) =>
    fx.play(
      s.n === 4
        ? sounds.after([0, sounds.clunk], [0.1, sounds.honk], [0.6, sounds.honk])
        : sounds.after([0, sounds.clunk], [0.08, sounds.ding(8 - s.n * 2)]),
      0.8,
      50,
    ),
};
