// node scripts/splashdown-island/clearings.ts
// Works out where supply drops can land, clear of every ride, and writes it into games/splashdown/places.ts as
// CLEARINGS. Run it after changing the island.
import { readFileSync, writeFileSync } from 'node:fs';
import { island } from '../../games/splashdown/island.ts';
import { isClear, layout, type Crate } from '../../games/splashdown/drops/supply.ts';
import { PLACES } from '../../games/splashdown/places.ts';
import { buildNav, flood, nodeAt } from '../../engine/nav.ts';
import { cast, lieAt, waterAt } from '../../engine/world.ts';
import { rideAt } from './reach.ts';

/** Metres between places tried, and between those kept. */
const STEP = 4;
const APART = 24;
const w = island();
const nav = buildNav(w);
function middle({ x, z }: { x: number; z: number }) {
  for (let r = 0; r < 40; r += 0.5) {
    for (let a = 0; a < 6.28; a += 0.4) {
      const X = x + r * Math.cos(a);
      const Z = z + r * Math.sin(a);
      const q = nodeAt(nav, X, lieAt(w, X, Z), Z, 0.75);
      if (q >= 0 && !nav.off[q] && !nav.wet[q]) return q;
    }
  }
  throw new Error('Nowhere to start from');
}
const from = [middle(PLACES.find(p => p.name === 'Harvest Farm')!)];
const there = flood(nav, from);
const back = flood(nav, from, { back: true });
const good = (p: Crate['p']) =>
  isClear(w, p) &&
  !rideAt(w, p[0], p[2]) &&
  [p, ...layout(p)].every(([x, y, z]) => {
    const q = nodeAt(nav, x, y, z, 0.75);
    return q >= 0 && !nav.wet[q] && there[q] && back[q] && !waterAt(w, x, y + 0.05, z);
  });
const all: Crate['p'][] = [];
const kept: Crate['p'][] = [];
for (let x = STEP - w.w / 2; x < w.w / 2; x += STEP) {
  for (let z = STEP - w.d / 2; z < w.d / 2; z += STEP) {
    const top = cast(w, x, 250, z, 0, -1, 0, 300);
    // Rounded as it is written.
    if (top) {
      const p: Crate['p'] = [x, Math.round(top.y * 100) / 100, z];
      if (good(p)) all.push(p);
    }
  }
}
for (const p of all) {
  if (kept.every(q => Math.hypot(p[0] - q[0], p[2] - q[2]) >= APART)) kept.push(p);
}
const file = new URL('../../games/splashdown/places.ts', import.meta.url);
const text = readFileSync(file, 'utf8');
const start = text.indexOf('[\n', text.indexOf('export const CLEARINGS'));
const end = text.indexOf('];', start);
let rows = '[\n';
for (let i = 0; i < kept.length; i += 8)
  rows += `  ${kept
    .slice(i, i + 8)
    .map(p => `[${p.join(', ')}]`)
    .join(', ')},\n`;
writeFileSync(file, text.slice(0, start) + rows + text.slice(end));
console.log(`${kept.length} of ${all.length}`);
