// Somewhere to put a sound together, out of things struck, air, voices and strings, and of what those make: wood, cloth,
// wicker, bubbles and bells. Only arithmetic, so it runs anywhere.
import { rng } from '../land.ts';

export const RATE = 32000;
/** How loud it is, or how high, as it goes from 0 to 1. */
export type Shape = (u: number) => number;
export const TAU = Math.PI * 2;
/** Quick up and slower down, `peak` of the way in. */
export const swell =
  (peak: number, fall = 2): Shape =>
  u =>
    u < peak ? Math.sin(((u / peak) * Math.PI) / 2) ** 2 : ((1 - u) / (1 - peak)) ** fall;
/** What is left of something after each sample, that falls off below so many hertz. */
const keeps = (hz: number) => Math.exp((-TAU * hz) / RATE);

/** Air: noise round about a pitch that slides from one to another. The higher `q` the more of a whistle it is. */
type Air = { from: number; to: number; q: number; vol: number; shape: Shape };
/** A pure tone that slides. */
type Tone = { from: number; to: number; vol: number; shape: Shape };
/** A voice: `pitch` is where it goes, and each of `over` is how much of a harmonic there is. */
type Voice = { pitch: Shape; vol: number; over: readonly number[]; shape: Shape };
/**
 * A string plucked. `bright` is how hard, 0 to 1, `hold` how long it rings, and `slack` how much lower it is once let
 * go, which takes it about `quick` seconds.
 */
type Pluck = { vol: number; bright: number; hold: number; slack?: number; quick?: number };

type Partials = readonly (readonly [times: number, long: number, vol: number])[];

/**
 * Everything is put `at` so many seconds in, and most of it is `len` seconds long. One that goes `round` has whatever
 * runs past its end come in again at the start, so it can loop.
 */
export class Tape {
  private samples: Float32Array;
  private round: boolean;
  readonly luck: () => number;
  constructor(seconds: number, seed: number, round = false) {
    this.samples = new Float32Array(Math.round(seconds * RATE));
    this.luck = rng(seed * 7919 + 13);
    this.round = round;
  }
  /** Somewhere between two numbers. */
  some(a: number, b: number) {
    return a + (b - a) * this.luck();
  }
  private put(at: number, many: number, sample: (i: number) => number) {
    const { samples, round } = this;
    const start = Math.round(at * RATE);
    for (let i = 0; i < many; i++) {
      const v = sample(i);
      if (start + i < samples.length) samples[start + i] += v;
      else if (round) samples[(start + i) % samples.length] += v;
      else break;
    }
  }
  /** Something struck, that rings at `hz` and is a third as loud after `long` seconds. */
  ring(at: number, hz: number, long: number, vol: number) {
    if (hz > RATE * 0.45) return;
    const w = (TAU * hz) / RATE;
    const r = Math.exp(-1 / (long * RATE));
    const k = 2 * r * Math.cos(w);
    const rr = r * r;
    let now = 0;
    let next = vol * r * Math.sin(w);
    this.put(at, Math.ceil(long * RATE * 7), () => {
      const out = now;
      const after = k * next - rr * now;
      now = next;
      next = after;
      return out;
    });
  }
  hush(at: number, len: number, { from, to, q, vol, shape }: Air) {
    const many = Math.round(len * RATE);
    const step = Math.pow(to / from, 1 / many);
    const damp = 1 / q;
    const gain = vol * Math.sqrt(q) * 0.9;
    let hz = from;
    let low = 0;
    let band = 0;
    this.put(at, many, i => {
      const g = Math.min(0.9, 2 * Math.sin((Math.PI * Math.min(hz, RATE / 7)) / RATE));
      const noise = this.luck() * 2 - 1;
      hz *= step;
      // Twice a sample, or it blows up as it gets high.
      for (let twice = 0; twice < 2; twice++) {
        low += g * 0.5 * band;
        band += g * 0.5 * (noise - low - damp * band);
      }
      return band * gain * shape(i / many);
    });
  }
  slide(at: number, len: number, { from, to, vol, shape }: Tone) {
    const many = Math.round(len * RATE);
    const step = Math.pow(to / from, 1 / many);
    let hz = from;
    let phase = 0;
    this.put(at, many, i => {
      phase += (TAU * hz) / RATE;
      hz *= step;
      return Math.sin(phase) * vol * shape(i / many);
    });
  }
  cry(at: number, len: number, { pitch, vol, over, shape }: Voice) {
    const many = Math.round(len * RATE);
    let phase = 0;
    this.put(at, many, i => {
      phase += (TAU * pitch(i / many)) / RATE;
      let sum = 0;
      for (let h = 0; h < over.length; h++) sum += over[h] * Math.sin(phase * (h + 1));
      return sum * vol * shape(i / many);
    });
  }
  /** Noise that goes round a loop as long as one wave of it, and loses a little each time. */
  string(at: number, hz: number, len: number, { vol, bright, hold, slack = 1, quick = 0.05 }: Pluck) {
    const many = Math.round(len * RATE);
    const size = Math.ceil(RATE / hz / Math.min(1, slack)) + 4;
    const loop = new Float32Array(size);
    const wave = Math.floor(RATE / hz);
    this.pluck(loop, wave, 0.12 + 0.88 * bright);
    const keep = Math.pow(0.001, 1 / (hz * hold));
    let last = 0;
    let head = wave;
    this.put(at, many, i => {
      const pitch = hz * (slack === 1 ? 1 : slack + (1 - slack) * Math.exp(-i / RATE / quick));
      const from = (head - (RATE / pitch - 0.5) + size * 4) % size;
      const whole = Math.floor(from);
      const out = loop[whole] + (loop[(whole + 1) % size] - loop[whole]) * (from - whole);
      last += (out - last) * (0.35 + 0.6 * bright);
      loop[head] = last * keep;
      head = (head + 1) % size;
      return out * vol * Math.min(1, (many - i) / 600);
    });
  }
  /** Fills one wave with noise that has no more weight to one side than the other. */
  private pluck(loop: Float32Array, wave: number, hard: number) {
    let soft = 0;
    let mean = 0;
    for (let i = 0; i < wave; i++) {
      soft += (this.luck() * 2 - 1 - soft) * hard;
      loop[i] = soft;
      mean += soft / wave;
    }
    for (let i = 0; i < wave; i++) loop[i] -= mean;
  }
  /** Something struck that rings at several pitches at once: each is so many times `hz`, so long and so loud. */
  rings(at: number, { hz, long, vol }: { hz: number; long: number; vol: number }, partials: Partials) {
    for (const [times, d, v] of partials) this.ring(at, hz * times, long * d, vol * v);
  }

  // ---- what those make
  /** A knock on wood. `hz` is how big a piece it is: a clothespin is about 1200, a plank 300. */
  wood(at: number, hz: number, vol: number, dry = 1) {
    for (const [times, long, v] of [
      [1, 0.011, 1],
      [2.13, 0.006, 0.6],
      [3.42, 0.004, 0.42],
      [5.3, 0.0022, 0.25],
    ])
      this.ring(at, hz * times * this.some(0.97, 1.03), (long * (700 / hz + 0.55)) / dry, vol * v);
    this.hush(at, 0.004, { from: 3200, to: 2400, q: 0.7, vol: vol * 0.7, shape: u => 1 - u });
  }
  /** A bar of wood tuned to a note, with a tube under it: a marimba's. */
  bar(at: number, hz: number, vol: number, long: number) {
    this.rings(at, { hz, long, vol }, [
      [1, 1, 1],
      [3.93, 0.26, 0.22],
      [9.4, 0.08, 0.07],
    ]);
    this.hush(at, 0.006, { from: 1500, to: 900, q: 0.8, vol: vol * 0.3, shape: u => (1 - u) ** 2 });
  }
  /** Cloth: one flap, or a flick of it. */
  cloth(at: number, len: number, vol: number, pitch = 1) {
    this.hush(at, len, { from: 1200 * pitch, to: 500 * pitch, q: 1.3, vol, shape: swell(0.1, 2.6) });
    this.hush(at + len * 0.04, len * 0.7, {
      from: 330 * pitch,
      to: 170 * pitch,
      q: 1.1,
      vol: vol * 1.1,
      shape: swell(0.16, 2),
    });
  }
  /** Cloth shaking itself out, quicker or slower, as it goes away. */
  flutter(at: number, len: number, rate: number, vol: number, pitch = 1) {
    for (let t = 0; t < len; t += this.some(0.75, 1.25) / rate)
      this.cloth(
        at + t,
        this.some(0.05, 0.1),
        vol * (1 - t / len) ** 1.1 * this.some(0.5, 1),
        pitch * this.some(0.8, 1.25),
      );
  }
  /**
   * The loose end of a rope, lashing as it is seen to (line/trail.ts): two swings and a bit in half a second, each smaller
   * than the last.
   */
  lash(at: number, vol: number) {
    this.hush(at, 0.55, {
      from: 1700,
      to: 520,
      q: 1.5,
      vol,
      shape: u => (1 - u) ** 1.3 * Math.abs(Math.sin(u * 0.55 * 27 + 0.5)) ** 1.4,
    });
  }
  /** A soap bubble, or a drop into water: a small plink, upward. */
  bubble(at: number, hz: number, vol: number) {
    this.slide(at, 0.075, { from: hz, to: hz * 2.1, vol, shape: u => Math.min(1, u * 14) * Math.exp(-u * 4.2) });
  }
  /** Dry willow giving: a run of tiny ticks. */
  wicker(at: number, len: number, vol: number) {
    for (let t = 0; t < len; t += this.some(0.004, 0.02))
      this.wood(
        at + t,
        this.some(1500, 3400),
        vol * this.some(0.2, 1) * Math.sin(Math.PI * Math.min(1, t / len + 0.1)),
        2,
      );
  }
  /** Bronze. The third is a major one, as every song here is in a major key. */
  bell(at: number, hz: number, vol: number, long: number) {
    this.rings(at, { hz, long, vol }, [
      [0.5, 1, 0.42],
      [1, 0.62, 1],
      [1.004, 0.5, 0.5],
      [1.26, 0.42, 0.34],
      [1.5, 0.3, 0.24],
      [2, 0.26, 0.6],
      [2.68, 0.14, 0.26],
      [4.1, 0.07, 0.16],
      [5.9, 0.04, 0.08],
    ]);
  }
  /** One cylinder firing, and the pipe it goes out of. */
  puff(at: number, vol: number, hard: number, big = 1) {
    const hz = this.some(92, 104) / big;
    this.slide(at, 0.05 * big, {
      from: hz * 1.5,
      to: hz * 0.8,
      vol: vol * 0.95,
      shape: u => Math.min(1, u * 9) * Math.exp(-u * 4.5),
    });
    this.ring(at, hz * this.some(2.2, 2.4), 0.014, vol * 0.85);
    this.ring(at, hz * this.some(4.6, 5.2), 0.008, vol * (0.3 + 0.45 * hard));
    this.ring(at, hz * this.some(8.4, 9.4), 0.0036, vol * (0.06 + 0.34 * hard));
    this.hush(at, 0.022, {
      from: 700 + 900 * hard,
      to: 380,
      q: 0.8,
      vol: vol * (0.28 + 0.36 * hard),
      shape: swell(0.12, 2),
    });
  }

  // ---- to finish
  /**
   * Takes off what is too low to hear, brings it to a loudness, by its loudest twentieth of a second, and rounds off
   * what would clip.
   */
  done(loud: number) {
    const { samples } = this;
    const keep = keeps(45);
    for (let i = 0, last = 0, y = 0; i < samples.length; i++) {
      const x = samples[i];
      y = keep * (y + x - last);
      last = x;
      samples[i] = y;
    }
    const gain = loud / Math.sqrt(this.loudest());
    for (let i = 0; i < samples.length; i++) {
      const x = samples[i] * gain;
      const high = Math.abs(x);
      samples[i] = high < 0.6 ? x : Math.sign(x) * (0.6 + 0.38 * Math.tanh((high - 0.6) / 0.38));
    }
    return samples;
  }
  /** Ears hear the middle more than the bottom, so what is loudest is judged with less of it. */
  private loudest() {
    const { samples } = this;
    const window = RATE / 20;
    const keep = keeps(160);
    const heard = new Float32Array(samples.length);
    for (let i = 0, last = 0, y = 0; i < samples.length; i++) {
      const x = samples[i];
      y = keep * (y + x - last);
      last = x;
      heard[i] = y * y + 0.08 * x * x;
    }
    let sum = 0;
    let most = 1e-9;
    for (let i = 0; i < samples.length; i++) {
      sum += heard[i] - (i >= window ? heard[i - window] : 0);
      most = Math.max(most, sum / window);
    }
    return most;
  }
}
