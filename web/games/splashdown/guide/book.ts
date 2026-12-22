// The field guide as plain data: what has been seen, where and when, kept on this device.
import { ALL, CHAPTERS } from './chapters.ts';
import type { Page } from './page.ts';
import type { Today } from '../skies/today.ts';

/** What is written on a page the first time: the day, counted from 1970, and the place. `in` is every season it has been seen in since, and whether after dark, as below. */
export type Note = { day: number; at: string; in: number };
/** By the id `glimpse` was given. It keeps what it doesn't know, so that a page taken out and put back is still filled in. */
export type Book = Readonly<Record<string, Note>>;
export const EMPTY: Book = {};
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const, DARK = 4;
/** A day's own marks, for Note's `in`. */
export const marksOf = (t: Pick<Today, 'season' | 'hour'>) => 1 << SEASONS.indexOf(t.season) | (t.hour === 'night' || t.hour === 'dusk' ? 1 << DARK : 0);

/** The most there is room for, against whatever else might have written there. */
const MOST = 600, LONG = 40;
/** Whatever was stored, as a book, or undefined if it is no good. Notes that are no good are left out, and the rest kept. */
export function tidy(v: unknown): Book | undefined {
  if (typeof v !== 'object' || !v || Array.isArray(v)) return undefined;
  const out: Record<string, Note> = {}, whole = (n: unknown, most: number) => (typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= most ? n : 0);
  for (const [id, n] of Object.entries(v).slice(0, MOST)) {
    if (typeof n !== 'object' || !n || id.length > LONG || !/^[a-z]/.test(id)) continue;
    const { day, at, in: marks } = n as Partial<Record<keyof Note, unknown>>;
    out[id] = { day: whole(day, 1e6), at: typeof at === 'string' ? at.slice(0, LONG) : '', in: whole(marks, 31) };
  }
  return out;
}
/** Every id there is now, pages and what is on them. */
export const IDS: ReadonlySet<string> = new Set(ALL.flatMap(p => [p.id, ...(p.more ?? []).map(m => `${p.id}/${m.id}`)]));
export const pageOf = (id: string): Page | undefined => ALL.find(p => p.id === id.split('/')[0]);
/** How many pages are filled in of those there are now, over all or in one chapter. */
export const count = (b: Book, pages: readonly Page[] = ALL) => pages.reduce((n, p) => n + (b[p.id] ? 1 : 0), 0);
/** Whether a chapter has nothing left to find in it, on any of its pages. */
export const full = (b: Book, pages: readonly Page[]) => pages.every(p => b[p.id] && (p.more ?? []).every(m => b[`${p.id}/${m.id}`]));

/** Writes down what was seen. `first` is whether it was new. The book comes back as it was if there is nothing to add. Seeing one thing about an animal is seeing the animal. */
export function note(b: Book, id: string, day: number, at: string, marks: number): { book: Book; first: boolean } {
  const had = b[id];
  if (!IDS.has(id) || had && (had.in | marks) === had.in) return { book: b, first: false };
  return { book: { ...b, [id]: had ? { ...had, in: had.in | marks } : { day, at, in: marks } }, first: !had };
}
/** The pages for what lives about a spot, those not seen yet first, and then the nearest. In the sea it is whoever is in the sea. */
export function about(b: Book, x: number, z: number, wet: boolean, most: number): Page[] {
  const far = (p: Page) => Math.min(...(p.homes ?? []).map(h => Math.hypot(h[0] - x, h[1] - z) - h[2])), near = wet ? CHAPTERS.find(c => c.id === 'sea')!.pages.map(p => ({ p, d: 0 })) : ALL.filter(p => p.homes).map(p => ({ p, d: far(p) })).filter(q => q.d < 45);
  return near.sort((a, c) => +!!b[a.p.id] - +!!b[c.p.id] || a.d - c.d).slice(0, most).map(q => q.p);
}
/** `22 Dec`, for the day a page was filled in, never parted at the end of a line. */
export const dated = (day: number) => new Date(day * 864e5).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(' ', '\u00a0');
/** Today, as Note has it. */
export const dayNow = (now = new Date()) => Math.floor((now.getTime() - now.getTimezoneOffset() * 6e4) / 864e5);
