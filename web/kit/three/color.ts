// Colours as the graphics card wants them.

const linear = (n: number) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4);
export const srgb = (n: number) =>
  Math.max(0, Math.min(255, Math.round((n <= 0.0031308 ? n * 12.92 : 1.055 * n ** (1 / 2.4) - 0.055) * 255)));
const rgbs = new Map<string, readonly [number, number, number]>();
/** A colour as the graphics card wants it. */
export function rgb(c: string) {
  let v = rgbs.get(c);
  if (!v) {
    const h = c.length === 4 ? '#' + [...c.slice(1)].map(x => x + x).join('') : c;
    const n = parseInt(h.slice(1), 16);
    rgbs.set(c, (v = [linear(((n >> 16) & 255) / 255), linear(((n >> 8) & 255) / 255), linear((n & 255) / 255)]));
  }
  return v;
}
