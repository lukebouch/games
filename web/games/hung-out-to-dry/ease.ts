/** Hides corrections. Something is drawn off from where it belongs by an offset that closes like a door with a damper, so that neither where it is nor how fast it goes ever jumps. */
export class Ease {
  private off: Float64Array; private v: Float64Array; private rate: number;
  /** For so many numbers. Two thirds of a correction are gone after 2 / `rate` seconds. */
  constructor(n: number, rate: number) { this.off = new Float64Array(n); this.v = new Float64Array(n); this.rate = rate; }
  get(i: number) { return this.off[i]; }
  /** Number `i` was drawn `d` more than it now is, and was growing `v` a second faster than it now does. */
  shift(i: number, d: number, v: number) { this.off[i] += d; this.v[i] += v; }
  clear() { this.off.fill(0); this.v.fill(0); }
  fade(dt: number) {
    const { off, v, rate: k } = this, e = Math.exp(-k * dt);
    for (let i = 0; i < off.length; i++) { const c = v[i] + k * off[i]; v[i] = (v[i] - k * c * dt) * e; off[i] = (off[i] + c * dt) * e; }
  }
}
