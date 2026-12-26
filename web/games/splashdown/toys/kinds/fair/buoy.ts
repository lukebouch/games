// A toy that belongs at a fair, by a road or out at sea: a bell buoy.
import { both, BRASS, drum, GOLD, GREEN, INK, IRON, RED, sway, TAU, WET, WHITE, word, YELLOW } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

/** The two colours that each may be painted. */
const FLOATS = [
  [RED, WHITE],
  [GREEN, WHITE],
  [YELLOW, INK],
] as const;

/** Out at sea, rocking, with a bell and a lamp on top. */
export const buoy: Kind = {
  name: 'buoy',
  where: [{ n: 9, by: 'sea', room: 1, tall: 3.4, ways: 3 }],
  holds: [[0, 1.4, 0, 1.5, 3.4, 1.5]],
  rest: 0.8,
  size: 1.6,
  shade: 0,
  seen: 170,
  gives: { odds: 0.35, of: ['fins', 'scuba', 'paint'] },
  look(r, s) {
    const [c, c2] = FLOATS[s.is % 3];
    const t = s.now + s.i * 1.7;
    const tip = sway(s.age, 0.7, 0.5) * 0.45;
    r.push()
      .move(0, Math.sin(t * 1.1) * 0.12, 0)
      .rx(Math.sin(t * 0.9) * 0.1 + tip)
      .rz(Math.cos(t * 0.75) * 0.1 + tip * 0.4);
    drum(r, 0.95, 0.42, c, -0.2);
    drum(r, 1.02, 0.12, INK, 0.05);
    drum(r, 0.75, 0.1, c2, 0.22);
    for (const x of both) {
      for (const z of both)
        r.push()
          .move(x * 0.42, 0.3, z * 0.42)
          .rz(x * 0.16)
          .rx(-z * 0.16)
          .up(0.08, 1.85, 0.08, c)
          .pop();
    }
    for (const [y, q] of [
      [0.95, 0.66],
      [1.65, 0.46],
    ]) {
      for (const x of both) r.box(0.05, 0.05, q, c2, (x * q) / 2, y, 0).box(q, 0.05, 0.05, c2, 0, y, (x * q) / 2);
    }
    r.push()
      .move(0, 1.62, 0)
      .rx(sway(s.age, 1.2, 0.5) * 0.7 + Math.sin(t * 0.9 - 0.6) * 0.2);
    drum(r, 0.13, 0.12, BRASS, -0.2);
    drum(r, 0.2, 0.2, GOLD, -0.4);
    drum(r, 0.25, 0.06, BRASS, -0.44);
    r.box(0.07, 0.12, 0.07, INK, 0, -0.48, 0).pop();
    r.up(0.5, 0.08, 0.5, INK, 0, 2.1, 0).up(0.2, 0.32, 0.2, IRON, 0, 2.18, 0).up(0.34, 0.06, 0.34, INK, 0, 2.5, 0);
    s.lit(s.age < 9 || Math.sin(t * 2.2) > 0.6);
    drum(r, 0.15, 0.24, s.n ? WET : c === YELLOW ? WHITE : c, 2.22);
    s.lit(false);
    r.box(0.46, 0.4, 0.04, c2, 0, 1.2, 0.42);
    word(r, '123456789'[s.i % 9], 0, 1.2, 0.45, 0.06, c2 === INK ? YELLOW : c);
    r.pop();
    // The ring of foam it sits in.
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12;
      const q = 1.12 + Math.sin(t * 1.3 + i) * 0.07;
      r.box(0.34, 0.03, 0.2, WHITE, Math.cos(a) * q, 0.02, Math.sin(a) * q);
    }
  },
  hear(s, fx) {
    fx.play(sounds.after([0, sounds.bell((s.i % 5) + 2)], [0, sounds.tin]), 1.1, 130);
    fx.wet(0, 0, 0, 0.6);
  },
};
