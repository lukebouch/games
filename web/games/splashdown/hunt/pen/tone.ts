// The island's colours as a pencil has them.

const tones = new Map<string, number>();
const leaves = new Map<string, boolean>();

function rgbOf(c: string): readonly [r: number, g: number, b: number] {
  const h = c.slice(1);
  const n = parseInt(h.length === 3 ? [...h].map(q => q + q).join('') : h.slice(0, 6), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}
/** How light a colour is, 0 to 1, as the eye has it. */
export function toneOf(c: string): number {
  let tone = tones.get(c);
  if (tone === undefined) {
    const [r, g, b] = rgbOf(c);
    tone = (r * 0.32 + g * 0.56 + b * 0.12) / 255;
    tones.set(c, tone);
  }
  return tone;
}
/** Leaves and grasses: whatever the wind moves that isn't cloth, by its colour. */
export function isLeaf(c: string): boolean {
  let leaf = leaves.get(c);
  if (leaf === undefined) {
    const [r, g, b] = rgbOf(c);
    leaf = (g > b * 1.12 && g > r * 0.92) || (r > 150 && g < r * 0.75 && b < g);
    leaves.set(c, leaf);
  }
  return leaf;
}
