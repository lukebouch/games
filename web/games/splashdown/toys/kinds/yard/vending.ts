// A toy that belongs in gardens, farms and little towns: the vending machine.
import { BRASS, CREAM, during, INK, PARTY, PURPLE, RED, STEEL, sway, TEAL, WHITE, word, YELLOW } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

/** How many tins a machine holds, and how many splats it takes to be rid of them. */
const TINS = 3;

export const vending: Kind = {
  name: 'vending machine',
  where: [
    {
      n: 4,
      at: [
        'Boardwalk Park',
        'Dry Gulch',
        'Geyser Basin',
        'Granite Valley',
        'Maple Mill',
        'Smugglers’ Cove',
        'Sea Fort',
        'Lighthouse Point',
      ],
      room: 0.55,
      tall: 2.1,
      by: 'wall',
      ways: 3,
    },
  ],
  holds: [[0, 1, 0, 1.1, 2, 0.85]],
  solid: [
    [-0.2, 0, 0.42, 2],
    [0.2, 0, 0.42, 2],
  ],
  rest: 1.5,
  shade: 1.5,
  does(t, _, __, w) {
    t.n++;
    if (t.n > TINS) return;
    w.later(0.85, () =>
      w.pay(
        t,
        t.n === TINS && !t.gave++ && w.host.rnd() < 0.35
          ? w.pick(['smock', 'boots', 'radar'] as const)
          : w.pick(['paint', 'paint', 'grenades'] as const),
      ),
    );
  },
  look(r, s) {
    const c = [RED, TEAL, PURPLE][s.is % 3];
    const out = s.n > TINS;
    const k = during(s.age, 0, 0.85) ? Math.sin(s.age * 60) * 0.014 : 0;
    r.push()
      .move(k, 0, 0)
      .rz(sway(s.age, 5, 6) * 0.03);
    r.up(1.02, 1.88, 0.76, c, 0, 0.08, 0)
      .up(0.94, 0.08, 0.7, INK)
      .up(1.06, 0.06, 0.8, WHITE, 0, 1.93, 0)
      .box(1.03, 0.09, 0.78, WHITE, 0, 0.66, 0);
    s.lit(!out);
    r.box(0.9, 0.24, 0.05, out ? '#8a8f9a' : WHITE, 0, 1.78, 0.38);
    s.lit(false);
    word(r, out ? 'EMPTY' : 'WATER', 0, 1.78, 0.41, 0.034, out ? CREAM : c);
    // Rows of tins behind the glass, fewer as they go.
    r.box(0.66, 0.92, 0.04, '#26303f', -0.13, 1.2, 0.375);
    s.lit(!out).box(0.62, 0.03, 0.05, out ? '#5b6478' : '#fff0c0', -0.13, 1.63, 0.385);
    s.lit(false);
    for (let j = 0; j < 3; j++) {
      r.box(0.62, 0.025, 0.05, STEEL, -0.13, 0.83 + j * 0.28, 0.4);
      for (let i = 0; i < 4; i++) {
        if (!out && j * 4 + i >= Math.min(s.n, TINS) * 3)
          r.box(0.1, 0.16, 0.05, PARTY[(i + j * 3 + s.is) % 8], -0.34 + i * 0.14, 0.93 + j * 0.28, 0.4).box(
            0.105,
            0.03,
            0.055,
            WHITE,
            -0.34 + i * 0.14,
            0.93 + j * 0.28,
            0.4,
          );
      }
    }
    for (let i = 0; i < 4; i++)
      r.box(0.12, 0.07, 0.03, i === s.n % 4 && s.age < 1 ? YELLOW : CREAM, 0.36, 1.5 - i * 0.11, 0.385);
    r.box(0.03, 0.12, 0.02, INK, 0.36, 0.98, 0.385).box(0.1, 0.06, 0.02, BRASS, 0.36, 0.86, 0.385);
    const flap = during(s.age, 0.7, 1.2) ? 0.9 : 0;
    r.box(0.62, 0.24, 0.03, INK, -0.05, 0.36, 0.38)
      .push()
      .move(-0.05, 0.48, 0.4)
      .rx(-flap)
      .box(0.58, 0.2, 0.02, STEEL, 0, -0.1, 0)
      .pop();
    r.pop();
  },
  hear: (s, fx) => fx.play(s.n > TINS ? sounds.nope : sounds.vend, 1, 60),
};
