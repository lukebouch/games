// A toy that rings, chimes or plays: the gong.
import { both, BRONZE, CREAM, DARK, disc, during, GOLD, sway, TAU } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

export const gong: Kind = {
  name: 'gong',
  where: [{ n: 2, at: ['Lost Temple', 'Mirror Lake', 'Fern Gorge', 'Giant Grove'], room: 1.35, tall: 3 }],
  holds: [[0, 1.42, 0, 1.75, 1.75, 0.3]],
  solid: [
    [-1.2, 0, 0.16, 2.6],
    [1.2, 0, 0.16, 2.6],
  ],
  rest: 1.2,
  size: 1.8,
  shade: 2.6,
  seen: 90,
  look(r, s) {
    const c = '#c43a2c';
    const c2 = '#8f2620';
    for (const x of both)
      r.up(0.2, 2.55, 0.2, c, x * 1.2, 0, 0)
        .up(0.3, 0.14, 1, c2, x * 1.2, 0, 0)
        .up(0.24, 0.12, 0.24, GOLD, x * 1.2, 2.5, 0)
        .box(0.12, 0.5, 0.5, c2, x * 1.2, 0.3, 0);
    r.up(3, 0.18, 0.26, c, 0, 2.6, 0).up(3.4, 0.12, 0.34, c2, 0, 2.78, 0);
    for (const x of both)
      r.push()
        .move(x * 1.7, 2.9, 0)
        .rz(x * 0.5)
        .box(0.4, 0.12, 0.34, c2)
        .pop();
    r.up(2.3, 0.12, 0.14, c2, 0, 0.32, 0);
    r.push()
      .move(0, 2.6, 0)
      .rx(sway(s.age, 1.1, 0.6) * 0.34);
    for (const x of both) r.box(0.04, 0.5, 0.04, '#e6cf9a', x * 0.4, -0.25, 0);
    // It shivers as it sounds.
    const buzz = s.age < 3 ? Math.sin(s.age * 90) * 0.012 * (1 - s.age / 3) : 0;
    r.move(buzz, -1.18, 0);
    disc(r, 0.88, 0.1, BRONZE);
    disc(r, 0.76, 0.14, '#d6973f');
    disc(r, 0.5, 0.17, BRONZE);
    disc(r, 0.27, 0.26, GOLD);
    r.pop();
    // The stick it was once beaten with.
    r.push().move(1.62, 0, 0.2).rz(-0.16).up(0.06, 1, 0.06, DARK).box(0.2, 0.26, 0.2, CREAM, 0, 1.05, 0).pop();
    // The sound, going out.
    s.lit(true);
    for (const late of [0, 0.35, 0.7]) {
      if (during(s.age, late, late + 1.1)) {
        const a = (s.age - late) / 1.1;
        for (let i = 0; i < 14; i++) {
          const t = (i / 14) * TAU;
          const q = 0.9 + a * 2.6;
          const z = 0.09 * (1 - a);
          r.box(z, z, z, GOLD, Math.cos(t) * q, 1.42 + Math.sin(t) * q, 0.1);
        }
      }
    }
    s.lit(false);
  },
  hear: (_, fx) => fx.play(sounds.gong, 1.8, 260),
};
