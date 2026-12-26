// The soundtrack. Every note is a pure function of (cue, step), so clients that agree on the server's clock play the
// same song at the same moment without any audio being sent.
import { TRACKS, type Track } from './songs.ts';

/**
 * Every kind of music there is. These are everyone's; a game adds its own from its music.ts, next to where it calls
 * `register`.
 */
export interface Modes {
  lobby: true;
  stroll: true;
  countdown: true;
  battle: true;
  duel: true;
  hurry: true;
  win: true;
  champ: true;
  draw: true;
}
export type Mode = keyof Modes;
/** Play `mode` from server-clock second `start`, beginning at step `from` of the song. */
export type Cue = { mode: Mode; seed: number; start: number; from: number };
export type Voice =
  | 'lead'
  | 'harm'
  | 'arp'
  | 'bass'
  | 'bell'
  | 'twang'
  | 'horn'
  | 'stab'
  | 'sub'
  | 'kick'
  | 'snare'
  | 'hat'
  | 'tom'
  | 'crash'
  | 'riser'
  | 'chug'
  | 'power'
  | 'growl'
  | 'shred'
  | 'boom'
  | 'crack';
export type Note = { v: Voice; n: number; d: number; g: number }; // MIDI note, length in steps, loudness

/** How far ahead sounds are cued, so a slow connection still hears them on time. */
export const LEAD = 0.12;
export const BAR = 16;
export const SECTION = BAR * 8; // steps are 16th notes

/** How a mode sounds. Pure functions of the seed and step, the same in every browser. */
export type Key = { scale: number[]; root: number };
export type Style = {
  bpm(seed: number): number;
  /** Late steps get pushed back this much for a lazy shuffle. */
  swing?(seed: number): number;
  key(seed: number): Key;
  /** The notes that begin on step `k` after the cue starts. */
  notes(c: Cue, k: number): Note[];
  /** The chord at a step of the song, as a scale degree. Without this it is always the first. */
  chord?(seed: number, step: number): number;
  /** How many semitones it is raised by. */
  up?: number;
};
const styles = new Map<string, Style>();
/** A newer server can name a mode this browser hasn't heard of. */
const SILENCE: Style = { bpm: () => 120, key: () => ({ scale: MAJOR, root: 45 }), notes: () => [] };
const styleOf = (c: Tune) => styles.get(c.mode) ?? SILENCE;
/**
 * Must run before any cue using them plays, in browsers and on the server. A game's music.ts is loaded in time in both
 * if match.ts imports it.
 */
export function register(modes: Partial<Record<Mode, Style>>) {
  for (const [m, s] of Object.entries(modes)) styles.set(m, s);
}

/** A battle's seed picks its song: one of the written ones, or one generated on the spot. */
export const SONGS = TRACKS.length + 1;
export const songOf = (seed: number) => seed % SONGS;
type Tune = Pick<Cue, 'mode' | 'seed'>;
export const stepLen = (c: Tune) => 15 / styleOf(c).bpm(c.seed);
export const stepTime = (c: Cue, k: number) =>
  c.start + (k + (k % 2 ? (styleOf(c).swing?.(c.seed) ?? 0) : 0)) * stepLen(c);
export const cueAt = (cues: Cue[], t: number): Cue | undefined => cues.findLast(c => c.start <= t);
/** The next bar line that is still far enough away to announce. */
export function nextBar(c: Cue, t: number): { start: number; from: number } {
  const k = Math.max(0, Math.ceil((t + LEAD - c.start) / stepLen(c) / BAR - 1e-9)) * BAR;
  return { start: c.start + k * stepLen(c), from: c.from + k };
}

export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MINOR = [0, 2, 3, 5, 7, 8, 10];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR_LOOPS = [
  [0, 5, 2, 6],
  [0, 6, 5, 6],
  [0, 3, 5, 6],
  [5, 6, 0, 0],
  [0, 2, 6, 3],
  [0, 5, 3, 6],
];
const MAJOR_LOOPS = [
  [0, 4, 5, 3],
  [0, 3, 4, 3],
  [5, 3, 0, 4],
  [0, 5, 3, 4],
  [3, 4, 2, 5],
];
const LOBBY_LOOPS = [
  [0, 5, 1, 4],
  [0, 3, 1, 4],
  [0, 2, 3, 4],
  [3, 2, 1, 0],
];
const RHYTHMS = [
  'x..x..x.x.x.x...',
  'x.x.x..x..x.x.x.',
  'x..x..x..x..x.x.',
  'x.xx..x.x.xx..x.',
  'x...x.x.x..x..x.',
  'x.x..x.xx.x.x...',
];
const EASY = ['x.....x...x.....', '..x...x..x..x...', 'x..x......x...x.', 'x...x..x..x.....'];
const BASS = ['x.xxx.xxx.xxx.xx', 'x.x.x.x.x.x.x.x.', 'x..x..x.x..x..x.', 'x.xx.xx.x.xx.xx.'];

type Song = Key & { a: number[]; b: number[]; bass: string };
const songs = new Map<string, Song>();
const sections = new Map<string, Note[][]>();
function remember<T>(cache: Map<string, T>, key: string, make: () => T): T {
  let v = cache.get(key);
  if (!v) {
    if (cache.size > 24) cache.clear();
    cache.set(key, (v = make()));
  }
  return v;
}

const trackOf = (seed: number): Track | undefined => TRACKS[songOf(seed)];
/** A generated song, or the key of a written one. `easy` ones are the lobby's. */
function song(seed: number, easy = false): Song {
  const track = easy ? undefined : trackOf(seed);
  return remember(songs, `${seed},${easy}`, () => {
    if (track)
      return { scale: track.scale, root: track.root, a: track.parts[0].chords, b: track.parts[0].chords, bass: '' };
    const r = random(seed);
    const pick = <T>(a: T[]) => a[Math.floor(r() * a.length)];
    const minor = !easy && r() < 0.7;
    const loops = easy ? LOBBY_LOOPS : minor ? MINOR_LOOPS : MAJOR_LOOPS;
    const a = pick(loops);
    const b = pick(loops.filter(l => l !== a));
    return { scale: minor ? MINOR : MAJOR, root: 45 + Math.floor(r() * 7), a, b, bass: pick(BASS) };
  });
}
/** Scale degree to MIDI note, for any degree including below the root. */
export const pitch = (s: Key, deg: number) => s.root + s.scale[((deg % 7) + 7) % 7] + 12 * Math.floor(deg / 7);

/** A two-bar hook that bends to follow the chords, so it repeats without feeling copied. */
function melody(s: Song, r: () => number, loop: number[], rhythms: string[]): { at: number; deg: number; d: number }[] {
  const pick = <T>(a: T[]) => a[Math.floor(r() * a.length)];
  const bars = [pick(rhythms), pick(rhythms), pick(rhythms)].map(p => {
    let d = Math.floor(r() * 5);
    return [...p].map(ch => {
      if (ch !== 'x') return null;
      d += pick([-2, -1, -1, 1, 1, 2, 4, -3]);
      if (d > 8) d -= 5;
      if (d < -2) d += 4;
      return d;
    });
  });
  const out: { at: number; deg: number; d: number }[] = [];
  [0, 1, 0, 2, 0, 1, 0, 2].forEach((m, bar) =>
    bars[m].forEach((off, i) => {
      if (off === null) return;
      const chord = loop[bar % 4];
      let deg = 14 + off;
      // Strong beats land on a chord note; everything between may pass through.
      if (i % 4 === 0) {
        for (const t of [0, 1, -1, 2]) {
          if ([0, 2, 4].includes((((deg + t - chord) % 7) + 7) % 7)) {
            deg += t;
            break;
          }
        }
      }
      out.push({ at: bar * BAR + i, deg, d: 1 });
    }),
  );
  out.forEach((n, i) => (n.d = Math.min(4, (out[i + 1]?.at ?? SECTION) - n.at) * 0.9));
  return out;
}

/** For music that goes on and on: `make` writes a section, 8 bars, at a time. */
export const sectioned =
  (mode: Mode, make: (seed: number, index: number) => Note[][]): Style['notes'] =>
  ({ seed, from }, k) => {
    const step = from + k;
    const index = Math.floor(step / SECTION);
    return remember(sections, `${seed},${index},${mode}`, () => make(seed, index))[step % SECTION];
  };
/** The chords of a song laid out in parts. */
export const chordIn = (s: { parts: { chords: number[] }[]; order: number[] }, step: number) => {
  const { chords } = s.parts[s.order[Math.floor(step / SECTION) % s.order.length]];
  return chords[Math.floor(step / BAR) % chords.length];
};
const looped = (s: Song, step: number) => {
  const loop = Math.floor(step / SECTION) % 4 === 2 ? s.b : s.a;
  return loop[Math.floor(step / BAR) % loop.length];
};
/** Songs of a game's own, written like the ones in songs.ts. */
export const writtenStyle = (mode: Mode, of: (seed: number) => Track): Style => ({
  bpm: seed => of(seed).bpm,
  swing: seed => of(seed).swing,
  key: of,
  chord: (seed, step) => chordIn(of(seed), step),
  notes: sectioned(mode, (seed, i) => written(of(seed), i, mode)),
});

type Put = (at: number, v: Voice, n: number, d: number, g: number) => void;
/** An empty section, and how to put a note in it, `up` semitones higher. Notes past its end are left out. */
function blank(up = 0) {
  const out: Note[][] = Array.from({ length: SECTION }, () => []);
  const put: Put = (at, v, n, d, g) => out[at]?.push({ v, n: n + up, d, g });
  return { out, put };
}
/** What a mode does to a battle's songs: `hot` ones have busier drums, and `hurry` is played higher too. */
type Heat = { hurry: boolean; hot: boolean; up: number };
const heatOf = (mode: Mode): Heat => {
  const hurry = mode === 'hurry';
  return { hurry, hot: hurry || mode === 'duel', up: hurry ? 2 : 0 };
};
/** Where step `k` of a section is: `i` within its bar. */
const placeOf = (k: number) => ({ i: k % BAR, bar: Math.floor(k / BAR) });
const LAST_BAR = SECTION / BAR - 1;

/** What each of the four sections of a generated song is, in the order they come round. */
const HOOK = 0;
const LIFT = 2;
const DROP = 3;

function battle(seed: number, index: number, mode: Mode): Note[][] {
  const s = song(seed);
  const heat = heatOf(mode);
  const { out, put } = blank(heat.up);
  // The main hook comes back every cycle; the other parts are new each time round.
  const kind = index % 4;
  const r = random(seed + (kind < 2 ? 17 : 101 * (index + 1)));
  const loop = kind === LIFT ? s.b : s.a;
  battleTune(put, s, melody(s, r, loop, RHYTHMS), kind, index >= 4);
  for (let k = 0; k < SECTION; k++) {
    battleChords(put, k, s, loop, kind);
    if (kind === DROP) dropDrums(put, k);
    else battleDrums(put, k, kind, heat);
  }
  put(0, 'crash', 60, 12, 0.7);
  return out;
}
function battleTune(put: Put, s: Song, tune: ReturnType<typeof melody>, kind: number, repeated: boolean) {
  const drop = kind === DROP;
  const octave = kind === LIFT ? 12 : 0;
  const harmony = kind === HOOK ? repeated : !drop;
  for (const { at, deg, d } of tune) {
    if (drop && at >= SECTION / 2) break;
    put(at, drop ? 'bell' : 'lead', pitch(s, deg) + octave, d, drop ? 0.5 : 0.7);
    if (harmony) put(at, 'harm', pitch(s, deg - 2) + octave, d, 0.45);
  }
}
function battleChords(put: Put, k: number, s: Song, loop: number[], kind: number) {
  const { i, bar } = placeOf(k);
  const drop = kind === DROP;
  const c = loop[bar % 4];
  const tones = [c, c + 2, c + 4, c + 7, c + 4, c + 2];
  if (!drop || k % 2 === 0 || bar >= 4) put(k, 'arp', pitch(s, tones[(k + bar) % 6] + 7), 0.8, drop ? 0.45 : 0.32);
  if (drop) {
    if (i % 8 === 0) put(k, 'bass', pitch(s, c) - 12, 7, 0.8);
  } else if (s.bass[i] === 'x') put(k, 'bass', pitch(s, c) - 12 + (i % 4 === 2 ? 12 : 0), 1.5, 0.8);
}
function battleDrums(put: Put, k: number, kind: number, { hurry, hot }: Heat) {
  const { i, bar } = placeOf(k);
  const backbeat = i % 8 === 4;
  const offbeat = i % 4 === 2;
  if (i % 4 === 0 || (hurry && i % 8 === 6)) put(k, 'kick', 36, 1, 1);
  if (backbeat || (hot && (i === 7 || i === 15))) put(k, 'snare', 50, 1, backbeat ? 0.8 : 0.4);
  if (offbeat || hot || (kind === LIFT && i % 2 === 0)) put(k, 'hat', 80, offbeat ? 1.5 : 0.5, offbeat ? 0.5 : 0.25);
  if (bar === LAST_BAR && i >= 8 && i % 2 === 0) put(k, 'tom', 60 - i, 1.5, 0.8);
}
/** Hardly any for the first half, then a snare roll that doubles in speed into the next section. */
function dropDrums(put: Put, k: number) {
  const { i, bar } = placeOf(k);
  if (bar < 4) {
    if (i % 4 === 0) put(k, 'hat', 80, 1, 0.4);
    return;
  }
  const every = [4, 4, 2, 1][bar - 4];
  if (i % every === 0) put(k, 'snare', 45 + bar, 1, 0.25 + (k - SECTION / 2) / SECTION);
  if (k === SECTION / 2) put(k, 'riser', 40, SECTION / 2, 0.5);
}

type Part = Track['parts'][number];
/** How loud a mark in a written pattern is: X is a hard hit and x a soft one. */
const loud = (mark: string) => {
  if (mark === 'X') return 1;
  return mark === 'x' ? 0.5 : 0;
};
function written(s: Track, index: number, mode: Mode): Note[][] {
  const heat = heatOf(mode);
  const { out, put } = blank(heat.up);
  const p = s.parts[s.order[index % s.order.length]];
  // The second time round, every part gets its harmony.
  writtenTune(put, s, p, p.harmony ?? (index >= s.order.length ? -2 : 0));
  for (let k = 0; k < SECTION; k++) {
    writtenChords(put, k, s, p);
    writtenDrums(put, k, p, heat);
  }
  put(0, 'crash', 60, 12, p.fill ? 0.4 : 0.65);
  return out;
}
/** Each note of a lead is a degree of the scale, in base 36, held for as long as the dots after it. */
function writtenTune(put: Put, s: Track, p: Part, harmony: number) {
  const tune = p.lead.join('');
  for (let k = 0; k < SECTION; k++) {
    const deg = parseInt(tune[k], 36);
    if (!Number.isFinite(deg)) continue;
    let d = 1;
    while (tune[k + d] === '.') d++;
    put(k, p.voice, pitch(s, deg + 14) + 12 * (p.octave ?? 0), d * 0.9, 0.7);
    if (harmony) put(k, 'harm', pitch(s, deg + 14 + harmony), d * 0.9, 0.4);
  }
}
function writtenChords(put: Put, k: number, s: Track, p: Part) {
  const { i, bar } = placeOf(k);
  const c = p.chords[bar];
  const bass = loud(p.bass[i]);
  if (bass) put(k, s.bassVoice, pitch(s, c) + bassMove(s, i), s.bassVoice === 'sub' ? 3.5 : 1.6, 0.5 + bass * 0.3);
  if (!loud(p.comp[i])) return;
  // An arpeggio takes the chord one note at a time; anything else strikes it whole.
  if (s.compVoice === 'arp') put(k, 'arp', pitch(s, c + [0, 2, 4, 7][k % 4] + 7), 1.2, 0.35);
  else for (const t of [0, 2, 4]) put(k, s.compVoice, pitch(s, c + t + 7), 1.2, 0.22);
}
/** The bass is an octave under the chord. It bounces up to it off the beat, or steps up a fifth halfway. */
function bassMove({ bounce }: Track, i: number) {
  if (bounce) return i % 4 === 2 ? 0 : -12;
  return i % 8 === 4 ? -12 + 7 : -12;
}
function writtenDrums(put: Put, k: number, p: Part, { hurry, hot }: Heat) {
  const { i, bar } = placeOf(k);
  const last = bar === LAST_BAR;
  const kick = loud(p.kick[i]);
  const snare = loud(p.snare[i]);
  const hat = loud(p.hat[i]);
  if (kick || (hurry && i % 8 === 6)) put(k, 'kick', 36, 1, kick || 0.6);
  if (p.fill && last && i % (i < 8 ? 2 : 1) === 0) put(k, 'snare', 50, 1, 0.3 + i / 32);
  else if (snare || (hot && i === 15)) put(k, 'snare', 50, 1, (snare || 0.5) * 0.8);
  if (hat || (hot && i % 2 === 1)) put(k, 'hat', 80, hat === 1 ? 1 : 0.5, hat === 1 ? 0.42 : 0.22);
  if (last && !p.fill && i >= 10 && i % 2 === 0) put(k, 'tom', 60 - i, 1.5, 0.7);
}

function lobby(seed: number, index: number): Note[][] {
  const s = song(seed, true);
  const { out, put } = blank();
  const loop = index % 4 === 2 ? s.b : s.a;
  const r = random(seed + (index % 2 ? 900 + index : 31));
  // It begins without its tune.
  if (index) {
    const [voice, g]: [Voice, number] = index % 4 === 3 ? ['lead', 0.4] : ['bell', 0.6];
    for (const n of melody(s, r, loop, EASY)) put(n.at, voice, pitch(s, n.deg) + 12, n.d + 1, g);
  }
  for (let k = 0; k < SECTION; k++) {
    const { i, bar } = placeOf(k);
    lobbyChords(put, k, s, loop[bar % 4]);
    if (i === 0 || i === 10) put(k, 'kick', 36, 1, 0.5);
    if (i === 4 || i === 12) put(k, 'snare', 60, 1, 0.22);
    if (i % 2 === 0 || i === 15) put(k, 'hat', 84, 0.5, i % 4 ? 0.22 : 0.12);
  }
  return out;
}
function lobbyChords(put: Put, k: number, s: Song, c: number) {
  const { i } = placeOf(k);
  if (i === 0 || i === 6 || i === 10) put(k, 'bass', pitch(s, c + (i === 6 ? 4 : 0)) - 12, i ? 3 : 4, 0.7);
  if (i === 4 || i === 7 || i === 12) {
    for (const t of [0, 2, 4, 6]) put(k, 'harm', pitch(s, c + t + 7), 1, 0.2);
  }
}

function jingle(c: Cue, k: number): Note[] {
  const s = song(c.seed);
  const out: Note[] = [];
  const put = (v: Voice, n: number, d: number, g: number) => out.push({ v, n, d, g });
  if (c.mode === 'countdown') {
    if (k >= 24) return out;
    if (k % 8 === 0) {
      put('lead', pitch(s, 14), 3, 0.8);
      put('bass', pitch(s, 0), 3, 0.8);
      put('kick', 36, 1, 1);
    }
    if (k === 0) put('riser', 40, 24, 0.5);
    if (k >= 16 || k % 4 === 0 || (k >= 8 && k % 2 === 0)) put('snare', 45 + k / 3, 1, 0.15 + k / 50);
    return out;
  }
  const M = (deg: number) => 57 + MAJOR[((deg % 7) + 7) % 7] + 12 * Math.floor(deg / 7);
  if (c.mode === 'draw') {
    const i = [0, 4, 8, 12].indexOf(k);
    if (i >= 0) {
      put('lead', 69 - i, i === 3 ? 10 : 3, 0.6);
      put('harm', 63 - i, i === 3 ? 10 : 3, 0.5);
      put('bass', 45 - i, 3, 0.8);
    }
    return out;
  }
  // Win: a quick run up. Champion: the run, then a second, bigger one.
  const r = random(c.seed);
  const top = [7, 9, 11][Math.floor(r() * 3)];
  const run = [0, 2, 4, 7, 9];
  const at = (base: number, shift: number) => {
    const j = k - base;
    if (j >= 0 && j < 10 && j % 2 === 0) {
      const d = run[j / 2] + shift;
      put('lead', M(d + 7), 1.6, 0.7);
      put('harm', M(d + 4), 1.6, 0.5);
      put('snare', 50, 1, 0.35);
    }
    if (j === 10) {
      for (const t of [0, 2, 4]) put('harm', M(top + t), 11, 0.4);
      put('lead', M(top + 7), 11, 0.7);
      put('bass', M(top) - 24, 11, 0.8);
      put('crash', 60, 12, 0.8);
      put('kick', 36, 1, 1);
    }
  };
  at(0, 0);
  if (c.mode === 'champ') {
    at(16, 2);
    if (k >= 26 && k < 40) {
      put('arp', M([0, 2, 4, 7][k % 4] + 14), 0.8, 0.5);
      if (k % 4 === 2) put('kick', 36, 1, 0.8);
    }
  }
  return out;
}

const battleStyle = (mode: Mode, bpm: number): Style => ({
  bpm: seed => {
    const track = trackOf(seed);
    return track ? (track.bpm * bpm) / 150 : bpm;
  },
  swing: seed => trackOf(seed)?.swing ?? 0,
  key: seed => song(seed),
  chord: (seed, step) => {
    const track = trackOf(seed);
    return track ? chordIn(track, step) : looped(song(seed), step);
  },
  notes: sectioned(mode, (seed, i) => {
    const track = trackOf(seed);
    return track ? written(track, i, mode) : battle(seed, i, mode);
  }),
});
const lobbyStyle = (mode: Mode, bpm: number): Style => ({
  bpm: () => bpm,
  swing: () => 0.28,
  key: seed => song(seed, true),
  chord: (seed, step) => looped(song(seed, true), step),
  notes: sectioned(mode, lobby),
});
const jingleStyle = (bpm: number): Style => ({ bpm: () => bpm, key: seed => song(seed), notes: jingle });
register({
  lobby: lobbyStyle('lobby', 108),
  stroll: lobbyStyle('stroll', 126),
  countdown: jingleStyle(120),
  battle: battleStyle('battle', 150),
  duel: battleStyle('duel', 160),
  hurry: { ...battleStyle('hurry', 176), up: 2 },
  win: jingleStyle(150),
  champ: jingleStyle(150),
  draw: jingleStyle(110),
});

/** The notes that begin on step `k` after the cue starts. */
export const notes = (c: Cue, k: number): Note[] => styleOf(c).notes(c, k);

/** A note of the chord playing at server time `t`, so sound effects stay in tune with the song. */
export const chordTone = (c: Cue | undefined, t: number, i: number) =>
  scaleTone(c, t, [0, 2, 4][i % 3] + 7 * Math.floor(i / 3));
/** A note of the song's scale, counted up from the root of the chord playing at `t`. */
export function scaleTone(c: Cue | undefined, t: number, i: number): number {
  if (!c) return 69;
  const s = styleOf(c);
  const step = c.from + Math.max(0, Math.floor((t - c.start) / stepLen(c)));
  return pitch(s.key(c.seed), (s.chord?.(c.seed, step) ?? 0) + i) + (s.up ?? 0);
}
