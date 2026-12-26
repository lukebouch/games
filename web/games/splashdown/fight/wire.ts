// What a player's controls are to the server, whose Inbox checks each packed control, so that one bad one doesn't lose
// the rest.
import * as V from '../../../kit/validate.ts';

export const RUN = { run: { k: V.raw, t: V.aim.optional() } };
/**
 * Controls in order, oldest first, usually one. `seq` starts at 1 each time the game opens (the server forgets it on
 * join()) and goes up by 1 a tick, during the countdown and while out too. `t` is the server tick others were drawn at.
 */
export type Run = { a: 'run'; k: unknown; t?: number | null };
