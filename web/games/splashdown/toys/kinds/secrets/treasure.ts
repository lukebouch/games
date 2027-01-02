// A secret, noticed first and worked out second: what the message in a bottle leads to.
import { BOARD, both, BRASS, DARK, ease, GOLD, hash, spring, sway, TAU, WOOD } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';
import { GOOD } from '../big/loot.ts';

/** What turned earth is drawn in. */
const DIRT = '#7d5638';
const DIRT2 = '#94683f';
/** Splats until it is dug up. */
export const DIGS = 4;

export const treasure: Kind = {
  name: 'buried treasure',
  big: true,
  where: [{ n: 4, by: 'woods', room: 0.9, tall: 1.4, ground: ['grass', 'sand', 'snow'], ways: 6 }],
  holds: t => (t.n >= DIGS ? [] : [[0, 0.2, 0, 1.7, 0.5, 1.7]]),
  rest: 0.35,
  size: 1.2,
  shade: 0,
  seen: 70,
  clean: true,
  does(t, by, _, w) {
    if (++t.n < DIGS) return;
    t.gave = 1;
    w.dug(t);
    w.learnt(by, 'treasure');
    w.later(0.9, () => w.pay(t, w.pick(GOOD), w.pick(['smock', 'jets', 'boots', 'climbers'] as const), 'grenades'));
  },
  look(r, s) {
    const deep = Math.min(1, s.n / DIGS);
    const a = s.age;
    const up = s.n >= DIGS ? spring(a, 1.5, 4, 0.1) : 0;
    // Turned earth, that goes from a mound to a hole with a heap beside it.
    for (let i = 0; i < 9; i++) {
      const q = i * 2.4;
      const d = i ? 0.3 + (i % 3) * 0.17 : 0;
      r.push()
        .move(Math.cos(q) * d, 0, Math.sin(q) * d)
        .ry(i)
        .up(0.62, 0.05 + 0.13 * (1 - deep) * (1 - d * 0.7), 0.56, i & 1 ? DIRT : DIRT2)
        .pop();
    }
    for (let i = 0; i < 4 * s.n; i++) {
      const q = 0.8 + hash(i) * 0.35;
      const o = hash(i, 1) * TAU;
      const z = 0.13 + hash(i, 2) * 0.17;
      r.push()
        .move(Math.cos(o) * q, 0, Math.sin(o) * q)
        .ry(i)
        .up(z * 1.4, z * 0.8, z, i & 1 ? DIRT : DIRT2)
        .pop();
    }
    if (s.n) r.up(0.9 * deep + 0.2, 0.02, 0.8 * deep + 0.2, '#4f3422', 0, 0.075, 0);
    // Two old boards laid across each other, for whoever comes back for it.
    if (s.n < 2) {
      for (const x of both)
        r.push()
          .move(0, 0.21 + x * 0.02, 0)
          .ry(x * 0.78)
          .rz(s.n ? x * 0.2 : 0)
          .box(1.3, 0.05, 0.16, '#d8c8a0')
          .pop();
    }
    if (s.n > 1) {
      const lid = s.n >= DIGS ? ease(a, 0.4, 0.6) * 1.9 : 0;
      const y = -0.36 + 0.13 * (s.n - 1) + up * 0.16;
      r.push()
        .move(0, y, 0)
        .ry(s.is + sway(a, 4, 4) * 0.1)
        .up(0.8, 0.36, 0.5, WOOD)
        .up(0.84, 0.06, 0.54, DARK);
      for (const x of both) r.up(0.07, 0.38, 0.53, BRASS, x * 0.3, 0, 0);
      r.push()
        .move(0, 0.36, -0.25)
        .rx(-lid)
        .up(0.82, 0.18, 0.52, BOARD, 0, 0, 0.26)
        .up(0.14, 0.14, 0.05, GOLD, 0, -0.04, 0.52)
        .pop();
      if (lid) {
        s.lit(true).up(0.7, 0.05, 0.4, '#ffe9a0', 0, 0.32, 0);
        s.lit(false);
        for (let i = 0; i < 7; i++) r.up(0.12, 0.06, 0.12, GOLD, (hash(i) - 0.5) * 0.6, 0.36, (hash(i, 1) - 0.5) * 0.3);
      }
      r.pop();
    }
  },
  hear(s, fx) {
    fx.play(
      s.n >= DIGS
        ? sounds.after([0, sounds.thud], [0.15, sounds.creak], [0.7, sounds.fanfare(true)])
        : sounds.after([0, sounds.rustle], [0.03, s.n > 1 ? sounds.wood : sounds.thud]),
      s.n >= DIGS ? 1.4 : 0.9,
      s.n >= DIGS ? 140 : 40,
    );
    for (const c of [DIRT, DIRT2]) fx.burst(0, 0.3, 0, c, 9, 1.5);
    if (s.n >= DIGS) fx.burst(0, 0.6, 0, GOLD, 14, 1.2);
  },
};
