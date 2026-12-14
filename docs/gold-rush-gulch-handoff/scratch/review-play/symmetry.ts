// Every solid thing against its twin under the half turn (x, y, z) -> (-x, y, -z).
import { worldOf } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/maps/index.ts';
import { buildNav, flood, nodeAt } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/nav.ts';
import { groundAt, lieAt, type Box } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/world.ts';
const w = worldOf(9), TOL = +(process.argv[2] ?? 0.03);
const f = (v: number) => (Math.round(v * 100) / 100).toString();
const solid = w.boxes.filter(b => !b.deco);
console.log(`boxes ${w.boxes.length}, solid ${solid.length} (see-through ${solid.filter(b => b.see).length}, off ${solid.filter(b => b.off).length})`);
const key = (b: Box) => `${Math.round(b.x0 * 2)}|${Math.round(b.z0 * 2)}`;
const twinOf = (b: Box) => ({ x0: -b.x1, x1: -b.x0, z0: -b.z1, z1: -b.z0, y0: b.y0, y1: b.y1 });
const err = (a: { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }, b: Box) => Math.max(Math.abs(a.x0 - b.x0), Math.abs(a.x1 - b.x1), Math.abs(a.y0 - b.y0), Math.abs(a.y1 - b.y1), Math.abs(a.z0 - b.z0), Math.abs(a.z1 - b.z1));
const used = new Set<Box>(), lone: { b: Box; near: number; flags: string }[] = [];
let worst = 0, flagDiff = 0;
for (const b of solid) {
  const t = twinOf(b);
  let best: Box | null = null, e = Infinity;
  for (const o of solid) { if (Math.abs(o.x0 - t.x0) > 1 || Math.abs(o.z0 - t.z0) > 1) continue; const d = err(t, o); if (d < e) { e = d; best = o; } }
  if (best && e <= TOL) { used.add(best); worst = Math.max(worst, e); if (!!best.see !== !!b.see || !!best.off !== !!b.off) { flagDiff++; lone.push({ b, near: e, flags: `flags differ: see ${!!b.see}/${!!best.see} off ${!!b.off}/${!!best.off}` }); } }
  else lone.push({ b, near: e, flags: '' });
}
console.log(`matched within ${TOL} m: ${solid.length - lone.length + flagDiff}; worst error among matched ${f(worst)} m; unmatched ${lone.length - flagDiff}; flag differences ${flagDiff}`);
const vol = (b: Box) => (b.x1 - b.x0) * (b.y1 - b.y0) * (b.z1 - b.z0);
lone.sort((a, b) => vol(b.b) - vol(a.b));
for (const { b, near, flags } of lone) console.log(`  x ${f(b.x0)}..${f(b.x1)}  y ${f(b.y0)}..${f(b.y1)}  z ${f(b.z0)}..${f(b.z1)}  size ${f(b.x1 - b.x0)} x ${f(b.y1 - b.y0)} x ${f(b.z1 - b.z0)}  ${b.see ? 'see ' : ''}${b.off ? 'off ' : ''}c ${b.c}  nearest twin off by ${Number.isFinite(near) ? f(near) : 'none within 1 m'} ${flags}`);

// The ground itself.
let gd = 0, gmax = 0, ld = 0; const gcells: string[] = [];
for (let z = -w.d / 2 + 0.5; z < w.d / 2; z++) for (let x = -w.w / 2 + 0.5; x < 0; x++) {
  const a = groundAt(w, x, z), b = groundAt(w, -x, -z), d = Math.abs(a - b);
  if (d > 0.02) { gd++; gmax = Math.max(gmax, d); if (gcells.length < 400) gcells.push(`(${x},${z}) ${f(a)} vs ${f(b)}`); }
  if (Math.abs(lieAt(w, x, z) - lieAt(w, -x, -z)) > 0.02) ld++;
}
console.log(`\nground columns that differ from their twin by more than 2 cm: ${gd} (largest ${f(gmax)} m); lie differs in ${ld}`);
console.log('  ' + gcells.join('; '));
// Water, ladders, lamps, places.
const pt = (l: { x: number; y: number; z: number }[], what: string, tol = 0.05) => { const miss = l.filter(p => !l.some(q => Math.hypot(q.x + p.x, q.z + p.z) < tol && Math.abs(q.y - p.y) < tol)); console.log(`${what}: ${l.length}, without a twin ${miss.length}${miss.length ? ': ' + miss.slice(0, 40).map(p => `(${f(p.x)}, ${f(p.y)}, ${f(p.z)})`).join(' ') : ''}`); };
pt(w.spawns.filter(s => s.side === 0).concat(w.spawns.filter(s => s.side === 1)), 'spawns');
pt(w.scattered, 'free-for-all spawns');
pt(w.stands, 'flag stands');
pt(w.lamps.filter(l => l.night), 'night lanterns', 0.3);
pt(w.lamps.filter(l => !l.night), 'other lamps', 0.3);
pt(w.ladders.map(l => ({ x: (l.x0 + l.x1) / 2, y: l.y1, z: (l.z0 + l.z1) / 2 })), 'ladders');
const wmiss = w.water.filter(q => !w.water.some(o => Math.abs(o.x0 + q.x1) < 0.05 && Math.abs(o.x1 + q.x0) < 0.05 && Math.abs(o.z0 + q.z1) < 0.05 && Math.abs(o.z1 + q.z0) < 0.05 && Math.abs(o.y - q.y) < 0.05));
console.log(`water strips: ${w.water.length}, without a twin ${wmiss.length}${wmiss.length ? ': ' + wmiss.map(q => `x ${f(q.x0)}..${f(q.x1)} z ${f(q.z0)}..${f(q.z1)} y ${f(q.y)}`).join('; ') : ''}`);

// Where feet can go.
const n = buildNav(w), reach = flood(n, w.spawns.map(s => nodeAt(n, s.x, s.y, s.z)));
const set = new Map<string, number>();
const k = (x: number, y: number, z: number) => `${Math.round(x * 2)}|${Math.round(y * 10)}|${Math.round(z * 2)}`;
for (let i = 0; i < n.x.length; i++) if (reach[i]) set.set(k(n.x[i], n.y[i], n.z[i]), i);
const odd: number[] = [];
for (let i = 0; i < n.x.length; i++) if (reach[i]) {
  const y = n.y[i]; let ok = false;
  for (const dy of [0, 0.1, -0.1]) { const j = set.get(k(-n.x[i], y + dy, -n.z[i])); if (j !== undefined && n.low[j] === n.low[i] && n.off[j] === n.off[i] && n.wet[j] === n.wet[i]) ok = true; }
  if (!ok) odd.push(i);
}
console.log(`\nstanding places reached: ${set.size}; without the same place (same height within 10 cm, crouch, off, wet) on the other bank: ${odd.length}`);
// Group them.
const cells = new Map<string, { n: number; y0: number; y1: number; why: Set<string> }>();
for (const i of odd) {
  const c = `${Math.floor(n.x[i] / 4) * 4},${Math.floor(n.z[i] / 4) * 4}`, q = cells.get(c) ?? { n: 0, y0: Infinity, y1: -Infinity, why: new Set<string>() };
  q.n++; q.y0 = Math.min(q.y0, n.y[i]); q.y1 = Math.max(q.y1, n.y[i]);
  let why = 'missing';
  for (let j = n.column[0]; j < 0; j++);
  // Is there a node in the twin column at all, at another height or with other flags?
  for (const dy of [0, 0.1, -0.1]) { const j = set.get(k(-n.x[i], n.y[i] + dy, -n.z[i])); if (j !== undefined) why = `${n.wet[j] !== n.wet[i] ? 'wet ' : ''}${n.low[j] !== n.low[i] ? 'crouch ' : ''}${n.off[j] !== n.off[i] ? 'off ' : ''}`.trim(); }
  q.why.add(why); cells.set(c, q);
}
for (const [c, q] of [...cells].sort((a, b) => b[1].n - a[1].n)) console.log(`  4 m square at ${c}: ${q.n} places, y ${f(q.y0)}..${f(q.y1)}: ${[...q.why].join(', ')}`);
