// A toy that belongs in gardens, farms and little towns: the sunflower.
import { both, disc, ease, GREEN, LEAF, PARTY, sway, TAU, WHITE, YELLOW } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

export const sunflower: Kind = {
  name: 'sunflowers',
  where: [
    {
      n: 3,
      at: ['Harvest Farm', 'Maple Mill', 'Granite Valley', 'Mirror Lake'],
      room: 1,
      tall: 2.6,
      ground: ['grass'],
    },
  ],
  holds: [
    [-0.6, 1.75, 0.05, 0.75, 0.75, 0.4],
    [0.05, 2.15, -0.15, 0.75, 0.75, 0.4],
    [0.65, 1.5, 0.15, 0.75, 0.75, 0.4],
  ],
  rest: 0.25,
  size: 1.2,
  shade: 0,
  clean: true,
  gives: { odds: 0.35, from: 3, of: ['paint', 'grenades'] },
  look(r, s) {
    const wink = PARTY;
    for (let i = 0; i < 3; i++) {
      const age = s.since(i);
      const hit = age < 9;
      const h = [1.75, 2.15, 1.5][i];
      const c = age < 9 ? wink[(s.n + i) % 8] : YELLOW;
      const shut = ease(age, 0.15) - ease(age, 0.5, 0.9);
      const nod = Math.sin(s.now * 0.9 + i * 2) * 0.05;
      r.push()
        .move([-0.6, 0.05, 0.65][i], 0, [0.05, -0.15, 0.15][i])
        .rz(nod + sway(age, 2, 1.5) * 0.3);
      r.up(0.08, h - 0.1, 0.08, LEAF);
      for (const x of both)
        r.push()
          .move(0, h * (0.35 + 0.12 * x), 0)
          .rz(x * 0.7)
          .box(0.42, 0.04, 0.2, GREEN, x * 0.2, 0, 0)
          .pop();
      r.move(0, h, 0.08)
        .rx(-0.15 + shut * 0.5)
        .rz(age < 1.2 ? ease(age, 1.2) * TAU : 0);
      for (let j = 0; j < 8; j++)
        r.push()
          .rz((j * TAU) / 8)
          .move(0, 0.26 * (1 - shut * 0.6), 0)
          .rx(-shut * 1.2)
          .box(0.17, 0.24, 0.05, j & 1 ? c : hit && age < 9 ? c : '#ffb81f')
          .pop();
      disc(r, 0.2, 0.1, '#6b4426', 0, 0, 0.02);
      for (const x of both) r.box(0.045, 0.07, 0.02, WHITE, x * 0.07, 0.03, 0.08);
      r.box(0.12, 0.025, 0.02, WHITE, 0, -0.06, 0.08).pop();
    }
  },
  hear(s, fx) {
    fx.play(sounds.after([0, sounds.poof], [0.06, sounds.ding(s.on + 5)]), 0.7, 40);
    fx.burst([-0.6, 0.05, 0.65][s.on] ?? 0, [1.75, 2.15, 1.5][s.on] ?? 1.6, 0.2, YELLOW, 8, 0.8);
  },
};
