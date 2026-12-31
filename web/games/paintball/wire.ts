// What browsers send, read by the server alone. The Inbox checks each packed control, so that one bad one doesn't lose
// the rest.
import { MARK } from '../../engine/match/pings.ts';
import { ORDERS } from './protocol.ts';
import * as V from '../../kit/validate.ts';
import { SET_RANKS } from './rules.ts';

const MESSAGES = {
  mark: MARK,
  order: { order: V.oneOf(ORDERS) },
  /**
   * Controls in order, oldest first, usually one. `seq` starts at 1 each time the game opens (the server forgets it on
   * join()) and goes up by 1 a tick, during the countdown and while out too. `t` is the server tick others were drawn
   * at.
   */
  run: { k: V.raw, t: V.aim.optional() },
  /** An admin puts player `id` at rank `n`. Anyone else's is ignored. */
  rank: { id: V.id, n: V.index(SET_RANKS + 1).min(1) },
};
export const read = V.messages(MESSAGES);
type Read = V.Parsed<typeof read>;
export type Input = Exclude<Read, { a: 'run' }> | (Omit<Extract<Read, { a: 'run' }>, 't'> & { t?: number | null });
