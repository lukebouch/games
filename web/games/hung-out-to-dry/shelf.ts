// The sounds, once they are made, for as long as the page is open.
import { RATE } from './foley.ts';
import type { Made, Order } from './workshop.ts';

const made = new Map<string, { all: AudioBuffer[]; turn: number }>();
let asked = false;
/** Has them all made. It takes a moment, and what isn't there yet is not heard. */
export function stock(order: Order) {
  if (asked) return;
  asked = true;
  const w = new Worker(new URL('./workshop.ts', import.meta.url), { type: 'module' });
  // Asked for again the next time, if it can't be had now.
  w.onerror = () => {
    w.terminate();
    asked = false;
  };
  w.onmessage = ({ data }: MessageEvent<Made | null>) => {
    if (!data) {
      w.terminate();
      return;
    }
    const { name, sides } = data;
    const b = new AudioBuffer({ length: sides[0].length, numberOfChannels: sides.length, sampleRate: RATE });
    const had = made.get(name);
    sides.forEach((d, i) => b.copyToChannel(d, i));
    if (had) had.all.push(b);
    else made.set(name, { all: [b], turn: 0 });
  };
  w.postMessage(order);
}
/** One of them, no two in a row alike where there are several. */
export function one(name: string): AudioBuffer | undefined {
  const m = made.get(name);
  return m?.all[m.turn++ % m.all.length];
}
