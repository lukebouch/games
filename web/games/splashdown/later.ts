// What a browser has still to do a moment from now, by the clock of the frames it draws.
export class Later {
  /** Seconds of frames so far. */
  time = 0;
  private due: { at: number; act(): void }[] = [];
  after(seconds: number, act: () => void) {
    this.due.push({ at: this.time + seconds, act });
  }
  /** Goes on by a frame, and does whatever that makes it time for, in the order it was asked. */
  frame(dt: number) {
    this.time += dt;
    if (!this.due.some(d => d.at <= this.time)) return;
    const now = this.due.filter(d => d.at <= this.time);
    this.due = this.due.filter(d => d.at > this.time);
    for (const d of now) d.act();
  }
  clear() {
    this.due = [];
  }
}
