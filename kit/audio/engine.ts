// An engine's sound, made in the browser rather than recorded: seamless loops of a V8 at three speeds, and how to blend them
// for whatever speed it turns at. A game keeps its own gearbox, which says how fast that is. Browser only.

/** How loud each of three loops, made at the speeds in `loops`, is at `rpm`. Their squares add up to 1, so it stays as loud. */
export function blend(loops: readonly number[], rpm: number): number[] {
  const at = Math.log(Math.max(loops[0], Math.min(loops[2], rpm))), [a, b, c] = loops.map(Math.log), low = at < b, f = (low ? (at - a) / (b - a) : (at - b) / (c - b)) * Math.PI / 2;
  return low ? [Math.cos(f), Math.sin(f), 0] : [0, Math.cos(f), Math.sin(f)];
}

/** What an engine is like. Each sound is [hz on one bank, hz on the other, how fast it dies away]; `pipe` and `bark` add how loud. */
export type V8 = {
  /** Each cylinder's strength, and each bang's on top of it: [least, random extra]. `quiet` scales the second bank. */
  strength: [number, number]; bang: [number, number]; quiet: number;
  /** Seconds each bang rings, and how far off its beat it may be, of the gap between bangs. */
  tail: number; jitter: number;
  thump: [number, number, number]; pipe: [number, number, number, number]; bark: [number, number, number, number];
  /** How rough the grit is (0 to 1), how loud, and how fast it dies away. */
  grit: [number, number, number];
  /** How hard it is overdriven. */
  drive: number;
};

// Which side each cylinder exhausts on, in firing order. It being uneven is what makes it burble.
const BANK = [0, 1, 0, 0, 1, 0, 1, 1];
/** A seamless loop of the engine at one speed: every bang of every cylinder, ringing down the exhaust. Always the same for the same `rnd`. */
export function v8(rate: number, rpm: number, rnd: () => number, e: V8): Float32Array<ArrayBuffer> {
  const gap = rate * 120 / rpm / BANK.length, cycles = Math.max(6, Math.round(0.9 * rpm / 120)), n = Math.round(gap * BANK.length * cycles), d = new Float32Array(n);
  const strength = BANK.map(() => e.strength[0] + rnd() * e.strength[1]), tail = Math.round(rate * e.tail);
  const [t0, t1, td] = e.thump, [p0, p1, pd, pv] = e.pipe, [b0, b1, bd, bv] = e.bark, [rough, gv, gd] = e.grit;
  for (let b = 0; b < BANK.length * cycles; b++) {
    const cyl = b % BANK.length, side = BANK[cyl], at = Math.round(b * gap + (rnd() - 0.5) * gap * e.jitter), g = strength[cyl] * (e.bang[0] + rnd() * e.bang[1]) * (side ? e.quiet : 1);
    let grit = 0;
    for (let i = 0; i < tail; i++) {
      const t = i / rate;
      grit += (rnd() * 2 - 1 - grit) * rough;
      const thump = Math.sin(6.2832 * (side ? t1 : t0) * t) * Math.exp(-t * td), pipe = Math.sin(6.2832 * (side ? p1 : p0) * t) * Math.exp(-t * pd), bark = Math.sin(6.2832 * (side ? b1 : b0) * t) * Math.exp(-t * bd);
      d[(at + i + n) % n] += g * Math.min(1, i / (rate * 0.0006)) * (thump + pipe * pv + bark * bv + grit * gv * Math.exp(-t * gd));
    }
  }
  let sum = 0;
  for (const x of d) sum += x;
  const mean = sum / n;
  let square = 0;
  for (let i = 0; i < n; i++) square += (d[i] -= mean) ** 2;
  // Overdriven, as a short pipe is, and every loop equally loud.
  const drive = e.drive / Math.sqrt(square / n);
  square = 0;
  for (let i = 0; i < n; i++) square += (d[i] = Math.tanh(d[i] * drive)) ** 2;
  const level = 0.3 / Math.sqrt(square / n);
  for (let i = 0; i < n; i++) d[i] *= level;
  return d;
}

/** Samples as something to play. */
export function buffer(c: BaseAudioContext, d: Float32Array<ArrayBuffer>) {
  const o = c.createBuffer(1, d.length, c.sampleRate);
  o.copyToChannel(d, 0);
  return o;
}
/** Made once for each audio context, the first time it is wanted. */
export function perContext<T>(make: (c: BaseAudioContext) => T): (c: BaseAudioContext) => T {
  const made = new WeakMap<BaseAudioContext, T>();
  return c => {
    let r = made.get(c);
    if (r === undefined) made.set(c, r = make(c));
    return r;
  };
}
