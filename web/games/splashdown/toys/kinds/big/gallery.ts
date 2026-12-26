// A bigger toy, worth a walk and heard or seen from a long way off: the shooting gallery.
import type { Rig } from '../../../../../kit/three/rig.ts';
import { TICK } from '../../../../../shared/protocol.ts';
import {
  ball,
  BOARD,
  both,
  clamp,
  CREAM,
  disc,
  drum,
  ease,
  GOLD,
  GREEN,
  INK,
  ORANGE,
  PARTY,
  PINK,
  PURPLE,
  RED,
  STEEL,
  TEAL,
  WHITE,
  WOOD,
  word,
  YELLOW,
} from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import { GONE, type Hold, type Kind, type Look } from '../../toy.ts';
import { GOOD, SMALL } from './loot.ts';

const DUCKS = 9;
/** Half as wide as the ducks go, in metres. */
const HALF = 1.95;
/** `n` has a bit for each duck that is down: all of them. */
const SHOT = 2 ** DUCKS - 1;
/** Seconds to get all of them from the first, and that they stay down for after that. */
const TIME = 16;
const REST = 8;
/** What `on` is as they come up again: after a win, or as the time has run out. */
const AGAIN = 30;
const TIMED_OUT = 31;
/** What each row of ducks and of waves is painted. */
const ROWS = [YELLOW, PINK, '#7fd45a'] as const;
const WAVES = ['#3f9fd8', '#2f86c4', '#2570ab'] as const;

/**
 * Three rows of three, each going its own way at its own pace: how far along one is, `clock` seconds into the match.
 */
function duckAt(i: number, clock: number): readonly [x: number, y: number, z: number] {
  const row = Math.floor(i / 3);
  const long = 2 * HALF;
  const far = clock * [0.75, 1.05, 1.4][row] + ((i % 3) * long) / 3 + row * 0.4;
  const x = far - Math.floor(far / long) * long - HALF;
  return [row === 1 ? -x : x, 1.38 + row * 0.5, -0.05 - row * 0.32];
}

/** A tin one with a target on it, going the way `w` says and knocked as far over as `tip` says. */
function duck(r: Rig, c: string, w: number, tip: number) {
  r.push()
    .rx(-tip * 1.5)
    .box(0.42, 0.2, 0.06, c, 0, 0.12, 0)
    .box(0.3, 0.1, 0.07, c, -w * 0.02, 0.24, 0)
    .box(0.18, 0.18, 0.07, c, w * 0.16, 0.32, 0)
    .box(0.12, 0.05, 0.06, ORANGE, w * 0.3, 0.3, 0)
    .box(0.03, 0.04, 0.08, INK, w * 0.18, 0.35, 0)
    .box(0.1, 0.12, 0.06, c, -w * 0.24, 0.24, 0);
  disc(r, 0.075, 0.09, WHITE, -w * 0.04, 0.14, 0);
  disc(r, 0.04, 0.1, RED, -w * 0.04, 0.14, 0);
  r.pop();
}

/** The walls, the counter with a bucket of balls on it, and what is painted behind. */
function booth(r: Rig) {
  r.up(5, 0.12, 2.3, WOOD, 0, 0, -0.1)
    .up(5, 3.3, 0.1, '#2f8fc9', 0, 0.1, -1.18)
    .up(4.9, 0.5, 0.12, '#5fb4e0', 0, 0.9, -1.14);
  for (const x of both)
    r.up(0.12, 3.3, 2.1, '#2a6fa8', x * 2.44, 0.1, -0.15).up(0.2, 3.5, 0.2, WHITE, x * 2.4, 0, 0.92);
  // The counter, in stripes.
  for (let i = 0; i < 8; i++) r.up(0.6, 0.94, 0.1, i & 1 ? WHITE : RED, (i - 3.5) * 0.6, 0.06, 0.92);
  r.up(4.9, 0.09, 0.56, BOARD, 0, 1, 0.74);
  drum(r, 0.16, 0.2, STEEL, 1.09, 1.8, 0.74);
  for (let i = 0; i < 5; i++)
    ball(r, 0.06, PARTY[i], 1.8 + Math.cos(i * 1.3) * 0.08, 1.3, 0.74 + Math.sin(i * 1.3) * 0.08);
  // Sun, clouds and hills.
  disc(r, 0.42, 0.05, YELLOW, 1.4, 2.75, -1.1);
  for (const [x, y] of [
    [-1.5, 2.8],
    [0.2, 2.6],
  ])
    r.box(0.7, 0.2, 0.05, WHITE, x, y, -1.09).box(0.4, 0.18, 0.05, WHITE, x + 0.1, y + 0.16, -1.09);
}
/** Three rows of them, which the ducks go along behind. */
function waves(r: Rig, now: number) {
  for (let row = 0; row < 3; row++) {
    const z = 0.03 - row * 0.32;
    for (let i = 0; i < 10; i++) {
      const x = (i - 4.5) * 0.47;
      const y = 1.3 + row * 0.5;
      const up = Math.sin(now * 2 + i * 1.1 + row) * 0.025;
      r.box(0.47, 0.16, 0.05, WAVES[row], x, y + up, z).box(0.2, 0.06, 0.052, WHITE, x, y + 0.08 + up, z);
    }
  }
}
/** How far over a duck is, from 0 standing to 1 flat. */
function tipOf(s: Look, i: number): number {
  if ((s.n >> i) & 1) return Math.min(1, s.since(i) * 7);
  return s.on >= AGAIN ? 1 - ease(s.age, 0.3, i * 0.05) : 0;
}
function duckNow(r: Rig, s: Look, i: number) {
  const tip = tipOf(s, i);
  if (tip >= 1) return;
  const [x, y, z] = duckAt(i, s.clock);
  const row = Math.floor(i / 3);
  r.push().move(x, y, z);
  duck(r, ROWS[row], row === 1 ? -1 : 1, tip);
  r.pop();
}
/** What it is called, how many they have, and how long is left to get the rest. */
function board(r: Rig, s: Look, party: boolean) {
  r.up(5.2, 0.62, 0.16, RED, 0, 3.3, 0.96);
  for (const x of both) r.up(0.14, 0.9, 0.14, WOOD, x * 1.2, 3.8, 0.6);
  r.up(3.3, 0.86, 0.12, YELLOW, 0, 4.2, 0.72).up(3.1, 0.68, 0.14, RED, 0, 4.29, 0.73);
  const says = party && (s.age * 3) % 1 < 0.5 ? 'WINNER!' : 'DUCKS';
  word(r, says, 0, 4.63, 0.82, party ? 0.095 : 0.12, WHITE);
  /** Seconds since the first of them went down. */
  let first = 0;
  for (let i = 0; i < DUCKS; i++) {
    if ((s.n >> i) & 1) first = Math.max(first, s.since(i));
  }
  for (let i = 0; i < DUCKS; i++) {
    const got = !!((s.n >> i) & 1);
    s.lit(got);
    r.box(0.16, 0.16, 0.1, got ? GOLD : '#7a5a2a', (i - 4) * 0.26, 3.14, 0.98);
  }
  s.lit(false);
  if (s.n && s.n !== SHOT) {
    const left = clamp(1 - first / TIME);
    s.lit(true).box(4.4 * left, 0.05, 0.06, left < 0.3 && (s.now * 4) % 1 < 0.5 ? RED : GREEN, 0, 2.98, 1);
    s.lit(false);
  }
}
/** Scalloped, with bulbs that chase round it. */
function awning(r: Rig, s: Look, party: boolean) {
  for (let i = 0; i < 9; i++) {
    const c = i & 1 ? WHITE : RED;
    r.push()
      .move((i - 4) * 0.58, 3.95, -0.1)
      .rx(0.12)
      .box(0.58, 0.08, 2.7, c)
      .box(0.58, 0.22, 0.06, c, 0, -0.12, 1.36)
      .box(0.34, 0.1, 0.06, c, 0, -0.27, 1.36)
      .pop();
  }
  for (let i = 0; i < 18; i++) {
    const on = party ? (Math.floor(s.age * 12 + i) & 1) === 1 : Math.floor(s.now * 4 + i) % 3 === 0;
    s.lit(on).box(0.09, 0.09, 0.07, on ? '#fff3b0' : '#c9a860', (i - 8.5) * 0.29, 3.93 - (i & 1) * 0.02, 1.34);
  }
  s.lit(false);
}
/** A teddy bear hung up either side. */
function prizes(r: Rig) {
  for (const x of both) {
    const fur = x > 0 ? TEAL : PURPLE;
    r.push().move(x * 2.02, 2.35, 0.6);
    ball(r, 0.17, fur, 0, 0, 0);
    ball(r, 0.13, fur, 0, 0.24, 0);
    r.box(0.1, 0.08, 0.06, CREAM, 0, 0.21, 0.13);
    for (const e of both)
      r.box(0.08, 0.08, 0.05, fur, e * 0.1, 0.37, 0)
        .box(0.03, 0.03, 0.02, INK, e * 0.05, 0.27, 0.14)
        .box(0.08, 0.14, 0.08, fur, e * 0.14, -0.16, 0.06);
    r.pop();
  }
}

export const gallery: Kind = {
  name: 'shooting gallery',
  big: true,
  where: [{ n: 1, at: ['Boardwalk Park'], room: 2.75, tall: 5 }],
  holds: (t, clock) => [
    ...Array.from({ length: DUCKS }, (_, i): Hold => {
      if ((t.n >> i) & 1) return GONE;
      const [x, y, z] = duckAt(i, clock);
      return [x, y + 0.2, z, 0.5, 0.46, 0.14];
    }),
    [0, 1.6, -1.15, 5, 3.2, 0.2],
    [0, 0.5, 0.75, 4.8, 1, 0.5],
  ],
  solid: [-1.95, -0.98, 0, 0.98, 1.95].map(x => [x, -0.15, 0.95, 3.4] as const),
  rest: 0.04,
  size: 3.4,
  tall: 5,
  shade: 0,
  seen: 150,
  clean: true,
  does(t, _, on, w) {
    // The boards behind only knock, and so does everything once the prize is won and until they come up again.
    if (on >= DUCKS || t.n === SHOT) return;
    if (!t.n) t.mind[0] = w.host.ticks + TIME / TICK;
    t.n |= 1 << on;
    if (t.n !== SHOT) return;
    t.mind[0] = w.host.ticks + REST / TICK;
    w.pay(t, ...(t.gave++ ? [w.pick(SMALL)] : [w.pick(GOOD), 'grenades' as const, 'paint' as const]));
  },
  /** Up they all come again once the time is out. */
  turn(t, w) {
    if (t.n && w.host.ticks > t.mind[0]) {
      const won = t.n === SHOT;
      t.n = 0;
      t.on = won ? AGAIN : TIMED_OUT;
      t.t = w.host.ticks;
      w.tell(t);
    }
  },
  look(r, s) {
    const party = s.n === SHOT && s.age < REST;
    booth(r);
    waves(r, s.now);
    for (let i = 0; i < DUCKS; i++) duckNow(r, s, i);
    board(r, s, party);
    awning(r, s, party);
    prizes(r);
  },
  hear(s, fx) {
    if (s.n === SHOT) {
      fx.play(sounds.after([0, sounds.tin], [0.1, sounds.fanfare(true)], [0.4, sounds.bell(7)]), 1.6, 160);
      for (let i = 0; i < 6; i++) fx.burst((i - 2.5) * 0.8, 3.2, 1.2, PARTY[i], 10, 1.8);
    } else if (s.on === TIMED_OUT) fx.play(sounds.after([0, sounds.sorry], [0.7, sounds.winding(0.5)]), 0.8, 60);
    else if (s.on === AGAIN) fx.play(sounds.winding(0.5), 0.8, 50);
    else if (s.on >= DUCKS) {
      fx.play(sounds.wood, 0.8);
    } else {
      let n = 0;
      for (let i = 0; i < DUCKS; i++) n += (s.n >> i) & 1;
      fx.play(sounds.after([0, sounds.tin], [0.03, sounds.ding(n + 1)]), 1, 80);
    }
  },
};
