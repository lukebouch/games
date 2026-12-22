// The server's side of the sea: who is under water and how long they can stay there.
import type { Host, Part } from '../parts.ts';

export type Told = {
  /** Who is swimming, two numbers each: their id, and 1 if they are under water. */
  swimmers: number[];
};
export const diving = (_host: Host): Part => ({
  view: () => ({ swimmers: [] }),
});
