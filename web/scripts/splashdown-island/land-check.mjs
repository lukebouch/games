// node --expose-gc scripts/splashdown-island/land-check.mjs
// How the draft land.mjs wrote plays: what it weighs, whether anyone can be stuck, and whether every place can be walked to and from.
import { readFileSync } from 'node:fs';
import { faults } from '../../games/paintball/faults.ts';
import { buildLevel } from '../../games/paintball/level.ts';
import { buildNav, flood, nodeAt } from '../../games/paintball/nav.ts';
import { groundAt } from '../../games/paintball/world.ts';

const dir = new URL('../../node_modules/.cache/splashdown/draft/', import.meta.url), read = f => JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
const level = read('island.json'), { places, stops } = read('places.json'), t0 = performance.now(), w = buildLevel(level), t1 = performance.now(), used = () => { globalThis.gc?.(); const m = process.memoryUsage(); return m.heapUsed + m.arrayBuffers; };
console.log('faults', faults(level));
const before = used(), t2 = performance.now(), n = buildNav(w, 0.5), t3 = performance.now(), len = n.x.length;
console.log({ build: Math.round(t1 - t0), nav: Math.round(t3 - t2), navMB: Math.round((used() - before) / 1e6), nodes: len, edges: n.to.length, boxes: w.boxes.length, solid: w.boxes.filter(b => !b.deco).length, water: w.water.length });
const at = p => nodeAt(n, p.x + 0.3, groundAt(w, p.x + 0.3, p.z + 0.3), p.z + 0.3), start = at(places.find(p => p.name === 'Boardwalk Park')), to = flood(n, [start]), from = flood(n, [start], { back: true });
for (const p of [...places, ...stops, ...w.scattered.map((s, i) => ({ ...s, name: `spawn ${i}` }))]) { const i = at(p); if (i < 0 || !to[i] || !from[i]) console.log('CUT OFF', p.name, p.x, p.z, i < 0 ? 'nowhere to stand' : !to[i] ? 'no way in' : 'no way out'); }
// Stuck: somewhere on the ground with no way back. Unreached but escapable is only a crag's top, to be landed on.
const stuck = new Map(), tops = new Map(); let bad = 0, high = 0;
for (let i = 0; i < len; i++) { if (n.off[i]) continue; const key = `${Math.round(n.x[i] / 12) * 12},${Math.round(n.z[i] / 12) * 12}`; if (!from[i]) { bad++; stuck.set(key, (stuck.get(key) ?? 0) + 1); } else if (!to[i]) { high++; tops.set(key, (tops.get(key) ?? 0) + 1); } }
const most = m => [...m].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${k} (${v})`).join('  ');
console.log('stuck', bad, `${(bad / len * 100).toFixed(3)}%`, most(stuck)); console.log('only from the air', high, `${(high / len * 100).toFixed(2)}%`, most(tops));

// Inside each building, the floors nobody can walk to, or can't leave.
const { sites = [] } = read('places.json');
for (const s of sites) {
  const floors = new Map(), g = groundAt(w, s.x + 0.3, s.z + 0.3); for (let i = 0; i < len; i++) { if (n.off[i] || n.x[i] < s.foot[0] || n.x[i] > s.foot[2] || n.z[i] < s.foot[1] || n.z[i] > s.foot[3]) continue; const y = Math.round((n.y[i] - g) * 2) / 2, f = floors.get(y) ?? [0, 0, 0]; f[0]++; if (!to[i]) f[1]++; if (!from[i]) f[2]++; floors.set(y, f); }
  const bad = [...floors].filter(([, f]) => f[1] > 3 || f[2]).map(([y, f]) => `${y} m up: ${f[1]} of ${f[0]} out of reach, ${f[2]} shut in`); if (bad.length) console.log(s.name, s.x, s.z, bad.join('; '));
}
