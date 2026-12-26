// Someone who chose their lighting is asked before it is lowered, rather than having the picture blur to keep up. No
// page is needed here, so it can be tested.
import { LIGHTING, type Lighting } from './lighting.ts';

/** Seconds without firing or being hit before play is interrupted to ask. */
export const CALM = 4;
/** Seconds from an answer to asking about the next one down, to see how the last does. */
export const TRY = 20;
/** The next lighting down, or null from Low, and from Auto, which finds its own. */
export const lower = (l: Lighting): Lighting | null =>
  l === 'Auto' || l === 'Low' ? null : LIGHTING[LIGHTING.indexOf(l) - 1];
/** What is lost by going down to each. */
export const LOSES: Partial<Record<Lighting, string>> = {
  High: 'You lose volumetric clouds, rolling mist and windblown grass.',
  Medium: 'You lose bounced daylight and reflections.',
  Low: 'You lose soft shadows, cloud shade and sunbeams.',
};

export class Easier {
  /** What they said they would keep. Asked about no more until the next match. */
  private kept = new Set<Lighting>();
  private busy = -Infinity;
  private asked = -Infinity;
  /** What to offer them instead of `now`, or null for nothing. */
  offer(now: Lighting, slow: boolean): Lighting | null {
    return slow && !this.kept.has(now) ? lower(now) : null;
  }
  keep(l: Lighting) {
    this.kept.add(l);
  }
  /** They fired or were hit at `time`, in seconds. */
  fought(time: number) {
    this.busy = time;
  }
  answered(time: number) {
    this.asked = time;
  }
  /** Whether it is a fair moment to stop them. */
  calm(time: number) {
    return time - this.busy >= CALM && time - this.asked >= TRY;
  }
}
