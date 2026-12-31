// Getting the island of the next match ready while the room waits for it to start, for whoever stays to play it.
import { isSlow } from '../../../engine/screen/baking.ts';
import { saving } from '../../../kit/canvas/battery.ts';
import type { Ahead } from '../protocol.ts';
import { field } from './open.ts';
import { roomy } from './roomy.ts';

/**
 * How many milliseconds nothing is begun for, as people pass through and the host tries out maps, and how often to look
 * whether the page is back on show.
 */
const SETTLED = 2000;
const LOOK = 1000;
const later = (ms: number) => new Promise<void>(done => setTimeout(done, ms));

/** Whether the last match is still on show behind its results, on a device that can't do both without it stuttering. */
const isBusy = () => isSlow() && document.body.dataset.phase === 'ended';
/** Waits until somebody can see the page, and there is power and time to spare, or it is called off. */
export async function awake(signal: AbortSignal) {
  while (!signal.aborted && (document.hidden || saving() || isBusy())) await later(LOOK);
}

let going = new AbortController();
/** Stops, and leaves it as far as it has got, for the match to go on from. */
export const handOver = () => going.abort();
/** Gets it ready for that day, in place of any before, or forgets it if nobody waits for a match any more. */
export async function getReady(day: Ahead | null) {
  going.abort();
  const { signal } = (going = new AbortController());
  if (!day) return void field.now?.forget();
  if (!roomy()) return;
  await later(SETTLED);
  await awake(signal);
  if (signal.aborted) return;
  try {
    const { prepare } = await field();
    if (!signal.aborted) await prepare(day, signal);
  } catch {
    // It couldn't be fetched. The match tries again, and says so if it can't either.
  }
}
