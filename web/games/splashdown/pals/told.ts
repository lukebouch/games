// What the server tells browsers of the small animals that go along with people: hardly anything, and only when one of
// them changes its mind. Where each has got to every browser works out for itself (go.ts), from where its person is.
/**
 * What one is about, and the tick it began, then:
 * - WAIT: it is in the scene it was found in, waiting for somebody. GLAD: somebody has just been kind to it. HEEL: it
 * goes along with whoever it is with. AWAY: it is nowhere to be seen.
 * - POINT: x and z of what it has noticed, for the dog. ROOT: x and z of what it has smelt, for the piglet. BUTT: the
 * id of whoever the goat has had enough of.
 * - STAY: x and z of where its person was put out, or went where it can't. WAY: each corner of a way it goes by itself,
 * off home or back to its person, the first being where it starts from.
 * - RIDE: which of the fleet it is in, or which car of the train (train.ts carNo), and which place in that. COWER: it
 * lies flat until something dreadful has gone by.
 * Places are in tenths of a metre.
 */
export const WAIT = 0;
export const GLAD = 1;
export const HEEL = 2;
export const AWAY = 3;
export const POINT = 4;
export const ROOT = 5;
export const BUTT = 6;
export const STAY = 7;
export const WAY = 8;
export const RIDE = 9;
export const COWER = 10;
export type Act = readonly number[];
/**
 * Numbers for each in Told.pals: how it looks and what it is called (kinds.ts lookOf), where its scene stands, x, y and
 * z in tenths of a metre, and which way that faces, in hundredths of a radian.
 */
export const EACH = 5;
export type Told = {
  pals?: {
    /** These never change. */
    who: number[];
    /** Whom each is with, by id, or 0. */
    with: number[];
    acts: Act[];
    /**
     * Two numbers each: something it shows, by kind, and the tick it began to. What a parrot says, below, which way a
     * fox's ears are turned, in sixteenths from 1, which of its things a raccoon carries, from 1, or 1 for a goat that
     * has just sent somebody flying.
     */
    signs: number[];
    /** The tick each was last soaked at, or 0. */
    wets: number[];
    /** 1 for each that somebody has been kind to this match, whose scene shows it. */
    met: number[];
  };
};
/**
 * What G would do about one of them now: one more than which would like it, or below 0 for your own, to be patted. Left
 * out when there is nothing.
 */
export type ToldOne = { pal?: number };
export const tenth = (n: number) => Math.round(n * 10);
/** How near G reaches one that is waiting, and your own, in metres. */
export const REACH = 2.3;
export const PATS = 1.9;
/**
 * What a parrot can say: three things of its own from 1, what an animal said (VOICES), a grenade, the lid of a chest,
 * or a shot of any gun, by its number.
 */
export const VOICES = [
  'bison',
  'moose',
  'elk',
  'cow',
  'hen',
  'duck',
  'goose',
  'crow',
  'seal',
  'goat',
  'raccoon',
  'fox',
  'roadrunner',
  'pelican',
  'macaw',
  'eagle',
] as const;
export const VOICE = 4;
export const BOOM = 30;
export const CREAK = 31;
export const SHOT = 40;
export const voiceOf = (name: string) => {
  const i = (VOICES as readonly string[]).indexOf(name);
  return i < 0 ? 0 : VOICE + i;
};
