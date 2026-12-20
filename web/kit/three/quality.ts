import { capped } from '../canvas/battery.ts';

// How much lighting and how many pixels a device can draw smoothly, chosen as it goes from frame times.

/** What a player can choose. Each game keeps their choice under its own name. */
export const LIGHTING = ['Auto', 'Low', 'Medium', 'High'] as const;
export type Lighting = typeof LIGHTING[number];

/** The Quality that drew last, and when, so the frame rates sent can say how it was drawing. */
let last: { q: Quality; at: number } | undefined;
/** How the 3D game showing now is drawing, or nothing if none has drawn in the last second. */
export function drawing(now = performance.now()) {
  if (!last || now - last.at >= 1000) return undefined;
  const { level, above, ratio } = last.q;
  return { level: level === 'High' && above || level, ratio: Math.round(ratio * 100) / 100 };
}

/** Use whole windows of frame times, so one missed frame doesn't change the lighting.
 * Drop the extras before giving up pixels. Recover sharpness first and retry an
 * expensive tier less often if switching it on has just cost us frames. */
export type Level = Exclude<Lighting, 'Auto'>;
export class Quality {
  level: Level = 'Medium';
  /** A game's own tier above High, drawn on High's settings, which the frame rates sent name instead of High. */
  above?: 'Ultra';
  ratio = 1;
  /** Where Auto starts, before any frames are timed. */
  start: Level;
  /** The most pixels to each CSS pixel, short of the battery saver's 1. */
  most: number;
  constructor({ start = 'Medium', most = 1.75 }: { start?: Level; most?: number } = {}) { this.start = start; this.most = most; }
  private top = 0;
  private setting?: Lighting;
  private elapsed = 0;
  private frames = 0;
  private smooth = 0;
  private retry = 4;
  private saving = false;

  frame(dt: number, setting: Lighting, saver: boolean, density: number) {
    last = { q: this, at: performance.now() };
    const top = Math.min(density, saver ? 1 : this.most);
    if (this.setting !== setting || this.saving !== saver || this.top !== top) {
      this.saving = saver; this.setting = setting;
      this.top = this.ratio = top;
      this.level = saver ? 'Low' : setting === 'Auto' ? this.start : setting;
      this.elapsed = this.frames = this.smooth = 0;
      this.retry = 4;
    }
    if (dt <= 0) return;
    this.elapsed += Math.min(dt, 0.1);
    this.frames++;
    if (this.elapsed < 1) return;
    // A cap below 60 is the player's choice, not a slow machine, so frames are judged as a share of it.
    const cap = capped(), fps = this.frames / this.elapsed * (cap && cap < 60 && !saver ? 60 / cap : 1);
    this.elapsed = this.frames = 0;
    const auto = setting === 'Auto' && !saver;
    if (auto && fps < 50 && this.level !== 'Low') {
      this.level = this.level === 'High' ? 'Medium' : 'Low';
      this.retry = Math.min(60, this.retry * 2);
    } else if (fps < (saver ? 20 : 40)) {
      const cut = fps < (saver ? 14 : 24) ? 0.72 : 0.8;
      this.ratio = Math.min(top, Math.max(0.5, this.ratio * cut));
    } else if (fps >= (saver ? 29 : 57)) {
      if (++this.smooth < this.retry) return;
      if (this.ratio < top) this.ratio = Math.min(top, this.ratio * 1.25);
      else if (auto) this.level = this.level === 'Low' ? 'Medium' : 'High';
    }
    this.smooth = 0;
  }
}
