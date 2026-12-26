// A secret, noticed first and worked out second: a door in the middle of nowhere.
import {
  ball,
  BLUE,
  both,
  BRASS,
  GOLD,
  GREEN,
  hash,
  INK,
  ORANGE,
  picture,
  PURPLE,
  RED,
  spring,
  STONE,
  STONE2,
  sway,
  WHITE,
  WOOD,
  YELLOW,
} from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import { GONE, type Kind } from '../../toy.ts';
import { GOOD } from '../big/loot.ts';

/** What colours the lamp over it can be. */
const LAMPS = [RED, ORANGE, YELLOW, GREEN, BLUE, PURPLE] as const;
/** `n` is the lamp's place in those, and this much more once the door is open. */
const OPEN = 10;
/** What `on` is as it opens. */
const OPENS = 20;

/**
 * Something red, orange, yellow, green, blue and purple, painted on the door: that is what colour it wants its lamp.
 */
const PAINTED: readonly (readonly string[])[] = [
  ['   gg    ', ' g ggg g ', '  rggrr  ', ' rrrrrrr ', 'rrwrrrrrr', 'rrrrrrrrr', 'rrrrrrrrr', ' rrrrrrr ', '  rrrrr  '],
  ['  g g g  ', '   ggg   ', '  ooooo  ', '  ooooo  ', '  odooo  ', '   ooo   ', '   ood   ', '    o    ', '    o    '],
  ['     gg  ', '   ygg   ', '  yyyyy  ', ' yyyyyyy ', ' ywyyyyyy', ' yyyyyyyy', ' yyyyyyy ', '  yyyyy  ', 'yy       '],
  [' gg   gg ', 'gwkg gkwg', 'ggggggggg', 'ggggggggg', 'gkkkkkkkg', 'gggllgggg', ' ggggggg ', 'gg ggg gg', 'gg     gg'],
  ['    w w  ', '     w   ', ' bbb   bb', 'bbbbbb bb', 'bkbbbbbbb', 'bbbbbbbbb', 'wwwwbbbb ', ' wwwbbb  ', '         '],
  ['    h    ', '   ghgg  ', ' ppppppp ', ' pwpppwp ', ' ppppppp ', '  ppppp  ', '  pwppp  ', '   ppp   ', '    p    '],
];

/** What each letter of those is painted in. */
const TUBS: Record<string, string> = {
  g: '#4fa548',
  r: RED,
  w: WHITE,
  o: ORANGE,
  d: '#d86f12',
  y: YELLOW,
  k: INK,
  l: '#d8f0b0',
  b: BLUE,
  h: WOOD,
  p: PURPLE,
};

export const door: Kind = {
  name: 'odd door',
  big: true,
  where: [{ n: 1, by: 'woods', room: 1, tall: 3.6, ground: ['grass', 'sand', 'snow'], ways: 6 }],
  holds: t => [[0, 3.02, 0.12, 0.62, 0.72, 0.62], t.n >= OPEN ? GONE : [0, 1.25, 0, 1.3, 2.4, 0.3]],
  solid: t =>
    t.n >= OPEN
      ? [
          [-0.82, 0, 0.16, 2.6],
          [0.82, 0, 0.16, 2.6],
        ]
      : [
          [-0.72, 0, 0.22, 2.6],
          [-0.26, 0, 0.22, 2.6],
          [0.26, 0, 0.22, 2.6],
          [0.72, 0, 0.22, 2.6],
        ],
  rest: 0.35,
  size: 1.2,
  tall: 3.6,
  shade: 1.8,
  seen: 130,
  clean: true,
  start(t, w) {
    t.n = (t.is + 1 + Math.floor(w.host.rnd() * 5)) % LAMPS.length;
  },
  does(t, by, on, w) {
    if (t.n >= OPEN) return;
    if (on === 0) {
      t.n = (t.n + 1) % LAMPS.length;
      return;
    }
    if (t.n !== t.is) return;
    t.n = OPEN + t.is;
    t.on = OPENS;
    w.learnt(by, 'door');
    w.later(1, () => w.pay(t, w.pick(GOOD), w.pick(GOOD), 'paint'));
  },
  look(r, s) {
    const open = s.n >= OPEN;
    const a = open ? s.since(OPENS) : 0;
    const swing = open ? spring(a, 0.7, 2) * 1.75 : 0;
    const lamp = LAMPS[(s.n % OPEN) % LAMPS.length];
    const rattle = !open && s.on === 1 ? sway(s.age, 9, 6) * 0.02 : 0;
    const c = '#e8dcc0';
    // A step, a frame and nothing whatever round it.
    r.up(2.1, 0.12, 1, STONE2).up(1.8, 0.1, 0.7, STONE, 0, 0.12, 0);
    for (const x of both)
      r.up(0.2, 2.5, 0.3, '#3f6f8f', x * 0.8, 0.12, 0).up(0.26, 0.2, 0.36, '#34607e', x * 0.8, 0.12, 0);
    r.up(1.9, 0.22, 0.32, '#3f6f8f', 0, 2.55, 0).up(2.1, 0.09, 0.42, '#34607e', 0, 2.76, 0);
    r.up(0.4, 0.02, 0.24, '#a8743c', 0, 0.23, 0.42);
    // On the other side of it is a night with stars in, whatever time of day it is.
    if (open) {
      s.lit(true).up(1.38, 2.3, 0.05, '#141a3c', 0, 0.22, -0.05);
      for (let i = 0; i < 26; i++) {
        const q = 0.02 + hash(i, 2) * 0.035;
        const z = Math.sin(s.now * 2 + i) > -0.5 ? 1 : 0.4;
        for (const f of both)
          r.box(
            q * z,
            q * z,
            0.02,
            i % 5 ? '#fffbe0' : LAMPS[i % 6],
            (hash(i) - 0.5) * 1.26,
            0.36 + hash(i, 1) * 2,
            -0.05 + f * 0.035,
          );
      }
      s.lit(false);
    }
    r.push()
      .move(-0.7, 0.24, 0.08 + rattle)
      .ry(-swing);
    r.up(1.38, 2.3, 0.09, c, 0.69, 0, 0);
    for (const y of [0.06, 2.1]) r.up(1.24, 0.12, 0.12, '#d6c8a6', 0.69, y, 0);
    for (const x of [0.08, 1.3]) r.up(0.12, 2.2, 0.12, '#d6c8a6', x, 0.05, 0);
    picture(r, PAINTED[s.is % 6], TUBS, 0.69, 1.22, 0.055, 0.115);
    r.push().move(1.14, 0.98, 0.1);
    ball(r, 0.065, GOLD);
    r.pop().box(0.1, 0.12, 0.02, BRASS, 1.14, 0.82, 0.06).pop();
    // The lamp over it, that is another colour each time it is splatted.
    r.push()
      .move(0, 2.86, 0.12)
      .ry(sway(s.since(0), 2, 2) * 0.5);
    r.up(0.4, 0.06, 0.4, INK)
      .up(0.44, 0.08, 0.44, INK, 0, 0.46, 0)
      .up(0.26, 0.1, 0.26, INK, 0, 0.54, 0)
      .up(0.1, 0.08, 0.1, INK, 0, 0.64, 0);
    for (const x of both) {
      for (const z of both) r.up(0.04, 0.42, 0.04, INK, x * 0.17, 0.05, z * 0.17);
    }
    s.lit(true).up(0.28, 0.38, 0.28, lamp, 0, 0.07, 0).up(0.12, 0.24, 0.29, '#fffbe0', 0, 0.12, 0);
    s.lit(false).pop();
  },
  hear(s, fx) {
    if (s.on === OPENS) {
      fx.play(
        sounds.after(
          [0, sounds.clunk],
          [0.15, sounds.creak],
          [0.5, sounds.chime(5)],
          [0.65, sounds.chime(7)],
          [0.8, sounds.chime(9)],
          [1, sounds.fanfare(true)],
        ),
        1.4,
        140,
      );
      for (const c of LAMPS) fx.burst(0, 1.3, 0.4, c, 8, 1.4);
    } else if (s.on === 1) fx.play(sounds.after([0, sounds.wood], [0.12, sounds.wood], [0.25, sounds.nope]), 0.9);
    else fx.play(sounds.after([0, sounds.tin], [0.04, sounds.ding(s.n % OPEN)]), 0.9);
  },
};
