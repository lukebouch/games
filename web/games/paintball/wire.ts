// What browsers send, read by the server alone. The Inbox checks each packed control, so that one bad one doesn't lose
// the rest.
import { ORDERS } from './protocol.ts';
import * as V from '../../kit/validate.ts';
import { SET_RANKS } from './rules.ts';

export const MESSAGES = {
  order: { order: V.oneOf(ORDERS) },
  run: { k: V.raw, t: V.aim.optional() },
  rank: { id: V.id, n: V.index(SET_RANKS + 1).min(1) },
};
export const read = V.messages(MESSAGES);
type Read = V.Parsed<typeof read>;
export type Input = Exclude<Read, { a: 'run' }> | (Omit<Extract<Read, { a: 'run' }>, 't'> & { t?: number | null });
