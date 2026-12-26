// A toy that belongs in gardens, farms and little towns: a flamingo on the lawn.
import { both, ease, INK, PINK, STEEL, sway, WHITE } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

export const flamingo: Kind = {
  name: 'flamingos',
  where: [
    {
      n: 3,
      at: ['Stilt Town', 'Boardwalk Park', 'Lighthouse Point', 'Smugglers’ Cove', 'Granite Valley', 'Sea Fort'],
      room: 1.1,
      tall: 1.3,
      ground: ['grass', 'sand'],
    },
  ],
  holds: [
    [-0.75, 0.75, 0.2, 0.4, 0.9, 0.7],
    [0, 0.75, -0.25, 0.4, 0.9, 0.7],
    [0.75, 0.75, 0.25, 0.4, 0.9, 0.7],
  ],
  rest: 0.2,
  size: 1.3,
  shade: 0,
  clean: true,
  gives: { odds: 0.3, from: 3, of: ['paint', 'boots'] },
  look(r, s) {
    for (let i = 0; i < 3; i++) {
      // Each one ducks its head in the ground when splatted, then all the rest have to look.
      const age = s.since(i);
      const down = ease(age, 0.12) - ease(age, 0.4, 1.8);
      const glance = Math.min(s.since((i + 1) % 3), s.since((i + 2) % 3));
      const wob = sway(age, 3, 1.6) * 0.3 + sway(glance, 2, 2) * 0.1;
      r.push()
        .move((i - 1) * 0.75, 0, [0.2, -0.25, 0.25][i])
        .ry([0.5, -0.2, -0.7][i] + sway(glance, 0.4, 0.5) * 0.8)
        .rz(wob);
      r.up(0.025, 0.55, 0.025, STEEL, 0.05, 0, 0)
        .push()
        .move(-0.04, 0.42, 0)
        .rx(0.7)
        .box(0.025, 0.3, 0.025, STEEL, 0, 0, 0.1)
        .pop();
      r.box(0.22, 0.24, 0.46, PINK, 0, 0.66, 0)
        .box(0.16, 0.18, 0.2, '#ff86b8', 0, 0.7, -0.28)
        .box(0.05, 0.16, 0.34, '#e8407f', 0.12, 0.68, -0.04)
        .box(0.05, 0.16, 0.34, '#e8407f', -0.12, 0.68, -0.04);
      r.push()
        .move(0, 0.72, 0.2)
        .rx(down * 1.9)
        .box(0.08, 0.3, 0.09, PINK, 0, 0.13, 0.05)
        .box(0.08, 0.26, 0.09, PINK, 0, 0.36, 0.02)
        .box(0.13, 0.14, 0.16, PINK, 0, 0.53, 0.06)
        .box(0.06, 0.06, 0.12, WHITE, 0, 0.52, 0.19)
        .box(0.06, 0.09, 0.05, INK, 0, 0.48, 0.25);
      for (const x of both) r.box(0.02, 0.04, 0.04, INK, x * 0.066, 0.56, 0.08);
      r.pop().pop();
    }
  },
  hear(s, fx) {
    fx.play(sounds.squawk, 0.9, 50);
    fx.burst((s.on - 1) * 0.75, 0.8, 0, PINK, 9, 0.8);
  },
};
