// Light packed into one number, a byte each: red, green and blue (halved), then daylight. Bounced light leaves the last
// byte empty.

const halved = (n: number) => (n <= 0 ? 0 : n >= 2 ? 255 : (n * 127.5 + 0.5) | 0);
const whole = (n: number) => (n <= 0 ? 0 : n >= 1 ? 255 : (n * 255 + 0.5) | 0);
export const packLight = (red: number, green: number, blue: number, day: number) =>
  (halved(red) | (halved(green) << 8) | (halved(blue) << 16) | (whole(day) << 24)) >>> 0;

/** Open daylight, and the light of what shines by itself. */
export const DAY = packLight(0, 0, 0, 1);
export const GLOW = packLight(1.6, 1.6, 1.6, 0);

const bright = (l: number) => (l >>> 24) + ((l & 255) + ((l >> 8) & 255)) * 0.5;
/** Whether to split a quad from its first corner to its third, whichever pair of corners is more alike. */
export const splitsFirst = (l0: number, l1: number, l2: number, l3: number) =>
  Math.abs(bright(l0) - bright(l2)) <= Math.abs(bright(l1) - bright(l3));

export function average2(a: number, b: number) {
  let out = 0;
  for (let s = 0; s < 32; s += 8) out |= ((((a >>> s) & 255) + ((b >>> s) & 255) + 1) >> 1) << s;
  return out >>> 0;
}
export function average4(a: number, b: number, c: number, d: number) {
  let out = 0;
  for (let s = 0; s < 32; s += 8)
    out |= ((((a >>> s) & 255) + ((b >>> s) & 255) + ((c >>> s) & 255) + ((d >>> s) & 255) + 2) >> 2) << s;
  return out >>> 0;
}
/** Whether two lights are within `tolerance` of each other in every byte. */
export function near(a: number, b: number, tolerance: number) {
  if (a === b) return true;
  for (let s = 0; s < 32; s += 8) if (Math.abs(((a >>> s) & 255) - ((b >>> s) & 255)) > tolerance) return false;
  return true;
}

/** The light at a rectangle's four corners, to tell whether what lies between them can be left to the graphics card. */
export class Corners {
  /** Named for how far along each edge they are. */
  private c00 = 0;
  private c10 = 0;
  private c11 = 0;
  private c01 = 0;
  /** Which way the quad is split. */
  splitsFirst = true;

  set(c00: number, c10: number, c11: number, c01: number) {
    this.c00 = c00;
    this.c10 = c10;
    this.c11 = c11;
    this.c01 = c01;
    this.splitsFirst = splitsFirst(c00, c10, c11, c01);
  }
  /** Whether `actual`, at `u` and `v` along the edges, is what drawing the two triangles would come to there. */
  fits(u: number, v: number, actual: number, tolerance: number) {
    for (let s = 0; s < 32; s += 8) {
      const a00 = (this.c00 >>> s) & 255;
      const a10 = (this.c10 >>> s) & 255;
      const a11 = (this.c11 >>> s) & 255;
      const a01 = (this.c01 >>> s) & 255;
      let drawn: number;
      if (this.splitsFirst) {
        if (u >= v) drawn = a00 + u * (a10 - a00) + v * (a11 - a10);
        else drawn = a00 + v * (a01 - a00) + u * (a11 - a01);
      } else if (u + v <= 1) drawn = a00 + u * (a10 - a00) + v * (a01 - a00);
      else drawn = a11 + (1 - u) * (a01 - a11) + (1 - v) * (a10 - a11);
      if (Math.abs(drawn - ((actual >>> s) & 255)) > tolerance) return false;
    }
    return true;
  }
}
