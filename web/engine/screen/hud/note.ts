// Something said in passing, for a moment.

/** Seconds one is up, unless it says otherwise. */
const STAYS = 1.6;

export class Note {
  /** Something is up. */
  saying = false;
  private draw: (words: string | null) => void;
  private until = -9;
  constructor(draw: (words: string | null) => void) {
    this.draw = draw;
  }
  say(words: string, now: number, seconds = STAYS) {
    this.draw(words);
    this.until = now + seconds;
    this.saying = true;
  }
  update(now: number) {
    if (!this.saying || now <= this.until) return;
    this.saying = false;
    this.draw(null);
  }
}
