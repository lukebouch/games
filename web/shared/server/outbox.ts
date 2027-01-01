import type { Line } from './line.ts';
import type { Traffic } from './traffic.ts';

/**
 * Bytes waiting to go out to a browser beyond which it is sent no views, and beyond which it is let go. A message counts
 * in full until it is compressed, a moment after it is sent, and then as what is left of it.
 */
export const SLOW = 16_384;
const MOST_BUFFERED = 1 << 20;
/** How long a connection may stay slow before it is let go. The browser comes back in on a new one. */
const STUCK_MS = 15_000;

/**
 * What goes out on one connection. One that stalls for a moment is sent no views until it drains (see Room), rather
 * than dropped: the rest is small. Only one that has been stuck for long, or holds more than anyone should, goes, as no
 * browser is reading it.
 */
export class Outbox {
  private ws: Line;
  private traffic?: Traffic;
  /** When it last became slow, or 0 if it isn't. */
  private stuckSince = 0;
  constructor(ws: Line, traffic?: Traffic) {
    this.ws = ws;
    this.traffic = traffic;
  }

  /** Straight out, however slow the connection is. */
  send(text: string, queued = this.traffic ? this.ws.bufferedAmount : 0) {
    this.ws.send(text);
    this.traffic?.sent(this.ws, text, queued > SLOW);
  }

  // These two are handed to the room as they are.
  /** Lets a connection that is stuck go instead. */
  readonly deliver = (text: string) => {
    const queued = this.ws.bufferedAmount;
    if (queued < SLOW) this.stuckSince = 0;
    else if (!this.stuckSince) this.stuckSince = Date.now();
    const stuck = this.stuckSince && Date.now() - this.stuckSince > STUCK_MS;
    if (queued > MOST_BUFFERED || stuck) return this.ws.terminate();
    this.send(text, queued);
  };
  readonly slow = () => {
    if (this.ws.bufferedAmount <= SLOW) return false;
    this.traffic?.blocked(this.ws);
    return true;
  };
}
