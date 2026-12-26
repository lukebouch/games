// Where somebody likes each gun and kind of thing to go, remembered from the last time they moved it, on this device.
// Whatever they pick up goes there if there is nothing there yet.
import type { Item } from './fight/numbers.ts';
import { preference } from '../../kit/input/store.ts';
import { SLOTS } from './gear.ts';

type Likes = Readonly<Record<string, number>>;
export function likesIn(v: unknown): Likes {
  const out: Record<string, number> = {};
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    for (const [i, at] of Object.entries(v)) {
      if (/^\d{1,2}$/.test(i) && Number.isInteger(at) && at >= 0 && at < SLOTS && !Object.values(out).includes(at))
        out[i] = at;
    }
  }
  return out;
}
/** With one of them wanted somewhere, and so nothing else wanted there. */
export const liking = (was: Likes, i: Item, at: number): Likes => ({
  ...Object.fromEntries(Object.entries(was).filter(([, a]) => a !== at)),
  [i]: at,
});
const kept = preference<Likes>('splashdown:slots', {}, likesIn);
export const likes = (i: Item): number | null => kept.get()[i] ?? null;
export const like = (i: Item, at: number) => kept.set(liking(kept.get(), i, at));
