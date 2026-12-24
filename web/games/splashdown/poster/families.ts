// Every colour in the game is printed in one of these families of ink. What a family looks like is for the day to say (sheets.ts).
export const FAMILIES = ['grass', 'leaf', 'dark', 'gold', 'wood', 'bark', 'rock', 'sand', 'grey', 'slate', 'cream', 'red', 'yellow', 'orange', 'blue', 'teal', 'pink', 'plum', 'ink'] as const;
export type Family = typeof FAMILIES[number];
/** As it is where light falls on it, and in the shade. Colours are as seen, `#rrggbb`. */
export type Pair = readonly [lit: string, shade: string];
/** Colours that keep their own inks on every day, by the colour a model is painted in. For skin and the like, which no family is right for. A day tints them a little (press.ts). */
export const OWN: Readonly<Record<string, Pair>> = {
  // Skin, and hair.
  '#eab98d': ['#e9b07f', '#b06a55'], '#f3cda6': ['#f6cb9f', '#c98468'], '#d79c6c': ['#d2925f', '#94564a'], '#b57a4c': ['#b87a4b', '#7a4540'], '#8d5a38': ['#93593b', '#5b3238'], '#6b432b': ['#744632', '#432734'],
  '#5a3b28': ['#5f3b30', '#35233a'], '#2b2430': ['#38303f', '#1f1a30'], '#b5803f': ['#bd8340', '#7d4b3c'], '#e2b659': ['#ebbc5a', '#b17a42'], '#b4502a': ['#c05a30', '#7a2f36'], '#9a94a0': ['#b0a9b0', '#6d6a86'],
  // Red's and blue's, stronger than anything else on the island.
  '#f0503c': ['#f2432b', '#b5263f'], '#2f7de0': ['#2a62e6', '#1f42b4'],
  // Every colour somebody may play in (COLORS), each apart from all the others in the light and in the shade.
  '#e2402b': ['#ee3f2a', '#ae243c'], '#3fa7e0': ['#4bb2ee', '#2b6db8'], '#f2c230': ['#fccb34', '#c98527'], '#b06be0': ['#b66cec', '#6c3ba4'], '#ff8ab5': ['#ff8fba', '#c8537f'], '#8ed04b': ['#93d84c', '#4e933c'], '#f5f1e6': ['#fbf6e8', '#aab4cc'], '#f08a24': ['#fa8c22', '#b94f28'],
  '#2fb8a8': ['#2cc0ae', '#177578'], '#3b5bd6': ['#3f5ee2', '#273492'], '#9a6a3c': ['#a26c3a', '#643c34'], '#c6e04a': ['#d2ec48', '#8aa034'], '#d94fb0': ['#e04cb4', '#8d2b80'], '#a33a4e': ['#a93250', '#641d42'], '#8fe3c0': ['#98efca', '#55a896'], '#d9a521': ['#d8a01c', '#94601e'],
  '#c3a8f0': ['#cab0fa', '#8a70c0'], '#ff7a5c': ['#ff7f62', '#c24650'], '#2f8a4a': ['#2f904c', '#175047'], '#6f7f99': ['#7687a4', '#46527c'], '#ffc49a': ['#ffc89e', '#cf8a76'], '#5fd6f0': ['#66e0fa', '#3294c0'], '#7a4a9e': ['#7c48a4', '#472a70'], '#8a8a3a': ['#8f8f38', '#545a34'],
  // Water in whatever holds it, where the light catches that, and the empty part.
  '#38b6f2': ['#3fb9cc', '#237f9c'], '#9fe6ff': ['#a4e6e6', '#5fafc0'], '#e4f7fb': ['#d6f2ec', '#8fc2ca'],
};

export const parsed = (c: string) => { const n = parseInt(c.length === 4 ? [...c.slice(1)].map(x => x + x).join('') : c.slice(1, 7), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255] as [number, number, number]; };
export function familyOf(r: number, g: number, b: number): Family {
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, s = hi ? d / hi : 0, h = d ? 60 * (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) : 0, l = 0.35 * r + 0.5 * g + 0.15 * b;
  if (l < 0.23) return h > 250 && h < 330 && s > 0.3 ? 'plum' : 'ink';
  if (s < 0.17) return l > 0.86 ? 'cream' : l > 0.6 ? 'grey' : 'slate';
  if (l > 0.88 && s < 0.3) return 'cream';
  if (h < 12 || h > 345) return s > 0.6 ? 'red' : l > 0.6 ? 'pink' : 'rock';
  if (h < 27) return l < 0.4 ? 'bark' : s > 0.72 && l > 0.6 ? 'orange' : 'rock';
  if (h < 42) return l < 0.36 ? 'bark' : l < 0.6 ? 'wood' : s > 0.7 ? 'yellow' : l > 0.7 ? 'sand' : 'wood';
  if (h < 56) return s > 0.62 ? 'yellow' : l > 0.62 ? 'sand' : 'grey';
  if (h < 160) return s < 0.25 ? 'slate' : l > 0.6 ? 'grass' : l > 0.42 ? 'leaf' : 'dark';
  if (h < 190) return 'teal';
  if (h < 250) return s < 0.28 ? l > 0.6 ? 'grey' : 'slate' : l > 0.75 ? 'cream' : 'blue';
  return h < 300 ? 'plum' : 'pink';
}
const known = new Map<string, Family>();
/** The family a painted colour is printed in. */
export function inkOf(c: string): Family { let f = known.get(c); if (!f) known.set(c, f = familyOf(...parsed(c))); return f; }
/** Its number, as shaders know it (press.ts `family`). */
export const familyNumber = (c: string) => { const own = Object.keys(OWN).indexOf(c); return own < 0 ? FAMILIES.indexOf(inkOf(c)) : FAMILIES.length + own; };
