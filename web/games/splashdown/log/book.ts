// The explorer's log as plain data: what there is to find, what has been found, and what is near enough to count.
import { segment, type World } from '../../paintball/world.ts';
import { marksOf } from '../chests/hoard.ts';
import { PLACES } from '../places.ts';
import { SECRETS } from './secrets.ts';

/** Everything found so far, places by name and secrets by number. It is kept on their device. */
export type Book = { places: string[]; secrets: number[] };
export const EMPTY: Book = { places: [], secrets: [] };
/** Something found: `n` of the `of` there are of its kind, counting this. */
export type Found = { kind: 'place' | 'secret'; name: string; /** They had never been there before this match. */ first: boolean; n: number; of: number };
/** Whatever was stored, as a book, or undefined if it is no good. */
export function tidy(v: unknown): Book | undefined {
  const b = v as Partial<Record<keyof Book, unknown>> | null, only = <T>(l: unknown, ok: (x: unknown) => x is T) => (Array.isArray(l) ? [...new Set(l.filter(ok))] : null);
  const places = only(b?.places, (x): x is string => typeof x === 'string'), secrets = only(b?.secrets, (x): x is number => Number.isInteger(x));
  return places && secrets ? { places, secrets } : undefined;
}
/** The secrets this island has marks for, in order. */
export const secretsIn = (w: World) => SECRETS.filter(s => marksOf(w, 'secret').some(m => m.n === s.n));
/** How many of what there is to find now are in it. One kept from before the island changed isn't counted. */
export const count = (b: Book, w: World) => ({ places: PLACES.filter(p => b.places.includes(p.name)).length, secrets: secretsIn(w).filter(s => b.secrets.includes(s.n)).length });
/** Writes something down. The book comes back as it was if it is in there already. */
export function note(b: Book, w: World, at: Spotted): { book: Book; found: Found } {
  const first = at.kind === 'place' ? !b.places.includes(at.name) : !b.secrets.includes(at.id);
  const book = !first ? b : at.kind === 'place' ? { ...b, places: [...b.places, at.name] } : { ...b, secrets: [...b.secrets, at.id] }, n = count(book, w);
  return { book, found: { kind: at.kind, name: at.name, first, n: at.kind === 'place' ? n.places : n.secrets, of: at.kind === 'place' ? PLACES.length : secretsIn(w).length } };
}

/** How near a secret they must come, in metres. */
const CLOSE = 4;
export type Spotted = { kind: 'place'; name: string } | { kind: 'secret'; name: string; id: number };
/** What someone with their eyes at a spot has come to: the places they are in, and any secret close by that nothing hides. */
export function spotted(w: World, x: number, y: number, z: number): Spotted[] {
  const out: Spotted[] = [];
  for (const p of PLACES) if (Math.hypot(x - p.x, z - p.z) < p.r) out.push({ kind: 'place', name: p.name });
  for (const m of marksOf(w, 'secret')) {
    const d = Math.hypot(m.x - x, m.y + 0.6 - y, m.z - z), s = d < CLOSE + 1 && Math.hypot(m.x - x, m.z - z) < CLOSE ? SECRETS.find(s => s.n === m.n) : undefined;
    if (!s) continue;
    // Its mark may be inside whatever it marks, which is as good as seeing it.
    const hit = segment(w, x, y, z, m.x, m.y + 0.6, m.z);
    if (!hit || d - hit.dist < 1.2) out.push({ kind: 'secret', name: s.name, id: s.n });
  }
  return out;
}

let match: Found[] = [];
/** The places and secrets they have come to in this match, in order, each once. `first` is there on those they had never found before. */
export const foundThisMatch = (): readonly Found[] => match;
/** A new match begins. */
export const turnPage = () => { match = []; };
/** Whether they have already been there this match. */
export const been = (at: Spotted) => match.some(f => f.kind === at.kind && f.name === at.name);
export const remember = (f: Found) => { match = [...match, f]; };
