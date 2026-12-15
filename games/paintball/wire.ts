// What browsers send, read by the server alone. The Inbox checks each packed control, so that one bad one doesn't lose the rest.
import * as V from '../../kit/validate.ts';
import { RANKS, UPGRADES, UPGRADES_MOST } from './rules.ts';

export const read = V.messages({ run: { k: V.raw, t: V.aim.optional() }, up: { u: V.index(UPGRADES.length), n: V.index(UPGRADES_MOST + 1) }, rank: { id: V.id, n: V.index(RANKS.length + 1).min(1) } });
type Read = V.Parsed<typeof read>;
export type Input = Exclude<Read, { a: 'run' }> | Omit<Extract<Read, { a: 'run' }>, 't'> & { t?: number | null };
