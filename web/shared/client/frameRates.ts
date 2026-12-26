import type { FrameRates } from '../protocol.ts';

/** Count drawn frames in half-second samples. Weight the average by elapsed time, including stalls. */
export class FrameCounter {
  private start: number;
  private sample: number;
  private frames = 0;
  private total = 0;
  private min = Infinity;
  private max = 0;

  constructor(ms: number) {
    this.start = this.sample = ms;
  }

  frame(ms: number): FrameRates | undefined {
    this.frames++;
    this.total++;
    if (ms - this.sample < 500) return;
    const rate = (this.frames * 1000) / (ms - this.sample);
    this.min = Math.min(this.min, rate);
    this.max = Math.max(this.max, rate);
    this.frames = 0;
    this.sample = ms;
    if (ms - this.start < 5000) return;
    const rates = {
      min: Math.round(this.min),
      max: Math.round(this.max),
      avg: Math.round((this.total * 1000) / (ms - this.start)),
    };
    this.start = ms;
    this.total = this.max = 0;
    this.min = Infinity;
    return rates;
  }
}

/** The time each frame took and what it went on, over one report's window. Nothing is allocated per frame. */
export class FrameTimes {
  private times: Float32Array;
  private sorted: Float32Array;
  private n = 0;
  private frames = 0;
  private slow = 0;
  private sim = 0;
  private render = 0;
  private gpu = 0;
  private timed = 0;
  private spent = 0;
  /** `most` frames are kept for the percentiles; any past that still count towards the rest. */
  constructor(most = 4096) {
    this.times = new Float32Array(most);
    this.sorted = new Float32Array(most);
  }
  /** `interval` is ms since the frame before; `sim` and `render` ms of main-thread work on this one. */
  frame(interval: number, sim: number, render: number) {
    if (this.n < this.times.length) this.times[this.n++] = interval;
    if (interval > 50) this.slow++;
    this.frames++;
    this.sim += sim;
    this.render += render;
    this.spent += interval;
  }
  /** How long the graphics card took over one frame, whenever that comes back. */
  gpuTime(ms: number) {
    this.gpu += ms;
    this.timed++;
  }
  /** What the window held, then starts another. Null if no frame was drawn. */
  take(): { p: [number, number, number]; slow: number; cpu: [number, number]; gpu?: number; fps: number } | null {
    const { n, frames } = this;
    if (!frames) {
      this.reset();
      return null;
    }
    const s = this.sorted.subarray(0, n);
    s.set(this.times.subarray(0, n));
    s.sort();
    const at = (q: number) => round(s[Math.min(n - 1, Math.max(0, Math.ceil(q * n) - 1))]);
    const out = {
      p: [at(0.5), at(0.95), at(0.99)] as [number, number, number],
      slow: this.slow,
      cpu: [round(this.sim / frames), round(this.render / frames)] as [number, number],
      ...(this.timed && { gpu: round(this.gpu / this.timed) }),
      fps: this.spent > 0 ? Math.round((frames * 1000) / this.spent) : 0,
    };
    this.reset();
    return out;
  }
  reset() {
    this.n = this.frames = this.slow = this.sim = this.render = this.gpu = this.timed = this.spent = 0;
  }
}
const round = (ms: number) => Math.round(ms * 10) / 10;

/**
 * Guesses the screen's refresh rate from the time between frames: the quickest steady frames seen, checked every 120.
 * Cheap screens (menus, the lobby) draw at the refresh; a slow game only ever says less.
 */
export class Refresh {
  private times = new Float32Array(120);
  private n = 0;
  private best = Infinity;
  frame(interval: number) {
    if (interval < 2 || interval > 200) return;
    this.times[this.n++] = interval;
    if (this.n < this.times.length) return;
    this.n = 0;
    this.times.sort();
    // The 20th percentile, so a few early frames after a stall don't count, nor a scattering of slow ones.
    this.best = Math.min(this.best, this.times[24]);
  }
  /** In Hz, or 0 until 120 frames have been seen. */
  get hz() {
    return Number.isFinite(this.best) ? Math.round(1000 / this.best) : 0;
  }
}
