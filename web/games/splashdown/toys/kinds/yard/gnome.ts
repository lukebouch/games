// A toy that belongs in gardens, farms and little towns: a garden gnome.
import {
  BLUE,
  BOARD,
  both,
  DARK,
  during,
  GOLD,
  GREEN,
  INK,
  ORANGE,
  PINK,
  PURPLE,
  RED,
  SKIN,
  STEEL,
  TAU,
  TEAL,
  WET,
  WHITE,
  WOOD,
  YELLOW,
} from '../../craft.ts';
import { elsewhere } from '../../place.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

/** What each may wear. */
const HATS = [RED, BLUE, PURPLE, TEAL, ORANGE, PINK];
const COATS = [BLUE, GREEN, YELLOW, RED, PURPLE, TEAL];

/** Splats a gnome puts up with before it hands something over and gives up gnoming. */
const PATIENCE = 3;

export const gnome: Kind = {
  name: 'gnome',
  where: [
    {
      n: 9,
      at: [
        'Harvest Farm',
        'Granite Valley',
        'Giant Grove',
        'Mirror Lake',
        'The Maze',
        'Maple Mill',
        'Fern Gorge',
        'Thunder Peaks',
        'Stilt Town',
        'Lighthouse Point',
      ],
      room: 0.35,
      tall: 0.9,
      ground: ['grass', 'sand', 'snow'],
      ways: 24,
    },
  ],
  holds: [[0, 0.42, 0, 0.5, 0.95, 0.46]],
  rest: 0.4,
  size: 0.6,
  shade: 0.55,
  clean: true,
  gives: { odds: 1, from: PATIENCE, of: ['grenades', 'paint', 'boots', 'smock'] },
  /** Off they go while nobody has their eye on them, and more so once they have been splatted. */
  turn(t, w) {
    if (t.n >= PATIENCE || !w.host.ticks || w.host.rnd() > (t.mind[0] ? 0.05 : 0.004)) return;
    const seen = (x: number, z: number, y: number) =>
      w.host.players.some(p => {
        const b = p.body;
        const dx = x - b.x;
        const dz = z - b.z;
        const d = Math.hypot(dx, dz);
        return (
          p.alive &&
          d < 60 &&
          Math.abs(y - b.y) < 40 &&
          (d < 5 || -dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw) > d * 0.55)
        );
      });
    if (seen(t.x, t.z, t.y)) return;
    const to = elsewhere(
      w.host.world,
      t,
      t.k.where[0],
      w.host.rnd,
      (x, y, z) => !seen(x, z, y) && w.toys.every(o => o === t || Math.hypot(o.x - x, o.z - z) > 2.5),
    );
    if (!to) return;
    // It turns up facing whoever is nearest, as if it had been there all along.
    const p = w.nearest(to, 80);
    t.mind[0] = 0;
    w.go(t, to, p ? Math.atan2(p.body.x - to.x, p.body.z - to.z) : w.host.rnd() * TAU);
  },
  does(t) {
    t.n++;
    t.mind[0] = 1;
  },
  look(r, s) {
    const hat = HATS[s.is % 6];
    const coat = COATS[(s.is >> 1) % 6];
    const job = s.is >> 2;
    const tired = s.n >= PATIENCE;
    const shake = during(s.age, 0, 1) ? Math.sin(s.age * 42) * 0.09 * (1 - s.age) : 0;
    r.push()
      .ry(shake * 2)
      .rz(shake)
      .scale(0.92);
    // Boots, a round coat with a belt, arms, a nose, and a beard down to the buckle.
    for (const x of both) r.up(0.15, 0.1, 0.24, DARK, x * 0.09, 0, 0.02);
    r.up(0.4, 0.3, 0.32, coat, 0, 0.09, 0)
      .up(0.34, 0.08, 0.28, coat, 0, 0.38, 0)
      .up(0.42, 0.055, 0.34, INK, 0, 0.17, 0)
      .box(0.09, 0.08, 0.02, GOLD, 0, 0.2, 0.175);
    r.up(0.27, 0.2, 0.26, SKIN, 0, 0.44, 0).box(0.08, 0.075, 0.08, '#e88a6c', 0, 0.53, 0.15);
    r.box(0.28, 0.13, 0.08, WHITE, 0, 0.46, 0.13)
      .box(0.21, 0.12, 0.07, WHITE, 0, 0.36, 0.17)
      .box(0.11, 0.1, 0.05, WHITE, 0, 0.27, 0.18)
      .box(0.12, 0.03, 0.02, WHITE, 0, 0.6, 0.135);
    for (const x of both) r.box(0.045, 0.1, 0.2, WHITE, x * 0.14, 0.51, 0.03);
    // Eyes that shut when it laughs.
    const laugh = during(s.age, 0, 0.9);
    for (const x of both) r.box(0.045, laugh ? 0.015 : 0.05, 0.02, INK, x * 0.065, 0.57, 0.135);
    const w = tired ? 0 : Math.sin(s.age * 26) * (during(s.age, 0, 0.8) ? 0.2 : 0);
    r.push()
      .move(0, 0.63, 0)
      .rz(0.05 + w)
      .rx(-0.08);
    r.up(0.36, 0.06, 0.34, hat)
      .up(0.27, 0.12, 0.26, hat, 0, 0.05, 0)
      .up(0.19, 0.12, 0.18, hat, 0, 0.16, 0.0)
      .up(0.12, 0.1, 0.11, hat, 0.012, 0.27, -0.01)
      .up(0.06, 0.08, 0.06, hat, 0.03, 0.36, -0.02)
      .pop();
    if (tired) {
      // A white flag, and it means it.
      r.push()
        .move(0.24, 0.3, 0.06)
        .rz(-0.25 + Math.sin(s.now * 3) * 0.12)
        .box(0.05, 0.05, 0.1, SKIN)
        .up(0.02, 0.62, 0.02, WOOD, 0, -0.05, 0.03)
        .box(0.26, 0.18, 0.015, WHITE, 0.14, 0.46, 0.03)
        .pop()
        .up(0.1, 0.22, 0.12, coat, -0.24, 0.13, 0.02);
    } else if (job % 4 === 0) {
      for (const x of both)
        r.push()
          .move(x * 0.23, 0.34, 0.03)
          .rx(-0.9)
          .box(0.09, 0.09, 0.24, coat, 0, 0, 0.06)
          .pop();
      r.push()
        .move(0, 0.3, 0.3)
        .rx(-0.5)
        .box(0.03, 0.9, 0.03, BOARD, 0.26, 0, 0)
        .box(0.14, 0.2, 0.03, STEEL, 0.26, -0.45, 0)
        .pop();
    } else if (job % 4 === 1) {
      for (const x of both) r.box(0.09, 0.09, 0.24, coat, x * 0.21, 0.3, 0.1);
      r.push().move(0, 0.26, 0.27).rx(0.4).up(0.13, 0.2, 0.13, STEEL).box(0.03, 0.03, 0.16, STEEL, 0, 0.12, 0.13).pop();
    } else if (job % 4 === 2) {
      for (const x of both)
        r.push()
          .move(x * 0.24, 0.3, 0)
          .rz(x * 0.5)
          .box(0.09, 0.24, 0.1, coat)
          .pop();
      r.push()
        .move(0.3, 0.2, 0.14)
        .rx(0.9)
        .box(0.02, 0.8, 0.02, BOARD, 0, 0.35, 0)
        .pop()
        .box(0.012, 0.34, 0.012, WHITE, 0.3, 0.42, 0.72)
        .box(0.07, 0.16, 0.05, ORANGE, 0.3, 0.2, 0.72);
    } else {
      for (const x of both)
        r.push()
          .move(x * 0.24, 0.32, 0.02)
          .rz(x * 2.5)
          .box(0.09, 0.24, 0.1, coat, 0, 0.08, 0)
          .pop();
    }
    r.pop();
  },
  hear(s, fx) {
    fx.play(s.n >= PATIENCE ? sounds.grumble : sounds.giggle, 1, 46);
    fx.burst(0, 0.6, 0, WET, 5, 0.5);
  },
};
