// The band (band.ts), and what the island is heard to do of itself (nature.ts), in a worker, so that working out how
// they sound never holds up a frame.
import { Band } from './band.ts';
import type { Instruments } from './bank.ts';
import { make, type Call, type Loop } from './nature.ts';
import type { Note } from './score.ts';

/**
 * `bring` hands it an instrument, and `play` asks for a bar of `n` samples, `beat` to a beat. `fresh` is one that
 * doesn't follow on from the last. `who` is one player by themselves (band/), who is heard from wherever they are, and
 * `gone` once they have stopped.
 */
export type Ask =
  | { bring: Instruments; data: Int16Array<ArrayBuffer> }
  | { play: number; notes: Note[]; n: number; beat: number; fresh: boolean; who?: number }
  | { gone: number }
  | { make: Loop | Call; take: number };
/** The bar asked for by that number, and how long it took to play, in milliseconds. */
export type Played = { played: number; sides: [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>]; ms: number };
export type Made = { made: Loop | Call; take: number; sound: Float32Array<ArrayBuffer> };

const band = new Band();
const others = new Map<number, Band>();
const here = self as unknown as {
  onmessage: (e: MessageEvent<Ask>) => void;
  postMessage(m: Played | Made, give: Transferable[]): void;
};
here.onmessage = ({ data: ask }) => {
  if ('bring' in ask) {
    band.bring(ask.bring, ask.data);
    return;
  }
  if ('make' in ask) {
    const sound = make(ask.make, ask.take);
    here.postMessage({ made: ask.make, take: ask.take, sound }, [sound.buffer]);
    return;
  }
  if ('gone' in ask) {
    others.delete(ask.gone);
    return;
  }
  const t = performance.now();
  let one = band;
  if (ask.who !== undefined) {
    one = others.get(ask.who) ?? band.another();
    others.set(ask.who, one);
  }
  if (ask.fresh) one.hush();
  const sides = one.play(ask.notes, ask.n, ask.beat);
  here.postMessage(
    { played: ask.play, sides, ms: performance.now() - t },
    sides.map(s => s.buffer),
  );
};
