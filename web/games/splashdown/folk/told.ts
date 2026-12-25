// What the server tells browsers about the people who live on the island (server.ts), and how to read it.
import type { Act } from './act.ts';
import type { Exit } from './people.ts';

/** Numbers each has in Told.who and Told.wares, and the ways out by number. */
export const WHO = 18;
export const WARE = 7;
export const EXITS: readonly Exit[] = ['boat', 'balloon', 'cellar'];
/** In place of a favour: something to swap, and nothing just now. */
export const SWAPS = -1;
export const NONE = -2;
export type Told = {
  folk?: {
    /**
     * WHO numbers each, which never change: their place in FOLK, then where they work, where their crate stands and
     * where their bed does, x, y and z in tenths of a metre and yaw in hundredths, which of EXITS they leave by, and
     * where that is.
     */
    who: number[];
    acts: Act[];
    /** The paint on each: its colour, where it is and on whom, in one number (stain). */
    coats: (readonly number[])[];
    /**
     * WARE numbers each: which of FAVOURS they would like done, or SWAPS or NONE; which of KINDS is on their crate, or
     * -1; where whatever it is about is, in tenths of a metre; which toy, person or place that is; and who has what is
     * to be brought back.
     */
    wares: number[];
    /** What each said last, as cue * 64 + which, and the tick they said it. */
    says: number[];
  };
};
/**
 * How far somebody has got with a favour: it is still to do, done and to be thanked for, all over, or no longer wanted,
 * as somebody else has seen to it or whoever asked has gone.
 */
export const TODO = 1;
export const DONE = 2;
export const OVER = 3;
export const BEATEN = 4;
export const LEFT = 5;
/**
 * `errand` is whose favour they are on, by place in Told.who, and how far they have got. `talk` is whom G is for where
 * they are now, if it is for any of them.
 */
export type ToldOne = { errand?: [folk: number, stage: number]; talk?: number };
/** How near G reaches them, in metres. */
export const TALK = 2.7;
/**
 * Paint of colour `c` on whichever of them, `up` of the way up and to that side, in eighths of a turn from the front.
 */
export const stain = (c: number, who: number, side: number, up: number) => c + 32 * (side + 8 * (up + 16 * who));
