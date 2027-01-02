// A toy that belongs at a fair, by a road or out at sea: the tube man.
import { BLUE, both, drum, ease, INK, IRON, ORANGE, PINK, RED, TEAL, WHITE, YELLOW } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

const HEADS = [PINK, YELLOW, TEAL];
/** Seconds until there is wind in him again. */
const FLOPS = 5.2;

/** How far each length of him bends over once there is no wind in him, down to the ground and then along it. */
const FALLEN = [0.25, 0.75, 0.85, 0.25, -0.35, -0.15, 0, 0];

/** One of those long thin men that dance over a fan. Splat him and the wind goes out of him, and then comes back. */
export const tubeman: Kind = {
  name: 'tube man',
  where: [
    {
      n: 3,
      at: ['Boardwalk Park', 'Dry Gulch', 'Granite Valley', 'Geyser Basin', 'Harvest Farm', 'Maple Mill'],
      room: 0.8,
      tall: 4.6,
      ways: 3,
    },
  ],
  holds: [[0, 2, 0, 1, 3.9, 1]],
  solid: [[0, 0, 0.36, 0.5]],
  rest: FLOPS + 0.6,
  size: 1.4,
  shade: 1.2,
  seen: 130,
  clean: true,
  gives: { odds: 0.4, of: ['paint', 'grenades', 'climbers'] },
  look(r, s) {
    const c = HEADS[s.is % 3];
    const c2 = [BLUE, RED, ORANGE][s.is % 3];
    const air = s.age < FLOPS ? Math.max(1 - ease(s.age, 0.9), ease(s.age, 1.1, FLOPS - 1.1)) : 1;
    const t = s.now * (1 + 0.4 * air);
    drum(r, 0.42, 0.34, INK);
    drum(r, 0.44, 0.06, YELLOW, 0.14);
    r.box(0.16, 0.12, 0.3, IRON, 0.44, 0.1, 0);
    // Seven lengths of him, each bending on from the last.
    r.push().move(0, 0.32, 0);
    const sat = 1 - air;
    for (let i = 0; i < 8; i++) {
      const bend =
        Math.sin(t * 5.2 - i * 0.75) * 0.2 * air + sat * FALLEN[i] + (s.age < 0.6 ? Math.sin(s.age * 40) * 0.15 : 0);
      const l = 0.44 - i * 0.012;
      const w = 0.5 - i * 0.022;
      const puff = 0.35 + 0.65 * air;
      r.rz(bend).rx(Math.cos(t * 3.9 - i * 0.6) * 0.13 * air);
      r.up(w * (1 + sat * 0.3), l + 0.05, w * puff, i % 7 === 6 || i === 7 ? c : i & 1 ? c : c2, 0, 0, 0);
      if (i === 5) {
        for (const x of both) {
          r.push().move(x * 0.18, 0.3, 0);
          for (let j = 0; j < 4; j++) {
            r.rz(
              x *
                -(j
                  ? Math.sin(t * 7 - j * 1.1 + x) * 0.55 * air - sat * 0.3
                  : 0.85 + Math.sin(t * 6 + x) * 0.6 * air - sat * 1.9),
            );
            r.up(0.17, 0.34, 0.17 * puff, j & 1 ? c2 : c);
            r.move(0, 0.3, 0);
          }
          for (let j = 0; j < 3; j++)
            r.push()
              .rz((j - 1) * 0.5)
              .box(0.05, 0.24, 0.04, WHITE, 0, 0.14, 0)
              .pop();
          r.pop();
        }
      }
      if (i === 7) {
        r.push().move(0, 0.2, (w * puff) / 2 + 0.01);
        for (const x of both)
          r.box(0.11, 0.13 * (0.3 + 0.7 * air), 0.03, WHITE, x * 0.1, 0.08, 0).box(
            0.05,
            0.06 * (0.3 + 0.7 * air),
            0.035,
            INK,
            x * 0.1,
            0.07,
            0.005,
          );
        r.box(0.26, 0.07, 0.02, INK, 0, -0.08, 0).box(0.2, 0.03, 0.03, WHITE, 0, -0.06, 0).pop();
        for (let j = 0; j < 5; j++)
          r.push()
            .move(0, l, 0)
            .rz((j - 2) * 0.42 + Math.sin(t * 8 + j) * 0.2 * air)
            .box(0.05, 0.3, 0.04, YELLOW, 0, 0.14, 0)
            .pop();
      }
      r.move(0, l, 0);
    }
    r.pop();
  },
  hear(_, fx) {
    fx.play(sounds.after([0, sounds.deflate], [FLOPS - 1.2, sounds.inflate], [FLOPS, sounds.yelp]), 1, 60);
  },
};
