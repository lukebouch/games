// How loud each person in a voice call is for us. Kept by name, the only thing about someone that lasts from room to
// room.
import { preference } from '../../kit/input/store.ts';
import { MAX as FULL } from './volume.ts';

const KEPT = 100;
/** Pairs, oldest first. Only those that aren't FULL, normal loudness and where everyone starts. */
type Levels = [name: string, level: number][];
const isLevel = (v: unknown, max: number) => typeof v === 'number' && v >= 0 && v <= max;
const levels = (max: number) => (v: unknown) =>
  Array.isArray(v)
    ? (v.filter(e => Array.isArray(e) && typeof e[0] === 'string' && isLevel(e[1], max)).slice(-KEPT) as Levels)
    : undefined;
/** Levels used to run to 4× louder, with normal halfway. Anything at or above normal is now FULL. */
const before = preference<Levels>('volume:voices', [], levels(100))
  .get()
  .map(([n, l]) => [n, Math.min(FULL, l * 2)] as [string, number])
  .filter(([, l]) => l !== FULL);
const store = preference<Levels>('volume:voice', before, levels(FULL));

let now = new Map(store.get());
export const voiceLevel = (name: string) => now.get(name) ?? FULL;
export function setVoiceLevel(name: string, to: number) {
  if (!isLevel(to, FULL)) return;
  now.delete(name);
  if (to !== FULL) now.set(name, Math.round(to));
  now = new Map([...now].slice(-KEPT));
  store.set([...now]);
}
