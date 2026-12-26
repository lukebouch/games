// The band: plays the score (score.ts) on recorded instruments (bank.ts) and mixes it down, a bar at a time. Only sums
// over plain arrays, with no page and no Web Audio, so it runs in a worker, out of the way of the game,
// and a script can hear exactly what players do. What rings on past a bar line is carried into the next bar, so that
// whatever comes next, nothing is cut off.
import { BANK, RATE, type Instruments } from './bank.ts';
import type { Note } from './score.ts';

/**
 * Each bar's sound goes on this many samples into the next, fading out as that one fades in, so that no gap or step
 * shows between them.
 */
export const LAP = 256;
/** How loud the whole band is. */
const GAIN = 1.0;
/**
 * How much of each goes to the hall as well, over what is usual: those far off need more of it, and what keeps the beat
 * less.
 */
const HALL: Partial<Record<Instruments, number>> = {
  horn: 0.55,
  strings: 0.4,
  choir: 0.6,
  trumpet: 0.45,
  bamboo: 0.55,
  chimes: 0.5,
  whistle: 0.55,
  recorder: 0.4,
  glock: 0.45,
  harp: 0.4,
  drums: 0.2,
  bass: 0.05,
  tuba: 0.15,
  banjo: 0.18,
  steel: 0.18,
  spicc: 0.25,
  vibes: 0.45,
  slide: 0.35,
  harmonica: 0.35,
};
const USUAL = 0.28;
type Zone = { n: number; at: number; long: number; loop: number };
const ZONES = Object.fromEntries(
  Object.entries(BANK).map(([name, { notes }]) => [
    name,
    Array.from({ length: notes.length / 4 }, (_, i): Zone => ({
      n: notes[4 * i],
      at: notes[4 * i + 1],
      long: notes[4 * i + 2],
      loop: notes[4 * i + 3],
    })),
  ]),
) as Record<Instruments, Zone[]>;
/** The most notes sounding at once. Past that the oldest is let go. */
export const MOST = 72;
type Voice = {
  data: Int16Array;
  /**
   * Where in the data it is, how fast it goes through it, and where the note ends, which is also where it goes back
   * round from if it loops.
   */
  pos: number;
  rate: number;
  end: number;
  loop: number;
  l: number;
  r: number;
  hall: number;
  /** Samples until it starts, until it is let go, and how much quieter each sample after that. */ wait: number;
  hold: number;
  fall: number;
  env: number;
  /** For one that slides in: how far off its speed still is, and how much of that is left after each sample. */ off: number;
  slide: number;
  /** Soft notes are duller: how much of each new sample gets through, and what got through last. */ open: number;
  was: number;
};

/**
 * A room: eight echoes of different lengths feeding each other, worked at half the rate, as there is nothing high in
 * it.
 */
class Hall {
  private lines = [1019, 1151, 1301, 1447, 1571, 1733, 1877, 2039].map(n => new Float32Array(n));
  private at = new Int32Array(8);
  private low = new Float32Array(8);
  private out = new Float32Array(8);
  private wasL = 0;
  private wasR = 0;
  private high = 0;
  /** Adds the sound of `sent` in it to both sides. */
  add(sent: Float32Array, L: Float32Array, R: Float32Array, n: number) {
    const { lines, at, low, out } = this;
    const KEEP = 0.86;
    const DULL = 0.42;
    const WET = 0.5;
    let { wasL, wasR, high } = this;
    for (let i = 0; i + 1 < n; i += 2) {
      let sum = 0;
      for (let k = 0; k < 8; k++) {
        const v = lines[k][at[k]];
        low[k] += (v - low[k]) * (1 - DULL);
        out[k] = low[k];
        sum += low[k];
      }
      const x = (sent[i] + sent[i + 1]) * 0.5;
      high += (x - high) * 0.03;
      // Without its bottom, which would only be mud.
      const feed = (x - high) * 0.5;
      const share = sum * 0.25;
      for (let k = 0; k < 8; k++) {
        lines[k][at[k]] = (out[k] - share) * KEEP + (k & 1 ? -feed : feed);
        if (++at[k] === lines[k].length) at[k] = 0;
      }
      const l = (out[0] + out[2] - out[4] + out[6]) * WET;
      const r = (out[1] - out[3] + out[5] + out[7]) * WET;
      L[i] += (wasL + l) * 0.5;
      L[i + 1] += l;
      R[i] += (wasR + r) * 0.5;
      R[i + 1] += r;
      wasL = l;
      wasR = r;
    }
    this.wasL = wasL;
    this.wasR = wasR;
    this.high = high;
  }
  empty() {
    for (const l of this.lines) l.fill(0);
    this.low.fill(0);
    this.wasL = this.wasR = this.high = 0;
  }
}

/**
 * What a file of the bank holds, from its click on (music/splashdown/bank.py), as the band wants it. Decoders differ in
 * how much silence they add before a file, so its beginning is found by ear.
 */
export function fromClick(x: Float32Array): Int16Array<ArrayBuffer> {
  let at = 0;
  let most = 0;
  // Two tenths of a second are the click's alone, and decoders add less than one.
  for (let i = 0; i < 0.19 * RATE; i++) {
    const a = Math.abs(x[i]);
    if (a > most) {
      most = a;
      at = i;
    }
  }
  const out = new Int16Array(x.length - at);
  // The click itself is never played.
  for (let i = 32; i < out.length; i++) out[i] = Math.max(-32768, Math.min(32767, x[at + i] * 32768));
  return out;
}

/** Leaves all but the loudest alone, and rounds those off short of 1. */
const soft = (x: number) => {
  const a = Math.abs(x);
  return a < 0.7 ? x : Math.sign(x) * (0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28));
};

export class Band {
  private bank = new Map<Instruments, Int16Array>();
  private voices: Voice[] = [];
  private hall = new Hall();
  /** What has been worked out past the last bar line, to lap over. */
  private tail: [Float32Array, Float32Array] | null = null;
  private sent = new Float32Array(0);
  /** An instrument has come: its file, from its click on. */
  bring(name: Instruments, data: Int16Array) {
    this.bank.set(name, data);
  }
  /** Somebody else, on the same instruments. */
  another() {
    const b = new Band();
    b.bank = this.bank;
    return b;
  }
  has(name: Instruments) {
    return this.bank.has(name);
  }
  get sounding() {
    return this.voices.length;
  }
  /** Stops dead, for when what comes next doesn't follow on. */
  hush() {
    this.voices.length = 0;
    this.hall.empty();
    this.tail = null;
  }
  private start(x: Note, beat: number) {
    const data = this.bank.get(x.i);
    if (!data) return;
    const zones = ZONES[x.i];
    let z = zones[0];
    for (const q of zones) {
      if (Math.abs(q.n - x.n) < Math.abs(z.n - x.n)) z = q;
    }
    if (x.i === 'drums' && z.n !== x.n) return;
    const angle = ((x.pan + 1) * Math.PI) / 4;
    const g = (x.g * GAIN) / 32768;
    const last = Math.min(z.at + z.long, data.length - 2);
    if (z.at >= last) return;
    if (this.voices.length >= MOST) this.voices.shift();
    this.voices.push({
      data,
      pos: z.at,
      rate: x.i === 'drums' ? 1 : 2 ** ((x.n - z.n) / 12),
      end: last,
      loop: z.loop ? last - z.at - z.loop : 0,
      l: Math.cos(angle) * g * Math.SQRT2,
      r: Math.sin(angle) * g * Math.SQRT2,
      hall: g * (HALL[x.i] ?? USUAL),
      wait: Math.round(x.at * beat),
      hold: Math.round(x.d * beat),
      fall: 1 / (BANK[x.i].let * RATE),
      env: 1,
      off: x.from ? 2 ** (x.from / 12) - 1 : 0,
      slide: Math.exp(-1 / (0.07 * RATE)),
      open: Math.min(1, 0.3 + 1.5 * x.g),
      was: 0,
    });
  }
  /**
   * Plays a bar of `n` samples, an even number, as the hall takes them in twos, given how many there are to a beat.
   * Gives back `n + LAP` a side: the last of them lap over the next bar's first.
   */
  play(notes: readonly Note[], n: number, beat: number): [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] {
    for (const x of notes) this.start(x, beat);
    const L = new Float32Array(n + LAP);
    const R = new Float32Array(n + LAP);
    if (this.sent.length < n + LAP) this.sent = new Float32Array(n + LAP);
    const sent = this.sent;
    const had = this.tail ? LAP : 0;
    sent.fill(0);
    // What was worked out past the last bar line is where this one begins: everything carries on from after it.
    for (const v of this.voices) this.run(v, L, R, sent, had, n + LAP);
    this.voices = this.voices.filter(v => v.env > 0);
    this.hall.add(sent.subarray(had), L.subarray(had), R.subarray(had), n + LAP - had);
    for (let i = had; i < n + LAP; i++) {
      L[i] = soft(L[i]);
      R[i] = soft(R[i]);
    }
    if (this.tail) {
      L.set(this.tail[0]);
      R.set(this.tail[1]);
    }
    this.tail = [L.slice(n), R.slice(n)];
    for (let i = 0; i < LAP; i++) {
      const up = (i + 0.5) / LAP;
      L[n + i] *= 1 - up;
      R[n + i] *= 1 - up;
      if (had) {
        L[i] *= up;
        R[i] *= up;
      }
    }
    return [L, R];
  }
  private run(v: Voice, L: Float32Array, R: Float32Array, sent: Float32Array, from: number, to: number) {
    // A note on the bar line itself starts just after what has already been worked out.
    let i = Math.max(from, v.wait);
    if (i >= to) {
      v.wait -= to - LAP;
      return;
    }
    v.wait = 0;
    const { data, rate, end, loop, l, r, hall, open } = v;
    let { pos, hold, env, was, off } = v;
    for (; i < to; i++) {
      if (pos >= end) {
        if (!loop) {
          env = 0;
          break;
        }
        pos -= loop;
      }
      const k = pos | 0;
      const f = pos - k;
      let s = data[k] + (data[k + 1] - data[k]) * f;
      s = was += (s - was) * open;
      if (hold-- <= 0) {
        env -= v.fall;
        if (env <= 0) {
          env = 0;
          break;
        }
        s *= env * env;
      }
      L[i] += s * l;
      R[i] += s * r;
      sent[i] += s * hall;
      if (off) {
        pos += rate * (1 + off);
        off *= v.slide;
        if (off < 1e-4 && off > -1e-4) off = 0;
      } else {
        pos += rate;
      }
    }
    v.pos = pos;
    v.hold = hold;
    v.env = env;
    v.was = was;
    v.off = off;
  }
}
