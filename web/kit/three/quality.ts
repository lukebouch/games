// How much lighting and how many pixels a device can draw smoothly, chosen as it goes from frame times.
import { capped, easing } from '../canvas/battery.ts';

/** What a player can choose. Each game keeps their choice under its own name. */
export const LIGHTING = ['Auto', 'Low', 'Medium', 'High'] as const;
export type Lighting = (typeof LIGHTING)[number];

/** The Quality that drew last, and when, so the frame rates sent can say how it was drawing. */
let last: { q: Quality; at: number } | undefined;
/** How the 3D game showing now is drawing, or nothing if none has drawn in the last second. */
export function drawing(now = performance.now()) {
  if (!last || now - last.at >= 1000) return undefined;
  const { level, above, ratio } = last.q;
  return { level: (level === 'High' && above) || level, ratio: Math.round(ratio * 100) / 100 };
}

export type Level = Exclude<Lighting, 'Auto'>;
/** The fewest pixels to each CSS pixel. */
const FLOOR = 0.5;
/**
 * Uses whole windows of frame times, so one missed frame doesn't change the lighting. Drops the extras before giving up
 * pixels. Recovers sharpness first, and retries an expensive tier less often if switching it on has just cost us
 * frames.
 * Fewer pixels only help a graphics card short of time. So a cut that doesn't make frames quicker is taken back, and
 * sharpness is tried again even below 57 FPS.
 */
export class Quality {
  level: Level = 'Medium';
  /** A game's own tier above High, drawn on High's settings, which the frame rates sent name instead of High. */
  above?: 'Ultra';
  ratio = 1;
  /**
   * The game asks someone who chose a lighting above Low before giving up any of it, so their pixels are kept and
   * `slow` says when to ask.
   */
  asks = false;
  /** Frames have come too slowly for a while with a lighting they chose. Only for a game that `asks`. */
  slow = false;
  /** Frames a second over the last window. */
  fps = 0;
  /** Windows too slow lately, less those quick enough. */
  private late = 0;
  /** Where Auto starts, before any frames are timed. */
  start: Level;
  /** The most pixels to each CSS pixel, short of the battery saver's 1. */
  most: number;
  private top = 0;
  private setting?: Lighting;
  private over?: 'Ultra';
  private elapsed = 0;
  private frames = 0;
  private smooth = 0;
  private retry = 4;
  private saving = false;
  /** The longest frame of this window. Resizing the canvas can cost one, which says nothing of what comes after. */
  private longest = 0;
  /** The change of sharpness this window is judging: what it was before, and the FPS then. */
  private trial?: { ratio: number; fps: number };
  /** Windows left before pixels may be cut again, and how many a cut that didn't help puts between tries. */
  private rest = 0;
  private hold = 8;
  /** Windows since sharpness last changed, and how many to wait before trying more of it. */
  private since = 0;
  private patience = 4;

  constructor({ start = 'Medium', most = 1.75 }: { start?: Level; most?: number } = {}) {
    this.start = start;
    this.most = most;
  }

  /**
   * `limit` is the most pixels to each CSS pixel the game will draw whatever `ratio` says, so that a cut is one it can
   * see.
   */
  frame(dt: number, chosen: Lighting, saver: boolean, density: number, limit = Infinity) {
    last = { q: this, at: performance.now() };
    const setting = easing() ? 'Low' : chosen;
    const top = Math.min(density, saver || easing() ? 1 : this.most);
    if (this.setting !== setting || this.over !== this.above || this.saving !== saver || this.top !== top)
      this.restart(setting, saver, top);
    if (dt <= 0) return;
    this.elapsed += Math.min(dt, 0.1);
    this.frames++;
    this.longest = Math.max(this.longest, Math.min(dt, 0.1));
    if (this.elapsed < 1) return;
    const { fps, steady } = this.closeWindow(saver);
    const least = saver ? 20 : 40;
    if (this.asks && !saver && setting !== 'Auto' && setting !== 'Low') this.wonder(fps, least);
    else this.adjust(fps, steady, { least, saver, auto: setting === 'Auto' && !saver, limit });
  }
  /** Starts judging afresh, as after a change of settings. */
  private restart(setting: Lighting, saver: boolean, top: number) {
    this.over = this.above;
    this.slow = false;
    this.late = 0;
    this.saving = saver;
    this.setting = setting;
    this.top = this.ratio = top;
    if (saver) this.level = 'Low';
    else this.level = setting === 'Auto' ? this.start : setting;
    this.elapsed = this.frames = this.smooth = 0;
    this.retry = this.patience = 4;
    this.hold = 8;
    this.longest = this.rest = this.since = 0;
    this.trial = undefined;
  }
  /** How fast this window's frames came, with its longest and without. The next window starts. */
  private closeWindow(saver: boolean) {
    // A cap below 60 is the player's choice, not a slow machine, so frames are judged as a share of it.
    const cap = capped();
    const share = cap && cap < 60 && !saver ? 60 / cap : 1;
    const fps = (this.frames / this.elapsed) * share;
    const steady = this.frames > 1 ? ((this.frames - 1) / (this.elapsed - this.longest)) * share : fps;
    this.fps = this.frames / this.elapsed;
    this.elapsed = this.frames = this.longest = 0;
    return { fps, steady };
  }
  /** Keeps what they chose, and notes whether it is time to ask them about it. */
  private wonder(fps: number, least: number) {
    this.ratio = this.top;
    if (fps < least) this.late = Math.min(8, this.late + 1);
    else if (fps >= 45) this.late = Math.max(0, this.late - 1);
    this.slow = this.late >= (this.slow ? 1 : 4);
  }
  /** Gives up lighting or sharpness, or tries for more of them, by how the last window went. */
  private adjust(
    fps: number,
    steady: number,
    { least, saver, auto, limit }: { least: number; saver: boolean; auto: boolean; limit: number },
  ) {
    const { top } = this;
    this.since++;
    if (this.rest) this.rest--;
    if (this.judge(steady, least)) {
      this.smooth = 0;
      return;
    }
    const drawn = Math.min(this.ratio, limit);
    if (auto && fps < 50 && this.level !== 'Low') {
      this.level = this.level === 'High' ? 'Medium' : 'Low';
      this.retry = Math.min(60, this.retry * 2);
    } else if (fps < least && !this.rest && drawn > FLOOR) {
      this.attempt(Math.max(FLOOR, drawn * (fps < (saver ? 14 : 24) ? 0.72 : 0.8)), steady);
    } else if (fps >= (saver ? 29 : 57)) {
      if (++this.smooth < this.retry) return;
      if (this.ratio < top) {
        this.ratio = Math.min(top, this.ratio * 1.25);
        this.since = 0;
      } else if (auto) {
        this.level = this.level === 'Low' ? 'Medium' : 'High';
      }
    } else if (this.ratio < top && this.since >= this.patience) {
      this.attempt(Math.min(top, this.ratio * 1.25), steady);
    }
    this.smooth = 0;
  }
  private attempt(ratio: number, fps: number) {
    this.trial = { ratio: this.ratio, fps };
    this.ratio = ratio;
    this.since = 0;
  }
  /** Whether the last change of sharpness did no good, and so was taken back. */
  private judge(fps: number, least: number): boolean {
    const was = this.trial;
    this.trial = undefined;
    if (!was || fps >= least) return false;
    if (this.ratio < was.ratio) {
      // No frame counts as longer than 0.1 s, so at 10 FPS or fewer there is no telling whether it helped.
      if (was.fps < 12 || fps >= was.fps * 1.1) {
        this.hold = 8;
        return false;
      }
      this.rest = this.hold;
      this.hold = Math.min(32, this.hold * 2);
    } else {
      // As quick with more pixels, so they aren't what is slow. Leave them be while it sharpens.
      if (fps >= was.fps * 0.92) {
        this.rest = this.hold;
        return false;
      }
      this.patience = Math.min(60, this.patience * 2);
    }
    this.ratio = was.ratio;
    this.since = 0;
    return true;
  }
}
