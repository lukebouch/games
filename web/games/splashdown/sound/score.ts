// The island's music as written: one tune, which every district plays its own way (themes.ts), and pieces for moments
// (moments.ts).
// Pure functions of a match's seed, the bar and what is going on, so tests can read every note and a script can render
// it without a browser.
import { random } from '../../../shared/music.ts';
import { clamp } from '../../../kit/math.ts';
import { BANK, DRUMS, type Drum, type Instruments } from './bank.ts';
import { BEATS, MAJOR, tuningOf } from './music.ts';
import { DISTRICTS, type District } from './regions.ts';
import { THEMES } from './themes.ts';
import { PIECES, type Moment } from './moments.ts';

export type Instrument = Exclude<Instruments, 'drums'>;
/**
 * One note: who plays it, which MIDI note (or which of DRUMS), when it starts and how long it is held, in beats of the
 * bar, how loud, and from which side, -1 to 1. `from` is how many semitones off it slides in from.
 */
export type Note = { i: Instruments; n: number; at: number; d: number; g: number; pan: number; from?: number };

/**
 * The tune is two halves of four bars, `a` which asks and `b` which answers, and `c`, which climbs away and comes back
 * by `b`.
 * Between them the band plays on without it (`groove`), only holds the chord (`hush`), or stops, so that the place
 * itself is heard (`rest`).
 */
export const LINES = ['a', 'b', 'c'] as const;
export type Line = (typeof LINES)[number];
export type Part = Line | 'groove' | 'hush' | 'rest';
export const isLine = (p: Part): p is Line => p === 'a' || p === 'b' || p === 'c';
/** Bars to a part. */
export const PART = 4;
/**
 * What a match's music goes round in. The tune is there for less than half of any of them, and never for longer than
 * half a minute.
 */
const FORMS: readonly (readonly Part[])[] = [
  ['a', 'b', 'hush', 'groove', 'c', 'b', 'rest', 'hush', 'groove'],
  ['a', 'b', 'groove', 'rest', 'hush', 'c', 'b', 'hush', 'rest', 'groove'],
  ['groove', 'a', 'b', 'rest', 'hush', 'groove', 'c', 'b', 'hush'],
  ['a', 'b', 'rest', 'groove', 'hush', 'c', 'b', 'groove', 'rest'],
];

/** What the music goes by in a bar. */
export type Scene = {
  /** Whose music it is, and how much of it there is: 1 in the middle of things, 0 out between places. */ at: District;
  near: number;
  /** The bar it turned into this district's. */ since: number;
  /** What is going on that has a piece of its own, how far along that is, 0 to 1, and the bar it began. */ moment: Moment | null;
  level: number;
  began: number;
  /** How close the ring is to catching them, 0 to 1. It is a layer over whatever else there is. */ ring: number;
  /** Shots about them, 0 to 1: the tune stands aside, so that they can hear. */ fight: number;
  /**
   * How near somebody is who has picked up an instrument and taken the tune (band/), 0 to 1: whoever has it otherwise
   * lets them.
   */
  guest: number;
  /** How dark it is and how hard it snows, 0 to 1: the drums are put away by night, and sleigh bells come out in the snow. */ dark: number;
  snow: number;
};
export const CALM: Scene = {
  at: 'lake',
  near: 1,
  since: 0,
  moment: null,
  level: 0,
  began: 0,
  ring: 0,
  fight: 0,
  guest: 0,
  dark: 0,
  snow: 0,
};

/**
 * A line of the tune: each note is a step of the scale up from the keynote and how many beats it lasts, `_` being a
 * rest. A bar to a string.
 */
export type Tune = readonly [string, string, string, string];
type Sung = { deg: number; at: number; d: number };
const read = new Map<string, readonly Sung[]>();
const beats = (s: string) => {
  const [a, b] = s.split('/');
  return Number(a) / Number(b ?? 1);
};
export function sung(bar: string): readonly Sung[] {
  let out = read.get(bar);
  if (!out) {
    const l: Sung[] = [];
    let at = 0;
    for (const word of bar.split(' ')) {
      const [deg, len] = word.split(':');
      const d = beats(len);
      if (deg !== '_') l.push({ deg: Number(deg), at, d });
      at += d;
    }
    read.set(bar, (out = l));
  }
  return out;
}
/** A chord for each bar, by the step of the scale it is built on, or two for a bar that changes halfway. */
export type Chords = readonly [Chord, Chord, Chord, Chord];
export type Chord = number | readonly [number, number];
export const chordAt = (c: Chord, beat: number) => (typeof c === 'number' ? c : c[beat >= BEATS / 2 ? 1 : 0]);

/** One bar being written. What is put in it is quieter by `gain`, and nothing too quiet to matter is kept. */
export class Page {
  readonly notes: Note[] = [];
  /**
   * How much of whatever is being put there is heard: the chord, the band and the tune each come and go on their own.
   */
  gain = 1;
  /** How much of what is struck to keep the beat is. */
  drums = 1;
  /**
   * The number that varies the match, which bar this is since the music began, the part it is in and which bar of that.
   */
  readonly seed: number;
  readonly n: number;
  readonly part: Part;
  readonly bar: number;
  /** Goes up by one each time the form comes round. */
  readonly round: number;
  private chord: Chord;
  private root: number;
  private luck: () => number;
  /** `salt` is for one more player, who isn't to do what the last one did. */
  constructor(seed: number, n: number, part: Part, round: number, chord: Chord, salt = 0) {
    this.seed = seed;
    this.n = n;
    this.part = part;
    this.bar = n % PART;
    this.round = round;
    this.chord = chord;
    this.root = tuningOf(seed).root;
    this.luck = random(Math.imul(seed ^ (n * 7919), 0x9e3779b1) ^ salt);
  }
  /** Of the scale: a MIDI note, `octave` up. */
  deg(d: number, octave = 0) {
    return this.root + MAJOR[((d % 7) + 7) % 7] + 12 * (Math.floor(d / 7) + octave);
  }
  /** The `i`th note of the chord at `beat`, counting up from the first of it that is at or over MIDI note `floor`. */
  tone(i: number, floor: number, beat = 0) {
    const c = chordAt(this.chord, beat);
    const up = [0, 2, 4]
      .map(k => {
        const n = this.deg(c + k);
        return n + 12 * Math.ceil((floor - n) / 12);
      })
      .sort((a, b) => a - b);
    return up[((i % 3) + 3) % 3] + 12 * Math.floor(i / 3);
  }
  /** The chord's own root at `beat`, or its `fifth`, the first at or over `floor`. */
  low(floor: number, beat = 0, fifth = false) {
    const n = this.deg(chordAt(this.chord, beat) + (fifth ? 4 : 0));
    return n + 12 * Math.ceil((floor - n) / 12);
  }
  /**
   * How long something struck at `at` may ring, `long` at the most, before the chord changes under it in the middle of
   * the bar.
   */
  ring(at: number, long: number) {
    return typeof this.chord !== 'number' && this.chord[0] !== this.chord[1] && at < BEATS / 2
      ? Math.min(long, BEATS / 2 - at)
      : long;
  }
  /** A number from 0 to 1, the same in every browser. */
  chance() {
    return this.luck();
  }
  /** One of a few ways to play something, the same all match. */
  pick<T>(of: readonly T[], salt = 0): T {
    return of[Math.floor(random(this.seed + salt * 101)() * of.length)];
  }
  /** Nobody plays quite on the beat, or two notes just alike. */
  put(i: Instrument, n: number, at: number, d: number, g: number, pan = 0, from?: number) {
    this.write({ i, n, at, d, g, pan, ...(from ? { from } : {}) }, 0.014);
  }
  hit(drum: Drum, at: number, g: number, pan = 0) {
    this.write({ i: 'drums', n: DRUMS.indexOf(drum), at, d: 99, g: g * this.drums, pan }, 0.008);
  }
  private write(x: Note, loose: number) {
    const late = (this.luck() - 0.35) * loose;
    const loud = 0.9 + 0.2 * this.luck();
    const g = x.g * loud * this.gain;
    if (g < 0.012 || x.at >= BEATS) return;
    this.notes.push({ ...x, at: Math.max(0, x.at + late), g });
  }
  /** Strikes the chord: `size` notes from `floor` up, one just after the other. */
  strum(i: Instrument, floor: number, at: number, d: number, g: number, pan = 0, size = 3, spread = 0.02) {
    for (let k = 0; k < size; k++) this.put(i, this.tone(k, floor, at), at + k * spread, d, g, pan);
  }
  /** Holds it all bar, changing with it. */
  hold(i: Instrument, floor: number, g: number, size = 3, pan = 0) {
    const two = typeof this.chord !== 'number' && this.chord[0] !== this.chord[1];
    for (const at of two ? [0, BEATS / 2] : [0]) {
      for (let k = 0; k < size; k++)
        this.put(
          i,
          this.tone(k, floor, at),
          at,
          two ? BEATS / 2 : BEATS,
          g,
          size > 1 ? pan + (k / (size - 1) - 0.5) * 0.7 : pan,
        );
    }
  }
  /** Taps out a rhythm, a character to each of `per` parts of a beat: `X` loud, `x` soft. */
  beat(drum: Drum, rhythm: string, per: number, g: number, pan = 0) {
    for (let k = 0; k < rhythm.length; k++) {
      if (rhythm[k] !== '.') this.hit(drum, k / per, rhythm[k] === 'X' ? g : g * 0.55, pan);
    }
  }
  /** Plays a bar of a tune. Held notes are let go a little early, to breathe. */
  sing(i: Instrument, bar: string, octave: number, g: number, pan = 0, legato = 0.94) {
    for (const { deg, at, d } of sung(bar))
      this.put(i, this.deg(deg, octave), at, d * legato, g * (at % 1 ? 0.88 : 1), pan);
  }
}

/**
 * Which parts come when, for a match: the same for everyone, so that those in the same place hear the same. `round`
 * counts how often it has come round.
 */
export function partAt(seed: number, bar: number): { part: Part; round: number } {
  const form = FORMS[Math.floor(random(seed + 11)() * FORMS.length)];
  const k = Math.floor(bar / PART);
  return { part: form[k % form.length], round: Math.floor(k / form.length) };
}
/** Bars of the tune that anyone who comes to a district hears before it rests. */
const WELCOME = 6;
/**
 * The part someone hears who came to where they are at bar `since`: what everyone else there does, but that they are
 * always met with the tune.
 */
export function partFor(seed: number, bar: number, since: number): { part: Part; round: number } {
  const now = partAt(seed, bar);
  const k = Math.floor(bar / PART);
  let heard = 0;
  let was: Part | null = null;
  for (let j = Math.floor(since / PART); j <= k; j++) {
    let { part } = partAt(seed, j * PART);
    if (!isLine(part) && heard < WELCOME) part = was === 'a' || was === 'c' ? 'b' : 'a';
    if (j === k) return { part, round: now.round };
    if (heard >= WELCOME) return now;
    if (isLine(part)) heard += PART - Math.max(0, since - j * PART);
    was = part;
  }
  return now;
}

/** Eases from 0 to 1 as `v` goes from `from` to `to`. */
const ease = (v: number, from: number, to: number) => {
  const x = clamp((v - from) / (to - from), 0, 1);
  return x * x * (3 - 2 * x);
};
/** Which of a theme's leads takes the tune: they take turns, in an order that is the match's own. */
export function leadOf(seed: number, at: District, round: number, part: Part) {
  const { leads } = THEMES[at];
  const first = Math.floor(random(seed + 31 * DISTRICTS.indexOf(at))() * leads.length);
  return leads[(first + round * 2 + (part === 'c' ? 1 : 0)) % leads.length];
}
const piece = (s: Scene) => (s.moment ? PIECES[s.moment] : null);
/** The chords of a bar. */
export function chordOf(seed: number, n: number, s: Scene): Chord {
  const p = piece(s);
  if (p && !p.over) return p.chords[(n - s.began) % p.chords.length];
  const { part } = partFor(seed, n, s.since);
  const chords = THEMES[s.at].chords;
  return chords[isLine(part) ? part : 'a'][n % PART];
}
/** Every note that starts in bar `n`. */
export function barOf(seed: number, n: number, s: Scene): Note[] {
  const moment = piece(s);
  const { part, round } = partFor(seed, n, s.since);
  const page = new Page(seed, n, part, round, chordOf(seed, n, s));
  if (!moment || moment.over) {
    const quiet = (moment ? 0.6 : 1) * (1 - 0.3 * s.ring);
    backing(page, s, part, quiet);
    if (isLine(part)) tune(page, s, part, leadOf(seed, s.at, round, part), quiet);
    page.gain = 1;
  }
  if (moment) moment.play(page, n - s.began, s.level);
  if (s.ring > 0.02 && !moment?.over) {
    page.gain = 1;
    ring(page, s.ring);
  }
  return page.notes;
}
/** What a district's music is always laid over, and its band, which stays out of the hushed parts. */
function backing(page: Page, s: Scene, part: Part, quiet: number) {
  if (part === 'rest') return;
  const theme = THEMES[s.at];
  page.gain = quiet * (0.55 + 0.45 * s.near) * (1 - 0.3 * s.fight);
  theme.bed(page);
  if (part === 'hush') return;
  page.gain = quiet * ease(s.near, 0.15, 0.8) * (1 - 0.35 * s.fight);
  if (page.gain <= 0.05) return;
  page.drums = 1 - 0.55 * s.dark;
  theme.band(page);
  page.drums = 1;
  if (s.snow > 0.1) page.beat('jingle', 'X.x.x.x.', 2, 0.035 * (0.5 + 0.5 * s.snow), 0.35);
}
function tune(page: Page, s: Scene, part: Line, { i, octave, g, pan }: ReturnType<typeof leadOf>, quiet: number) {
  const theme = THEMES[s.at];
  page.gain = quiet * ease(s.near, 0.3, 0.85) * (1 - 0.9 * Math.max(s.fight, s.guest));
  if (page.gain > 0.05) {
    page.sing(i, theme.tune[part][page.bar], octave, g, pan ?? 0, BANK[i].notes[3] ? 0.94 : 1.4);
    theme.answer?.(page);
  }
  // Out between places only the tune's first notes are left of it, now and then.
  else if (part === 'a' && page.bar === 0 && s.near < 0.3 && !s.fight && !s.guest) {
    page.gain = quiet;
    page.sing('harp', theme.tune.a[0], 0, 0.16, 0.3, 1.6);
  }
}
/**
 * The ring closing: a heart that beats faster the nearer it is, a clock, and the chord's own root under it all, so it
 * sits under any district's music.
 */
function ring(p: Page, level: number) {
  const hot = level > 0.6;
  for (let k = 0; k < (hot ? 4 : 2); k++) {
    const at = k * (hot ? 1 : 2);
    p.hit('tom', at, 0.2 + 0.3 * level);
    p.hit('tom', at + 1 / 3, 0.12 + 0.18 * level);
  }
  p.beat('wood', hot ? 'x.x.X.x.x.x.X.x.' : 'x...x...x...x...', 4, 0.05 + 0.08 * level, 0.35);
  p.put('strings', p.low(36), 0, BEATS, 0.12 + 0.2 * level);
  for (let k = 0; k < (hot ? 8 : 4); k++)
    p.put('spicc', p.low(38, k * (hot ? 0.5 : 1), k % 4 === 3), k * (hot ? 0.5 : 1), 0.3, 0.08 + 0.2 * level, -0.25);
}

/** Every instrument a stretch of music needs, worked out by reading it. */
export function castOf(seed: number, scene: Scene, bars = 40): Instruments[] {
  const cast = new Set<Instruments>();
  for (let n = 0; n < bars; n++) {
    for (const x of barOf(seed, scene.began + n, { ...scene, since: scene.moment ? scene.since : 0 })) cast.add(x.i);
  }
  return [...cast];
}
