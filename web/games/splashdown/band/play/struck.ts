// What those that are struck play: the washboard, the steel pan and the drums.
import type { Drum } from '../../sound/bank.ts';
import { PART, isLine } from '../../sound/score.ts';
import { beat, beside, feel, stepOf, tune, within, type Write } from './tune.ts';

/** What the other hand taps, from looking down to looking right up. */
const TAPS: readonly Drum[] = ['cajonHigh', 'wood2', 'claves', 'triangleMute'];
/** Thimbles down the ribs. Up high it is all bells and tins, down low the frame is thumped. */
export const washboard: Write = (p, h, _, s) => {
  const rib: Drum = h.high > 0 ? 'shake2' : 'cabasa';
  const tap = TAPS[Math.max(-1, h.high) + 1];
  const k = (Math.floor(p.n / 2) + h.salt) % 3;
  if (h.busy === 0) {
    beat(
      p,
      s,
      rib,
      ['..x...x...x...x.', '....X.x.....X.x.', '..x.X.....x.X...'][k],
      ['..x..x..x..x', '...X.x...X.x', '..xX....xX..'][k],
      0.3,
    );
    beat(p, s, tap, 'x.......x.......', 'x.....x.....', 0.14);
  } else if (h.busy === 1) {
    beat(
      p,
      s,
      rib,
      ['x.xxX.xxx.xxX.xx', 'x.x.X.xxx.x.X.xx', 'xxx.X.xxxxx.X.x.'][k],
      ['x.xX.xx.xX.x', 'x.xXxxx.xX.x', 'xxxX.xxxxX.x'][k],
      0.3,
    );
    beat(
      p,
      s,
      tap,
      ['x.....x...x.....', 'x..x..x.....x...', 'x...x.....x..x..'][k],
      ['x....x..x...', 'x.x...x.x...', 'x..x.....x.x'][k],
      0.17,
    );
  } else {
    beat(p, s, rib, 'XxxxXxxxXxxxXxxx', 'XxxXxxXxxXxx', 0.28);
    beat(
      p,
      s,
      tap,
      ['x..x..x..x..x.x.', 'x..x..x...x.xx..', 'x.xx..x..x..x.xx'][k],
      ['x.xx..x.xx.x', 'x.xx.xx..x.x', 'xx.x.xxx.x.x'][k],
      0.2,
    );
    beat(p, s, h.high < 0 ? 'cajon' : 'wood', '....X.......X...', '...X.....X..', 0.24);
  }
  if (h.high < 0) beat(p, s, 'cajon', 'X.......X.......', 'X.....X.....', 0.26);
  if (p.bar === 3) {
    p.hit('guiro', 2 + (h.busy ? 1 : 0), 0.16);
    if (h.busy) p.hit(h.high > 0 ? 'finger' : 'triangleMute', 3.5, 0.1);
  }
};

/** The tune rung out, with the long notes rolled; and in between it threes and a two, as anyone on a beach would. */
export const pan: Write = (p, h, c, s) => {
  const mid = stepOf(p, 74);
  const per = feel(s);
  if ((h.busy === 1 && !isLine(p.part)) || (h.busy === 2 && h.leads < 2 && !isLine(p.part))) {
    const top = 67 + h.high * 4;
    const way = [
      [0, 1, 2, 1, 2, 3, 2, 1],
      [2, 1, 0, 2, 1, 3, 2, 1],
      [0, 2, 1, 3, 2, 4, 3, 1],
    ][(Math.floor(p.n / PART) + h.salt) % 3];
    const on = per === 3 ? [0, 2, 3, 5, 6, 7, 9, 11] : [0, 3, 6, 8, 11, 14];
    on.forEach((q, k) => {
      p.put('steelpan', p.tone(way[k % 8], top, q / per), q / per, 0.9, k ? 0.36 : 0.46);
      if (h.busy === 2 && k % 2 === 0) p.put('steelpan', p.tone(way[k % 8] + 1, top, q / per), q / per, 0.9, 0.26);
    });
    if (h.busy === 2) {
      for (const q of per === 3 ? [1, 4, 8, 10] : [2, 5, 10, 13])
        p.put('steelpan', p.tone(0, top - 7, q / per), q / per, 0.4, 0.2);
    }
    return;
  }
  for (const x of tune(p, h, c, s, mid)) {
    const n = within(p.deg(x.deg), 55, 91);
    p.put('steelpan', n, x.at, Math.max(1, x.d * 1.3), 0.5);
    if (x.d >= 1.4) {
      for (let k = 1; k < (x.d - 0.5) * 8; k++)
        p.put(
          'steelpan',
          k % 2 ? within(p.deg(beside(c, x.at, x.deg, -1)), 55, 91) : n,
          x.at + 0.4 + k / 8,
          0.3,
          0.13 + 0.03 * (k % 2),
        );
    }
  }
};

/** From a slow heart to a storm. Looking down they are on the great drum, and up on the little ones and the logs. */
export const drums: Write = (p, h, _, s) => {
  const big: Drum = h.high < 0 ? 'taiko' : 'tom';
  const mid: Drum = h.high < 0 ? 'tom' : h.high > 0 ? 'conga' : 'tomHigh';
  const small: Drum = h.high > 0 ? 'congaHigh' : h.high < 0 ? 'log' : 'logHigh';
  const k = (Math.floor(p.n / 2) + h.salt) % 3;
  if (h.busy === 0) {
    beat(
      p,
      s,
      big,
      ['X.......X.x.....', 'X.....x.X.......', 'X...x...X.......'][k],
      ['X.....X.x...', 'X....xX.....', 'X..x..X.....'][k],
      0.5,
    );
    beat(
      p,
      s,
      small,
      ['....x.......x.x.', '....x..x....x...', '..........x...x.'][k],
      ['...x.....x.x', '...x.x...x..', '........x..x'][k],
      0.24,
    );
  } else if (h.busy === 1) {
    beat(
      p,
      s,
      big,
      ['X..x..X...x.X...', 'X..x..x.X..x....', 'X.....X.X.x.....'][k],
      ['X..x.xX.....', 'X....xX..x..', 'X.x...X.x...'][k],
      0.5,
    );
    beat(
      p,
      s,
      mid,
      ['....X.......X..x', '....X..x....X...', '...xX......xX...'][k],
      ['...X.....X.x', '...X.x...X..', '...X..x..X..'][k],
      0.38,
    );
    beat(p, s, small, '..x.x.xx..x.x.xx', '.xx.xx.xx.xx', 0.2);
  } else {
    beat(p, s, big, 'X..X..X.X..X..X.', 'X..X..X..X.X', 0.5);
    beat(
      p,
      s,
      mid,
      ['..x.X.xx..x.X.xX', 'x.xxX.x.x.xxX.xx', '.xx.X.xx.xx.X.xx'][k],
      ['.xxX.x.xxX.x', 'x.xXx.x.xXxx', '..xX.xx.xXxx'][k],
      0.36,
    );
    beat(p, s, small, 'xXxxxXxxxXxxxXxx', 'xXxxXxxXxxXx', 0.22);
    beat(p, s, 'taiko2', 'X.......X.......', 'X.....X.....', 0.3);
  }
  // Round the drums and home.
  if (p.bar === 3) {
    beat(p, s, mid, h.busy ? '........x.x.xxxX' : '............x.xX', h.busy ? '......x.xxxX' : '.........xxX', 0.4);
    if (h.busy) beat(p, s, big, '............X...', '.........X..', 0.4);
  }
  if (p.bar === 0 && Math.floor(p.n / PART) % 2 === 0) p.hit(h.busy === 2 ? 'gong' : 'gongLow', 0, 0.16);
};
