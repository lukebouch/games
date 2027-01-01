// node scripts/splashdown-island/clearings.ts
// Works out where supply drops can land, clear of every ride, and writes it into games/splashdown/places.ts as
// CLEARINGS. Run it after changing the island.
import { readFileSync, writeFileSync } from 'node:fs';
import { island } from '../../games/splashdown/island.ts';
import { level } from '../../games/splashdown/parklife/ground.ts';
import { allSeasons, bareGround } from './bare.ts';
import { HIGH, isClear, layout, type Crate } from '../../games/splashdown/drops/supply.ts';
import { PLACES } from '../../games/splashdown/places.ts';
import { buildNav, flood, nodeAt } from '../../engine/nav.ts';
import { cast, lieAt } from '../../engine/world.ts';
import { rideAt } from './reach.ts';

/** Metres between sites. Try every metre so narrow flat clearings aren’t missed. */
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
const bare = bareGround(w, allSeasons(w));
const good = (p: Crate['p']) =>
  isClear(w, p) &&
  // Room for the sides to fall open and the supplies to lie flat.
  level(w, { x: p[0], y: p[1], z: p[2] }, 2.2) &&
  bare({ x: p[0], y: p[1], z: p[2] }, 2.2) &&
  bare({ x: p[0], y: p[1], z: p[2] }, 0.8, HIGH) &&
  !rideAt(w, p[0], p[2]) &&
  [p, ...layout(p)].every(([x, y, z]) => {
    const q = nodeAt(nav, x, y, z, 0.75);
    return q >= 0 && !nav.wet[q] && there[q] && back[q] && level(w, { x, y, z }, 0.65);
  });
const kept: Crate['p'][] = [];
for (let x = 3 - w.w / 2; x <= w.w / 2 - 3; x++) {
  for (let z = 3 - w.d / 2; z <= w.d / 2 - 3; z++) {
    if (kept.some(q => (q[0] - x) ** 2 + (q[2] - z) ** 2 < APART ** 2)) continue;
    const top = cast(w, x, 250, z, 0, -1, 0, 300);
    // Rounded as it is written.
    if (top) {
      const p: Crate['p'] = [x, Math.round(top.y * 100) / 100, z];
      if (good(p)) kept.push(p);
    }
  }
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
console.log(kept.length, 'clearings');
