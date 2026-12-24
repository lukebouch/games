// What the pictures on screen are cut out of: a painted colour leans toward the ink it is printed in on the island, though not so far that one thing's colour can't be told from another's.
import type { Paper } from '../../kit/three/sketch.ts';
import { paper } from '../../kit/three/sketch.ts';
import { inkOf, OWN, parsed } from './poster/families.ts';
import { SHEETS } from './poster/sheets.ts';

const mix = (a: string, b: string, t: number) => { const p = parsed(a), q = parsed(b); return `rgb(${p.map((v, i) => Math.round((v + (q[i] - v) * t) * 255)).join()})`; };
const known = new Map<string, readonly [string, string, string]>();
/** The same on every day, as they are learnt by. */
export const PAPER: Paper = {
  edge: '#fff3d8',
  tones(c) {
    let t = known.get(c);
    if (!t) { const own = OWN[c], [lit, shade] = own ?? SHEETS[3].from[inkOf(c)]; known.set(c, t = own ? [lit, shade, mix(lit, '#ffffff', 0.4)] : [mix(c, lit, 0.45), mix(shade, c, 0.18), mix(c, '#fffaf0', 0.55)]); }
    return t;
  },
};
/** Has whatever is drawn meanwhile cut out of paper. */
export function inPaper<T>(draw: () => T): T { const was = paper.now; paper.now = PAPER; try { return draw(); } finally { paper.now = was; } }
