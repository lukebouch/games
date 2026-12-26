// A secret, noticed first and worked out second: three stone heads who would rather look at each other's dinner.
import { both, ease, GOLD, MOSS, STONE, STONE2 } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import { GONE, type Hold, type Kind, type Look } from '../../toy.ts';
import { GOOD } from '../big/loot.ts';

/** Where each stands round the table, and its yaw when it faces that. */
const PLACED = [
  [-2.15, 0.1, Math.PI / 2],
  [0, -2, 0],
  [2.15, 0.1, -Math.PI / 2],
] as const;

/** How many quarter turns away from the table one is. */
const turned = (n: number, i: number) => (n >> (i * 2)) & 3;
/** `n` has two bits for each head's turns, and is this once all three are happy. */
const CALM = 64;
/** What `on` is as they come to be, and one more for each head on from the first if that was the last to turn. */
const HAPPY = 20;

/** Which of them turned last, once they are happy. */
const lastTurned = (s: Look) => {
  let last = 0;
  for (let i = 1; i < PLACED.length; i++) if (s.since(HAPPY + last) >= s.since(HAPPY + i)) last = i;
  return last;
};

export const heads: Kind = {
  name: 'stone heads',
  big: true,
  where: [
    {
      n: 1,
      at: [
        'Fern Gorge',
        'Giant Grove',
        'Lost Temple',
        'Geyser Basin',
        'Mirror Lake',
        'Thunder Peaks',
        'Harvest Farm',
        'Granite Valley',
      ],
      room: 2.5,
      tall: 3,
    },
  ],
  holds: t => [
    ...PLACED.map(([x, z]): Hold => (t.n >= CALM ? GONE : [x, 1.15, z, 1, 2.3, 1])),
    [0, 0.35, 0.15, 1.3, 0.7, 1],
  ],
  solid: [...PLACED.map(([x, z]) => [x, z, 0.52, 2.3] as const), [0, 0.15, 0.6, 0.75]],
  rest: 0.5,
  size: 3,
  tall: 2.8,
  shade: 0,
  seen: 130,
  clean: true,
  start(t, w) {
    do t.n = Math.floor(w.host.rnd() * CALM);
    while (PLACED.some((_, i) => !turned(t.n, i)));
  },
  does(t, by, on, w) {
    if (t.n >= CALM || on > 2) return;
    const q = (turned(t.n, on) + 1) % 4;
    t.n = (t.n & ~(3 << (on * 2))) | (q << (on * 2));
    if (t.n) return;
    // All three have it in view at last.
    t.n = CALM;
    t.on = HAPPY + on;
    w.learnt(by, 'heads');
    w.later(2, () => w.pay(t, w.pick(GOOD), w.pick(GOOD), 'grenades'));
  },
  look(r, s) {
    const calm = s.n >= CALM;
    const last = calm ? lastTurned(s) : -1;
    const done = calm ? s.since(HAPPY + last) : 0;
    r.up(5.6, 0.04, 0.5, STONE2, 0, 0, 0.1).up(0.5, 0.045, 2.4, STONE2, 0, 0, -1);
    PLACED.forEach(([x, z, home], i) => {
      const age = calm && i === last ? done : s.since(i);
      const q = calm ? 0 : turned(s.n, i);
      const go = 1 - ease(age, 0.6);
      const yaw = home + ((q - go) * Math.PI) / 2;
      const glad = q === 0 && go < 0.2;
      r.up(1.3, 0.16, 1.3, STONE2, x, 0, z);
      r.push()
        .move(x, 0.16, z)
        .ry(yaw)
        .rz(go * (1 - go) * Math.sin(age * 40) * 0.06);
      r.up(0.74, 0.5, 0.7, STONE)
        .up(0.86, 1.36, 0.78, STONE, 0, 0.42, 0)
        .up(0.94, 0.26, 0.9, STONE2, 0, 1.44, 0.03)
        .up(0.7, 0.2, 0.66, STONE, 0, 1.78, -0.02)
        .up(0.24, 0.62, 0.26, STONE, 0, 0.92, 0.46)
        .up(0.32, 0.16, 0.24, STONE2, 0, 0.88, 0.5);
      for (const e of both) {
        r.up(0.14, 0.7, 0.34, STONE2, e * 0.48, 0.8, -0.05);
        r.box(0.24, 0.2, 0.05, '#4d5148', e * 0.24, 1.34, 0.4);
        s.lit(glad).box(0.1, 0.1, 0.04, glad ? '#ffe36a' : '#7f8477', e * 0.24, 1.33, 0.43);
        s.lit(false);
      }
      // Cross until it has what it wants to look at.
      if (glad) {
        r.box(0.4, 0.07, 0.06, '#4d5148', 0, 0.66, 0.4);
        for (const e of both) r.box(0.08, 0.1, 0.06, '#4d5148', e * 0.22, 0.71, 0.4);
      } else {
        r.box(0.42, 0.08, 0.06, '#4d5148', 0, 0.66, 0.4)
          .push()
          .move(0, 1.5, 0.48)
          .box(0.7, 0.08, 0.05, '#7f8477')
          .pop();
      }
      r.box(0.4, 0.05, 0.4, MOSS, -0.14, 1.99, -0.05).box(0.05, 0.3, 0.24, MOSS, 0.44, 0.6, 0.1).pop();
    });
    // The table opens like a box.
    const lid = calm ? ease(done, 1.2, 0.8) : 0;
    r.up(1.2, 0.14, 0.9, STONE2, 0, 0, 0.15).up(0.9, 0.42, 0.66, STONE, 0, 0.14, 0.15);
    if (lid) {
      s.lit(true).up(0.7, 0.06, 0.5, '#ffe9a0', 0, 0.54, 0.15);
      s.lit(false);
    }
    r.push()
      .move(lid * 0.75, 0.56 - lid * 0.2, 0.15)
      .rz(-lid * 0.6)
      .up(1.3, 0.14, 1, STONE2);
    for (let i = 0; i < 3; i++) {
      r.push()
        .move(0, 0.15, 0)
        .ry((i * Math.PI) / 2 - Math.PI / 2)
        .box(0.06, 0.02, 0.24, GOLD, 0, 0, -0.26)
        .box(0.16, 0.02, 0.07, GOLD, 0, 0, -0.2)
        .pop();
    }
    r.pop();
  },
  hear(s, fx) {
    if (s.on >= HAPPY) {
      fx.play(
        sounds.after(
          [0, sounds.grind(0.6)],
          [0.7, sounds.grumble],
          [0.9, sounds.grind(1.1)],
          [2, sounds.fanfare(true)],
        ),
        1.5,
        160,
      );
      fx.burst(0, 0.8, 0.2, GOLD, 16, 1.4);
    } else if (s.on === 3) {
      fx.play(sounds.stone, 0.8);
    } else {
      fx.play(
        sounds.after(
          [0, sounds.grind(0.6)],
          ...(!turned(s.n, s.on) ? ([[0.6, sounds.chime(2 + s.on)]] as const) : ([[0.6, sounds.stone]] as const)),
        ),
        1.1,
        70,
      );
      const [x, z] = PLACED[s.on];
      fx.burst(x, 0.4, z, STONE, 6, 0.8);
    }
  },
};
