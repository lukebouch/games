// The sounds, once they are made, for as long as the page is open.
import { RATE } from './tape.ts';
import type { Made, Order } from './workshop.ts';

const made = new Map<string, { all: AudioBuffer[]; turn: number }>();
let asked = false;
/** Has them all made. It takes a moment, and what isn't there yet is not heard. */
export function stock(order: Order) {
  if (asked) return;
  asked = true;
  const worker = new Worker(new URL('./workshop.ts', import.meta.url), { type: 'module' });
  // Asked for again the next time, if it can't be had now.
  worker.onerror = () => {
    worker.terminate();
    asked = false;
  };
  worker.onmessage = ({ data }: MessageEvent<Made | null>) => {
    if (!data) {
      worker.terminate();
      return;
    }
    const { name, sides } = data;
    const buffer = new AudioBuffer({ length: sides[0].length, numberOfChannels: sides.length, sampleRate: RATE });
    const had = made.get(name);
    sides.forEach((side, i) => buffer.copyToChannel(side, i));
    if (had) had.all.push(buffer);
    else made.set(name, { all: [buffer], turn: 0 });
  };
  worker.postMessage(order);
}
/** One of them, no two in a row alike where there are several. */
export function one(name: string): AudioBuffer | undefined {
  const kept = made.get(name);
  return kept?.all[kept.turn++ % kept.all.length];
}
