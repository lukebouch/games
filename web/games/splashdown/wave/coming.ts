// The server's side of the great wave: when it comes and from where, and what it does to whoever and whatever is in its way.
import type { Host, Part } from '../parts.ts';

export type Told = {
  /** The wave that is about, or none: its number, the tick it set off, which way it goes, and its size. */
  wave: number[];
};
export const coming = (host: Host): Part & { send(from: number, size: number): void } => {
  let wave: number[] = [];
  return {
    send(from, size) { wave = [Math.floor(host.rnd() * 1e9), host.ticks, from, size]; },
    view: () => ({ wave }),
  };
};
