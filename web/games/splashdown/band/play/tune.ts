// The tune: what there is of it where they are, or one made up as they go, and what else every kind of instrument needs
// to know of the music it goes along with.
import { random } from '../../../../shared/music.ts';
import { clamp, mod } from '../../../../kit/math.ts';
import type { Drum } from '../../sound/bank.ts';
import { PIECES } from '../../sound/moments.ts';
import type { District } from '../../sound/regions.ts';
import { PART, chordAt, isLine, sung, type Chord, type Page, type Scene } from '../../sound/score.ts';
import { THEMES } from '../../sound/themes.ts';

/**
 * How they are playing: `high` is how far up they look, -2 to 2, `busy` 0 for gently, 1, or 2 for all they have, and
 * `salt` a number that is this player's and this time's own. `leads` is how many who take the tune are playing
 * together, and `turn` which of them this is. `many` is everyone playing together.
 */
export type Hand = { high: number; busy: number; salt: number; leads: number; turn: number; many: number };
export const ALONE: Hand = { high: 0, busy: 1, salt: 1, leads: 1, turn: 0, many: 1 };
type Hit = { deg: number; at: number; d: number };
/** Writes a bar of one kind on the page, on its chord. */
export type Write = (p: Page, h: Hand, c: Chord, s: Scene) => void;

/** Where a beat goes in threes. Everywhere else it goes in fours. */
const THREES: readonly District[] = ['fair', 'coast', 'swamp'];
const alone = (s: Scene) => !!s.moment && !PIECES[s.moment].over;
/** How many parts a beat of the music there has. */
export const feel = (s: Scene) => (!alone(s) && THREES.includes(s.at) ? 3 : 4);
/** The step of the scale in the chord that is nearest `to`. */
export function onto(c: Chord, beat: number, to: number) {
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
export function beside(c: Chord, beat: number, from: number, way: 1 | -1) {
  let to = from + 2 * way;
  const over = () => mod(to - chordAt(c, beat), 7);
  while (over() % 2 || over() > 4) to += way;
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
export function tune(p: Page, h: Hand, c: Chord, s: Scene, mid: number): Hit[] {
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
    const to = apart ? beside(c, x.at, deg, apart > 0 ? 1 : -1) : deg;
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
export const stepOf = (p: Page, n: number) => Math.round(((n - p.deg(0)) * 7) / 12);
/** Keeps a note within what an instrument can play, by octaves. */
export function within(n: number, low: number, high: number) {
  while (n < low) n += 12;
  while (n > high) n -= 12;
  return n;
}
/** Taps out a rhythm written in fours, or the other written in threes, as the music goes. */
export const beat = (p: Page, s: Scene, drum: Drum, fours: string, threes: string, g: number) => {
  if (feel(s) === 3) p.beat(drum, threes, 3, g);
  else p.beat(drum, fours, 4, g);
};
