// A toy that rings, chimes or plays: a bell.
import {
  BLUE,
  both,
  BRASS,
  BRONZE,
  DARK,
  drum,
  GOLD,
  GREEN,
  INK,
  IRON,
  ORANGE,
  RED,
  STONE,
  sway,
  TEAL,
  WHITE,
  WOOD,
} from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

const bellColours = [RED, BLUE, GREEN, TEAL, ORANGE];

export const bell: Kind = {
  name: 'bell',
  where: [
    {
      n: [4, 5],
      at: [
        'Lighthouse Point',
        'Sea Fort',
        'Granite Valley',
        'Harvest Farm',
        'Stilt Town',
        'Maple Mill',
        'Smugglers’ Cove',
      ],
      room: 0.9,
      tall: 2.8,
      ways: 5,
    },
  ],
  holds: [[0, 1.5, 0, 0.86, 0.95, 0.86]],
  solid: [
    [-0.68, 0, 0.13, 2.5],
    [0.68, 0, 0.13, 2.5],
  ],
  rest: 0.5,
  shade: 1.7,
  look(r, s) {
    for (const x of both)
      r.up(0.18, 2.24, 0.18, WOOD, x * 0.68, 0, 0)
        .up(0.34, 0.16, 0.42, STONE, x * 0.68, 0, 0)
        .push()
        .move(x * 0.52, 2.02, 0)
        .rz(x * 0.8)
        .box(0.1, 0.44, 0.1, DARK)
        .pop();
    r.up(1.72, 0.16, 0.2, DARK, 0, 2.2, 0);
    // A little roof over it, in the colour of its note.
    const c = bellColours[s.is % 5];
    for (const z of both)
      r.push()
        .move(0, 2.52, z * 0.2)
        .rx(z * 0.62)
        .box(1.9, 0.07, 0.56, c)
        .box(1.94, 0.05, 0.08, WHITE, 0, -0.03, z * 0.27)
        .pop();
    r.up(1.94, 0.08, 0.1, WHITE, 0, 2.63, 0);
    r.push()
      .move(0, 2.16, 0)
      .rx(sway(s.age, 0.85, 0.55) * 0.75);
    r.up(0.12, 0.16, 0.12, IRON, 0, -0.14, 0);
    drum(r, 0.17, 0.1, BRASS, -0.24);
    drum(r, 0.26, 0.2, GOLD, -0.44);
    drum(r, 0.31, 0.3, BRASS, -0.74);
    drum(r, 0.36, 0.06, GOLD, -0.62);
    drum(r, 0.42, 0.1, BRONZE, -0.84);
    r.push()
      .move(0, -0.4, 0)
      .rx(sway(s.age - 0.12, 0.85, 0.5) * -0.5)
      .up(0.05, 0.42, 0.05, IRON, 0, -0.5, 0)
      .box(0.14, 0.14, 0.14, INK, 0, -0.52, 0)
      .pop();
    r.up(0.04, 0.5, 0.04, '#d9c08a', 0, -1.44, 0.02).box(0.08, 0.1, 0.08, RED, 0, -1.44, 0.02).pop();
  },
  hear: (s, fx) => fx.play(sounds.bell((s.is % 5) - 1), 1.5, 170),
};
