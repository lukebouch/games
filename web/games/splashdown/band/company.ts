// Who is playing with whom. Both sides work it out from the same few numbers.
import { ABOUT, KINDS, TOGETHER } from './kinds.ts';

/**
 * Numbers each instrument has in Told.set, each player in Told.plays, each sitter in Told.sits and each thing brought
 * to sit on in Told.made.
 */
export const SET = 6;
export const PLAYS = 6;
export const SITS = 8;
export const MADE = 5;
export type Told = {
  band: {
    /**
     * The instruments there are this match, SET numbers each: which of KINDS, x, y and z in hundredths of a metre, the
     * way whoever plays it faces, in hundredths, and what it looks like. Never changes.
     */
    set: number[];
    /**
     * What has been brought for people to sit on, MADE numbers each: which of MAKES, x, y, z and yaw. Never changes.
     */
    made: number[];
    /**
     * Whoever is playing, PLAYS numbers each: their id, which instrument, how high and how busily, how often they have
     * shown off, and the tick they began.
     */
    plays: number[];
    /**
     * Whoever sits, SITS numbers each: their id, which of POSES, x, y and z of what they sit on, the way they face, the
     * tick they sat down, and which of `made` it is part of or which way it swings.
     */
    sits: number[];
    /** Friends, two ids each. */
    pals: number[];
  };
};
/**
 * `perch` is what G would do for them where they are: 1 and up for which instrument, below 0 for sitting down, as which
 * of POSES. Left out when it is neither.
 */
export type ToldOne = { perch?: number };

/**
 * How people sit: at a bench, at a table, back in a deck chair, over an edge with their feet hanging, on a log or a
 * stump, on a throne, in a rocking chair, on a swing and on a seesaw.
 */
export const POSES = ['bench', 'table', 'lounge', 'edge', 'log', 'throne', 'rocker', 'swing', 'seesaw', 'pew'] as const;
export type PoseName = (typeof POSES)[number];
export const MAKES = ['throne', 'seesaw', 'rocker'] as const;
/**
 * How far from the middle of a seesaw each end is sat on, how high its middle is, and how far down an end goes, in
 * metres.
 */
export const PLANK = { out: 1.55, up: 0.62, dip: 0.34 };

export type One = { id: number; kind: number; x: number; z: number; since: number };
/** Everyone who plays, by who is within hearing of whom, whoever began first coming first. */
export function bands(all: readonly One[]): One[][] {
  const left = [...all].sort((a, b) => a.since - b.since || a.id - b.id);
  const out: One[][] = [];
  while (left.length) {
    const band = [left.shift()!];
    for (let n = 0; n < band.length; n++) {
      for (let i = 0; i < left.length;) {
        if ((left[i].x - band[n].x) ** 2 + (left[i].z - band[n].z) ** 2 < TOGETHER * TOGETHER)
          band.push(...left.splice(i, 1));
        else i++;
      }
    }
    out.push(band.sort((a, b) => a.since - b.since || a.id - b.id));
  }
  return out;
}
/**
 * Which turn at the tune is theirs in a stretch of four bars, and how many there are to take one. Whoever doesn't take
 * the tune has none.
 */
export function turnOf(band: readonly One[], id: number, stretch: number): { leads: number; turn: number } {
  const all = band.filter(o => ABOUT[KINDS[o.kind]].leads);
  const at = all.findIndex(o => o.id === id);
  return { leads: Math.max(1, all.length), turn: at < 0 ? 0 : (at + stretch) % all.length };
}
