// A secret, noticed first and worked out second: the vault that the totems open.
import { both, BRASS, disc, ease, GOLD, hash, MOSS, picture, STONE, STONE2, TAU } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';
import { AWAKE, BEASTS, LIGHTS, OPENS, pillar, SWINGS } from './beasts.ts';

export const vault: Kind = {
  name: 'vault',
  big: true,
  where: [{ n: 1, at: ['Lost Temple'], room: 1.75, tall: 4 }],
  holds: [[0, 1.5, -0.35, 3.1, 3, 1.5]],
  solid: [
    [-1, -0.4, 0.75, 3],
    [0, -0.55, 0.75, 3],
    [1, -0.4, 0.75, 3],
  ],
  rest: 0.4,
  size: 2,
  tall: 4.2,
  shade: 3.2,
  seen: 150,
  clean: true,
  does(t) {
    t.on = 0;
  },
  look(r, s) {
    const open = s.n === AWAKE;
    const a = open ? s.since(OPENS) : 0;
    const down = open ? ease(a, SWINGS, 0.3) : 0;
    const shake = open && a < SWINGS ? Math.sin(a * 60) * 0.015 : 0;
    r.push().move(shake, 0, 0);
    // A little stepped temple of its own, with a doorway in it.
    r.up(3.7, 0.2, 2.5, STONE2, 0, 0, 0).up(3.3, 0.16, 1.9, STONE, 0, 0.2, -0.2);
    for (const x of both)
      r.up(0.8, 2.3, 1.3, STONE, x * 1.1, 0.36, -0.4)
        .up(0.34, 2.3, 0.2, STONE2, x * 0.86, 0.36, 0.3)
        .up(0.6, 0.5, 0.3, STONE2, x * 1.2, 0.36, 0.34);
    r.up(3, 0.9, 1.4, STONE, 0, 2.46, -0.4)
      .up(3.3, 0.16, 1.6, STONE2, 0, 3.36, -0.4)
      .up(2.4, 0.34, 1.2, STONE, 0, 3.52, -0.4)
      .up(1.5, 0.3, 0.9, STONE2, 0, 3.86, -0.4)
      .up(1.4, 2.3, 0.16, '#3b3f3a', 0, 0.36, -0.96);
    r.box(0.5, 0.05, 0.6, MOSS, -1, 3.54, 0)
      .box(0.4, 0.5, 0.05, MOSS, 1.2, 2.2, 0.27)
      .box(0.24, 0.8, 0.05, MOSS, -1.4, 2.3, 0.28)
      .box(0.9, 0.05, 0.4, MOSS, 0.6, 0.38, 0.5);
    // One place for each beast over the door, dark until that one is awake.
    BEASTS.forEach(({ c, sign }, i) => {
      const on = !!((s.n >> i) & 1);
      const fresh = on ? Math.max(0, 1 - s.since(LIGHTS + i) / 1.2) : 0;
      r.push()
        .move((i - 2) * 0.55, 2.94 - Math.abs(i - 2) * 0.07, 0.32)
        .scale(1 + fresh * 0.4);
      r.box(0.48, 0.48, 0.05, '#3b3f3a', 0, 0, -0.01);
      s.lit(on);
      picture(r, sign, { a: on ? c : '#5b6056' }, 0, 0, 0.03, 0.055);
      s.lit(false).pop();
    });
    // The door goes down into the ground, and there is gold behind it.
    r.up(1.38, 2.06 * (1 - down) + 0.02, 0.2, '#8f9486', 0, 0.36, 0.1);
    if (down < 0.7) {
      r.push().move(0, 1.4 - down * 2, 0.22);
      disc(r, 0.42, 0.06, STONE2);
      disc(r, 0.3, 0.08, '#7f8477');
      disc(r, 0.12, 0.1, STONE2);
      r.pop();
    }
    if (open) {
      s.lit(true).up(1.3, 2, 0.04, '#ffe9a0', 0, 0.38, -0.86);
      for (let i = 0; i < 20; i++) {
        const q = 0.09 + hash(i, 2) * 0.12;
        r.push()
          .move(
            (hash(i) - 0.5) * 1.1,
            0.38 + hash(i, 1) * 0.35 * (1 - Math.abs(hash(i) - 0.5)),
            -0.5 + hash(i, 3) * 0.4,
          )
          .ry(i)
          .up(q * 1.6, q * 0.6, q * 1.2, i % 4 ? GOLD : BRASS)
          .pop();
      }
      s.lit(false);
    }
    r.pop();
  },
  hear(s, fx) {
    if (s.on === OPENS) {
      fx.play(
        sounds.after(
          [0, sounds.chime(9)],
          [0.2, sounds.grind(SWINGS)],
          [SWINGS, sounds.fanfare(true)],
          [SWINGS, sounds.gong],
        ),
        1.8,
        400,
      );
      for (let i = 0; i < 5; i++) fx.burst((i - 2) * 0.55, 2.9, 0.5, BEASTS[i].c, 12, 1.6);
    } else if (s.on >= LIGHTS) {
      fx.play(sounds.after([0, sounds.chime(s.on - LIGHTS + 5)], [0.1, sounds.stone]), 1.2, 120);
      fx.burst((s.on - LIGHTS - 2) * 0.55, 2.9, 0.4, BEASTS[s.on - LIGHTS].c, 14, 1);
    } else {
      fx.play(sounds.stone, 0.8);
    }
  },
  sky: {
    long: 14,
    look(_, s) {
      if (s.n !== AWAKE || s.since(OPENS) > 14) return;
      const a = s.since(OPENS);
      const w = Math.min(1, a, (14 - a) / 3);
      const m = s.mist();
      BEASTS.forEach(({ c }, i) => {
        const q = (i * TAU) / 5 + a;
        m.push().move(Math.cos(q) * 1.6, 0, Math.sin(q) * 1.6);
        pillar(m, 3, 0.8 * w, 120, c);
        m.pop();
      });
    },
  },
};
