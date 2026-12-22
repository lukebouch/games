// The one copy of the guide there is, kept on this device, and what has gone into it since the match began.
import { preference } from '../../../kit/input/store.ts';
import { IDS, EMPTY, dayNow, note, tidy, type Book } from './book.ts';

const kept = preference('splashdown:guide', EMPTY, tidy), readers = new Set<() => void>();
let book: Book | null = null, fresh: string[] = [];
export const open = (): Book => book ??= kept.get();
/** What was new this match, in the order it was seen. */
export const newThisMatch = (): readonly string[] => fresh;
export const turnPage = () => { fresh = []; };
/** Writes something down where it is, on a day with these marks (book.ts marksOf), and says whether it was new. */
export function put(id: string, at: string, marks: number): boolean {
  const got = note(open(), id, dayNow(), at, marks);
  if (got.book === book) return false;
  book = got.book; kept.set(book);
  if (got.first) fresh.push(id);
  for (const f of readers) f();
  return got.first;
}
/** Everything there is no more to add to on such a day, which needn't be looked at again. */
export function settledOn(marks: number): Set<string> { const b = open(), out = new Set<string>(); for (const id of IDS) if (b[id] && (b[id].in & marks) === marks) out.add(id); return out; }
/** Told whenever something is written down, until what it gives is called. */
export function onChange(f: () => void) { readers.add(f); return () => { readers.delete(f); }; }
