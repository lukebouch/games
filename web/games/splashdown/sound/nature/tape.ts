// What sounds are made with: noise, tones and filters, as plain sums over arrays.
/** Samples a second. */
export const HZ = 32000;
export const TAU = Math.PI * 2;
export const DT = 1 / HZ;
export type Luck = () => number;
/** From `low` to `high`, by chance. */
export const from = (r: Luck, low: number, high: number) => low + (high - low) * r();
export const tape = (seconds: number) => new Float32Array(Math.round(seconds * HZ));
/** White noise. */
export function hiss(r: Luck, n: number) {
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = r() * 2 - 1;
  return x;
}
/**
 * Lets through what is around `hz`, which may change as it goes: 'low' all below it, 'high' all above, and 'band' only
 * near it, the more narrowly the higher `q`.
 */
export function filter(x: Float32Array, kind: 'low' | 'high' | 'band', hz: number | ((t: number) => number), q = 0.7) {
  const out = new Float32Array(x.length);
  let a = 0;
  let b = 0;
  let g = 0;
  let k = 1 / q;
  let d = 0;
  for (let i = 0; i < x.length; i++) {
    // The dearest part is worked out only now and then.
    if (i % 32 === 0) {
      g = Math.tan(Math.PI * Math.min(0.45, (typeof hz === 'number' ? hz : hz(i * DT)) / HZ));
      k = 1 / q;
      d = 1 / (1 + g * (g + k));
    }
    const high = (x[i] - (g + k) * a - b) * d;
    const band = g * high + a;
    const low = g * band + b;
    a = g * high + band;
    b = g * band + low;
    out[i] = kind === 'low' ? low : kind === 'high' ? high : band * k;
  }
  return out;
}
/** How loud something is as it goes, by points of [seconds, level] in straight lines. Outside them it is silent. */
export function shape(x: Float32Array, points: readonly (readonly [at: number, level: number])[]) {
  let p = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i * DT;
    while (p + 1 < points.length && t >= points[p + 1][0]) p++;
    const [t0, a] = points[p];
    const next = points[p + 1];
    x[i] *= t < t0 || !next ? 0 : a + ((next[1] - a) * (t - t0)) / (next[0] - t0);
  }
  return x;
}
/** Lays one sound over another from `at` seconds. */
export function lay(on: Float32Array, x: Float32Array, at = 0, g = 1) {
  const o = Math.round(at * HZ);
  for (let i = Math.max(0, -o); i < x.length && i + o < on.length; i++) on[i + o] += x[i] * g;
  return on;
}
/** The same, but what goes past the end comes in again at the beginning. */
export function wrap(on: Float32Array, x: Float32Array, at: number, g = 1) {
  const o = Math.round(at * HZ);
  for (let i = 0; i < x.length; i++) on[(i + o) % on.length] += x[i] * g;
  return on;
}
/** Laps the last `lap` seconds of a noise over its start, so that it can go round. */
export function round(x: Float32Array, lap: number) {
  const l = Math.round(lap * HZ);
  const n = x.length - l;
  const out = x.slice(0, n);
  for (let i = 0; i < l; i++) {
    const u = i / l;
    out[i] = x[i] * Math.sqrt(u) + x[n + i] * Math.sqrt(1 - u);
  }
  return out;
}
/**
 * A voice: overtones of a pitch that moves by `hz`, each as loud as `tones` says, and as loud altogether as `loud`
 * says, both by how far along it is, 0 to 1.
 */
export function sing(long: number, hz: (u: number) => number, tones: readonly number[], loud: (u: number) => number) {
  const x = tape(long);
  let turn = 0;
  for (let i = 0; i < x.length; i++) {
    const u = i / x.length;
    turn += hz(u) * DT;
    if (turn > 1) turn -= 1;
    let v = 0;
    for (let k = 0; k < tones.length; k++) {
      if (tones[k]) v += tones[k] * Math.sin(TAU * turn * (k + 1));
    }
    x[i] = v * loud(u);
  }
  return x;
}
/** Up quickly and down slowly, by how far along it is. */
export const bow = (up: number) => (u: number) => (u < up ? u / up : (1 - u) / (1 - up));
/** Hands over from one number to the next through `points`, by how far along it is. */
export const along =
  (...points: number[]) =>
  (u: number) => {
    const k = Math.min(points.length - 1.0001, u * (points.length - 1));
    const i = Math.floor(k);
    const f = k - i;
    const e = f * f * (3 - 2 * f);
    return points[i] + (points[i + 1] - points[i]) * e;
  };
/** Something struck: tones that die away, each [hertz, how loud, seconds until it is nearly gone]. */
export function strike(long: number, tones: readonly (readonly [hz: number, g: number, die: number])[]) {
  const x = tape(long);
  for (const [hz, g, die] of tones) {
    for (let i = 0; i < x.length; i++) x[i] += g * Math.sin(TAU * hz * i * DT) * Math.exp((-4.6 * i * DT) / die);
  }
  for (let i = 0; i < 24; i++) x[i] *= i / 24;
  return x;
}
/** A bubble: a note that rises as it dies. */
export function bubble(hz: number, long: number, rise = 0.5) {
  const x = tape(long);
  let turn = 0;
  for (let i = 0; i < x.length; i++) {
    const u = i / x.length;
    turn += hz * (1 + rise * u) * DT;
    x[i] = Math.sin(TAU * turn) * Math.exp(-5 * u) * Math.min(1, i / 40) * (1 - u);
  }
  return x;
}
/** The same somewhere that gives it back: each of [seconds later, how much of it], a little duller. */
export function echo(
  x: Float32Array,
  long: number,
  backs: readonly (readonly [late: number, g: number])[],
  dull = 1800,
) {
  const out = lay(tape(long), x);
  const soft = filter(x, 'low', dull);
  for (const [late, g] of backs) lay(out, soft, late, g);
  return out;
}
/** A noise that comes and goes: its own slow wandering between 0 and 1, going round in `long` seconds. */
export function drift(r: Luck, long: number, every: number) {
  const n = Math.max(2, Math.round(long / every));
  const at = Array.from({ length: n }, () => r());
  return (t: number) => {
    const k = ((t / long) * n) % n;
    const i = Math.floor(k);
    const f = k - i;
    const e = f * f * (3 - 2 * f);
    return at[i] + (at[(i + 1) % n] - at[i]) * e;
  };
}
export const swelled = (x: Float32Array, by: (t: number) => number) => {
  for (let i = 0; i < x.length; i++) x[i] *= by(i * DT);
  return x;
};
export const sum = (n: number, ...parts: readonly (readonly [Float32Array, number])[]) => {
  const out = new Float32Array(n);
  for (const [x, g] of parts) lay(out, x, 0, g);
  return out;
};

/** Water over stones: a great many bubbles, high and low, over a little hush. */
export function brook(r: Luck, long: number, often: number, low: number, high: number) {
  const x = tape(long);
  for (let i = 0; i < often * long; i++) {
    const hz = low * (high / low) ** r();
    wrap(
      x,
      bubble(hz, from(r, 0.02, 0.07) * Math.sqrt(900 / hz), from(r, 0.1, 0.6)),
      r() * long,
      from(r, 0.05, 1) ** 2,
    );
  }
  return x;
}
