// What a player's controls are to the server, whose Inbox checks each packed control, so that one bad one doesn't lose
// the rest.
import * as V from '../../../kit/validate.ts';

export const RUN = { run: { k: V.raw, t: V.aim.optional() } };
export type Run = { a: 'run'; k: unknown; t?: number | null };
