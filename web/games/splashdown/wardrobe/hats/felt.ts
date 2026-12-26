// What hats are made of and out of, and what each says of itself.
import type { Rig } from '../../../../kit/three/rig.ts';
import { C } from '../../../../engine/look.ts';

export const RED = '#f0503c';
export const BLUE = '#2f7de0';
export const TEAL = '#12b5b0';
export const ORANGE = '#ff8a1f';
export const PINK = '#ff8ab5';
export const HIDE = '#7a4526';
export const FELT = '#a9713f';
export const STRAW = '#ecc865';
export const WHITE = '#fffaf0';
export const FUR = '#8a5a34';
export const LEAF = '#4fae52';

/** Square with its corners off: `w` across, `h` tall, by the middle of its bottom. */
export const puck = (r: Rig, w: number, h: number, c: string, y = 0, x = 0, z = 0, d = w) =>
  r.up(w, h, d * 0.76, c, x, y, z).up(w * 0.78, h, d, c, x, y, z);
/** A band round the crown, in their colour. */
export const band = (r: Rig, w: number, c: string, y = 0.02, h = 0.06) => puck(r, w, h, c, y);
/** A flower facing up and out, about its middle. */
export const daisy = (r: Rig, k: number, petals: string, heart = C.yellow) =>
  r
    .box(k, k * 0.45, k * 0.5, petals)
    .box(k * 0.5, k * 0.45, k, petals)
    .box(k * 0.42, k * 0.62, k * 0.42, heart);

/** `c` is their colour and `t` a time in seconds, for whatever turns. */
export type Draw = (r: Rig, c: string, t: number) => void;
/**
 * `open` ones show the hair on top, and `hood` ones hide it all. `rare` ones nobody starts in: they have to be found.
 * What one is called is also how a browser remembers a favourite.
 */
export type Hat = { name: string; open?: true; hood?: true; perched?: true; rare?: true; draw: Draw };
