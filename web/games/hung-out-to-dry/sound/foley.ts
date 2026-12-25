// What the game's sounds are made of: wood, rope, cloth, wicker, soap, water and air, worked out once and kept. Only
// arithmetic, so it runs anywhere. sounds.ts and engine.ts play them.
import { rng } from '../land.ts';

export const RATE = 32000;
type Luck = () => number;
/** How loud it is as it goes from 0 to 1. */
type Shape = (u: number) => number;
const TAU = Math.PI * 2;
/** Quick up and slower down, `peak` of the way in. */
const swell =
  (peak: number, fall = 2): Shape =>
  u =>
    u < peak ? Math.sin(((u / peak) * Math.PI) / 2) ** 2 : ((1 - u) / (1 - peak)) ** fall;

/**
 * Somewhere to put sounds together. One that goes `round` has whatever runs past its end come in again at the start, so
 * it can loop.
 */
class Tape {
  d: Float32Array;
  private round: boolean;
  luck: Luck;
  constructor(seconds: number, luck: Luck, round = false) {
    this.d = new Float32Array(Math.round(seconds * RATE));
    this.luck = luck;
    this.round = round;
  }
  /** Somewhere between two numbers. */
  some(a: number, b: number) {
    return a + (b - a) * this.luck();
  }
  private put(at: number, n: number, f: (j: number) => number) {
    const { d, round } = this;
    const i = Math.round(at * RATE);
    for (let j = 0; j < n; j++) {
      const v = f(j);
      if (i + j < d.length) d[i + j] += v;
      else if (round) d[(i + j) % d.length] += v;
      else break;
    }
  }
  /** Something struck, that rings at `f` and is a third as loud after `t` seconds. */
  ring(at: number, f: number, t: number, vol: number) {
    if (f > RATE * 0.45) return;
    const w = (TAU * f) / RATE;
    const r = Math.exp(-1 / (t * RATE));
    const k = 2 * r * Math.cos(w);
    const rr = r * r;
    let a = 0;
    let b = vol * r * Math.sin(w);
    this.put(at, Math.ceil(t * RATE * 7), () => {
      const y = a;
      const n = k * b - rr * a;
      a = b;
      b = n;
      return y;
    });
  }
  /** Air: noise round about a pitch that slides from one to another. The higher `q` the more of a whistle it is. */
  hush(at: number, len: number, from: number, to: number, q: number, vol: number, shape: Shape) {
    const n = Math.round(len * RATE);
    const step = Math.pow(to / from, 1 / n);
    const damp = 1 / q;
    const gain = vol * Math.sqrt(q) * 0.9;
    let f = from;
    let low = 0;
    let band = 0;
    this.put(at, n, j => {
      const g = Math.min(0.9, 2 * Math.sin((Math.PI * Math.min(f, RATE / 7)) / RATE));
      const x = this.luck() * 2 - 1;
      f *= step;
      // Twice a sample, or it blows up as it gets high.
      for (let i = 0; i < 2; i++) {
        low += g * 0.5 * band;
        band += g * 0.5 * (x - low - damp * band);
      }
      return band * gain * shape(j / n);
    });
  }
  /** A pure tone that slides. */
  slide(at: number, len: number, from: number, to: number, vol: number, shape: Shape, over = 0) {
    const n = Math.round(len * RATE);
    const step = Math.pow(to / from, 1 / n);
    let f = from;
    let p = 0;
    this.put(at, n, j => {
      p += (TAU * f) / RATE;
      f *= step;
      return (Math.sin(p) + over * Math.sin(2 * p)) * vol * shape(j / n);
    });
  }
  /** A voice: `pitch` is where it goes, and each of `over` is how much of a harmonic there is. */
  cry(at: number, len: number, pitch: Shape, vol: number, over: readonly number[], shape: Shape) {
    const n = Math.round(len * RATE);
    let p = 0;
    this.put(at, n, j => {
      p += (TAU * pitch(j / n)) / RATE;
      let x = 0;
      for (let h = 0; h < over.length; h++) x += over[h] * Math.sin(p * (h + 1));
      return x * vol * shape(j / n);
    });
  }
  /**
   * A string plucked. `bright` is how hard, 0 to 1, `hold` how long it rings, and `slack` how much lower it is once let
   * go.
   */
  string(at: number, f: number, len: number, vol: number, bright: number, hold: number, slack = 1, quick = 0.05) {
    const n = Math.round(len * RATE);
    const size = Math.ceil(RATE / f / Math.min(1, slack)) + 4;
    const ring = new Float32Array(size);
    const keep = Math.pow(0.001, 1 / (f * hold));
    let last = 0;
    let soft = 0;
    let mean = 0;
    const m = Math.floor(RATE / f);
    for (let i = 0; i < m; i++) {
      soft += (this.luck() * 2 - 1 - soft) * (0.12 + 0.88 * bright);
      ring[i] = soft;
      mean += soft / m;
    }
    for (let i = 0; i < m; i++) ring[i] -= mean;
    let w = m;
    this.put(at, n, j => {
      const lag = RATE / (f * (slack === 1 ? 1 : slack + (1 - slack) * Math.exp(-j / RATE / quick))) - 0.5;
      const p = (w - lag + size * 4) % size;
      const i = Math.floor(p);
      const x = ring[i] + (ring[(i + 1) % size] - ring[i]) * (p - i);
      last += (x - last) * (0.35 + 0.6 * bright);
      ring[w] = last * keep;
      w = (w + 1) % size;
      return x * vol * Math.min(1, (n - j) / 600);
    });
  }
  // ---- what those make
  /** A knock on wood. `f` is how big a piece it is: a clothespin is about 1200, a plank 300. */
  wood(at: number, f: number, vol: number, dry = 1) {
    for (const [m, t, v] of [
      [1, 0.011, 1],
      [2.13, 0.006, 0.6],
      [3.42, 0.004, 0.42],
      [5.3, 0.0022, 0.25],
    ])
      this.ring(at, f * m * this.some(0.97, 1.03), (t * (700 / f + 0.55)) / dry, vol * v);
    this.hush(at, 0.004, 3200, 2400, 0.7, vol * 0.7, u => 1 - u);
  }
  /** A bar of wood tuned to a note, with a tube under it: a marimba's. */
  bar(at: number, f: number, vol: number, t = 0.2) {
    for (const [m, d, v] of [
      [1, 1, 1],
      [3.93, 0.26, 0.22],
      [9.4, 0.08, 0.07],
    ])
      this.ring(at, f * m, t * d, vol * v);
    this.hush(at, 0.006, 1500, 900, 0.8, vol * 0.3, u => (1 - u) ** 2);
  }
  /** Cloth: one flap, or a flick of it. */
  cloth(at: number, len: number, vol: number, pitch = 1) {
    this.hush(at, len, 1200 * pitch, 500 * pitch, 1.3, vol, swell(0.1, 2.6));
    this.hush(at + len * 0.04, len * 0.7, 330 * pitch, 170 * pitch, 1.1, vol * 1.1, swell(0.16, 2));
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
   * The loose end of a rope, lashing as it is seen to (washing.ts): two swings and a bit in half a second, each smaller
   * than the last.
   */
  lash(at: number, vol: number) {
    this.hush(at, 0.55, 1700, 520, 1.5, vol, u => (1 - u) ** 1.3 * Math.abs(Math.sin(u * 0.55 * 27 + 0.5)) ** 1.4);
  }
  /** A soap bubble, or a drop into water: a small plink, upward. */
  bubble(at: number, f: number, vol: number) {
    this.slide(at, 0.075, f, f * 2.1, vol, u => Math.min(1, u * 14) * Math.exp(-u * 4.2));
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
  bell(at: number, f: number, vol: number, t: number) {
    for (const [m, d, v] of [
      [0.5, 1, 0.42],
      [1, 0.62, 1],
      [1.004, 0.5, 0.5],
      [1.26, 0.42, 0.34],
      [1.5, 0.3, 0.24],
      [2, 0.26, 0.6],
      [2.68, 0.14, 0.26],
      [4.1, 0.07, 0.16],
      [5.9, 0.04, 0.08],
    ])
      this.ring(at, f * m, t * d, vol * v);
  }
  /** One cylinder firing, and the pipe it goes out of. */
  puff(at: number, vol: number, hard: number, big = 1) {
    const f = this.some(92, 104) / big;
    this.slide(at, 0.05 * big, f * 1.5, f * 0.8, vol * 0.95, u => Math.min(1, u * 9) * Math.exp(-u * 4.5));
    this.ring(at, f * this.some(2.2, 2.4), 0.014, vol * 0.85);
    this.ring(at, f * this.some(4.6, 5.2), 0.008, vol * (0.3 + 0.45 * hard));
    this.ring(at, f * this.some(8.4, 9.4), 0.0036, vol * (0.06 + 0.34 * hard));
    this.hush(at, 0.022, 700 + 900 * hard, 380, 0.8, vol * (0.28 + 0.36 * hard), swell(0.12, 2));
  }

  // ---- to finish
  /**
   * Takes off what is too low to hear, brings it to a loudness, by its loudest twentieth of a second, and rounds off
   * what would clip.
   */
  done(loud: number, floor = 45) {
    const { d } = this;
    const k = Math.exp((-TAU * floor) / RATE);
    const w = RATE / 20;
    for (let i = 0, x = 0, y = 0; i < d.length; i++) {
      const n = d[i];
      y = k * (y + n - x);
      x = n;
      d[i] = y;
    }
    let sum = 0;
    let most = 1e-9;
    // Ears hear the middle more than the bottom, so what is loudest is judged with less of it.
    const heard = new Float32Array(d.length);
    const c = Math.exp((-TAU * 160) / RATE);
    for (let i = 0, x = 0, y = 0; i < d.length; i++) {
      const n = d[i];
      y = c * (y + n - x);
      x = n;
      heard[i] = y * y + 0.08 * n * n;
    }
    for (let i = 0; i < d.length; i++) {
      sum += heard[i] - (i >= w ? heard[i - w] : 0);
      most = Math.max(most, sum / w);
    }
    const g = loud / Math.sqrt(most);
    for (let i = 0; i < d.length; i++) {
      const x = d[i] * g;
      const a = Math.abs(x);
      d[i] = a < 0.6 ? x : Math.sign(x) * (0.6 + 0.38 * Math.tanh((a - 0.6) / 0.38));
    }
    return d;
  }
}
const tape = (seconds: number, seed: number, round = false) => new Tape(seconds, rng(seed * 7919 + 13), round);

// ---- what goes on and on
/** Firings a second as recorded, and how many go into the loop: eight times round seven cylinders. */
export const FIRING = 23;
export const ROUND = 56;
/**
 * The engine twice over, beat for beat: easy, and working hard. Seven cylinders, no two alike, one of them lazy, and
 * never quite on time.
 */
export function engine() {
  const easy = tape(ROUND / FIRING, 1, true);
  const hard = tape(ROUND / FIRING, 2, true);
  const each = [1, 0.72, 0.9, 0.66, 0.98, 0.78, 0.36];
  const late = [0, 0.05, -0.03, 0.06, -0.02, 0.04, 0.1];
  for (let i = 0; i < ROUND; i++) {
    const at = (i + late[i % 7] + easy.some(-0.045, 0.045)) / FIRING + 0.01;
    const v = each[i % 7] * easy.some(0.84, 1.1);
    easy.puff(at, v, 0.12, 1.06);
    hard.puff(at, v * 0.6 + 0.35, 1);
    // Tappets.
    easy.wood(at + 0.013, easy.some(1700, 2300), 0.028, 1.6);
  }
  // The propeller, going round once for every three and a half of them.
  for (let i = 0; i < (ROUND / 3.5) * 2; i++) {
    for (const [t, v] of [
      [easy, 0.09],
      [hard, 0.16],
    ] as const)
      t.hush((i * 1.75) / FIRING, 2.4 / FIRING, 420, 300, 0.7, v, u => Math.sin(Math.PI * u) ** 2);
  }
  return [easy.done(0.2), hard.done(0.2)];
}
/** Air with nothing in it, wide: five seconds, for each ear. More at the bottom than the top. */
export function air() {
  return [3, 4].map(seed => {
    const r = rng(seed * 7919);
    const n = RATE * 5;
    const over = RATE / 2;
    const x = new Float32Array(n + over);
    let a = 0;
    let b = 0;
    let c = 0;
    for (let i = 0; i < x.length; i++) {
      const w = r() * 2 - 1;
      a = 0.997 * a + w * 0.03;
      b = 0.96 * b + w * 0.09;
      c = 0.7 * c + w * 0.2;
      x[i] = (a + b + c) * 1.4;
    }
    // The end runs into the beginning.
    const d = x.slice(0, n);
    for (let i = 0; i < over; i++) {
      const u = i / over;
      d[i] = x[i] * Math.sqrt(u) + x[n + i] * Math.sqrt(1 - u);
    }
    return d;
  });
}
/** Washing flapping along behind, three seconds of it. */
export function flaps() {
  const t = tape(3, 5, true);
  for (let at = 0.02; at < 2.95; at += t.some(0.07, 0.16)) {
    const v = t.some(0.25, 1) ** 1.5;
    t.cloth(at, t.some(0.05, 0.11), v, t.some(0.55, 0.9));
    if (v > 0.6) t.hush(at, 0.012, 2200, 1200, 0.9, v * 0.3, u => 1 - u);
  }
  return t.done(0.2);
}

// ---- what happens once. Each takes a number, for as many different ones as are wanted
type Make = (seed: number) => Float32Array;
const make =
  (seconds: number, loud: number, f: (t: Tape) => void): Make =>
  seed => {
    const t = tape(seconds, seed);
    f(t);
    return t.done(loud);
  };
export const TUNED = 523.25;
/** Tuned ones sound TUNED, and are played quicker or slower to be other notes. */
export const bar = make(1.1, 0.2, t => t.bar(0, TUNED, 1, 0.19));
export const harp = make(1.6, 0.2, t => {
  t.string(0, TUNED, 1.6, 1, 0.42, 1.5);
  t.ring(0, TUNED, 0.22, 0.4);
});
export const chime = make(2.4, 0.2, t => {
  for (const [m, d, v] of [
    [1, 0.5, 1],
    [2.76, 0.2, 0.36],
    [5.4, 0.07, 0.16],
  ])
    t.ring(0, TUNED * m, d, v);
  t.ring(0, TUNED * 1.003, 0.42, 0.5);
  t.wood(0, 2600, 0.12, 2);
});
/** A squeezebox drawn open and let go: reeds a little sharp and flat of each other. */
export const reeds = make(1.7, 0.2, t => {
  const shape: Shape = u => Math.min(1, u * 9) ** 1.4 * (1 - u) ** 1.3 * (0.8 + 0.2 * Math.sin(u * 5));
  for (const [cents, v] of [
    [0, 1],
    [10, 0.7],
    [-9, 0.7],
  ]) {
    for (let h = 1; h < 9; h++)
      t.slide(
        0,
        1.7,
        TUNED * h * 2 ** (cents / 1200),
        TUNED * h * 2 ** (cents / 1200),
        (v / h ** 1.55) * (h % 2 ? 1 : 0.7),
        shape,
      );
  }
});
export const bell = make(4, 0.2, t => t.bell(0, TUNED, 1, 1.1));
/** A handbell, for a word to everybody. */
export const handbell = make(1.6, 0.2, t => {
  t.bell(0, TUNED, 1, 0.42);
  t.wood(0, 1900, 0.25, 2);
});

/** A clothespin lets go: its two jaws, and the cloth coming away. */
export const peg = make(0.22, 0.2, t => {
  t.wood(0, t.some(1080, 1350), 1);
  t.wood(t.some(0.014, 0.024), t.some(1400, 1700), 0.5);
  t.cloth(0.012, 0.15, 0.5, t.some(0.9, 1.2));
});
export const caught = make(0.42, 0.2, t => {
  t.cloth(0, 0.2, 1, 0.8);
  t.hush(0.02, 0.18, 240, 130, 1.2, 1.2, swell(0.15));
  t.wicker(0.06, 0.09, 0.16);
  t.cloth(0.13, 0.16, 0.45, 1.2);
});
/** Your line goes: a crack, the rope gone slack, the pegs flying, and the washing away behind. */
export const lost = make(1.25, 0.3, t => {
  t.hush(0, 0.014, 3600, 2200, 0.7, 2.6, u => (1 - u) ** 2);
  t.wood(0, 640, 1.5);
  t.wood(0.005, 1500, 1.1);
  t.wood(0.031, 980, 0.8);
  t.string(0.004, 196, 1, 4.4, 0.75, 1.5, 0.5, 0.2);
  t.string(0.012, 294, 0.8, 2.6, 0.8, 1.1, 0.5, 0.17);
  t.slide(0, 0.2, 170, 60, 0.9, swell(0.05, 1.6));
  for (let i = 0; i < 8; i++) t.wood(0.07 + i * 0.05 + t.some(0, 0.04), t.some(900, 1900), 0.85 * (1 - i / 11));
  t.lash(0.015, 2.2);
  t.flutter(0.12, 1.02, 11, 2.4, 0.95);
});
/** What you cut: one stroke of a blade, the rope parting at the end of it, and lashing away. */
export const snipped = make(0.95, 0.27, t => {
  t.hush(0, 0.085, 1900, 6200, 1.7, 1.1, swell(0.78, 1));
  for (const [f, d] of [
    [2950, 0.024],
    [4480, 0.018],
    [6350, 0.012],
  ])
    t.ring(0.072, f * t.some(0.98, 1.02), d, 0.36);
  t.hush(0.075, 0.012, 3800, 2400, 0.7, 1.8, u => (1 - u) ** 2);
  t.wood(0.075, 980, 1.1, 1.3);
  t.string(0.077, 392, 0.7, 2.8, 0.75, 1, 1.25, 0.05);
  t.lash(0.085, 1.7);
  t.flutter(0.2, 0.72, 13, 1.4, 1.05);
});
/** Somebody else's, somewhere else. */
export const parted = make(0.8, 0.2, t => {
  t.wood(0, 700, 1.2);
  t.string(0.003, 220, 0.6, 3, 0.6, 0.9, 0.6, 0.12);
  t.lash(0.01, 1.3);
  t.flutter(0.08, 0.69, 11, 1.5);
});
/** A clothespin sprung off your fingers, and away. */
export const sprung = make(0.3, 0.22, t => {
  t.wood(0, t.some(760, 860), 1.3);
  t.wood(0.017, 1320, 0.8);
  t.hush(0.012, 0.25, 900, 3000, 1.3, 1, swell(0.2, 2.4));
});
/** The rubber band it was on, springing back and shaking. A tuned one. */
export const band = make(0.42, 0.2, t => {
  t.cry(
    0,
    0.42,
    u => TUNED * (1 + 0.45 * Math.exp(-u * 24)) * (1 + 0.035 * Math.exp(-u * 4) * Math.sin(u * 0.42 * 70)),
    1,
    [1, 0.62, 0.5, 0.3, 0.22, 0.12],
    u => Math.min(1, u * 60) * Math.exp(-u * 6) * (1 - u),
  );
  t.hush(0, 0.006, 2600, 1800, 0.7, 0.8, u => 1 - u);
});
/** One goes by your ear, end over end. */
export const spun = make(0.36, 0.2, t => {
  t.hush(0, 0.36, 2700, 950, 2.4, 1, u => swell(0.4, 1.8)(u) * (0.45 + 0.55 * Math.sin(u * 0.36 * TAU * 34) ** 2));
  t.hush(0, 0.36, 700, 380, 1.2, 0.5, swell(0.45));
});
export const none = make(0.2, 0.16, t => {
  t.wood(0, 330, 1, 0.8);
  t.wood(0.075, 295, 0.7, 0.8);
  t.wicker(0.01, 0.05, 0.1);
});
export const clipped = make(0.13, 0.16, t => {
  t.wood(0, 1500, 0.6, 1.2);
  t.wood(0.03, 1150, 1);
});
/** It lights, and pushes. */
export const shove = make(0.95, 0.24, t => {
  t.slide(0, 0.3, 130, 62, 0.5, swell(0.08, 1.7));
  t.hush(0, 0.95, 280, 1050, 0.9, 1.7, swell(0.24, 1.8));
  t.hush(0.05, 0.8, 900, 2300, 0.8, 0.4, swell(0.35, 2));
  for (let i = 0; i < 5; i++) t.puff(0.02 + i * 0.031, 0.6 - i * 0.06, 1);
});
/** It runs dry: a cough, two more, and air going by. */
export const cough = make(0.8, 0.22, t => {
  for (const [at, v] of [
    [0, 1],
    [0.105, 0.62],
    [0.25, 0.85],
    [0.31, 0.35],
    [0.47, 0.3],
  ])
    t.puff(at, v, 0.8, 1.25);
  t.hush(0, 0.75, 900, 260, 0.8, 0.55, swell(0.05, 1.7));
});
/** Right over: canvas and wires, up one side and down the other. */
export const over = make(0.95, 0.22, t => {
  t.hush(0, 0.52, 330, 1500, 0.9, 1, swell(0.72, 1.3));
  t.hush(0.36, 0.58, 1500, 300, 0.9, 1, swell(0.16, 1.8));
  t.hush(0.05, 0.75, 900, 1250, 14, 0.13, swell(0.5));
  t.flutter(0.1, 0.62, 15, 0.42, 0.8);
  t.wood(0.03, 260, 0.35);
  for (let i = 0; i < 4; i++) t.wood(0.24 + i * 0.035, 420 + i * 30, 0.1);
});
/** Wheels through heather. */
export const rasp = make(0.55, 0.22, t => {
  t.slide(0, 0.14, 130, 70, 0.5, swell(0.1));
  t.wood(0, 230, 0.6);
  t.hush(0, 0.5, 900, 420, 0.7, 1.7, u => swell(0.06, 1.6)(u) * (0.7 + 0.3 * Math.sin(u * 60)));
  for (let i = 0; i < 9; i++) t.wood(t.some(0.01, 0.34), t.some(500, 1700), t.some(0.1, 0.4), 1.4);
});
/** Into the top of the sea, and the drops coming down after. */
export const splashed = make(1.2, 0.22, t => {
  t.slide(0, 0.12, 200, 95, 0.4, swell(0.1));
  t.hush(0, 0.42, 700, 1900, 0.7, 1.1, swell(0.08, 2));
  t.hush(0.06, 0.95, 2600, 4200, 0.7, 0.42, swell(0.12, 2.2));
  for (let i = 0; i < 15; i++)
    t.bubble(0.1 + t.some(0, 0.8) ** 1.4, t.some(480, 1500), t.some(0.12, 0.4) * (1 - i / 22));
});
/** A thump, sticks and wicker, and canvas coming down on top. What bounces off is heard as it lands. */
export const wreck = make(1.25, 0.32, t => {
  t.slide(0, 0.36, 140, 46, 1.1, swell(0.03, 1.8));
  t.hush(0, 0.24, 800, 240, 0.7, 2.4, swell(0.04, 2));
  for (let i = 0; i < 16; i++) t.wood(t.some(0, 0.42) ** 1.3, t.some(240, 1100), t.some(0.7, 1.7) * (1 - i / 22), 0.8);
  t.wicker(0.05, 0.4, 0.9);
  t.cloth(0.16, 0.45, 2.6, 0.7);
  t.flutter(0.3, 0.8, 9, 1.8, 0.8);
});
/** The pilot, out of the smoke like a cork. */
export const cork = make(0.24, 0.22, t => {
  t.slide(0, 0.075, 290, 860, 1, u => Math.min(1, u * 16) * Math.exp(-u * 2.6) * (1 - u));
  t.ring(0, 430, 0.014, 0.6);
  t.hush(0, 0.03, 1500, 900, 0.8, 0.7, u => (1 - u) ** 2);
});
/** A bed sheet fills with air, a quarter of a second after it is let go, and holds. */
export const sheet = make(1.5, 0.2, t => {
  t.hush(0, 0.3, 420, 1500, 0.9, 0.8, swell(0.8, 1));
  t.slide(0.25, 0.18, 130, 74, 0.7, swell(0.12, 1.8));
  t.cloth(0.24, 0.34, 2.2, 0.55);
  t.flutter(0.5, 0.95, 8, 0.9, 0.7);
});
/** What comes off a plane, as it lands: a wheel, on its tire, and sticks with canvas on them. */
export const tire = make(0.3, 0.2, t => {
  t.slide(0, 0.16, 205, 128, 1, u => Math.min(1, u * 14) * Math.exp(-u * 3) * (1 - u));
  t.ring(0, 510, 0.034, 0.34);
  t.ring(0, 1260, 0.018, 0.2);
  t.hush(0, 0.03, 700, 400, 0.8, 0.5, u => 1 - u);
});
export const stick = make(0.3, 0.2, t => {
  t.wood(0, t.some(430, 560), 1, 0.9);
  t.wood(t.some(0.03, 0.05), t.some(620, 800), 0.6);
  t.wood(t.some(0.075, 0.1), t.some(500, 700), 0.3);
  t.cloth(0.004, 0.12, 0.5, 0.8);
});
/** Bound for the basket: everything on the line through the hoop at once. */
export const home = make(1.2, 0.22, t => {
  t.hush(0, 0.8, 320, 1500, 0.8, 1, swell(0.38, 1.8));
  t.flutter(0.02, 0.7, 17, 0.7, 1.05);
  t.hush(0.52, 0.26, 230, 110, 1, 1.5, swell(0.1));
  t.cloth(0.54, 0.3, 0.8, 0.6);
  t.wicker(0.56, 0.18, 0.3);
});
/** The hoop, struck, wobbling as it is seen to (hoop.ts). Wood and wicker more than bronze. A tuned one. */
export const rim = make(2.2, 0.2, t => {
  t.cry(
    0,
    2.2,
    () => TUNED,
    1,
    [1, 0.42, 0.1, 0.06],
    u => Math.min(1, u * 300) * Math.exp(-u * 2.2 * 2.1) * (0.74 + 0.26 * Math.cos(u * 2.2 * 38)) * (1 - u),
  );
  t.ring(0, TUNED * 2.76, 0.12, 0.3);
  t.wood(0, 480, 0.7, 0.8);
  t.wicker(0.01, 0.12, 0.3);
});
/** The hoop spinning itself small, quicker and quicker. */
export const whirl = make(0.75, 0.18, t => {
  t.hush(
    0,
    0.72,
    380,
    1500,
    1.1,
    1,
    u => swell(0.72, 1.5)(u) * (0.35 + 0.65 * Math.abs(Math.cos(u * u * Math.PI * 4))),
  );
});
/** An engine on a cold evening: the propeller swung once, a cough, another, and it catches, slow at first. */
export const catching = make(1.75, 0.2, t => {
  t.hush(0, 0.24, 320, 760, 0.9, 0.7, swell(0.6, 1.4));
  t.wood(0.02, 300, 0.3);
  t.puff(0.3, 0.8, 0.9, 1.2);
  t.puff(0.55, 0.4, 0.7, 1.2);
  t.puff(0.68, 1, 1, 1.15);
  for (
    let at = 0.86, i = 0, gap = 0.12;
    at < 1.7;
    i++, at += gap * t.some(0.86, 1.14), gap = Math.max(0.066, gap * 0.92)
  )
    t.puff(at, (i % 7 === 4 ? 0.4 : t.some(0.7, 1)) * Math.min(1, (1.75 - at) * 2.6), 0.75, 1.06);
});
/** Another plane, just gone. */
export const gust = make(0.9, 0.2, t => {
  t.hush(0, 0.9, 1100, 260, 0.8, 1, swell(0.24, 2));
  t.hush(0, 0.7, 330, 150, 1, 0.9, swell(0.3, 2));
  t.flutter(0.1, 0.5, 14, 0.25, 0.8);
});
export const popped = make(0.16, 0.16, t => {
  t.bubble(0, 760, 1);
  t.hush(0, 0.008, 4200, 3000, 0.7, 0.6, u => 1 - u);
  t.bubble(0.028, 1500, 0.35);
});
export const suds = make(0.7, 0.13, t => {
  for (let i = 0; i < 9; i++) t.bubble(i * 0.06 + t.some(0, 0.05), t.some(480, 1700), t.some(0.3, 1));
});
/** Rope through a block. */
export const pulley = make(0.75, 0.16, t => {
  for (let i = 0, at = 0; i < 9; i++, at += t.some(0.05, 0.085)) {
    t.wood(at, t.some(520, 700), 0.6 + 0.4 * Math.sin(i));
    t.hush(at, 0.06, 900, 1200, 6, 0.4, swell(0.3));
  }
  t.hush(0, 0.7, 500, 1300, 0.8, 0.5, swell(0.4));
});
/** A block of wood, for counting on. */
export const tock = make(0.16, 0.18, t => {
  t.ring(0, TUNED, 0.022, 1);
  t.ring(0, TUNED * 2.71, 0.008, 0.45);
  t.ring(0, TUNED * 5.1, 0.003, 0.3);
  t.hush(0, 0.004, 3000, 2000, 0.7, 0.5, u => 1 - u);
});

// ---- the place
/** A little bell of folded iron. */
const jingle = (t: Tape, at: number, f: number, vol: number) => {
  for (const [m, d, a] of [
    [1, 0.1, 1],
    [1.47, 0.08, 0.75],
    [2.55, 0.03, 0.3],
    [3.7, 0.015, 0.14],
  ])
    t.ring(at, f * m, d, vol * a);
  t.wood(at, 800, vol * 0.25);
};
/** How much there is of each harmonic of `f` in an open mouth: "eh". `small` makes it a smaller one. */
const vowel = (f: number, small: number) =>
  Array.from({ length: Math.min(24, Math.floor(6500 / f)) }, (_, i) => {
    const at = (i + 1) * f;
    let v = 0.05;
    for (const [F, w, a] of [
      [640, 170, 1],
      [1750, 260, 0.8],
      [2750, 380, 0.4],
    ])
      v += a / (1 + ((at - F * small) / w) ** 2);
    return v / (i + 1) ** 0.35;
  });
/** Gulls, a long way off: a few cries, falling. */
export const gulls = make(3.2, 0.16, t => {
  let at = 0.02;
  for (let i = 0, n = 3 + Math.floor(t.luck() * 4), f = t.some(1050, 1300); i < n; i++) {
    const len = t.some(0.2, 0.34) * (i ? 1 : 1.5);
    const v = (1 - i / (n + 3)) * t.some(0.7, 1);
    t.cry(
      at,
      len,
      u =>
        f * (u < 0.28 ? 0.8 + 0.34 * Math.sin(((u / 0.28) * Math.PI) / 2) : 1.14 - 0.42 * ((u - 0.28) / 0.72) ** 1.3),
      v,
      [1, 0.75, 0.4, 0.14],
      u => Math.min(1, u * 9) * (1 - u) ** 0.8,
    );
    at += len + t.some(0.1, 0.24);
    f *= t.some(0.95, 1.01);
  }
});
/** Gulls that somebody has just flown through: all of them at once, and cross about it. */
export const mobbed = make(1.9, 0.18, t => {
  for (let i = 0; i < 9; i++) {
    const at = 0.02 + i * 0.14 + t.some(0, 0.1);
    const len = t.some(0.1, 0.2);
    const f = t.some(1150, 1750);
    t.cry(
      at,
      len,
      u => f * (0.86 + 0.3 * Math.sin(Math.min(1, u * 1.5) * Math.PI * 0.8)),
      t.some(0.45, 1) * (1 - i / 14),
      [1, 0.7, 0.4, 0.15],
      u => Math.min(1, u * 9) * (1 - u) ** 0.7,
    );
  }
  // Wings.
  t.flutter(0, 1.2, 15, 0.22, 1.5);
});
/** The bells some of the sheep wear, as they graze. */
export const grazing = make(3.4, 0.14, t => {
  const each = [1, 1.19, 0.84].map(m => m * t.some(0.97, 1.03));
  for (let i = 0; i < 10; i++) jingle(t, t.some(0, 2.8), 760 * each[Math.floor(t.luck() * 3)], t.some(0.25, 1));
});
/** The same sheep with a plane coming: they say so, a big one and then a small one, and run with their bells going. */
export const bleat = make(2.1, 0.17, t => {
  const baa = (at: number, len: number, f: number, vol: number) => {
    const shake = t.some(8.5, 10.5) * len * Math.PI;
    const bend = t.some(0.05, 0.12);
    t.cry(
      at,
      len,
      u => f * (1 + bend * Math.sin(u * Math.PI) - 0.1 * u + 0.022 * Math.sin(u * shake * 2)),
      vol,
      vowel(f, f > 300 ? 1.25 : 1),
      u => Math.min(1, u * 12) * Math.min(1, (1 - u) * 5) * (0.62 + 0.38 * Math.cos(u * shake * 2)),
    );
  };
  baa(0.02, t.some(0.6, 0.75), t.some(205, 250), 1);
  baa(t.some(0.5, 0.75), t.some(0.42, 0.55), t.some(360, 430), 0.7);
  for (let i = 0; i < 9; i++)
    jingle(t, 0.1 + i * 0.19 + t.some(0, 0.07), 760 * t.some(0.84, 1.19), t.some(0.2, 0.45) * (1 - i / 12));
});
/** All of them, by name. */
export const LOOPS = { engine, air, flaps };
export const ALL = {
  bar,
  harp,
  chime,
  reeds,
  bell,
  handbell,
  peg,
  caught,
  lost,
  snipped,
  parted,
  sprung,
  band,
  spun,
  none,
  clipped,
  shove,
  cough,
  over,
  rasp,
  splashed,
  wreck,
  cork,
  sheet,
  tire,
  stick,
  home,
  rim,
  whirl,
  catching,
  gust,
  popped,
  suds,
  pulley,
  tock,
  gulls,
  mobbed,
  grazing,
  bleat,
} satisfies Record<string, Make>;
