// How much lighting and how many pixels a device can draw smoothly, chosen as it goes from frame times.

/** What a player can choose. Each game keeps their choice under its own name. */
export const LIGHTING = ['Auto', 'Low', 'Medium', 'High'] as const;
export type Lighting = typeof LIGHTING[number];

/** Use whole windows of frame times, so one missed frame doesn't change the lighting.
 * Drop the extras before giving up pixels. Recover sharpness first and retry an
 * expensive tier less often if switching it on has just cost us frames. */
export class Quality {
  level: Exclude<Lighting, 'Auto'> = 'Medium';
  ratio = 1;
  private top = 0;
  private setting?: Lighting;
  private elapsed = 0;
  private frames = 0;
  private smooth = 0;
  private retry = 4;
  private saving = false;

  /** `cap`, if any, is the most pixels per CSS pixel it may draw, as an admin can set to compare. */
  frame(dt: number, setting: Lighting, saver: boolean, density: number, cap = Infinity) {
    const top = Math.min(density, saver ? 1 : 1.75, cap);
    if (this.setting !== setting || this.saving !== saver || this.top !== top) {
      this.saving = saver; this.setting = setting;
      this.top = this.ratio = top;
      this.level = saver ? 'Low' : setting === 'Auto' ? 'Medium' : setting;
      this.elapsed = this.frames = this.smooth = 0;
      this.retry = 4;
    }
    if (dt <= 0) return;
    this.elapsed += Math.min(dt, 0.1);
    this.frames++;
    if (this.elapsed < 1) return;
    const fps = this.frames / this.elapsed;
    this.elapsed = this.frames = 0;
    const auto = setting === 'Auto' && !saver;
    if (auto && fps < 50 && this.level !== 'Low') {
      this.level = this.level === 'High' ? 'Medium' : 'Low';
      this.retry = Math.min(60, this.retry * 2);
    } else if (fps < (saver ? 20 : 40)) {
      this.ratio = Math.min(top, Math.max(0.6, this.ratio * 0.8));
    } else if (fps >= (saver ? 29 : 57)) {
      if (++this.smooth < this.retry) return;
      if (this.ratio < top) this.ratio = Math.min(top, this.ratio * 1.25);
      else if (auto) this.level = this.level === 'Low' ? 'Medium' : 'High';
    }
    this.smooth = 0;
  }
}
