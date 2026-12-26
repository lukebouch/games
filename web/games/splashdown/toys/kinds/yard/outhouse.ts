// A toy that belongs in gardens, farms and little towns: the outhouse.
import { both, BRASS, DARK, during, ease, INK, IRON, picture, WHITE, word } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

export const outhouse: Kind = {
  name: 'outhouse',
  where: [
    {
      n: 4,
      at: ['Harvest Farm', 'Dry Gulch', 'Red Canyon', 'Granite Valley', 'Giant Grove', 'Thunder Peaks', 'Mirror Lake'],
      room: 0.8,
      tall: 2.7,
      ways: 3,
    },
    { n: 1, by: 'woods', room: 0.8, tall: 2.7, ways: 3 },
  ],
  holds: [[0, 1.1, 0, 1.25, 2.2, 1.25]],
  solid: [
    [-0.25, -0.25, 0.42, 2.3],
    [0.25, -0.25, 0.42, 2.3],
    [-0.25, 0.25, 0.42, 2.3],
    [0.25, 0.25, 0.42, 2.3],
  ],
  rest: 1.2,
  shade: 2,
  gives: { odds: 0.7, from: 4, of: ['paint', 'grenades', 'smock', 'boots'] },
  look(r, s) {
    // Taken, taken, taken: whoever is in there throws the door open on the fourth, and it was a raccoon.
    const out = s.n > 0 && s.n % 4 === 0;
    const rock = during(s.age, 0, 1.1) ? Math.sin(s.age * 34) * 0.03 * (1.1 - s.age) : 0;
    const wide = out ? (ease(s.age, 0.16) - ease(s.age, 0.5, 4)) * 2 : 0;
    const w1 = '#a5764b';
    const w2 = '#8e6240';
    r.push().rz(rock);
    for (const x of both) {
      for (let i = 0; i < 4; i++) r.up(0.07, 2.1, 0.29, i & 1 ? w1 : w2, x * 0.55, 0, (i - 1.5) * 0.29);
      r.up(0.18, 2.1, 0.08, w1, x * 0.47, 0, 0.55);
      r.box(0.02, 0.36, 0.05, '#3a2a1e', x * 0.59, 1.75, 0);
    }
    for (let i = 0; i < 4; i++) r.up(0.28, 2.1, 0.07, i & 1 ? w2 : w1, (i - 1.5) * 0.29, 0, -0.55);
    r.up(1.16, 0.1, 1.16, DARK)
      .box(0.8, 0.2, 0.08, w1, 0, 2.03, 0.55)
      .up(0.9, 0.42, 0.5, w2, 0, 0.1, -0.28)
      .up(0.32, 0.03, 0.3, INK, 0, 0.52, -0.26);
    r.push().move(0, 2.24, 0).rx(0.14);
    r.box(1.5, 0.08, 1.6, '#7a4a34').box(1.52, 0.05, 0.12, '#c8623c', 0, 0, 0.78).pop();
    r.up(0.1, 0.6, 0.1, IRON, 0.36, 2.15, -0.4).up(0.18, 0.05, 0.18, IRON, 0.36, 2.75, -0.4);
    // The door, a moon cut in it and a sign.
    r.push().move(-0.38, 1, 0.6).ry(-wide);
    r.up(0.76, 1.84, 0.06, '#c08a56', 0.38, -0.9, 0);
    for (const y of [-0.62, 0.62]) r.box(0.7, 0.1, 0.03, w2, 0.38, y, 0.04);
    picture(r, ['.kk.', 'kk..', 'k...', 'kk..', '.kk.'], { k: '#2a2018' }, 0.38, 0.38, 0.035, 0.055);
    r.box(0.05, 0.12, 0.05, BRASS, 0.68, 0, 0.05);
    const free = !s.n && s.is % 3 === 0;
    r.box(0.46, 0.14, 0.03, WHITE, 0.38, 0.05, 0.045);
    word(r, free ? 'FREE' : 'TAKEN', 0.38, 0.05, 0.06, 0.02, free ? '#2f8f3a' : '#c42f24');
    r.pop();
    if (wide > 0.1) {
      // Paper at the ready.
      const y = 0.55 + Math.abs(Math.sin(s.age * 9)) * 0.06;
      r.box(0.34, 0.4, 0.26, '#8b8f9a', 0, y + 0.18, -0.12)
        .box(0.22, 0.26, 0.04, '#c8ccd4', 0, y + 0.16, 0.02)
        .box(0.36, 0.28, 0.3, '#8b8f9a', 0, y + 0.52, -0.04)
        .box(0.3, 0.09, 0.03, INK, 0, y + 0.56, 0.115)
        .box(0.14, 0.1, 0.1, '#e8ebf0', 0, y + 0.47, 0.15)
        .box(0.05, 0.04, 0.03, INK, 0, y + 0.5, 0.21);
      for (const x of both)
        r.box(0.05, 0.05, 0.02, WHITE, x * 0.08, y + 0.56, 0.13)
          .box(0.1, 0.1, 0.05, '#6b6f7a', x * 0.13, y + 0.7, -0.04)
          .push()
          .move(x * 0.2, y + 0.24, 0.06)
          .rx(-1.1 + Math.sin(s.age * 18) * 0.4)
          .box(0.09, 0.26, 0.09, '#6b6f7a', 0, -0.1, 0)
          .pop();
      r.box(0.16, 0.14, 0.14, WHITE, 0.24, y + 0.1, 0.24).box(0.12, 0.3, 0.01, WHITE, 0.24, y - 0.1, 0.31);
    }
    r.pop();
  },
  hear(s, fx) {
    const out = s.n % 4 === 0;
    fx.play(
      out
        ? sounds.after(
            [0, sounds.creak],
            [0.15, sounds.wood],
            [0.25, sounds.gibber],
            [1.2, sounds.yelp],
            [4.4, sounds.wood],
          )
        : sounds.after([0, sounds.wood], [0.14, sounds.wood], [0.4, sounds.oi]),
      1.1,
      60,
    );
    if (out) {
      for (let i = 0; i < 2; i++) fx.burst(0, 1.2, 0.6, WHITE, 10, 1.2);
    }
  },
};
