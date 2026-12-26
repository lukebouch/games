// Where sea life is at home: a box nobody sees or touches, told by its colour, which the pieces of the sea bed leave
// for the browser to fill (splashdown/sea/life.ts). Nothing on the server looks at them.
import type { Kit } from '../../../engine/kit.ts';

export const HOMES = {
  reef: '#ff6f8c',
  anemone: '#ff6f8d',
  kelp: '#ff6f8e',
  smoke: '#ff6f8f',
  arch: '#ff6f90',
  bones: '#ff6f91',
  clam: '#ff6f92',
  cave: '#ff6f93',
} as const;
export type Home = keyof typeof HOMES;
/** `w` by `d` and `h` high, standing at y. */
export const home = (k: Kit, kind: Home, w: number, h: number, d: number, x = 0, y = 0, z = 0) => {
  k.deco(w, h, d, HOMES[kind], x, y, z, { hide: true });
};
