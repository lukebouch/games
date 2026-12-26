// A bigger toy, worth a walk and heard or seen from a long way off: the high striker.
import { TICK } from '../../../../../shared/protocol.ts';
import {
  BLUE,
  BOARD,
  both,
  BRASS,
  CREAM,
  disc,
  drum,
  GOLD,
  GREEN,
  INK,
  IRON,
  ORANGE,
  PARTY,
  PURPLE,
  RED,
  STEEL,
  TAU,
  WHITE,
  WOOD,
  word,
  YELLOW,
} from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';
import { GOOD, SMALL } from './loot.ts';

/** How far up the bell is, in metres. */
const TALL = 6.6;
/** Seconds that the light takes to go up and down once. */
const ROUND = 2.8;
/** `on` is how far up the puck went, in tenths: all the way, which rings the bell. */
const TOP = 10;
/** What it calls you on the way up. */
const NAMES = [
  ['MOUSE', BLUE],
  ['DUCK', GREEN],
  ['BEAR', ORANGE],
  ['MOOSE', PURPLE],
  ['HERO', RED],
] as const;

/** How far up the light is, 0 to 1. It takes its time at the top. */
const lightAt = (clock: number) => {
  const p = clock / ROUND - Math.floor(clock / ROUND);
  return p < 0.6 ? p / 0.6 : p < 0.76 ? 1 : Math.max(0, 1 - (p - 0.76) / 0.18);
};

/**
 * How far up the puck goes for a splat then, in tenths. A browser is a moment behind, so the top is given to them for a
 * little longer.
 */
const strength = (clock: number) => {
  const p = clock / ROUND - Math.floor(clock / ROUND);
  return p > 0.55 && p < 0.9 ? TOP : Math.min(9, 1 + Math.floor(9 * lightAt(clock)));
};

/** How far up the puck is, 0 to 1, that long after it was sent so many tenths of the way. */
function puckAt(age: number, tenths: number): number {
  if (age >= 2.4) return 0;
  const k = age < 0.5 ? 1 - (1 - age / 0.5) ** 2 : 1 - ((age - 0.5) / 1.4) ** 2;
  return Math.max(0, (tenths / 10) * k);
}

export const striker: Kind = {
  name: 'high striker',
  big: true,
  where: [{ n: 1, at: ['Boardwalk Park'], room: 1.25, tall: 8 }],
  holds: [[0, 0.42, 0.72, 0.85, 0.6, 0.85]],
  solid: [[0, -0.35, 0.5, 8]],
  rest: 2.2,
  size: 1.4,
  tall: 8.4,
  shade: 2.4,
  seen: 170,
  clean: true,
  does(t, _, __, w) {
    t.n++;
    t.on = strength(w.host.ticks * TICK);
    if (t.on === TOP)
      w.later(0.6, () => {
        w.pay(t, ...(t.gave < 2 ? [w.pick(GOOD), 'paint' as const] : [w.pick(SMALL)]));
        t.gave = 2;
      });
    else if (!t.gave) {
      t.gave = 1;
      w.later(1, () => w.pay(t, 'paint'));
    }
  },
  look(r, s) {
    const h = puckAt(s.age, s.on);
    const rang = s.on === TOP && s.age > 0.45 && s.age < 4;
    r.up(1.5, 0.2, 2.3, WOOD, 0, 0, 0.15).up(1.56, 0.08, 2.36, YELLOW, 0, 0.14, 0.15);
    r.up(0.86, TALL + 0.9, 0.2, RED, 0, 0.2, -0.45)
      .up(0.62, TALL + 0.5, 0.06, CREAM, 0, 0.5, -0.33)
      .up(0.1, TALL, 0.06, INK, 0, 0.6, -0.29);
    for (const x of both)
      r.push()
        .move(x * 0.42, 0.2, -0.7)
        .rx(-0.12)
        .up(0.12, 3.4, 0.12, '#a83226')
        .pop();
    NAMES.forEach(([n, c], i) => {
      const y = 0.7 + ((i + 0.6) * TALL) / 5;
      r.box(0.8, 0.02, 0.03, INK, 0, y - TALL / 10 - 0.08, -0.29);
      word(r, n, 0, y, -0.28, n.length > 4 ? 0.026 : 0.032, c);
    });
    // The light going up and down either side, that says when.
    const at = lightAt(s.clock);
    for (let i = 0; i < 12; i++) {
      const y = 0.75 + (i * (TALL - 0.1)) / 11;
      const on = rang ? Math.floor(s.age * 14 + i) & 1 : at * 11 >= i - 0.5;
      s.lit(!!on);
      for (const x of both)
        r.box(0.11, 0.11, 0.08, on ? (i > 9 ? '#ff5a4a' : '#fff0a0') : '#8a5a3a', x * 0.37, y, -0.31);
    }
    s.lit(false);
    r.box(0.34, 0.16, 0.12, INK, 0, 0.72 + h * (TALL - 0.35), -0.24).box(
      0.36,
      0.05,
      0.13,
      GOLD,
      0,
      0.72 + h * (TALL - 0.35),
      -0.24,
    );
    r.push()
      .move(0, TALL + 1.1, -0.35)
      .rz(rang ? (Math.sin(s.age * 40) * 0.2) / (1 + s.age * 2) : 0);
    disc(r, 0.42, 0.16, GOLD);
    disc(r, 0.27, 0.2, BRASS);
    disc(r, 0.1, 0.24, INK);
    r.pop();
    for (let i = 0; i < 5; i++)
      r.push()
        .move(0, TALL + 1.1, -0.5)
        .rz((i * TAU) / 5)
        .box(0.22, 1.5, 0.04, i & 1 ? YELLOW : ORANGE)
        .pop();
    // The pad to splat, with a target on it.
    const down = s.age < 0.3 ? 0.1 * (1 - s.age / 0.3) : 0;
    r.push().move(0, 0.24, 0.72);
    drum(r, 0.5, 0.16, INK);
    drum(r, 0.44, 0.24, STEEL, -down);
    drum(r, 0.4, 0.05, WHITE, 0.24 - down);
    drum(r, 0.28, 0.06, RED, 0.24 - down);
    drum(r, 0.12, 0.07, WHITE, 0.24 - down);
    r.pop();
    r.push()
      .move(0.95, 0.2, 0.5)
      .rz(-0.5)
      .up(0.07, 1.1, 0.07, BOARD)
      .box(0.5, 0.26, 0.26, WOOD, 0, 1.1, 0)
      .box(0.06, 0.28, 0.28, IRON, -0.17, 1.1, 0)
      .box(0.06, 0.28, 0.28, IRON, 0.17, 1.1, 0)
      .pop();
  },
  hear(s, fx) {
    fx.play(
      sounds.after(
        [0, sounds.thud],
        [0.02, sounds.whoosh],
        ...(s.on === TOP
          ? ([
              [0.5, sounds.bell(6)],
              [0.55, sounds.fanfare(true)],
            ] as const)
          : ([[1.9, sounds.tin], ...(s.on < 5 ? ([[0.8, sounds.sorry]] as const) : [])] as const)),
      ),
      s.on === TOP ? 1.7 : 1,
      s.on === TOP ? 200 : 70,
    );
    if (s.on === TOP) {
      for (let i = 0; i < 4; i++) fx.burst(0, TALL + 1, 0, PARTY[i], 10, 2);
    }
  },
};
