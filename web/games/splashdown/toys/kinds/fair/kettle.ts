// A toy that belongs at a fair, by a road or out at sea: a kettle on the boil.
import { both, DARK, drum, INK, IRON, sway, TAU, WHITE, WOOD } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

/** Seconds that it boils for. */
const BOILS = 4;

/** A kettle over the fires that are already burning about the island. */
export const kettle: Kind = {
  name: 'kettle',
  where: [{ n: 9, on: 'campfire', room: 0, tall: 0 }],
  holds: [[0, 1.05, 0, 0.6, 0.6, 0.6]],
  rest: BOILS + 0.5,
  size: 1.2,
  shade: 0,
  seen: 65,
  gives: { odds: 0.6, of: ['paint', 'grenades', 'smock'] },
  look(r, s) {
    const hot = s.age < BOILS;
    const k = hot ? Math.sin(s.age * 55) * 0.03 : 0;
    for (let i = 0; i < 3; i++)
      r.push()
        .ry((i * TAU) / 3)
        .move(0, 0, 0.85)
        .rx(-0.4)
        .up(0.07, 2.25, 0.07, DARK)
        .pop();
    r.box(0.2, 0.12, 0.2, WOOD, 0, 2, 0).box(0.02, 0.7, 0.02, IRON, 0, 1.65, 0);
    r.push()
      .move(0, 1.02, 0)
      .rz(k + sway(s.age, 1.4, 1) * 0.3)
      .rx(k);
    drum(r, 0.24, 0.3, '#3f6fae', -0.18);
    drum(r, 0.18, 0.09, '#3f6fae', 0.12);
    r.push().move(0, hot ? Math.abs(Math.sin(s.age * 22)) * 0.07 : 0, 0);
    drum(r, 0.13, 0.04, '#5a8fd0', 0.2);
    r.box(0.06, 0.07, 0.06, INK, 0, 0.27, 0).pop();
    r.push().move(0.24, 0, 0).rz(-0.7).box(0.09, 0.3, 0.09, '#3f6fae', 0, 0.06, 0).pop();
    for (const x of both)
      r.push()
        .move(x * 0.17, 0.26, 0)
        .rz(-x * 0.35)
        .box(0.03, 0.26, 0.03, IRON)
        .pop();
    r.box(0.3, 0.04, 0.05, IRON, 0, 0.39, 0);
    for (let i = 0; i < 5; i++)
      r.box(0.03, 0.03, 0.02, WHITE, Math.sin(i * 2) * 0.16, -0.05 + Math.cos(i * 3) * 0.07, 0.235);
    r.pop();
    if (hot) {
      for (let i = 0; i < 12; i++) {
        const f = (i / 12 + s.age * 0.9) % 1;
        const q = 0.08 + f * 0.3;
        r.box(
          q * (1 - f * 0.5),
          q * (1 - f * 0.5),
          q * (1 - f * 0.5),
          WHITE,
          0.38 + f * 0.7,
          1.2 + f * 1.5,
          Math.sin(i * 5) * 0.15 * f,
        );
      }
    }
  },
  hear: (_, fx) => fx.play(sounds.after([0, sounds.tin], [0.1, sounds.steam]), 1, 75),
};
