// Makes what is in foley.ts, in a worker, so that working out how things sound never holds up a frame. shelf.ts asks,
// and keeps it.
import * as foley from './foley.ts';

/** How many different ones are wanted of each. */
export type Order = Record<keyof typeof foley.ALL, number>;
export type Made = { name: string; seed: number; sides: Float32Array<ArrayBuffer>[] };

const here = self as unknown as {
  onmessage: (e: MessageEvent<Order>) => void;
  postMessage(m: Made | null, give?: Transferable[]): void;
};
const give = (name: string, seed: number, made: Float32Array | Float32Array[]) => {
  const sides = [made].flat() as Float32Array<ArrayBuffer>[];
  here.postMessage(
    { name, seed, sides },
    sides.map(s => s.buffer),
  );
};
here.onmessage = ({ data: order }) => {
  // What goes on all the time, then one of everything, then the rest.
  for (const [name, make] of Object.entries(foley.LOOPS)) give(name, 0, make());
  const names = Object.keys(order) as (keyof Order)[];
  const most = Math.max(...Object.values(order));
  for (let seed = 1; seed <= most; seed++) {
    for (const name of names) {
      if (seed <= order[name]) give(name, seed, foley.ALL[name](seed));
    }
  }
  here.postMessage(null);
};
