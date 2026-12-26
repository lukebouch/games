// A toy that belongs in gardens, farms and little towns: the scarecrow.
import { both, CREAM, DARK, drum, during, INK, ORANGE, RED, sway, TAU, TEAL, WET, WOOD, YELLOW } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

export const scarecrow: Kind = {
  name: 'scarecrow',
  where: [
    {
      n: 3,
      at: ['Harvest Farm', 'Maple Mill', 'Granite Valley', 'The Maze'],
      room: 0.6,
      tall: 2.4,
      ground: ['grass'],
      ways: 3,
    },
  ],
  holds: [
    [0, 1.45, 0, 1.6, 0.36, 0.4],
    [0, 1.95, 0, 0.55, 0.7, 0.55],
    [0, 0.95, 0, 0.6, 0.8, 0.4],
  ],
  rest: 0.7,
  shade: 0.8,
  clean: true,
  gives: { odds: 0.5, from: 1, of: ['paint', 'grenades', 'boots'] },
  look(r, s) {
    const shirt = [RED, '#4a78b8', '#c8823a'][s.is % 3];
    const spin =
      s.n % 3 === 2 || (s.n % 3 === 0 && s.n)
        ? (1 - Math.exp(-Math.min(s.age, 9) * 1.4)) * TAU * 3
        : sway(s.age, 1.6, 1.6) * 0.7;
    r.up(0.09, 2.2, 0.09, WOOD)
      .push()
      .ry(spin)
      .rz(sway(s.age, 2, 1.8) * 0.16);
    r.box(1.7, 0.08, 0.08, WOOD, 0, 1.5, 0)
      .up(0.5, 0.62, 0.26, shirt, 0, 1.02, 0)
      .up(0.46, 0.5, 0.24, '#3f5f8f', 0, 0.56, 0)
      .box(0.18, 0.18, 0.02, YELLOW, 0.1, 0.76, 0.13)
      .box(0.16, 0.16, 0.02, '#8fb8e0', -0.12, 1.2, 0.14)
      .box(0.52, 0.06, 0.28, DARK, 0, 1.03, 0);
    for (const x of both) {
      r.box(0.52, 0.2, 0.22, shirt, x * 0.46, 1.5, 0).box(0.05, 0.22, 0.24, CREAM, x * 0.7, 1.5, 0);
      for (let i = 0; i < 3; i++)
        r.push()
          .move(x * 0.78, 1.5, 0)
          .rz(x * (i - 1) * 0.4)
          .rx((i - 1) * 0.3)
          .box(0.18, 0.04, 0.04, '#e8c45a', x * 0.05, 0, 0)
          .pop();
      for (let i = 0; i < 2; i++)
        r.push()
          .move(x * (0.09 + i * 0.08), 0.56, 0)
          .rz(x * (0.1 + i * 0.2))
          .box(0.04, 0.2, 0.05, '#e8c45a', 0, -0.06, 0)
          .pop();
    }
    r.box(0.34, 0.1, 0.3, RED, 0, 1.68, 0).push().move(0.1, 1.6, 0.16).rz(0.4).box(0.1, 0.2, 0.03, RED).pop();
    // A sack for a head, a carrot for a nose and a stitched grin.
    const h = 1.9;
    r.box(0.4, 0.4, 0.36, '#e2c48c', 0, h, 0)
      .box(0.32, 0.46, 0.3, '#e2c48c', 0, h, 0)
      .box(0.06, 0.06, 0.24, ORANGE, 0, h, 0.26)
      .box(0.24, 0.025, 0.02, INK, 0, h - 0.1, 0.19);
    for (let i = 0; i < 4; i++) r.box(0.02, 0.07, 0.02, INK, (i - 1.5) * 0.07, h - 0.1, 0.19);
    for (const x of both)
      r.push()
        .move(x * 0.1, h + 0.07, 0.19)
        .rz(0.785)
        .box(0.09, 0.025, 0.02, INK)
        .box(0.025, 0.09, 0.02, INK)
        .pop();
    // Off flies the hat, and back down onto its head.
    const long = 1.7;
    const up = during(s.age, 0, long) ? 4 * (s.age / long) * (1 - s.age / long) : 0;
    r.push()
      .move(up * 0.25, h + 0.21 + up * 2.6, 0)
      .rz(up * 0.6)
      .ry(up ? s.age * 13 : 0);
    drum(r, 0.42, 0.05, '#c89a4a');
    drum(r, 0.22, 0.2, '#d8ab58', 0.04);
    drum(r, 0.23, 0.06, RED, 0.06);
    r.push().move(0.2, 0.16, 0).rz(-0.5).up(0.03, 0.24, 0.07, TEAL).pop().pop().pop();
  },
  hear(s, fx) {
    fx.play(sounds.after([0, sounds.rustle], [0.05, sounds.boing]), 1, 60);
    fx.burst(0, 1.7, 0, '#e8c45a', 12, 1.3);
    fx.burst(0, 1.4, 0, WET, 5, 0.8);
  },
};
