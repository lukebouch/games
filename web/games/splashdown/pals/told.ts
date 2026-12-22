// What the server tells browsers of the small animals that go along with people: hardly anything, and only when one of them changes its mind. Where each has got to every browser works out for itself (go.ts), from where its person is.
/**
 * What one is about, and the tick it began, then:
 * - WAIT: it is in the scene it was found in, waiting for somebody. GLAD: somebody has just been kind to it. HEEL: it goes along with whoever it is with. AWAY: it is nowhere to be seen.
 * - POINT: x and z of what it has noticed, for the dog. ROOT: x and z of what it has smelt, for the piglet. BUTT: the id of whoever the goat has had enough of.
 * - STAY: x and z of where its person was put out, or went where it can't. WAY: each corner of a way it goes by itself, off home or back to its person, the first being where it starts from.
 * - RIDE: which of the fleet it is in, and which place in that.
 * Places are in tenths of a metre.
 */
export const WAIT = 0, GLAD = 1, HEEL = 2, AWAY = 3, POINT = 4, ROOT = 5, BUTT = 6, STAY = 7, WAY = 8, RIDE = 9;
export type Act = readonly number[];
/** Numbers for each in Told.pals: how it looks and what it is called (kinds.ts lookOf), where its scene stands, x, y and z in tenths of a metre, and which way that faces, in hundredths of a radian. */
export const EACH = 5;
export type Told = { pals?: {
  /** These never change. */ who: number[];
  /** Whom each is with, by id, or 0. */ with: number[];
  acts: Act[];
  /** Two numbers each: something it shows, by kind, and the tick it began to. What a parrot says (heard.ts), one more than the way a fox's ears are turned in sixteenths, and one more than what a raccoon carries by its place in KINDS. */ signs: number[];
  /** The paint on each: its colour, and where it landed (wildlife/bones.ts coat). */ coats: (readonly number[])[];
} };
/** What G would do about one of them now: one more than which would like it, or below 0 for your own, to be patted. Left out when there is nothing. */
export type ToldOne = { pal?: number };
export const tenth = (n: number) => Math.round(n * 10);
/** How near G reaches one that is waiting, and your own, in metres. */
export const REACH = 2.3, PATS = 1.9;
