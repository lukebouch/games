// One thing at a time on the radio: news waits its turn, chatter gives way to it, and nothing is told late.
type Line = { words: string; urgent: boolean; at: number };
/** Seconds that a line stays up, and more for each letter of it, a gap between two, and how old news may get. */
const STAY = 2.4, EACH = 0.045, GAP = 0.5, OLD = 14;
export const lasts = (words: string) => STAY + words.length * EACH;

export class Air {
  /** What is being said, if anything is. */
  on: string | null = null;
  /** How long nothing has been said for, in seconds. */
  quiet = 0;
  private line: Line | null = null; private until = 0; private now = 0;
  private next: Line[] = [];
  /** Something that has happened. What is `urgent` goes first, and cuts off what isn't. */
  news(words: string, urgent = false) {
    if (this.next.some(l => l.words === words) || this.line?.words === words && this.on) return;
    const l = { words, urgent, at: this.now }, i = urgent ? this.next.findIndex(o => !o.urgent) : -1;
    if (i < 0) this.next.push(l); else this.next.splice(i, 0, l);
    if (urgent && this.on && !this.line!.urgent) this.until = Math.min(this.until, this.now);
  }
  /** Something to pass the time. False if there is something better to say. */
  chat(words: string): boolean {
    if (this.on || this.next.length) return false;
    this.next.push({ words, urgent: false, at: this.now });
    return true;
  }
  /** A moment later. True as something new is said. */
  tick(dt: number): boolean {
    this.now += dt;
    if (this.on && this.now >= this.until) { this.on = null; this.quiet = 0; }
    if (this.on) return false;
    this.quiet += dt;
    if (this.quiet < GAP && this.line) return false;
    this.next = this.next.filter(l => l.urgent || this.now - l.at < OLD);
    const l = this.next.shift();
    if (!l) return false;
    this.line = l; this.on = l.words; this.until = this.now + lasts(l.words);
    return true;
  }
}
