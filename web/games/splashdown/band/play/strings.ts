// What those with strings play: the guitar, the double bass and the fiddle.
import { clamp } from '../../../../kit/math.ts';
import { PART, type Page, type Chord, type Instrument } from '../../sound/score.ts';
import { beside, feel, onto, stepOf, tune, within, type Hand, type Write } from './tune.ts';

/** Strikes the chord downwards, as fingers do on the way back up the strings. */
function up(p: Page, i: Instrument, floor: number, at: number, d: number, g: number, size = 3) {
  for (let k = 0; k < size; k++) p.put(i, p.tone(size - 1 - k, floor, at), at + k * 0.018, d, g);
}

/** The bass note of the chord at a beat, by the thumb, up high a little higher. */
const thumb = (p: Page, h: Hand, at: number, fifth = false) =>
  p.put('steel', p.low(41 + Math.max(0, h.high) * 2, at, fifth), at, p.ring(at, 1.8), 0.34);
const PICKS = {
  fours: [
    [0, 2, 1, 3, 0, 2, 3, 1],
    [0, 1, 3, 2, 0, 3, 2, 1],
    [0, 2, 3, 4, 0, 3, 2, 1],
    [0, 3, 1, 2, 0, 1, 3, 4],
  ],
  threes: [
    [0, 2, 3, 1, 3, 2],
    [0, 1, 2, 3, 2, 1],
    [0, 3, 2, 1, 2, 3],
  ],
} as const;
function picked(p: Page, h: Hand, per: number) {
  const floor = 50 + h.high * 3;
  const ways = per === 3 ? PICKS.threes : PICKS.fours;
  const way = ways[(Math.floor(p.n / PART) + h.salt) % ways.length];
  const step = per === 3 ? 1 / 3 : 1 / 2;
  for (let k = 0; k < 4 / step; k++) {
    const at = k * step;
    const on = k % (2 / step) === 0;
    if (on) thumb(p, h, at, at === 2);
    else if (p.chance() < 0.93)
      p.put('steel', p.tone(way[k % way.length], floor + 4, at), at, p.ring(at, 1.5), k % 2 ? 0.2 : 0.25);
  }
  if (p.bar === 3 && p.chance() < 0.6) p.put('steel', p.tone(3, floor + 7, 3), 3.5, 1.2, 0.2, 0, -2);
}
/** Down and up strokes, by how busily they play: in fours, and in threes. */
const STROKES = {
  fours: [
    ['D...D.U...U.D.U.', 'D...D.UU..U.D...', 'D...D...D.U.D.U.'],
    ['D.DUD.DU.UDUD.DU', 'D.DUDUDU.UDUDUDU'],
  ],
  threes: [['D..D.UD..D.U'], ['D.UDUUD.UDUU']],
} as const;
function strummed(p: Page, h: Hand, c: Chord, per: number) {
  const floor = 50 + h.high * 3;
  const hard = h.busy === 2;
  thumb(p, h, 0);
  thumb(p, h, 2, true);
  const loud = hard ? 0.17 : 0.15;
  const all = (per === 3 ? STROKES.threes : STROKES.fours)[hard ? 1 : 0];
  const plays = all[((hard ? p.n : Math.floor(p.n / 2)) + h.salt) % all.length];
  for (let k = 0; k < plays.length; k++) {
    const at = k / per;
    const back = k % per === 0 && k % (2 * per) === per;
    const lean = back ? 1.15 : k === 0 ? 1 : 0.82;
    if (plays[k] === 'D')
      p.strum('steel', floor, at, back ? 0.3 : p.ring(at, hard ? 0.55 : 0.9), loud * lean, 0, 4, 0.016);
    else if (plays[k] === 'U') up(p, 'steel', floor + 5, at, 0.4, loud * 0.62);
  }
  // On to the next chord by way of the notes between.
  if (p.bar === 3) {
    for (let k = 0; k < 2; k++)
      p.put('steel', p.deg(onto(c, 3, stepOf(p, 41 + Math.max(0, h.high) * 2)) + k + 1), 3 + k / 2, 0.45, 0.3);
  }
}
/** Picked, then strummed, then strummed as if to be heard over a party. */
export const guitar: Write = (p, h, c, s) => {
  if (h.busy === 0) picked(p, h, feel(s));
  else strummed(p, h, c, feel(s));
};

/** One and five, then a walk, then slapped. */
export const bass: Write = (p, h, c, s) => {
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
    for (let k = 0; k < 4; k++) put(k === 2 ? onto(c, 2, root + walk[k]) : root + walk[k], k, 0.88, k % 2 ? 0.42 : 0.5);
    if (p.chance() < 0.5) put(root + walk[3] + 1, 4 - 1 / per, 0.25, 0.26);
    if (per === 3) p.beat('wood2', '..x..x..x..x', 3, 0.05);
    return;
  }
  const line = [0, 7, 2, 4, 5, 4, 2, 1];
  const n = per === 3 ? [0, 2, 3, 5, 6, 8, 9, 11] : [0, 2, 4, 6, 8, 10, 12, 14];
  n.forEach((q, k) => {
    const at = q / per;
    if (k % 2) put(root + line[(k + p.n) % 8], at, 0.42, 0.38);
    else put(k ? onto(c, at, root + line[k]) : root, at, 0.42, 0.5);
  });
  p.hit('cajonHigh', 1, 0.2);
  p.hit('cajonHigh', 3, 0.22);
  for (const q of n) {
    if (q % (2 * per) !== 0) p.hit('wood', q / per + 0.5 / per, 0.05);
  }
};

/** The tune with a slide into it, a jig in the gaps, and when they mean it a reel with the string below rung along. */
export const fiddle: Write = (p, h, c, s) => {
  const all = tune(p, h, c, s, stepOf(p, 74));
  all.forEach((x, k) => {
    const n = within(p.deg(x.deg), 55, 91);
    const into = (k === 0 || x.d >= 1.4) && p.chance() < 0.55;
    // A bow takes a moment to speak, so quick notes run into each other and are leant on.
    const lean = x.d < 0.3 ? 2.2 : x.d < 0.6 ? 1.4 : 1;
    const long = x.d < 0.6 ? x.d + 0.12 : x.d * 0.97;
    p.put('fiddle', n, x.at, long, (x.at % 1 ? 0.42 : 0.5) * lean, 0, into ? -1.5 : undefined);
    // The string below, on what is leant on.
    if ((h.busy === 2 && x.at % 1 === 0) || x.d >= 1.9)
      p.put('fiddle', within(p.deg(beside(c, x.at, x.deg, -1)), 55, 88), x.at, x.d * 0.9, 0.2);
  });
};
