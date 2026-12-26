// Views as the server sends them, whole and then as changes, made whole again for the game. No DOM: tests and scripts
// use it too.
import { apply } from '../delta.ts';
import type { ServerMsg } from '../protocol.ts';

export type Seen = { view: unknown; own: unknown };
export type ViewMsg = Extract<ServerMsg, { t: 'view' | 'v' }>;

/**
 * The last view and own, rebuilt from each change. What it hands on is new each time and never changed afterwards: what
 * didn't change is shared with the one before. Out of step, it hands on nothing and asks once for everything (`ask`),
 * ignoring changes until that comes.
 */
export class Views {
  private seen: Seen | null = null;
  private n = 0;
  private asked = false;
  private ask: () => void;
  constructor(ask: () => void) {
    this.ask = ask;
  }
  /** In a room again, or another one: what came before is no base for what comes next. */
  forget() {
    this.seen = null;
    this.asked = false;
  }
  /** What to hand the game, if anything. */
  take(m: ViewMsg): Seen | null {
    if (m.t === 'view') {
      this.n = m.n;
      this.asked = false;
      return (this.seen = { view: m.view, own: m.own });
    }
    const was = this.seen;
    if (was && m.n === (this.n + 1) % 10) {
      try {
        const seen = {
          view: 'd' in m ? apply(was.view, m.d) : was.view,
          own: 'o' in m ? apply(was.own, m.o) : was.own,
        };
        this.n = m.n;
        return (this.seen = seen);
      } catch {
        /* a change that doesn't fit is out of step too */
      }
    }
    this.seen = null;
    if (!this.asked) {
      this.asked = true;
      this.ask();
    }
    return null;
  }
}

/**
 * For tests that listen in on a room: each message it sends, read, but with views made whole, as `{ t: 'view', n, view,
 * own }`.
 */
export function listen(on: (m: ServerMsg) => void): (s: string) => void {
  const views = new Views(() => {
    throw new Error('Out of step');
  });
  return s => {
    const m = JSON.parse(s) as ServerMsg;
    if (m.t !== 'view' && m.t !== 'v') return on(m);
    const seen = views.take(m);
    if (seen) on({ t: 'view', n: m.n, ...seen });
  };
}
