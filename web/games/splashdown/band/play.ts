// What someone who picks up an instrument plays: one more part for the island's own band (sound/), written a bar at a
// time in the key, the chords and the feel of whatever music is on, so that nobody can play a wrong note.
// Pure functions of the match, the bar, the music and how they are playing, like sound/score.ts, so that every browser
// that hears the same music hears the same part, and a script can render it.
import { BEATS } from '../sound/music.ts';
import { Page, chordOf, partFor, type Chord, type Instrument, type Note, type Scene } from '../sound/score.ts';
import { ABOUT, type Kind } from './kinds.ts';
import { showOff } from './play/flourishes.ts';
import { bass, fiddle, guitar } from './play/strings.ts';
import { drums, pan, washboard } from './play/struck.ts';
import { beat, type Hand, type Write } from './play/tune.ts';
import { accordion, alphorn, conch, organ } from './play/winds.ts';

export { ALONE, feel, type Hand } from './play/tune.ts';

const PLAYS: Record<Kind, Write> = {
  guitar,
  bass,
  washboard,
  pan,
  fiddle,
  alphorn,
  organ,
  drums,
  accordion,
  conch,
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
  const [page, chord] = pageOf(seed, n, s, h.salt ^ (n * 16 + Math.round(on * 4)));
  return showOff(kind, page, chord, h, on, lead);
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
