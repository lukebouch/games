// A toy that rings, chimes or plays: the jukebox.
import { both, BRASS, disc, GOLD, hash, INK, IRON, PARTY, RED, WHITE } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';
import { crotchet } from './notes.ts';

/** Seconds that a record goes on for. */
const PLAYS = 9.4;

export const jukebox: Kind = {
  name: 'jukebox',
  where: [
    {
      n: 2,
      at: ['Dry Gulch', 'Boardwalk Park', 'Geyser Basin', 'Maple Mill', 'Stilt Town', 'Granite Valley'],
      room: 0.55,
      tall: 1.8,
      by: 'wall',
      ways: 4,
    },
    { n: 1, at: ['Boardwalk Park'], room: 0.7, tall: 1.8, ways: 4 },
  ],
  holds: [[0, 0.8, 0, 1, 1.65, 0.7]],
  solid: [[0, 0, 0.5, 1.7]],
  rest: PLAYS + 0.3,
  shade: 1.4,
  look(r, s) {
    const on = s.age < PLAYS;
    const beat = on ? Math.abs(Math.sin(s.age * 8.3)) * 0.035 : 0;
    const shift = Math.floor(on ? s.age * 5 : s.now * 0.6);
    r.push()
      .move(0, beat, 0)
      .rz(on ? Math.sin(s.age * 8.3) * 0.025 : 0);
    r.up(0.94, 1.12, 0.56, '#9c4a2c', 0, 0.06, 0)
      .up(1.02, 0.12, 0.64, INK, 0, 0, 0)
      .up(0.8, 0.26, 0.54, '#9c4a2c', 0, 1.18, 0)
      .up(0.56, 0.16, 0.52, '#9c4a2c', 0, 1.42, 0);
    // Tubes of light bent round it, running while it plays.
    s.lit(true);
    const tube = (i: number) => PARTY[(i + 800 - shift) % 6];
    for (const x of both) {
      for (let i = 0; i < 4; i++) r.box(0.09, 0.27, 0.08, tube(i), x * 0.42, 0.26 + i * 0.28, 0.29);
      r.push()
        .move(x * 0.33, 1.33, 0.29)
        .rz(x * 0.7)
        .box(0.09, 0.3, 0.08, tube(4))
        .pop();
    }
    r.box(0.52, 0.09, 0.08, tube(5), 0, 1.47, 0.29);
    // The window, a record going round behind it, and rows of buttons.
    r.box(0.62, 0.4, 0.04, on ? '#ffe9a8' : '#e8c777', 0, 1.02, 0.275);
    s.lit(false);
    r.push()
      .move(0, 1, 0.31)
      .rz(on ? -s.age * 5 : 0.3);
    disc(r, 0.17, 0.02, INK);
    r.box(0.1, 0.1, 0.03, PARTY[s.n % 8])
      .box(0.02, 0.26, 0.025, IRON)
      .pop();
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 2; j++)
        r.box(0.08, 0.05, 0.04, (i + j) & 1 ? WHITE : RED, (i - 2) * 0.12, 0.72 - j * 0.08, 0.3);
    }
    r.box(0.56, 0.36, 0.04, '#6b2f1c', 0, 0.36, 0.285);
    for (let i = 0; i < 5; i++) r.box(0.05, 0.36, 0.05, BRASS, (i - 2) * 0.12, 0.36, 0.29);
    disc(r, 0.09, 0.06, GOLD, 0, 1.52, 0.28);
    r.pop();
    if (on) {
      for (let i = 0; i < 4; i++)
        crotchet(
          r,
          (s.age + i * 0.42) % 1.7,
          (hash(i, Math.floor((s.age + i * 0.42) / 1.7)) - 0.5) * 1.1,
          1.6,
          0.2,
          PARTY[(i + s.n) % 8],
        );
    }
  },
  hear: (s, fx) => fx.play(sounds.record(s.n + s.is), 0.95, 80),
};
