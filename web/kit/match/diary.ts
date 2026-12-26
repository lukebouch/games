// What most games' journal.ts have in common, on top of the Journal: its clock, what coming and going means, who
// someone is,
// where something is, and keeping count of what changed.
import { TICK } from '../../shared/protocol.ts';
import { isRobot } from '../robots.ts';
import { Journal, r1 } from './journal.ts';

/** A Journal on the match's own clock: `time` is seconds since it began. */
export const journalOf = (legend: Record<string, string>, m: { time: number }, match?: object) =>
  new Journal(legend, () => Math.round(m.time / TICK), match);

/**
 * What `join`, `leave` and `remove` lines mean, in that order, as most games say it unless told otherwise. Spread into
 * a legend just before `end`.
 */
export const comings = ({
  join = 'A person joined or came back.',
  leave = "A person's connection dropped. They may come back.",
  remove = 'A person left for good.',
}: { join?: string; leave?: string; remove?: string } = {}) => ({ join, leave, remove });

/** Who someone is, with anything `more` says, and `robot` last for a robot. */
export const who = (id: number, name: string, more?: object) => ({
  id,
  name,
  ...more,
  ...(isRobot(id) && { robot: true }),
});

/** A place on the ground, [x, y] to a tenth. */
export const xy = (p: { x: number; y: number }) => [r1(p.x), r1(p.y)];

/** What each was last written down as, so that a line is written only when it changes. */
export class Latest<K = number> extends Map<K, string> {
  /** Whether `key` is new for `id`. If it is, it is remembered. */
  changed(id: K, key: string) {
    if (this.get(id) === key) return false;
    this.set(id, key);
    return true;
  }
}

/** Each one's totals, made as `zero` gives them the first time they are wanted. */
export class Tallies<T> extends Map<number, T> {
  private zero: () => T;
  constructor(zero: () => T) {
    super();
    this.zero = zero;
  }
  of(id: number): T {
    let t = this.get(id);
    if (t === undefined) this.set(id, (t = this.zero()));
    return t;
  }
}
