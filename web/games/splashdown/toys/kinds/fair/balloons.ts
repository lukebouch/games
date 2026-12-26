// A toy that belongs at a fair, by a road or out at sea: a bunch of balloons.
import { drum, PARTY, RED, sway, WHITE } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import { GONE, type Kind } from '../../toy.ts';

/** Where each balloon is. */
const BUNCH = [
  [0, 2.5, 0],
  [-0.42, 2.2, 0.16],
  [0.44, 2.28, 0.1],
  [-0.2, 2.05, -0.38],
  [0.26, 1.95, 0.42],
  [0.1, 2.12, -0.5],
] as const;

/** `n` has a bit for each that is popped: all of them. */
const ALL = 2 ** BUNCH.length - 1;

/** Tied to a bucket of sand. Each that is popped is a bit of its count. */
export const balloons: Kind = {
  name: 'balloons',
  where: [
    {
      n: 6,
      at: [
        'Boardwalk Park',
        'Stilt Town',
        'Granite Valley',
        'Dry Gulch',
        'Lighthouse Point',
        'Mirror Lake',
        'Sea Fort',
        'Maple Mill',
      ],
      room: 0.6,
      tall: 2.9,
      ways: 8,
    },
  ],
  holds: t => BUNCH.map(([x, y, z], i) => ((t.n >> i) & 1 ? GONE : [x, y, z, 0.44, 0.54, 0.44])),
  rest: 0,
  size: 0.9,
  shade: 0.5,
  seen: 85,
  clean: true,
  does(t, _, on, w) {
    t.n |= 1 << on;
    if (t.n === ALL) w.pay(t, w.pick(['paint', 'grenades', 'paint', 'smock'] as const));
  },
  look(r, s) {
    drum(r, 0.18, 0.24, RED);
    drum(r, 0.2, 0.05, WHITE, 0.2);
    drum(r, 0.15, 0.03, '#e6cb8e', 0.23);
    BUNCH.forEach(([x, y, z], i) => {
      if ((s.n >> i) & 1) return;
      const jog = sway(Math.min(s.age, 9) - 0.02 * i, 1.4, 1.2) * 0.2;
      const sx = Math.sin(s.now * 0.8 + i) * 0.05 + jog;
      const sz = Math.cos(s.now * 0.65 + i * 2) * 0.05;
      const X = x + sx;
      const Y = y + Math.sin(s.now * 1.3 + i) * 0.03;
      const Z = z + sz;
      const c = PARTY[(i + s.is) % 8];
      const l = Math.hypot(X, Y - 0.55, Z);
      r.push()
        .move(X / 2, (Y - 0.3 + 0.25) / 2, Z / 2)
        .ry(Math.atan2(X, Z))
        .rx(Math.atan2(Math.hypot(X, Z), Y - 0.55))
        .box(0.012, l, 0.012, WHITE)
        .pop();
      r.push().move(X, Y, Z);
      r.box(0.36, 0.3, 0.24, c, 0, 0.03, 0)
        .box(0.24, 0.3, 0.36, c, 0, 0.03, 0)
        .box(0.24, 0.44, 0.24, c, 0, 0.03, 0)
        .box(0.14, 0.1, 0.14, c, 0, -0.22, 0)
        .box(0.07, 0.05, 0.07, c, 0, -0.29, 0)
        .box(0.06, 0.12, 0.02, WHITE, -0.11, 0.13, 0.13)
        .pop();
    });
  },
  hear(s, fx) {
    const [x, y, z] = BUNCH[s.on] ?? BUNCH[0];
    fx.play(s.n === ALL ? sounds.after([0, sounds.pop], [0.1, sounds.fanfare()]) : sounds.pop, 1.2, 60);
    fx.burst(x, y, z, PARTY[(s.on + s.is) % 8], 9, 1.6);
  },
};
