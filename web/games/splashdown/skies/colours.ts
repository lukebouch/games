// Colours as painted, `#rrggbb`, and what the seasons do to them.

/** Fresh snow, and what is white with frost. */
export const SNOW = '#f3f7fd';
export const RIME = '#cfdbe6';

type Rgb = readonly [number, number, number];
const parsed = new Map<string, Rgb>();
/** Red, green and blue as painted, 0 to 1. */
export const rgb = (c: string): Rgb => {
  let v = parsed.get(c);
  if (!v) {
    const n = parseInt(c.length === 4 ? [...c.slice(1)].map(x => x + x).join('') : c.slice(1), 16);
    parsed.set(c, (v = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]));
  }
  return v;
};
/** The other way about. */
export const hex = (r: number, g: number, b: number) =>
  '#' +
  [r, g, b]
    .map(v =>
      Math.round(Math.min(1, Math.max(0, v)) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
/** From `a` at 0 to `b` at 1. */
export const blend = (a: string, b: string, t: number) => {
  const p = rgb(a);
  const q = rgb(b);
  return hex(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t);
};
/** How bright a colour is, 0 to 1. */
const tone = (c: string) => {
  const [r, g, b] = rgb(c);
  return 0.35 * r + 0.5 * g + 0.15 * b;
};
/**
 * `to`, as much lighter or darker as `c` was than `middle`. So a tree keeps its light crown and its dark foot, and a
 * check its two shades.
 */
export const shaded = (to: string, c: string, middle: number, most = 0.3) => {
  const k = 1 + Math.min(most, Math.max(-most, (tone(c) - middle) / middle)) * 0.85;
  const [r, g, b] = rgb(to);
  return hex(r * k, g * k, b * k);
};
/** Its hue, in degrees round from red, and how strong it is, 0 to 1. */
export function hue(c: string): { h: number; s: number } {
  const [r, g, b] = rgb(c);
  const hi = Math.max(r, g, b);
  const d = hi - Math.min(r, g, b);
  const s = hi ? d / hi : 0;
  if (!d) return { h: 0, s };
  if (hi === r) return { h: 60 * (((g - b) / d + 6) % 6), s };
  return { h: 60 * (hi === g ? (b - r) / d + 2 : (r - g) / d + 4), s };
}
/** From the first of some colours at 0 to the last at 1. */
export const ramp = (l: readonly string[], t: number) => {
  const x = Math.min(0.9999, Math.max(0, t)) * (l.length - 1);
  const i = Math.floor(x);
  return blend(l[i], l[i + 1], x - i);
};
