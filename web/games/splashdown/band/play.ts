// What someone who picks up an instrument plays: one more part for the island's own band (sound/), written a bar at a
// time in the key, the chords and the feel of whatever music is on, so that nobody can play a wrong note.
// Pure functions of the match, the bar, the music and how they are playing, like sound/score.ts, so that every browser
// that hears the same music hears the same part, and a script can render it.
import { random } from '../../../shared/music.ts';
import { clamp } from '../../../kit/math.ts';
import { DRUMS, type Drum } from '../sound/bank.ts';
import { BEATS } from '../sound/music.ts';
import { PIECES } from '../sound/moments.ts';
import type { District } from '../sound/regions.ts';
import {
  PART,
  Page,
  chordAt,
  chordOf,
  isLine,
  partFor,
  sung,
  type Chord,
  type Instrument,
  type Note,
  type Scene,
} from '../sound/score.ts';
import { THEMES } from '../sound/themes.ts';
import { ABOUT, type Kind } from './kinds.ts';

/**
 * How they are playing: `high` is how far up they look, -2 to 2, `busy` 0 for gently, 1, or 2 for all they have, and
 * `salt` a number that is this player's and this time's own. `leads` is how many who take the tune are playing
 * together, and `turn` which of them this is. `many` is everyone playing together.
 */
export type Hand = { high: number; busy: number; salt: number; leads: number; turn: number; many: number };
export const ALONE: Hand = { high: 0, busy: 1, salt: 1, leads: 1, turn: 0, many: 1 };
type Hit = { deg: number; at: number; d: number };
type Write = (p: Page, h: Hand, c: Chord, s: Scene) => void;

/** Where a beat goes in threes. Everywhere else it goes in fours. */
const THREES: readonly District[] = ['fair', 'coast', 'swamp'];
const alone = (s: Scene) => !!s.moment && !PIECES[s.moment].over;
/** How many parts a beat of the music there has. */
export const feel = (s: Scene) => (!alone(s) && THREES.includes(s.at) ? 3 : 4);
/** The step of the scale in the chord that is nearest `to`. */
function onto(c: Chord, beat: number, to: number) {
  const root = chordAt(c, beat);
  let best = root;
  let d = Infinity;
  for (const k of [0, 2, 4]) {
    const s = root + k + 7 * Math.round((to - root - k) / 7);
    if (Math.abs(s - to) < d) {
      d = Math.abs(s - to);
      best = s;
    }
  }
  return best;
}
/** The next one of the chord up, or down, that is at least two steps off. */
function beside(c: Chord, beat: number, from: number, way: 1 | -1) {
  let to = from + 2 * way;
  while (((((to - chordAt(c, beat)) % 7) + 7) % 7) % 2 || (((to - chordAt(c, beat)) % 7) + 7) % 7 > 4) to += way;
  return to;
}

/**
 * Rhythms for making a tune up as they go, how long each note is in parts of a beat, by how busily they play: in fours,
 * and in threes.
 */
const FOURS: readonly (readonly (readonly number[])[])[] = [
  [
    [8, 8],
    [12, 4],
    [6, 2, 8],
    [4, 4, 8],
    [10, 6],
  ],
  [
    [4, 2, 2, 4, 4],
    [6, 2, 4, 4],
    [2, 2, 4, 2, 2, 4],
    [6, 2, 6, 2],
    [3, 3, 2, 4, 4],
  ],
  [
    [2, 1, 1, 2, 2, 2, 1, 1, 4],
    [1, 1, 1, 1, 2, 2, 1, 1, 1, 1, 2, 2],
    [3, 3, 2, 1, 1, 1, 1, 4],
    [2, 2, 1, 1, 2, 1, 1, 2, 2, 2],
  ],
];
const TRIPLES: typeof FOURS = [
  [
    [6, 6],
    [9, 3],
    [4, 2, 6],
    [3, 3, 6],
  ],
  [
    [2, 1, 3, 2, 1, 3],
    [3, 2, 1, 6],
    [2, 1, 2, 1, 3, 3],
    [4, 2, 4, 2],
  ],
  [
    [1, 1, 1, 2, 1, 1, 1, 1, 3],
    [2, 1, 1, 1, 1, 2, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 2, 1, 3],
  ],
];
/**
 * A bar of a tune made up about step `mid` of the scale. A phrase is four bars that ask and answer: the first and third
 * go alike, and so do the others, but that the last comes to rest.
 */
function made(p: Page, h: Hand, c: Chord, s: Scene, mid: number, busy: number): Hit[] {
  const per = feel(s);
  const k = Math.floor(p.n / PART);
  const luck = random(Math.imul(p.seed ^ (h.salt * 9176) ^ (k * 131), 0x2545f491) + (p.bar & 1) * 77);
  const all = (per === 3 ? TRIPLES : FOURS)[busy];
  const way = all[Math.floor(luck() * all.length)];
  const out: Hit[] = [];
  let at = 0;
  let deg = onto(c, 0, mid + Math.round((luck() - 0.5) * 4));
  let going = luck() < 0.5 ? 1 : -1;
  for (const long of way) {
    const beat = at / per;
    const d = long / per;
    const strong = at % per === 0;
    // Home by the end of a phrase, and then a breath.
    if (p.bar === 3 && beat >= 2) {
      out.push({ deg: onto(c, 2, mid), at: 2, d: busy ? 1.4 : 1.8 });
      break;
    }
    if (strong) deg = onto(c, beat, deg);
    out.push({ deg, at: beat, d });
    if (Math.abs(deg - mid) > 4) going = deg > mid ? -1 : 1;
    else if (luck() < 0.3) going = -going;
    deg += going * (luck() < 0.22 ? 2 : 1);
    at += long;
  }
  return out;
}
/**
 * What takes the tune plays: the district's own, while there is one, and otherwise one made up. Looking a little up or
 * down puts them a harmony above or below it, and further an octave.
 * Two who both take the tune don't play the same: one has it and the other goes along underneath, and they change over
 * every few bars.
 */
function tune(p: Page, h: Hand, c: Chord, s: Scene, mid: number): Hit[] {
  const { part } = p;
  const line = isLine(part) && !alone(s);
  const second = h.turn > 0;
  const home = mid + (Math.abs(h.high) > 1 ? 7 * Math.sign(h.high) * 0.6 : h.high * 2);
  // Turn about, two bars each, while there is nothing but what they make up. Whoever's turn it isn't holds long notes
  // under it.
  const mine = h.leads < 2 || line || (Math.floor(p.n / 2) + h.turn) % h.leads === 0;
  if (!line) return made(p, h, c, s, mine ? home : home - 3, mine ? h.busy : 0);
  const own = sung(THEMES[s.at].tune[part][p.bar]);
  const mean = own.reduce((sum, x) => sum + x.deg * x.d, 0) / own.reduce((sum, x) => sum + x.d, 0);
  const octave = 7 * Math.round((mid - mean) / 7);
  const apart = clamp(h.high, -1, 1) - (second ? (h.high < 0 ? -1 : 1) : 0);
  const out: Hit[] = [];
  for (const x of own) {
    const deg = x.deg + octave;
    const to = apart > 0 ? beside(c, x.at, deg, 1) : apart < 0 ? beside(c, x.at, deg, -1) : deg;
    out.push({ deg: to + (Math.abs(h.high) > 1 ? 7 * Math.sign(h.high) : 0), at: x.at, d: x.d });
  }
  return h.busy < 2 ? out : adorned(p, c, s, out);
}
/** The same with something going on in every long note: a turn round the one beside it. */
function adorned(p: Page, c: Chord, s: Scene, line: Hit[]): Hit[] {
  const per = feel(s);
  const out: Hit[] = [];
  for (const x of line) {
    if (x.d < 0.9) {
      out.push(x);
      continue;
    }
    const step = 1 / per;
    const n = Math.round(x.d / step);
    const up = p.chance() < 0.6 ? 1 : -1;
    const turn = [0, up, 0, 2 * up, 0, -up];
    for (let k = 0; k < n; k++) {
      const at = x.at + k * step;
      const off = turn[k % turn.length];
      out.push({ deg: k % per === 0 && k ? onto(c, at, x.deg + off) : x.deg + off, at, d: step });
    }
  }
  return out;
}
/** The step of the scale at MIDI note `n`, near enough. */
const stepOf = (p: Page, n: number) => Math.round(((n - p.deg(0)) * 7) / 12);
/** Keeps a note within what an instrument can play, by octaves. */
function within(n: number, low: number, high: number) {
  while (n < low) n += 12;
  while (n > high) n -= 12;
  return n;
}
/** Taps out a rhythm written in fours, or the other written in threes, as the music goes. */
const beat = (p: Page, s: Scene, drum: Drum, fours: string, threes: string, g: number) => {
  if (feel(s) === 3) p.beat(drum, threes, 3, g);
  else p.beat(drum, fours, 4, g);
};
/** Strikes the chord downwards, as fingers do on the way back up the strings. */
function up(p: Page, i: Instrument, floor: number, at: number, d: number, g: number, size = 3) {
  for (let k = 0; k < size; k++) p.put(i, p.tone(size - 1 - k, floor, at), at + k * 0.018, d, g);
}

const PLAYS: Record<Kind, Write> = {
  // Picked, then strummed, then strummed as if to be heard over a party.
  guitar(p, h, c, s) {
    const per = feel(s);
    const floor = 50 + h.high * 3;
    const low = 41 + Math.max(0, h.high) * 2;
    const thumb = (at: number, fifth = false) => p.put('steel', p.low(low, at, fifth), at, p.ring(at, 1.8), 0.34);
    if (h.busy === 0) {
      const ways =
        per === 3
          ? [
              [0, 2, 3, 1, 3, 2],
              [0, 1, 2, 3, 2, 1],
              [0, 3, 2, 1, 2, 3],
            ]
          : [
              [0, 2, 1, 3, 0, 2, 3, 1],
              [0, 1, 3, 2, 0, 3, 2, 1],
              [0, 2, 3, 4, 0, 3, 2, 1],
              [0, 3, 1, 2, 0, 1, 3, 4],
            ];
      const way = ways[(Math.floor(p.n / PART) + h.salt) % ways.length];
      const step = per === 3 ? 1 / 3 : 1 / 2;
      for (let k = 0; k < 4 / step; k++) {
        const at = k * step;
        const on = k % (2 / step) === 0;
        if (on) thumb(at, at === 2);
        else if (p.chance() < 0.93)
          p.put('steel', p.tone(way[k % way.length], floor + 4, at), at, p.ring(at, 1.5), k % 2 ? 0.2 : 0.25);
      }
      if (p.bar === 3 && p.chance() < 0.6) p.put('steel', p.tone(3, floor + 7, 3), 3.5, 1.2, 0.2, 0, -2);
      return;
    }
    thumb(0);
    thumb(2, true);
    const loud = h.busy === 2 ? 0.17 : 0.15;
    const plays =
      per === 3
        ? h.busy === 1
          ? 'D..D.UD..D.U'
          : 'D.UDUUD.UDUU'
        : h.busy === 1
          ? ['D...D.U...U.D.U.', 'D...D.UU..U.D...', 'D...D...D.U.D.U.'][(Math.floor(p.n / 2) + h.salt) % 3]
          : ['D.DUD.DU.UDUD.DU', 'D.DUDUDU.UDUDUDU'][(p.n + h.salt) % 2];
    for (let k = 0; k < plays.length; k++) {
      const at = k / per;
      const back = k % per === 0 && k % (2 * per) === per;
      if (plays[k] === 'D')
        p.strum(
          'steel',
          floor,
          at,
          back ? 0.3 : p.ring(at, h.busy === 2 ? 0.55 : 0.9),
          loud * (back ? 1.15 : k === 0 ? 1 : 0.82),
          0,
          4,
          0.016,
        );
      else if (plays[k] === 'U') up(p, 'steel', floor + 5, at, 0.4, loud * 0.62);
    }
    // On to the next chord by way of the notes between.
    if (p.bar === 3) {
      for (let k = 0; k < 2; k++) p.put('steel', p.deg(onto(c, 3, stepOf(p, low)) + k + 1), 3 + k / 2, 0.45, 0.3);
    }
  },
  // One and five, then a walk, then slapped.
  bass(p, h, c, s) {
    const per = feel(s);
    const floor = 28 + clamp(h.high + 1, 0, 3) * 3;
    const root = stepOf(p, p.low(floor));
    const put = (deg: number, at: number, d: number, g: number, from?: number) =>
      p.put('bass', within(p.deg(deg), 28, 55), at, d, g, 0, from);
    if (h.busy === 0) {
      put(root, 0, p.ring(0, 1.8), 0.52, p.bar === 0 ? -2 : undefined);
      if (p.bar === 3) {
        put(onto(c, 2, root + 4), 2, 0.9, 0.42);
        put(onto(c, 2, root) + 1, 3, 0.9, 0.38);
      } else {
        put(onto(c, 2, root + (p.bar % 2 ? 4 : 0)), 2, 1.7, 0.44);
      }
      return;
    }
    if (h.busy === 1) {
      const walks = [
        [0, 2, 4, 5],
        [0, 4, 2, 1],
        [0, 1, 2, 4],
        [0, 4, 7, 4],
      ];
      const walk = walks[(p.n + h.salt) % walks.length];
      for (let k = 0; k < 4; k++)
        put(k === 2 ? onto(c, 2, root + walk[k]) : k === 0 ? root : root + walk[k], k, 0.88, k % 2 ? 0.42 : 0.5);
      if (p.chance() < 0.5) put(root + walk[3] + 1, 4 - 1 / per, 0.25, 0.26);
      if (per === 3) p.beat('wood2', '..x..x..x..x', 3, 0.05);
      return;
    }
    const line = [0, 7, 2, 4, 5, 4, 2, 1];
    const n = per === 3 ? [0, 2, 3, 5, 6, 8, 9, 11] : [0, 2, 4, 6, 8, 10, 12, 14];
    n.forEach((q, k) => {
      const at = q / per;
      put(
        k === 0 ? root : k % 2 ? root + line[(k + p.n) % 8] : onto(c, at, root + line[k]),
        at,
        0.42,
        k % 2 ? 0.38 : 0.5,
      );
    });
    p.hit('cajonHigh', 1, 0.2);
    p.hit('cajonHigh', 3, 0.22);
    for (const q of n) {
      if (q % (2 * per) !== 0) p.hit('wood', q / per + 0.5 / per, 0.05);
    }
  },
  // Thimbles down the ribs. Up high it is all bells and tins, down low the frame is thumped.
  washboard(p, h, _, s) {
    const rib: Drum = h.high > 0 ? 'shake2' : 'cabasa';
    const tap: Drum = h.high > 1 ? 'triangleMute' : h.high > 0 ? 'claves' : h.high < 0 ? 'cajonHigh' : 'wood2';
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
  },
  // The tune rung out, with the long notes rolled; and in between it threes and a two, as anyone on a beach would.
  pan(p, h, c, s) {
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
  },
  // The tune with a slide into it, a jig in the gaps, and when they mean it a reel with the string below rung along.
  fiddle(p, h, c, s) {
    const all = tune(p, h, c, s, stepOf(p, 74));
    all.forEach((x, k) => {
      const n = within(p.deg(x.deg), 55, 91);
      const into = (k === 0 || x.d >= 1.4) && p.chance() < 0.55;
      // A bow takes a moment to speak, so quick notes run into each other and are leant on.
      p.put(
        'fiddle',
        n,
        x.at,
        x.d < 0.6 ? x.d + 0.12 : x.d * 0.97,
        (x.at % 1 ? 0.42 : 0.5) * (x.d < 0.3 ? 2.2 : x.d < 0.6 ? 1.4 : 1),
        0,
        into ? -1.5 : undefined,
      );
      // The string below, on what is leant on.
      if ((h.busy === 2 && x.at % 1 === 0) || x.d >= 1.9)
        p.put('fiddle', within(p.deg(beside(c, x.at, x.deg, -1)), 55, 88), x.at, x.d * 0.9, 0.2);
    });
  },
  // Nothing but the notes there are in a pipe that long, and the hills giving them back.
  alphorn(p, h, c, s) {
    const per = feel(s);
    const floor = 46 + clamp(h.high, -1, 2) * 4;
    const blow = (i: number, at: number, d: number, g: number, from?: number) => {
      const n = within(p.tone(i, floor, at), 43, 79);
      p.put('horn', n, at, p.ring(at, d), g, 0, from);
      if (at + 1 < BEATS && p.ring(at, 9) > 2) p.put('horn', n, at + 1, d * 0.8, g * 0.22);
    };
    const k = (Math.floor(p.n / PART) + h.salt) % 3;
    if (h.busy === 0) {
      if (p.bar % 2 === 0) {
        blow([0, 2, 1][k], 0, 3.4, 0.56, -2);
      } else {
        blow([2, 1, 3][k], 0, 1.7, 0.5);
        blow([1, 0, 2][k], 2, 1.9, 0.52);
      }
      return;
    }
    if (h.busy === 1) {
      const way = [
        [0, 2, 3],
        [2, 3, 4],
        [1, 2, 0],
      ][(k + p.bar) % 3];
      blow(way[0], 0, 0.95, 0.52);
      blow(way[1], 1, 0.9, 0.48);
      blow(way[2], 2, p.bar === 3 ? 1.6 : 1.8, 0.56);
      return;
    }
    const way = [
      [0, 2, 3, 2, 4, 3, 2, 0],
      [3, 2, 3, 4, 3, 2, 0, 2],
      [0, 2, 0, 3, 2, 4, 3, 2],
    ][k];
    const on = per === 3 ? [0, 2, 3, 5, 6, 8, 9] : [0, 1, 2, 4, 6, 8, 10, 12];
    on.forEach((q, j) =>
      blow(
        way[j % 8],
        q / per,
        j === on.length - 1 ? 0.95 : ((on[j + 1] - q) / per) * 0.95,
        j % 2 ? 0.46 : 0.54,
        j ? undefined : -2,
      ),
    );
  },
  // Four voices with their feet under them; then the tune on top; then both hands running.
  organ(p, h, c, s) {
    const per = feel(s);
    const floor = 55 + h.high * 3;
    const two = p.ring(0, 9) < 4;
    const foot = (at: number, d: number, g: number) => {
      p.put('pipes', p.low(36, at), at, d, g);
      if (h.busy) p.put('pipes', p.low(48, at), at, d, g * 0.6);
    };
    if (two || h.busy) {
      foot(0, 1.97, 0.3);
      foot(2, 1.97, 0.28);
    } else {
      foot(0, 3.97, 0.3);
    }
    if (h.busy < 2) {
      p.hold('pipes', floor, h.busy ? 0.15 : 0.18, 3);
      if (h.busy === 0) {
        // One voice moves where the others stay.
        const top = stepOf(p, p.tone(3, floor));
        p.put('pipes', p.deg(top), 0, 1.95, 0.2);
        p.put('pipes', p.deg(onto(c, 3, top + 1)), 2, 0.95, 0.19);
        p.put('pipes', p.deg(onto(c, 3, top) + (p.bar === 3 ? 0 : 1)), 3, 0.95, 0.17);
      } else {
        for (const x of tune(p, { ...h, busy: 0, leads: 1, turn: 0 }, c, s, stepOf(p, 76)))
          p.put('pipes', within(p.deg(x.deg), 60, 91), x.at, x.d * 0.97, 0.3);
      }
      return;
    }
    const ways =
      per === 3
        ? [
            [4, 3, 2, 3, 2, 1],
            [0, 2, 1, 3, 2, 4],
          ]
        : [
            [4, 3, 2, 3],
            [5, 4, 3, 2],
            [2, 4, 3, 5],
          ];
    const way = ways[(Math.floor(p.n / 2) + h.salt) % ways.length];
    for (let k = 0; k < 4 * per; k++)
      p.put(
        'pipes',
        p.tone(way[k % way.length] + (Math.floor(k / way.length) % 2), floor + 4, k / per),
        k / per,
        0.96 / per,
        k % per ? 0.22 : 0.29,
      );
    p.hold('pipes', floor - 3, 0.12, 2);
  },
  // From a slow heart to a storm. Looking down they are on the great drum, and up on the little ones and the logs.
  drums(p, h, _, s) {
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
  },
  // Left hand on the buttons, right hand on the tune.
  accordion(p, h, c, s) {
    const per = feel(s);
    const lead = tune(p, h, c, s, stepOf(p, 71));
    if (h.busy === 0) {
      p.put('concertina', p.low(45), 0, p.ring(0, 3.9), 0.18);
      p.put('concertina', p.low(45, 0, true), 0, p.ring(0, 3.9), 0.12);
    } else {
      for (const half of [0, 2]) {
        p.put('concertina', within(p.low(45, half, half === 2), 45, 57), half, 0.5, 0.26);
        for (const q of per === 3 && s.at === 'fair' ? [2 / 3, 4 / 3] : [1])
          p.strum('concertina', 57, half + q, 0.28, 0.15, 0, 3, 0);
        if (h.busy === 2) p.strum('concertina', 57, half + (per === 3 ? 5 / 3 : 1.5), 0.2, 0.11, 0, 3, 0);
      }
    }
    for (const x of lead) {
      p.put('concertina', within(p.deg(x.deg), 57, 85), x.at, x.d * 0.94, x.at % 1 ? 0.4 : 0.46);
      if (x.d >= 1) p.put('concertina', within(p.deg(beside(c, x.at, x.deg, -1)), 55, 84), x.at, x.d * 0.94, 0.2);
    }
  },
  // Something very large, a long way out, and in no hurry to be understood.
  conch(p, h, _, s) {
    const per = feel(s);
    const floor = 43 + clamp(h.high, -1, 2) * 5;
    const call = (i: number, at: number, d: number, g: number, from?: number) => {
      const n = within(p.tone(i, floor, at), 43, 72);
      p.put('horn', n, at, p.ring(at, d), g, 0, from);
      p.put('trombone', within(n - 12, 34, 60), at, p.ring(at, d) * 0.9, g * 0.5, 0, from);
    };
    const k = (Math.floor(p.n / PART) + h.salt) % 3;
    if (h.busy === 0) {
      if (p.bar % 2 === 0) call([0, 2, 0][k], 0, 3.6, 0.52, -7);
      else if (p.bar === 3) call([2, 0, 3][k], 1, 2.4, 0.4, -5);
      return;
    }
    if (h.busy === 1) {
      call([0, 0, 2][k], 0, 0.7, 0.44, -3);
      call([2, 3, 0][k], 1, 2.4, 0.54, -7);
      return;
    }
    call(0, 0, 0.5, 0.46, -4);
    call(2, 2 / per, 1.1, 0.5, -5);
    call([3, 4, 2][k], 2, 0.6, 0.46, -7);
    call([2, 2, 3][k], 2 + 3 / per, 1, 0.54, 5);
  },
};
/** The page for a bar, with the chord it is on. */
function pageOf(seed: number, n: number, s: Scene, salt: number): [Page, Chord] {
  const { part, round } = partFor(seed, n, s.since);
  const chord = chordOf(seed, n, s);
  return [new Page(seed, n, part, round, chord, salt * 40503), chord];
}
/** Every note they play in bar `n`, to the music in `s`. */
export function played(kind: Kind, seed: number, n: number, s: Scene, h: Hand): Note[] {
  const [p, chord] = pageOf(seed, n, s, h.salt);
  // In company everybody leaves the others a little more room.
  p.gain = h.many > 1 ? 0.92 : 1;
  PLAYS[kind](p, h, chord, s);
  return p.notes;
}
/**
 * What the others standing about do once there are enough people playing: feet and hands on the beat, and humming when
 * there are more still.
 */
export function crowd(seed: number, n: number, s: Scene, many: number): Note[] {
  const [p] = pageOf(seed, n, s, 5);
  beat(p, s, 'cajonHigh', '....X.......X...', '...X.....X..', 0.16);
  beat(p, s, 'brush2', '....X.......X...', '...X.....X..', 0.14);
  beat(p, s, 'cajon', 'X.......X.......', 'X.....X.....', 0.14);
  if (many > 3) {
    beat(p, s, 'tamb', '..x.X.x...x.X.x.', '..xX.x..xX.x', 0.08);
    p.hold('choir', 55, 0.13, 3);
  }
  return p.notes;
}

/** The shortest a flourish takes to get to where it is going, in beats. */
export const SHORTEST = 0.5;
/**
 * Where showing off begins that is wanted from `beat` on, counted in beats from the match's first: at the next quarter
 * of one, to land on the next beat that gives it long enough.
 */
export function lands(beat: number): { from: number; lead: number; bar: number; on: number } {
  const from = Math.ceil(beat * 4) / 4;
  const to = Math.ceil(from + SHORTEST);
  return { from, lead: to - from, bar: Math.floor(to / BEATS), on: to % BEATS };
}
/**
 * Something to show off with: it runs for `lead` beats and lands on beat `on` of bar `n`. Counted from its own
 * beginning.
 */
export function flourish(kind: Kind, seed: number, n: number, s: Scene, h: Hand, on: number, lead: number): Note[] {
  const [p, c] = pageOf(seed, n, s, h.salt ^ (n * 16 + Math.round(on * 4)));
  const notes: Note[] = [];
  const which = Math.floor(p.chance() * 3);
  const up = p.chance() < 0.65;
  const put = (i: Instrument, m: number, at: number, d: number, g: number, from?: number) =>
    notes.push({ i, n: m, at: Math.max(0, at), d, g, pan: 0, ...(from ? { from } : {}) });
  const hit = (drum: Drum, at: number, g: number) =>
    notes.push({ i: 'drums', n: DRUMS.indexOf(drum), at: Math.max(0, at), d: 99, g, pan: 0 });
  /** So many notes of the scale, one after another, that end on the chord at `mid` when it lands. */
  const run = (many: number, mid: number, each: (deg: number, at: number, k: number) => void) => {
    const end = onto(c, on, mid + h.high * 2);
    for (let k = 0; k < many; k++) each(end + (up ? k - many : many - k), (k * lead) / many, k);
    return end;
  };
  const many = Math.max(4, Math.round(lead * 8));
  switch (kind) {
    case 'guitar':
      run(many, stepOf(p, 70), (d, at, k) => put('steel', within(p.deg(d), 40, 80), at, 0.4, 0.26 + 0.012 * k));
      for (let k = 0; k < 6; k++) put('steel', p.tone(k, 45 + h.high * 2, on), lead + k * 0.02, 2.2, 0.2);
      break;
    case 'bass':
      run(Math.min(8, many), stepOf(p, 45), (d, at) => put('bass', within(p.deg(d), 28, 56), at, 0.24, 0.4));
      put('bass', p.low(28, on), lead, 1.4, 0.6, which ? -5 : 7);
      hit('cajonHigh', lead, 0.26);
      hit('cajon', lead, 0.3);
      break;
    case 'washboard':
      for (let k = 0; k < many; k++) hit(k % 2 ? 'cabasa' : 'wood2', (k * lead) / many, 0.14 + (0.16 * k) / many);
      hit('guiro', Math.max(0, lead - 0.35), 0.3);
      hit(which === 0 ? 'flexatone' : which === 1 ? 'finger' : 'triangle', lead, 0.24);
      hit('cajon', lead, 0.3);
      break;
    case 'pan': {
      const end = run(many, stepOf(p, 80), (d, at, k) =>
        put('steelpan', within(p.deg(d), 52, 91), at, 0.5, 0.3 + 0.015 * k),
      );
      for (let k = 0; k < 9; k++)
        put(
          'steelpan',
          within(p.deg(k % 2 ? beside(c, on, end, -1) : end), 52, 91),
          lead + k / 8,
          k === 8 ? 1.4 : 0.3,
          0.42 - 0.02 * k,
        );
      break;
    }
    case 'fiddle': {
      const end = run(many, stepOf(p, 81), (d, at, k) =>
        put('fiddle', within(p.deg(d), 55, 91), at, lead / many + 0.12, 0.7 + 0.03 * k),
      );
      put('fiddle', within(p.deg(end), 55, 91), lead, 1.3, 0.54, -1);
      put('fiddle', within(p.deg(beside(c, on, end, -1)), 55, 88), lead, 1.2, 0.3);
      break;
    }
    case 'alphorn': {
      const n = Math.max(3, Math.round(lead * 5));
      for (let k = 0; k < n; k++)
        put('horn', within(p.tone(k + 1, 45 + h.high * 3, on), 43, 79), (k * lead) / n, lead / n, 0.44);
      put(
        'horn',
        within(p.tone(n + (up ? 1 : -2), 45 + h.high * 3, on), 43, 79),
        lead,
        1.9,
        0.64,
        which ? -2 : undefined,
      );
      break;
    }
    case 'organ':
      run(many, stepOf(p, 84), (d, at) => put('pipes', within(p.deg(d), 55, 96), at, (lead / many) * 1.1, 0.26));
      for (let k = 0; k < 6; k++) put('pipes', p.tone(k, 55, on), lead, 1.5, 0.17);
      put('pipes', p.low(36, on), lead, 1.5, 0.34);
      break;
    case 'drums':
      for (let k = 0; k < many; k++)
        hit(
          (['congaHigh', 'tomHigh', 'tom', 'taiko2'] as const)[
            up ? 3 - Math.floor((4 * k) / many) : Math.floor((4 * k) / many)
          ],
          (k * lead) / many,
          0.3 + (0.12 * k) / many,
        );
      hit('taiko', lead, 0.6);
      hit(which ? 'crash' : 'gong', lead, which ? 0.16 : 0.24);
      break;
    case 'accordion': {
      const end = run(many, stepOf(p, 78), (d, at) =>
        put('concertina', within(p.deg(d), 57, 86), at, lead / many, 0.36),
      );
      for (let k = 0; k < 8; k++) put('concertina', within(p.deg(end + (k % 2)), 57, 86), lead + k / 8, 0.13, 0.4);
      for (let k = 0; k < 3; k++) put('concertina', p.tone(k, 57, on), lead + 1, 0.5, 0.26);
      break;
    }
    case 'conch':
      put('horn', within(p.tone(which + 1, 50 + h.high * 3, on), 43, 74), Math.max(0, lead - 0.5), 2.2, 0.6, -12);
      put('trombone', within(p.low(38, on), 34, 60), Math.max(0, lead - 0.5), 2, 0.4, -12);
      break;
  }
  return notes;
}
/** Every instrument of the band's that a kind of this is played on. */
export const BANKS: Record<Kind, readonly (Instrument | 'drums')[]> = {
  guitar: ['steel'],
  bass: ['bass', 'drums'],
  washboard: ['drums'],
  pan: ['steelpan'],
  fiddle: ['fiddle'],
  alphorn: ['horn'],
  organ: ['pipes'],
  drums: ['drums'],
  accordion: ['concertina'],
  conch: ['horn', 'trombone'],
};
export const leads = (kind: Kind) => ABOUT[kind].leads;

/**
 * A bar is asked of the band in this many pieces, so that whatever they change is heard at once, and how much each kind
 * is turned up or down to come out about as loud as the rest in the game, where the high ones lose the most on their
 * way to the ear.
 */
export const PIECES_A_BAR = 8;
export const LEVEL: Record<Kind, number> = {
  guitar: 1.2,
  bass: 0.8,
  washboard: 3.8,
  pan: 1.7,
  fiddle: 2,
  alphorn: 0.9,
  organ: 1,
  drums: 0.62,
  accordion: 1.25,
  conch: 0.85,
};
/** Those of a bar's notes that begin in piece `k` of it, counted from where that begins. */
export function piece(notes: readonly Note[], k: number, level = 1): Note[] {
  const long = BEATS / PIECES_A_BAR;
  const from = k * long;
  const out: Note[] = [];
  for (const x of notes) {
    if (x.at >= from && x.at < from + long) out.push({ ...x, at: x.at - from, g: x.g * level });
  }
  return out;
}
