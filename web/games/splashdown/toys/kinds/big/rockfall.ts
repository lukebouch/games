// A bigger toy, worth a walk and heard or seen from a long way off: the rockfall.
import { ball, BOARD, DARK, disc, during, hash, hop, INK, RED, spring, WHITE, WOOD, YELLOW } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';
import { GOOD, knock, SMALL } from './loot.ts';

/** How high up the shelf with the rocks on it is, in metres. */
const SHELF = 4;

/** Where on it each rock is, and half as wide as it is. */
const ROCKS = [
  [-0.75, 0.1, 0.55],
  [0.1, 0.15, 0.7],
  [0.85, 0, 0.5],
  [-0.35, -0.1, 0.42],
  [0.5, 0.2, 0.38],
] as const;

/** Seconds until they come down on whoever is under them. */
const LANDS = 1.15;

export const rockfall: Kind = {
  name: 'rockfall',
  big: true,
  where: [
    { n: 2, at: ['Red Canyon'], by: 'cliff', room: 1.35, tall: 5.6 },
    { n: 1, at: ['Thunder Peaks', 'Dry Gulch', 'Granite Valley'], by: 'cliff', room: 1.35, tall: 5.6 },
  ],
  holds: t =>
    t.n
      ? []
      : [
          [0, SHELF + 0.6, -0.55, 2.6, 1.6, 1.5],
          [0, SHELF - 1.1, 0.1, 0.7, 1.7, 0.7],
        ],
  solid: t =>
    t.n
      ? [
          [-0.6, 0.6, 0.75, 1],
          [0.7, 0.9, 0.7, 0.9],
        ]
      : [],
  rest: 2,
  size: 2.6,
  tall: 6,
  shade: 0,
  seen: 110,
  clean: true,
  does(t, _, __, w) {
    t.n = 1;
    w.later(LANDS, () => {
      knock(t, w, 0, 0.9, 3);
      w.pay(t, w.pick(GOOD), w.pick(SMALL));
    });
  },
  look(r, s) {
    const down = !!s.n;
    const a = s.age;
    // The shelf, on two brackets and one prop with a red target on it.
    const drop = down ? Math.min(1.45, spring(a, 1.3, 2.2) * 1.45) : 0;
    r.push().move(0, SHELF, -1.3).rx(drop);
    for (let i = 0; i < 5; i++) r.box(0.54, 0.1, 1.5, i & 1 ? WOOD : BOARD, (i - 2) * 0.56, 0, 0.75);
    r.box(2.8, 0.16, 0.12, DARK, 0, -0.02, 1.48).pop();
    r.box(2.9, 0.2, 0.14, DARK, 0, SHELF - 0.1, -1.3);
    if (!down || a < 1.6) {
      r.push()
        .move(0, SHELF - 1.9 - (down ? a * a * 5 : 0), -1.2 + (down ? a * 2.6 : 0))
        .rx(down ? a * 7 : 0.62)
        .up(0.16, 2.3, 0.16, WOOD)
        .push()
        .move(0, 1.15, 0.12);
      disc(r, 0.36, 0.06, WHITE);
      disc(r, 0.26, 0.08, RED);
      disc(r, 0.15, 0.1, WHITE);
      disc(r, 0.07, 0.12, RED);
      r.pop().pop();
    }
    r.push()
      .move(-1.75, SHELF - 2.6, -1.22)
      .rz(0.785)
      .box(0.66, 0.66, 0.04, INK)
      .box(0.6, 0.6, 0.05, YELLOW)
      .pop();
    for (const [x, y, q] of [
      [-1.85, -0.12, 0.2],
      [-1.66, -0.02, 0.16],
      [-1.72, 0.18, 0.12],
    ])
      r.box(q, q, 0.03, INK, x, SHELF - 2.6 + y, -1.18);
    ROCKS.forEach(([x, z, q], i) => {
      // Off the shelf, a bounce, and then they lie where they stopped.
      let y = SHELF + 0.08 + q * 0.75 + (i > 2 ? 0.75 : 0);
      let X = x;
      let Z = -0.62 + z;
      let turn = i;
      if (down) {
        const t = Math.max(0, a - 0.1 - i * 0.07);
        const g = q * 0.6;
        const fall = Math.sqrt((2 * (y - g)) / 14);
        const far = [1.3, 1.6, 1.5, 2.6, 3][i];
        if (t < fall) {
          y -= 7 * t * t;
          Z += (t / fall) * far * 0.6;
          turn += t * 5;
        } else {
          const b = hop(t - fall, 0.7, 2, 0.35);
          const k = Math.min(1, (t - fall) / 1.1);
          y = g + (b ?? 0);
          Z += far * (0.6 + 0.4 * k);
          X += (hash(i) - 0.5) * 0.9 * k;
          turn += fall * 5 + k * 2.4;
        }
      }
      r.push()
        .move(X, y, Z)
        .ry(i * 1.3)
        .rx(turn * 0.7)
        .rz(i * 0.4);
      ball(r, q * 0.95, i & 1 ? '#b85732' : '#c8663c');
      r.box(q * 1.1, q * 0.5, q * 1.1, '#a34a2a', 0.05, -q * 0.3, 0).pop();
    });
    if (down) {
      for (let i = 0; i < 12; i++) {
        const q = 0.1 + hash(i, 3) * 0.16;
        if (a > LANDS)
          r.box(q, q, q, i & 1 ? '#c8663c' : '#a34a2a', (hash(i) - 0.5) * 4, q / 2, 0.2 + hash(i, 1) * 3.2);
        if (during(a, LANDS - 0.1, LANDS + 1.6)) {
          const t = a - LANDS + 0.1;
          const z = (0.3 + t * 0.5) * (1 - t / 1.7);
          r.box(
            z,
            z,
            z,
            '#e0a47c',
            (hash(i, 4) - 0.5) * (2.5 + t * 3),
            0.3 + t * hash(i, 5) * 1.6,
            0.6 + (hash(i, 6) - 0.3) * (1.5 + t * 2),
          );
        }
      }
    }
  },
  hear(_, fx) {
    fx.play(
      sounds.after(
        [0, sounds.wood],
        [0.05, sounds.creak],
        [0.5, sounds.rumble(2)],
        [LANDS - 0.1, sounds.crash],
        [LANDS + 0.35, sounds.stone],
      ),
      1.7,
      190,
    );
    fx.burst(0, SHELF, 0, '#c8663c', 14, 1.6);
  },
};
