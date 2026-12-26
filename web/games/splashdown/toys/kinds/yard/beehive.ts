// A toy that belongs in gardens, farms and little towns: the beehive.
import { BOARD, both, CREAM, ease, hash, INK, picture, STEEL, WHITE, WOOD, YELLOW } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';

/** Seconds that they chase someone for. */
const SWARM = 7;

export const beehive: Kind = {
  name: 'beehive',
  where: [
    {
      n: 4,
      at: ['Harvest Farm', 'Giant Grove', 'Fern Gorge', 'Mirror Lake', 'The Maze', 'Maple Mill'],
      room: 0.5,
      tall: 1.4,
      ground: ['grass'],
      ways: 3,
    },
  ],
  holds: [[0, 0.62, 0, 0.72, 1.15, 0.72]],
  solid: [[0, 0, 0.3, 1.1]],
  rest: SWARM + 1,
  size: 1,
  shade: 0.8,
  gives: { odds: 0.35, of: ['paint', 'smock'] },
  /** They go for whoever is nearest, whoever it was that splatted them. */
  does(t, by, _, w) {
    t.n++;
    t.on = (w.nearest(t, 25) ?? by).id;
  },
  look(r, s) {
    const buzz = s.age < SWARM ? Math.sin(s.age * 70) * 0.012 : 0;
    for (const x of both) {
      for (const z of both) r.up(0.08, 0.26, 0.08, WOOD, x * 0.24, 0, z * 0.24);
    }
    r.push().move(buzz, 0, 0);
    const c = [CREAM, '#f5d98a', '#bfe0e6'][s.is % 3];
    r.up(0.68, 0.06, 0.68, BOARD, 0, 0.25, 0)
      .up(0.6, 0.27, 0.6, c, 0, 0.31, 0)
      .up(0.62, 0.03, 0.62, BOARD, 0, 0.57, 0)
      .up(0.6, 0.27, 0.6, WHITE, 0, 0.6, 0)
      .up(0.7, 0.05, 0.7, STEEL, 0, 0.9 + (s.age < SWARM ? Math.abs(Math.sin(s.age * 14)) * 0.05 : 0), 0);
    r.box(0.34, 0.05, 0.03, INK, 0, 0.36, 0.3)
      .box(0.4, 0.02, 0.14, BOARD, 0, 0.32, 0.36)
      .box(0.16, 0.03, 0.04, BOARD, 0, 0.74, 0.31);
    picture(r, ['.yky.'], { y: YELLOW, k: INK }, 0, 0.48, 0.31, 0.05);
    r.pop();
    // Jars of honey left on top.
    r.up(0.14, 0.14, 0.14, '#f0a020', 0.18, 0.95, 0.1).up(0.12, 0.04, 0.12, WHITE, 0.18, 1.09, 0.1);
    const p = s.age < SWARM ? s.who(s.on) : null;
    const go = p ? ease(s.age, 0.9, 0.1) * (1 - ease(s.age, 0.9, SWARM - 0.9)) : 0;
    const n = p ? 16 : 3;
    for (let i = 0; i < n; i++) {
      const a = s.now * (2.2 + hash(i) * 2.4) + i * 2.4;
      const q = (p ? 0.55 : 0.5) + hash(i, 2) * 0.35;
      const x = Math.cos(a) * q + (p ? p.x * go : 0);
      const z = Math.sin(a) * q + (p ? p.z * go : 0);
      const y = (p ? 0.8 + (p.y + 1.35 - 0.8) * go : 0.8) + Math.sin(a * 1.7 + i) * 0.35;
      r.push()
        .move(x, y, z)
        .ry(-a)
        .box(0.06, 0.06, 0.05, INK)
        .box(0.065, 0.065, 0.045, YELLOW, 0, 0, 0.04)
        .box(0.06, 0.06, 0.03, INK, 0, 0, -0.05)
        .box(0.16, 0.012, 0.05, WHITE, 0, 0.045 + Math.sin(s.now * 90 + i) * 0.02, 0.01)
        .pop();
    }
  },
  hear: (s, fx) => {
    fx.play(sounds.after([0, sounds.wood], [0.1, sounds.bees(SWARM)]), 0.9, 40, s.on);
    fx.burst(0, 1, 0, INK, 8, 0.8);
  },
};
