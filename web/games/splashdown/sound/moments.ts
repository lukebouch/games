// Music for what is going on, whoever's district it is in, and how to ask for it.
//
// Anything in the game can ask: call `want('wave', 0.4)` each frame for as long as it lasts, with how far along or how
// near it is, from 0 to 1. The music turns to it at the next bar line and grows with that number.
// Stop asking and it goes back to the district's own by itself. If several are wanted at once, the one lowest in PIECES
// plays. To add one, write it in PIECES.
import type { Chords, Page } from './score.ts';

/**
 * `over` is for one laid over the district's own music, which plays on a little quieter, and must keep to its chords.
 * `bar` counts from when it began, and `level` is what was asked for.
 */
type Piece = { name: string; chords: Chords; over?: true; play(p: Page, bar: number, level: number): void };
const T = 1 / 3;
const climb = (p: Page, i: number, of: readonly number[], per: number) => of[(p.n * per + i) % of.length];
/** The tune's own first notes, which most of these are made of. */
const CALL = '0:1 4:1 9:2';

const pieces = <M extends string>(all: Record<M, Piece>) => all;
export const PIECES = pieces({
  /**
   * On the train: brushes that go at the wheels' own pace, a banjo that won't sit still, and a mouth organ that has
   * heard the whistle.
   */
  train: {
    name: 'On the train',
    chords: [0, 3, 0, [1, 4]],
    play(p, bar, level) {
      const roll = p.pick(
        [
          [0, 2, 4, 1, 3, 5, 2, 4],
          [0, 3, 1, 4, 2, 5, 3, 4],
        ],
        1,
      );
      const loud = 0.5 + 0.5 * level;
      const half = bar % 16 < 8;
      p.beat('brush', 'X.xxX.xxX.xxX.xx', 4, 0.075 * loud, 0.1);
      p.beat('brush2', '....X.......X...', 4, 0.07 * loud, -0.1);
      if (level > 0.5) p.beat('cajon', 'x.......x..x....', 4, 0.11);
      for (let k = 0; k < 16; k++) {
        if (k % 8 !== 7) p.put('banjo', p.tone(roll[k % 8], 55, k / 4), k / 4, 0.4, (k % 4 ? 0.09 : 0.14) * loud, 0.35);
      }
      p.put('bass', p.low(33), 0, 0.9, 0.34);
      p.put('bass', p.low(33, 2, true), 2, 0.9, 0.3);
      for (const at of [1, 3]) p.strum('steel', 55, at, 0.2, 0.11, -0.35, 3, 0.01);
      p.hold('strings', 57, 0.07);
      if (bar >= 2)
        p.sing(
          half ? 'harmonica' : 'fiddle',
          [
            '0:1 4:1 9:1.5 8:.5',
            '7:1.5 5:.5 3:2',
            '4:1 2:.5 0:.5 2:1 4:1',
            p.round % 2 ? '3:1 5:1 4:2' : '5:1 3:1 1:2',
          ][p.bar],
          1,
          half ? 0.38 : 0.42,
          half ? 0.15 : -0.15,
        );
      // Two of its notes at once, long and then short, as the engine's are.
      if (bar % 8 === 1) {
        for (const d of [4, 7]) {
          p.put('harmonica', p.deg(d, 0), 1, 1.3, 0.16, 0.4);
          p.put('harmonica', p.deg(d, 0), 2.6, 0.9, 0.13, 0.4);
        }
      }
    },
  },
  /** Something odd is afoot: this match's surprise. Tiptoes, and the tune played with a straight face. */
  surprise: {
    name: 'A surprise',
    chords: [0, 1, [0, 3], 4],
    play(p) {
      for (let k = 0; k < 4; k++) {
        p.put('pizz', k % 2 ? p.low(40, k, true) : p.low(40, k), k, 0.4, 0.3, -0.2);
        p.strum('pizz', 62, k + 0.5, 0.3, 0.13, 0.3, 3, 0);
      }
      const line = [
        '0:.5 _:.5 4:.5 _:.5 9:.5 8:.5 _:1',
        '7:.5 _:.5 5:.5 _:.5 4:.5 5:.5 4:1',
        '2:.5 _:.5 4:.5 _:.5 5:.5 7:.5 5:.5 7:.5',
        '8:.5 9:.5 8:.5 6:.5 4:1 _:1',
      ][p.bar];
      p.sing('clarinet', line, 0, 0.4, 0.15, 0.55);
      if (p.round % 2 || p.part === 'b') p.sing('balafon', line, 1, 0.26, -0.3, 0.8);
      p.beat('wood', 'X...x...X...x.x.', 4, 0.09, 0.4);
      p.beat('triangleMute', '..x...x...x...x.', 4, 0.04, -0.4);
      if (p.bar === 3) p.hit('flexatone', 3, 0.07, 0.3);
    },
  },
  /** The last few: low strings that won't sit down, and the tune turned dark, a piece at a time. */
  last: {
    name: 'The last few left',
    chords: [5, 5, 3, 4],
    play(p, bar, level) {
      const line = [0, 0, 7, 0, 5, 0, 4, 2];
      const up = p.bar === 1 || p.bar === 3;
      for (let k = 0; k < 16; k++) {
        const s = line[k % 8];
        if (k % 2 === 0 || level > 0.4)
          p.put('spicc', p.low(38, k / 4) + (s === 0 ? 0 : s === 7 ? 12 : 7), k / 4, 0.22, k % 4 ? 0.17 : 0.28, -0.25);
      }
      p.put('strings', p.low(36), 0, 4, 0.2);
      if (bar >= 4) p.hold('strings', 60, 0.11);
      p.beat('taiko', up ? 'X.....x...x.x.x.' : 'X.....x.........', 4, 0.32);
      p.beat('wood', '....x.......x...', 4, 0.08, 0.3);
      if (level > 0.4) p.beat('tomHigh', '......x.......xx', 4, 0.14, 0.3);
      if (bar % 8 >= 4)
        p.sing(
          bar % 16 < 8 ? 'horn' : 'trumpet',
          ['0:1 4:1 9:2', '7:1.5 5:.5 4:2', '5:1 7:1 10:2', '8:3 _:1'][p.bar],
          bar % 16 < 8 ? 0 : 1,
          bar % 16 < 8 ? 0.42 : 0.26,
          0.15,
        );
      else if (up) p.sing('trombone', '_:2 2:1 4:1', 0, 0.22, 0.2);
      if (p.bar === 0) p.hit('cymbal', 0, 0.08);
      if (p.bar === 3) p.hit('swell', 1.6, 0.07);
    },
  },
  /** A legend is near: something very big, in no hurry. */
  beast: {
    name: 'A legendary beast',
    chords: [5, 5, 3, 4],
    play(p, bar, level) {
      const loud = 0.6 + 0.4 * level;
      p.hit('taiko', 0, 0.4 * loud);
      p.hit('taiko', 1.5, 0.22 * loud);
      p.hit('taiko', 2, 0.32 * loud);
      if (level > 0.5) p.beat('taiko2', '..........x.x.xX', 4, 0.2 * loud, 0.2);
      for (const [at, d] of [
        [0, 1.4],
        [2, 1.7],
      ]) {
        p.put('trombone', p.low(38, at), at, d, 0.36 * loud, -0.2);
        p.put('trombone', p.low(45, at, true), at, d, 0.24 * loud, 0.2);
      }
      p.put('strings', p.low(36), 0, 4, 0.24 * loud);
      p.hold('choir', 55, 0.13 * loud);
      if (bar % 2 === 1 || level > 0.6)
        p.sing(
          'horn',
          ['5:1.5 4:.5 5:2', '_:1 0:1 4:1 5:1', '7:1.5 5:.5 3:2', '4:1 5:1 6:2'][p.bar],
          0,
          0.4 * loud,
          0.1,
        );
      if (bar === 0) p.hit('gong', 0, 0.22);
      if (p.bar === 3) p.hit('swell', 1.6, 0.12 * loud);
    },
  },
  /** The great wave: a tide of strings that climbs, and drums that come faster the nearer it is. */
  wave: {
    name: 'The great wave',
    chords: [5, 3, 1, 4],
    play(p, bar, level) {
      const loud = 0.45 + 0.55 * level;
      const per = level > 0.7 ? 4 : level > 0.35 ? 3 : 2;
      p.put('strings', p.low(36), 0, 4, 0.34 * loud);
      p.hold('strings', 48 + Math.min(17, bar * 2), 0.17 * loud);
      // It rolls up and falls back twice a bar, and a little higher each bar.
      for (let k = 0; k < 4 * per; k++) {
        const at = k / per;
        const swell = 0.5 + 0.5 * (1 - Math.abs((at % 2) - 1));
        p.put(
          'spicc',
          p.tone(climb(p, k, [0, 1, 2, 3, 4, 3, 2, 1], 4 * per), 43 + (level > 0.5 ? 5 : 0), at),
          at,
          0.28,
          0.32 * loud * swell,
          -0.25,
        );
      }
      p.beat('taiko', level > 0.5 ? 'X..xX..xX..xX.xx' : 'X.......X.....x.', 4, 0.36 * loud);
      if (level > 0.6) p.beat('tom', 'x.xx.xx.x.xxxxxx', 4, 0.22 * loud, 0.25);
      if (level > 0.25) p.sing('horn', ['5:3 7:1', '10:4', '8:3 7:1', '6:2 8:2'][p.bar], 0, 0.36 * loud, 0.1);
      if (level > 0.6) p.sing('trombone', ['5:3 7:1', '3:4', '1:3 3:1', '4:4'][p.bar], -1, 0.34, -0.2);
      if (p.bar % 2 === 1) p.hit('swell', 1.6, 0.06 + 0.14 * level);
      if (p.bar === 0) p.hit('cymbal', 0, 0.07 + 0.08 * level);
    },
  },
  /**
   * A twister about: strings that go round and round and never come to rest, and brass underneath like something on
   * rails.
   */
  twister: {
    name: 'The twister',
    chords: [5, 3, 4, 5],
    play(p, bar, level) {
      const loud = 0.45 + 0.55 * level;
      const per = level > 0.6 ? 4 : 3;
      const turn = [0, 1, 2, 3, 4, 3, 2, 1];
      // The same few notes, one step further round each time, so that no two bars begin alike.
      for (let k = 0; k < 4 * per; k++) {
        const at = k / per;
        p.put(
          'spicc',
          p.tone(turn[(k + bar) % 8], 45 + (level > 0.5 ? 5 : 0), at),
          at,
          0.26,
          (k % per ? 0.17 : 0.28) * loud,
          0.5 * (k % 8 < 4 ? (k % 4) / 2 - 0.75 : 0.75 - (k % 4) / 2),
        );
      }
      p.put('trombone', p.low(38), 0, 3.6, 0.3 * loud, -0.2);
      p.put('strings', p.low(36), 0, 4, 0.3 * loud);
      if (level > 0.3) p.hold('choir', 55, 0.12 * loud);
      p.beat('taiko', level > 0.5 ? 'X.xX..X.X.xX..Xx' : 'X.....X.....X...', 4, 0.34 * loud);
      if (level > 0.6) p.beat('snare', '..x...x...x.x.xx', 4, 0.09 * loud, 0.25);
      if (level > 0.25 && bar % 2 === 1)
        p.sing('horn', ['5:2 7:2', '3:1 5:1 7:2', '6:2 4:2', '5:3 4:1'][p.bar], 0, 0.36 * loud, 0.1);
      if (p.bar === 3) p.hit('swell', 1.6, 0.07 + 0.13 * level);
      if (p.bar === 0) p.hit('cymbal', 0, 0.06 + 0.08 * level);
    },
  },
  /** An avalanche: one long fall, all of it downhill, over drums that tumble after each other. */
  avalanche: {
    name: 'The avalanche',
    chords: [5, 4, 3, 4],
    play(p, bar, level) {
      const loud = 0.5 + 0.5 * level;
      for (let k = 0; k < 16; k++) {
        const at = k / 4;
        p.put(
          'spicc',
          p.tone([5, 4, 3, 2, 4, 3, 2, 1][k % 8], 45, at),
          at,
          0.24,
          (k % 4 ? 0.18 : 0.3) * loud,
          0.3 - (k % 8) * 0.08,
        );
      }
      p.put('strings', p.low(36), 0, 4, 0.34 * loud);
      p.put('trombone', p.low(38), 0, 1.8, 0.34 * loud, -0.2);
      p.put('trombone', p.low(38, 2), 2, 1.8, 0.34 * loud, 0.2);
      p.beat('taiko', 'X..x..X.xxX.x.xx', 4, 0.38 * loud);
      p.beat('tom', level > 0.4 ? 'xxx.xx.xxx.xxxxx' : 'x...x...x...x.xx', 4, 0.2 * loud, 0.25);
      if (level > 0.35)
        p.sing('horn', ['9:1 7:1 5:2', '8:1 6:1 4:2', '7:1 5:1 3:2', '6:1 5:1 4:2'][p.bar], 0, 0.36 * loud, 0.1);
      if (bar === 0) p.hit('gong', 0, 0.2);
      if (p.bar === 3) p.hit('swell', 1.6, 0.08 + 0.12 * level);
    },
  },
  /** Head under water: the tune at half its pace, all glass. The player muffles it besides. */
  deep: {
    name: 'Under water',
    chords: [0, 0, 3, 3],
    play(p, bar) {
      p.put('strings', p.low(36), 0, 4, 0.2);
      p.hold('choir', 53, 0.15);
      p.hold('strings', 60, 0.1, 2);
      const line = ['0:2 4:2', '9:3 8:1', '7:2 5:2', '4:4', '5:2 4:2', '2:3 1:1', '0:4', '_:4'][bar % 8];
      p.sing('vibes', line, 1, 0.42, 0.1, 1.5);
      [0, 2, 4, 5, 4, 2].forEach((i, k) =>
        p.put('harp', p.tone(i, 50, k * 2 * T), k * 2 * T, 3, 0.15, k % 2 ? 0.4 : -0.4),
      );
      if (p.chance() < 0.4) p.hit('tree', 1, 0.04, 0.4);
    },
  },
  /** In the plane: a snare on the edge of its seat, and the tune's first notes, reaching higher each time. */
  plane: {
    name: 'In the plane',
    chords: [5, 3, 0, 4],
    play(p, bar) {
      const full = bar >= 4;
      p.beat('snare', p.bar === 3 ? 'X.xxx.xxX.xxxxxx' : 'X.xxx.x.X.xxx.x.', 4, full ? 0.13 : 0.08, 0.2);
      p.hit('boom', 0, 0.28);
      p.hit('boom', 2.5, 0.16);
      for (let k = 0; k < 8; k++)
        p.put('spicc', k % 4 === 3 ? p.low(40, k / 2, true) : p.low(38, k / 2), k / 2, 0.3, k % 2 ? 0.18 : 0.26, -0.25);
      p.hold('strings', 55, full ? 0.15 : 0.1);
      p.put('strings', p.low(38), 0, 4, 0.16);
      if (full)
        p.sing(
          'horn',
          bar % 8 < 4
            ? ['0:1 4:1 5:2', '0:1 4:1 7:2', '2:1 4:1 9:2', '8:4'][p.bar]
            : [CALL, '7:1.5 5:.5 4:2', '5:1 7:1 9:2', '11:2 8:2'][p.bar],
          0,
          0.44,
          0.1,
        );
      else if (p.bar % 2) p.sing('horn', '_:2 4:1 5:1', 0, 0.26, 0.1);
      if (p.bar === 3) {
        for (const [at, g] of [
          [2, 0.12],
          [2.5, 0.16],
          [3, 0.2],
          [3.5, 0.26],
        ])
          p.put('timpani', p.low(38), at, 0.6, g);
      }
    },
  },
  /** Falling: everything lets go but one high held chord and a pulse, waiting for the canopy. */
  fall: {
    name: 'Falling',
    chords: [4, 4, 4, 4],
    play(p, bar) {
      p.hold('strings', 74, 0.14, 2);
      p.put('strings', p.low(38), 0, 4, 0.2);
      p.beat('tom', 'X.x.....X.x.....', 4, 0.24);
      for (let k = 0; k < 8; k++) p.put('spicc', p.low(45), k / 2, 0.28, 0.14 + 0.012 * k, -0.2);
      if (bar % 2 === 0) p.hit('swell', 1.6, 0.1);
    },
  },
  /** Under the canopy: the tune at its widest, with the whole island laid out below. */
  canopy: {
    name: 'Under the canopy',
    chords: [0, 3, 5, 4],
    play(p, bar) {
      p.hold('strings', 57, 0.17);
      p.put('strings', p.low(38), 0, 4, 0.2);
      for (let k = 0; k < 12; k++)
        p.put('harp', p.tone([0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1][k], 50, k * T), k * T, 1.6, k % 3 ? 0.13 : 0.2, 0.3);
      const half = bar % 8 < 4;
      const line = half
        ? ['0:1 4:1 9:1.5 8:.5', '7:1.5 5:.5 4:2', '2:1 4:1 5:1 7:1', '8:4']
        : ['0:1 4:1 9:1.5 8:.5', '7:1.5 5:.5 4:2', '5:1 7:1 9:1.5 7:.5', '8:2 11:2'];
      p.sing('strings', line[p.bar], 1, 0.36, -0.1, 1);
      p.sing(
        p.pick(['flute', 'horn'] as const, 9),
        line[p.bar],
        p.pick(['flute', 'horn'] as const, 9) === 'flute' ? 1 : 0,
        0.24,
        0.15,
      );
      p.put('bass', p.low(33), 0, 3, 0.3);
      if (p.bar === 0) {
        p.hit('cymbal', 0, 0.09);
        p.put('timpani', p.low(38), 0, 2, 0.24);
      }
      if (bar === 0) p.hit('tree', 0, 0.07, 0.4);
    },
  },
  /** Won: the tune's own end, with everything there is. It settles if there is longer to fill. */
  won: {
    name: 'Winning',
    chords: [0, [3, 4], 0, [3, 0]],
    play(p, bar) {
      if (bar < 2) {
        const line = ['0:.5 4:.5 9:1.5 8:.5 9:1', '10:1 12:1 11:2'][bar];
        p.sing('trumpet', line, 1, 0.46, 0.15);
        p.sing('horn', line, 0, 0.44, -0.2);
        p.sing('strings', line, 1, 0.26);
        p.beat('snare2', bar ? 'X...X...X.xxxxxx' : 'X.xxX...X.xxX.x.', 4, 0.17, 0.2);
      } else if (bar === 2) {
        for (const [i, o, g] of [
          ['trumpet', 1, 0.36],
          ['horn', 0, 0.4],
          ['strings', 1, 0.3],
        ] as const)
          p.put(i, p.deg(7, o), 0, 4, g, o ? 0.15 : -0.2);
        p.put('trumpet', p.deg(4, 1), 0, 4, 0.24, 0.3);
        for (let k = 0; k < 8; k++) p.put('glock', p.tone(k, 72), 0.5 + k * T, 2, 0.1, 0.3);
      } else {
        p.sing(
          bar % 8 < 4 ? 'horn' : 'flute',
          ['0:1 4:1 9:2', '7:1.5 5:.5 4:2', '5:1 4:1 2:1 1:1', '0:4'][bar % 4],
          bar % 8 < 4 ? 0 : 1,
          0.3,
        );
        [0, 2, 3, 4, 3, 2, 3, 2].forEach((i, k) =>
          p.put('harp', p.tone(i, 50, k / 2), k / 2, p.ring(k / 2, 2), 0.18, 0.3),
        );
      }
      p.hold('strings', 57, bar < 3 ? 0.2 : 0.12);
      p.put(bar < 3 ? 'trombone' : 'strings', p.low(38), 0, 4, bar < 3 ? 0.32 : 0.16);
      if (bar < 3) {
        for (const at of bar < 2 ? [0, 2, 3] : [0]) {
          p.put('timpani', p.low(38, at), at, 1, 0.4);
          p.hit('boom', at, 0.3);
        }
        p.hit('crash', 0, bar === 1 ? 0.08 : 0.15);
      }
    },
  },
  /** Out, or beaten: the tune's answer by itself, gently. There is always the next match. */
  lost: {
    name: 'Losing',
    chords: [5, 3, [1, 4], 0],
    play(p, bar) {
      p.sing(
        'piano',
        ['0:1 4:1 9:1.5 8:.5', '7:1.5 5:.5 4:2', '5:1 4:.5 2:.5 1:1 2:1', '0:4'][bar % 4],
        1,
        0.5,
        0.05,
        1.3,
      );
      [0, 2, 3, 2].forEach((i, k) => p.put('guitar', p.tone(i, 48, k), k, 1.8, 0.24, -0.2));
      p.hold('strings', 55, 0.13);
      p.put('strings', p.low(38), 0, 4, 0.14);
    },
  },
});
export type Moment = keyof typeof PIECES;
export const MOMENTS = Object.keys(PIECES) as Moment[];

/** How long after it was last asked for a moment is still wanted, in seconds, so that a slow frame doesn't end it. */
const LINGER = 0.5;
const asked = new Map<Moment, { level: number; at: number }>();
const clock = () => performance.now() / 1000;
/** Asks for a moment's music, this frame. `level`, from 0 to 1, is how far along, how near or how fierce it is. */
export function want(moment: Moment, level = 1, now = clock()) {
  const a = asked.get(moment);
  if (a) {
    a.level = level;
    a.at = now;
  } else {
    asked.set(moment, { level, at: now });
  }
}
/** What is wanted now: the lowest in PIECES of all that have been asked for lately. */
export function wanted(now = clock()): { moment: Moment; level: number } | null {
  let best = -1;
  let level = 0;
  for (const [m, a] of asked) {
    const i = MOMENTS.indexOf(m);
    if (now - a.at < LINGER && i > best) {
      best = i;
      level = a.level;
    }
  }
  return best < 0 ? null : { moment: MOMENTS[best], level };
}
/** Forgets all of it, between matches. */
export const unask = () => asked.clear();
