// A toy that rings, chimes or plays: the weathercock.
import { BLUE, BRASS, clamp, drum, GOLD, GREEN, hash, INK, IRON, RED, STONE, TAU, TEAL, word } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

/** The compass, as twenty-four points of a weathercock's plate. */
const POINTS = 24;

export const weathercock: Kind = {
  name: 'weathercock',
  where: [
    {
      n: 4,
      at: ['Harvest Farm', 'Lighthouse Point', 'Granite Valley', 'Maple Mill', 'Red Canyon', 'Stilt Town', 'Dry Gulch'],
      room: 0.6,
      tall: 3.4,
    },
  ],
  holds: [[0, 2.95, 0, 1.4, 1.1, 1.4]],
  solid: [[0, 0, 0.16, 2.5]],
  rest: 1.5,
  size: 1,
  shade: 0.7,
  seen: 85,
  gives: { odds: 0.2, of: ['paint', 'grenades'] },
  /** Once it has stopped it points at whoever is nearest, other than the one who set it going. */
  does(t, by, _, w) {
    const p = w.nearest(t, 400, by);
    const a = p ? Math.atan2(p.body.x - t.x, p.body.z - t.z) : w.host.rnd() * TAU;
    t.n++;
    t.on = Math.round(((a - t.yaw) / TAU) * POINTS + POINTS * 4) % POINTS;
  },
  look(r, s) {
    r.up(0.42, 0.2, 0.42, STONE).up(0.1, 2.5, 0.1, IRON, 0, 0.1, 0);
    drum(r, 0.12, 0.1, BRASS, 1.3);
    r.up(0.9, 0.035, 0.035, IRON, 0, 2.2, 0).up(0.035, 0.035, 0.9, IRON, 0, 2.2, 0);
    for (const [ch, a] of [
      ['N', Math.PI],
      ['E', Math.PI / 2],
      ['S', 0],
      ['W', -Math.PI / 2],
    ] as const) {
      r.push().ry(a).move(0, 2.24, 0.5);
      word(r, ch, 0, 0, 0, 0.035, BRASS);
      r.pop();
    }
    const left = clamp(1 - s.age / 5.5);
    const wind = Math.sin(s.now * 0.7 + s.i) * 0.05 + Math.sin(s.now * 1.9) * 0.02;
    r.push()
      .move(0, 2.62, 0)
      .ry((s.n ? s.on / POINTS : hash(s.i)) * TAU + left ** 2.4 * 40 + wind);
    // An arrow along z, and the bird over it.
    r.box(0.05, 0.05, 1.15, BRASS, 0, 0, 0)
      .push()
      .move(0, 0, 0.6)
      .rx(Math.PI / 4)
      .box(0.05, 0.2, 0.2, GOLD)
      .pop()
      .box(0.04, 0.3, 0.2, GOLD, 0, 0.02, -0.5);
    r.up(0.07, 0.26, 0.42, RED, 0, 0.12, 0.02)
      .up(0.07, 0.3, 0.16, RED, 0, 0.32, 0.18)
      .box(0.05, 0.07, 0.12, GOLD, 0, 0.56, 0.3)
      .box(0.06, 0.1, 0.18, '#ff7a5c', 0, 0.67, 0.18)
      .box(0.06, 0.12, 0.05, '#ff7a5c', 0, 0.45, 0.27)
      .box(0.075, 0.04, 0.04, INK, 0, 0.57, 0.2);
    for (let i = 0; i < 4; i++)
      r.push()
        .move(0, 0.3, -0.18)
        .rx(0.5 + i * 0.34)
        .box(0.055, 0.42, 0.09, [TEAL, BLUE, TEAL, GREEN][i], 0, 0.2, 0)
        .pop();
    r.box(0.09, 0.14, 0.22, '#c43a2c', 0, 0.27, 0);
    r.pop();
  },
  hear: (_, fx) => fx.play(sounds.squeal(11), 1.1, 70),
};
