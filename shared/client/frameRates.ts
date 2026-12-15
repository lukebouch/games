import type { FrameRates } from '../protocol.ts';

/** Count drawn frames in half-second samples. Weight the average by elapsed time, including stalls. */
export class FrameCounter {
  private start: number;
  private sample: number;
  private frames = 0;
  private total = 0;
  private min = Infinity;
  private max = 0;

  constructor(ms: number) { this.start = this.sample = ms; }

  frame(ms: number): FrameRates | undefined {
    this.frames++;
    this.total++;
    if (ms - this.sample < 500) return;
    const rate = this.frames * 1000 / (ms - this.sample);
    this.min = Math.min(this.min, rate);
    this.max = Math.max(this.max, rate);
    this.frames = 0;
    this.sample = ms;
    if (ms - this.start < 5000) return;
    const rates = { min: Math.round(this.min), max: Math.round(this.max), avg: Math.round(this.total * 1000 / (ms - this.start)) };
    this.start = ms;
    this.total = this.max = 0;
    this.min = Infinity;
    return rates;
  }
}
