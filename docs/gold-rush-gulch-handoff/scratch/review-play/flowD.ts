// Times on foot by each lane, whether the tunnels are ever the quickest or the safest, ways into off-limits places, rooms with one door.
import { readFileSync } from 'node:fs';
import * as G from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/rules.ts';
import * as P from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/physics.ts';
import { buildLevel } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/level.ts';
import { worldOf } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/maps/index.ts';
import { buildNav, flood, nodeAt, Walker } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/nav.ts';
import { baseAt, lieAt } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/world.ts';
import { regionOf, sky } from './lib.ts';
const w = process.env.LEVEL ? buildLevel(JSON.parse(readFileSync(process.env.LEVEL, 'utf8'))) : worldOf(9), n = buildNav(w), N = n.x.length, reach = flood(n, w.spawns.map(s => nodeAt(n, s.x, s.y, s.z)));
const f = (v: number, d = 1) => Number.isFinite(v) ? v.toFixed(d) : 'no way';
const WALK = 0, HOP = 1, DROP = 2, LADDER = 3, LEAP = 4;
// Seconds for each link, as physics.ts moves a body.
const secs = new Float64Array(n.to.length), from = new Int32Array(n.to.length);
for (let i = 0; i < N; i++) for (let e = n.first[i]; e < n.first[i + 1]; e++) {
  const t = n.to[e], len = Math.hypot(n.x[t] - n.x[i], n.z[t] - n.z[i]), dy = n.y[t] - n.y[i];
  from[e] = i;
  const pace = (n.duck[e] ? G.CROUCH : G.RUN) * (n.wet[t] ? G.WADE : 1);
  secs[e] = n.kind[e] === WALK ? len / pace : n.kind[e] === HOP ? len / G.RUN + 0.45 : n.kind[e] === DROP ? len / G.RUN + Math.sqrt(2 * Math.max(0, -dy) / G.GRAVITY) : n.kind[e] === LADDER ? Math.abs(dy) / G.CLIMB + 0.5 : Infinity;
}
// Reverse links.
const rfirst = new Int32Array(N + 1); for (let e = 0; e < n.to.length; e++) rfirst[n.to[e] + 1]++;
for (let i = 1; i <= N; i++) rfirst[i] += rfirst[i - 1];
const rat = rfirst.slice(), redge = new Int32Array(n.to.length); for (let e = 0; e < n.to.length; e++) redge[rat[n.to[e]]++] = e;
// What each node is.
const region: string[] = new Array(N), roofed = new Uint8Array(N), deep = new Uint8Array(N), inBase = new Int8Array(N).fill(-1);
for (let i = 0; i < N; i++) if (reach[i]) { region[i] = regionOf(w, n.x[i], n.y[i], n.z[i]); deep[i] = n.y[i] < -1.3 ? 1 : 0; roofed[i] = deep[i] && !region[i].startsWith('gulch') ? 1 : 0; const b = baseAt(w, n.x[i], n.y[i], n.z[i]); if (b) inBase[i] = b.side; }
const tunnel = (i: number) => !!roofed[i];
// Exposure: the share of the map that sees a place, from open.ts on a 2 m grid, by the nearest sample at about its height.
const O = JSON.parse(readFileSync('/tmp/gold-rush-gulch/review-play/data/open-9.json', 'utf8')) as { x: number[]; y: number[]; z: number[]; sees: number[] };
const okey = (x: number, z: number) => `${Math.round(x / 2)}|${Math.round(z / 2)}`, obins = new Map<string, number[]>();
O.x.forEach((x, i) => { const k = okey(x, O.z[i]); (obins.get(k) ?? obins.set(k, []).get(k)!).push(i); });
const expo = new Float32Array(N);
for (let i = 0; i < N; i++) if (reach[i]) { let best = -1, d = 9; for (const j of obins.get(okey(n.x[i], n.z[i])) ?? []) { const e = Math.abs(O.y[j] - n.y[i]); if (e < d) { d = e; best = j; } } expo[i] = best >= 0 && d < 1.6 ? O.sees[best] : tunnel(i) ? 0.002 : 0.1; }

type Opt = { block?: (i: number) => boolean; back?: boolean; side?: number; cost?: 'time' | 'seen' };
function dijkstra(src: number[], { block, back = false, side = -1, cost = 'time' }: Opt = {}) {
  const d = new Float64Array(N).fill(Infinity), came = new Int32Array(N).fill(-1), heap: number[] = [], hd: number[] = [];
  const push = (i: number, v: number) => { heap.push(i); hd.push(v); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (hd[p] <= hd[k]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; [hd[p], hd[k]] = [hd[k], hd[p]]; k = p; } };
  const pop = () => { const top = heap[0], tv = hd[0], l = heap.pop()!, lv = hd.pop()!; if (heap.length) { heap[0] = l; hd[0] = lv; for (let k = 0; ;) { let m = k; for (const c of [2 * k + 1, 2 * k + 2]) if (c < heap.length && hd[c] < hd[m]) m = c; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; [hd[m], hd[k]] = [hd[k], hd[m]]; k = m; } } return [top, tv]; };
  for (const s of src) if (s >= 0) { d[s] = 0; push(s, 0); }
  const shut = (i: number) => inBase[i] >= 0 && side >= 0 && inBase[i] !== side;
  while (heap.length) {
    const [i, v] = pop();
    if (v > d[i]) continue;
    const a = back ? rfirst[i] : n.first[i], b = back ? rfirst[i + 1] : n.first[i + 1];
    for (let q = a; q < b; q++) {
      const e = back ? redge[q] : q, t = back ? from[e] : n.to[e];
      if (n.kind[e] === LEAP || shut(t) || block?.(t)) continue;
      const c = v + (cost === 'time' ? secs[e] : secs[e] * (0.02 + (expo[t] + expo[back ? n.to[e] : from[e]]) / 2));
      if (c < d[t]) { d[t] = c; came[t] = e; push(t, c); }
    }
  }
  return { d, came };
}
const pathOf = (r: { came: Int32Array }, to: number) => { const out: number[] = []; for (let i = to; r.came[i] >= 0; i = from[r.came[i]]) out.push(i); return out.reverse(); };
const measure = (p: number[], start: number) => { let t = 0, m = 0, seen = 0, prev = start; const by: Record<string, number> = {}; for (const i of p) { let e = -1; for (let q = n.first[prev]; q < n.first[prev + 1]; q++) if (n.to[q] === i) { e = q; break; } const s = e >= 0 ? secs[e] : 0; t += s; m += Math.hypot(n.x[i] - n.x[prev], n.y[i] - n.y[prev], n.z[i] - n.z[prev]); seen += s * expo[i]; const k = region[i].replace(/ [WE]$/, ''); by[k] = (by[k] ?? 0) + s; prev = i; } return { t, m, seen, by }; };
const at = (x: number, y: number, z: number) => nodeAt(n, x, y, z);
const spawnsOf = (side: number) => w.spawns.filter(s => s.side === side).map(s => at(s.x, s.y, s.z));
const hill = at(w.zone.x, w.zone.y, w.zone.z), stand = [0, 1].map(s => { const q = w.stands.find(t => t.side === s)!; return at(q.x, q.y, q.z); });
console.log(`nodes ${N}, reached ${reach.reduce((a, b) => a + b, 0)}; hill node (${n.x[hill]}, ${n.y[hill]}, ${n.z[hill]})`);

// 1. The real walker against the time model, spawn to hill.
{
  const s = w.spawns[0], b = P.newBody(s.x, s.y, s.z, 0), walker = new Walker(n);
  walker.goTo(b, hill); let ticks = 0; for (; ticks < 60 * 200 && !walker.arrived; ticks++) P.step(w, b, walker.control(b));
  const r = dijkstra([at(s.x, s.y, s.z)], { side: 0 });
  console.log(`\ncalibration: the game's walker goes from red's first spawn to the hill in ${f(ticks / 60)} s; this model says ${f(r.d[hill])} s`);
}

// 2. Crossings. Which lanes cross the gulch, and is there any other way?
const cross: Record<string, (i: number) => boolean> = {
  'Main Street and the trestle': i => region[i] === 'trestle',
  'north rope bridge': i => region[i] === 'rope bridge N',
  'south rope bridge': i => region[i] === 'rope bridge S',
  'gulch floor (stairs down and up)': i => !!deep[i] && region[i] === 'gulch floor',
  'north mesa walk, over the falls': i => region[i] === 'falls rock (N)' || region[i] === 'mesa walk NW',
  'south mesa walk, over the mill': i => region[i] === 'mill rock (S)' || region[i] === 'mesa walk SE',
};
const anyCross = (i: number) => Object.values(cross).some(c => c(i)) || region[i] === 'gulch rim/other over pit' || !!deep[i];
{
  const r = dijkstra(spawnsOf(0), { side: 0, block: anyCross });
  console.log(`\nwith every named crossing shut, red reaches blue's stand: ${f(r.d[stand[1]])} s${Number.isFinite(r.d[stand[1]]) ? ' (THERE IS ANOTHER WAY ACROSS)' : ' (so those are all the ways across)'}`);
  if (Number.isFinite(r.d[stand[1]])) { const p = pathOf(r, stand[1]); const xs = p.filter(i => Math.abs(n.x[i]) < 30); console.log('   it crosses near', xs.filter((_, k) => k % 12 === 0).map(i => `(${n.x[i]}, ${n.y[i]}, ${n.z[i]})`).join(' ')); }
}
const ledge = (i: number) => Math.abs(n.y[i]) < 0.6 && Math.abs(n.z[i]) > 57.4 && Math.abs(n.z[i]) < 59.6 && Math.abs(n.x[i]) < 27.5 && n.x[i] * n.z[i] < 0;
const lanes: [string, (i: number) => boolean][] = [
  ['Main Street and the trestle deck', i => region[i] === 'trestle'],
  ['the north rope bridge', i => region[i] === 'rope bridge N'],
  ['the south rope bridge', i => region[i] === 'rope bridge S'],
  ['the gulch floor', i => !!deep[i] && region[i] === 'gulch floor'],
  ['the north mesa walk or falls rock (5 m up)', i => (region[i] === 'falls rock (N)' || region[i] === 'mesa walk NW') && n.y[i] > 4.5],
  ['the south mesa walk or mill rock (5 m up)', i => (region[i] === 'mill rock (S)' || region[i] === 'mesa walk SE') && n.y[i] > 4.5],
  ['the ledge under the falls (ground, z -58.5)', i => ledge(i) && n.z[i] < 0],
  ['the ledge under the mill (ground, z 58.5)', i => ledge(i) && n.z[i] > 0],
  ['west bank tunnels (the dig, the Old Lode)', i => tunnel(i) && n.x[i] < -20],
  ['east bank tunnels (store drift, Motherlode)', i => tunnel(i) && n.x[i] > 20],
  ['the WEST cross drift under Main Street (variant)', i => n.y[i] < -1.3 && Math.abs(n.z[i]) < 1.2 && n.x[i] < -13 && n.x[i] > -33],
  ['the EAST cross drift under Main Street (variant)', i => n.y[i] < -1.3 && Math.abs(n.z[i]) < 1.2 && n.x[i] > 13 && n.x[i] < 33],
  ['a roof or balcony of the street', i => region[i].startsWith('street roofs') && n.y[i] > 2.8],
];
function routes(title: string, side: number, src: number[], dst: number) {
  console.log(`\n${title}`);
  const free = dijkstra(src, { side }), back = dijkstra([dst], { side, back: true }), base = free.d[dst];
  const join = (mid: number) => { const fwd: number[] = []; for (let i = mid; back.came[i] >= 0; i = n.to[back.came[i]]) fwd.push(n.to[back.came[i]]); const head = pathOf(free, mid); return { p: [...head, ...fwd], s0: head.length ? from[free.came[head[0]]] : mid }; };
  const row = (name: string, p: number[], s0: number, extra = '') => {
    const m = measure(p, s0), top = Object.entries(m.by).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${k} ${f(v, 0)}`).join(', ');
    console.log(`  ${name.padEnd(48)} ${f(m.t).padStart(5)} s ${f(m.m, 0).padStart(4)} m  +${f(m.t - base).padStart(5)} s  seen by ${f(m.seen / m.t * 100).padStart(4)}% of the map on average, ${f(m.seen, 2).padStart(5)} seen-seconds${extra}  [${top}]`);
  };
  { const { p, s0 } = join(dst); row('quickest of all', p, s0); }
  for (const [name, ok] of lanes) {
    let best = -1, bv = Infinity; for (let i = 0; i < N; i++) if (reach[i] && ok(i) && free.d[i] + back.d[i] < bv) { bv = free.d[i] + back.d[i]; best = i; }
    if (best < 0) { console.log(`  by ${name}: no way`); continue; }
    const { p, s0 } = join(best);
    row(`by ${name}`, p, s0, name.includes('tunnels') ? `, ${f(p.filter(tunnel).length * 0.5, 0)} m in tunnel` : '');
  }
  const safe = dijkstra(src, { side, cost: 'seen' }), ps = pathOf(safe, dst);
  row('the least seen way', ps, from[safe.came[ps[0]]], `, ${f(ps.filter(tunnel).length * 0.5, 0)} m in tunnel, ${f(ps.filter(i => !!deep[i] && !tunnel(i)).length * 0.5, 0)} m on the gulch floor`);
}
routes("RED: spawn to the hill", 0, spawnsOf(0), hill);
routes("BLUE: spawn to the hill", 1, spawnsOf(1), hill);
routes("RED: spawn to blue's flag", 0, spawnsOf(0), stand[1]);
routes("BLUE: spawn to red's flag", 1, spawnsOf(1), stand[0]);
routes("RED: blue's flag home to red's stand", 0, [stand[1]], stand[0]);
routes("BLUE: red's flag home to blue's stand", 1, [stand[0]], stand[1]);
routes("RED: spawn to its own flag stand", 0, spawnsOf(0), stand[0]);
if (process.env.LEVEL) process.exit(0);

// 3. Are the tunnels ever the quickest way between two places above ground? From places on a 6 m grid to everywhere.
{
  const whole = (v: number, k: number) => Math.abs(v / k - Math.round(v / k)) < 1e-6;
  const srcs: number[] = []; for (let i = 0; i < N; i++) if (reach[i] && !n.off[i] && !n.low[i] && inBase[i] < 0 && !tunnel(i) && whole(n.x[i], 6) && whole(n.z[i], 6)) srcs.push(i);
  let pairs = 0, quicker = 0, by2 = 0, by5 = 0, best = 0, bestAt = [0, 0], sum = 0; const gain: { s: number; t: number; g: number }[] = [];
  const pitQ = { pairs: 0, quicker: 0, by5: 0 };
  for (const s of srcs) {
    const a = dijkstra([s]), b = dijkstra([s], { block: tunnel }), c = dijkstra([s], { block: i => !!deep[i] });
    let top = 0, topT = -1;
    for (const t of srcs) {
      if (t === s || !Number.isFinite(b.d[t])) continue;
      pairs++; const g = b.d[t] - a.d[t];
      if (g > 0.25) { quicker++; sum += g; } if (g > 2) by2++; if (g > 5) by5++;
      if (g > top) { top = g; topT = t; }
      if (g > best) { best = g; bestAt = [s, t]; }
      if (Number.isFinite(c.d[t])) { pitQ.pairs++; const h = c.d[t] - a.d[t]; if (h > 0.25) pitQ.quicker++; if (h > 5) pitQ.by5++; }
    }
    if (topT >= 0 && top > 4) gain.push({ s, t: topT, g: top });
  }
  const p = (i: number) => `(${n.x[i]}, ${n.y[i]}, ${n.z[i]}) ${region[i]}`;
  console.log(`\nAre the tunnels ever the quickest way? ${srcs.length} places above ground or on the gulch floor on a 6 m grid, ${pairs} pairs:`);
  console.log(`  the quickest way goes through a tunnel for ${f(quicker / pairs * 100, 2)}% of pairs (mean saving ${f(sum / Math.max(1, quicker))} s); it saves over 2 s for ${f(by2 / pairs * 100, 2)}%, over 5 s for ${f(by5 / pairs * 100, 2)}%; the most it saves is ${f(best)} s, from ${p(bestAt[0])} to ${p(bestAt[1])}`);
  gain.sort((x, y) => y.g - x.g);
  const shown: typeof gain = []; for (const g of gain) { if (shown.length >= 8) break; if (shown.some(o => Math.hypot(n.x[o.s] - n.x[g.s], n.z[o.s] - n.z[g.s]) < 13)) continue; shown.push(g); console.log(`    saves ${f(g.g)} s from ${p(g.s)} to ${p(g.t)}`); }
  console.log(`  for comparison, anything below ground level at all (gulch floor and tunnels) is on the quickest way for ${f(pitQ.quicker / pitQ.pairs * 100, 1)}% of pairs, and saves over 5 s for ${f(pitQ.by5 / pitQ.pairs * 100, 1)}%`);
}

// 4. Places not meant to be stood on that can be got to: how.
{
  const MOVES = ['walk', 'jump', 'drop', 'ladder', 'leap'];
  const seen = new Uint8Array(N), groups: { n: number; x0: number; x1: number; z0: number; z1: number; y0: number; y1: number; ins: Map<string, number>; out: boolean }[] = [];
  for (let s = 0; s < N; s++) {
    if (!reach[s] || !n.off[s] || seen[s]) continue;
    const q = [s], g = { n: 0, x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, y0: 1e9, y1: -1e9, ins: new Map<string, number>(), out: false }; seen[s] = 1;
    const mem = new Set<number>();
    while (q.length) { const i = q.pop()!; mem.add(i); g.n++; g.x0 = Math.min(g.x0, n.x[i]); g.x1 = Math.max(g.x1, n.x[i]); g.z0 = Math.min(g.z0, n.z[i]); g.z1 = Math.max(g.z1, n.z[i]); g.y0 = Math.min(g.y0, n.y[i]); g.y1 = Math.max(g.y1, n.y[i]);
      for (let e = n.first[i]; e < n.first[i + 1]; e++) { const t = n.to[e]; if (n.off[t] && reach[t] && !seen[t] && n.kind[e] !== LEAP) { seen[t] = 1; q.push(t); } } }
    for (const i of mem) for (let q2 = rfirst[i]; q2 < rfirst[i + 1]; q2++) { const e = redge[q2], a = from[e]; if (reach[a] && !mem.has(a) && !n.off[a] && n.kind[e] !== LEAP) { const k = `${MOVES[n.kind[e]]} from (${Math.round(n.x[a])}, ${n.y[a].toFixed(1)}, ${Math.round(n.z[a])})`; g.ins.set(k, (g.ins.get(k) ?? 0) + 1); } }
    groups.push(g);
  }
  groups.sort((a, b) => b.n - a.n);
  console.log(`\nPlaces marked as not for standing that feet can get to: ${groups.length} patches, ${groups.reduce((s, g) => s + g.n, 0)} nodes. The larger ones on the west bank and the middle, and how they are got onto (walk, jump or ladder; drops left out unless that is the only way):`);
  for (const g of groups) {
    if (g.n < 20 || g.x0 > 3) continue;
    const up = [...g.ins].filter(([k]) => !k.startsWith('drop')), dn = [...g.ins].filter(([k]) => k.startsWith('drop'));
    const kinds = new Map<string, string[]>(); for (const [k] of up.length ? up : dn) { const m = /^(\w+) from (.*)$/.exec(k)!; (kinds.get(m[1]) ?? kinds.set(m[1], []).get(m[1])!).push(m[2]); }
    console.log(`  ${String(g.n).padStart(4)} nodes x ${g.x0}..${g.x1} z ${g.z0}..${g.z1} y ${f(g.y0)}..${f(g.y1)}: ${[...kinds].map(([k, l]) => `${k} from ${l.slice(0, 3).join(' ')}${l.length > 3 ? ` and ${l.length - 3} more` : ''}`).join('; ') || 'only from other such places'}`);
  }
}

// 5. Rooms and other places with one way in: roofed places at about ground level, and each tunnel end.
{
  const indoor = new Uint8Array(N); for (let i = 0; i < N; i++) if (reach[i] && !n.off[i] && inBase[i] < 0 && Math.abs(n.y[i] - lieAt(w, n.x[i], n.z[i])) < 1.3 && !sky(w, n.x[i], n.y[i], n.z[i])) indoor[i] = 1;
  const seen = new Uint8Array(N); let rooms = 0; const one: string[] = [], all: string[] = [];
  for (let s = 0; s < N; s++) {
    if (!indoor[s] || seen[s]) continue;
    const q = [s], mem: number[] = []; seen[s] = 1;
    while (q.length) { const i = q.pop()!; mem.push(i); for (let e = n.first[i]; e < n.first[i + 1]; e++) { const t = n.to[e]; if (indoor[t] && !seen[t] && n.kind[e] === WALK) { seen[t] = 1; q.push(t); } } }
    if (mem.length < 40) continue;
    rooms++;
    const doors: { x: number; z: number; kind: number }[] = [];
    for (const i of mem) for (let e = n.first[i]; e < n.first[i + 1]; e++) { const t = n.to[e]; if (!indoor[t] && reach[t] && n.kind[e] !== LEAP && !doors.some(d => Math.hypot(d.x - n.x[t], d.z - n.z[t]) < 2.5)) doors.push({ x: n.x[t], z: n.z[t], kind: n.kind[e] }); }
    const cx = mem.reduce((a, i) => a + n.x[i], 0) / mem.length, cz = mem.reduce((a, i) => a + n.z[i], 0) / mem.length;
    const line = `${(mem.length / 4).toFixed(0)} m2 about (${cx.toFixed(0)}, ${cz.toFixed(0)}): ${doors.length} ways out at ${doors.map(d => `(${d.x.toFixed(0)}, ${d.z.toFixed(0)})`).join(' ')}`;
    all.push(line); if (doors.length <= 1) one.push(line);
  }
  console.log(`\nRoofed places at ground level of 10 m2 or more: ${rooms}. With one way out or none: ${one.length}`);
  for (const l of all.sort()) console.log('  ' + l);
}
