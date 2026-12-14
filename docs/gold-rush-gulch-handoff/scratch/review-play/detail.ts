// The finer questions, from the harness's files for Gold Rush Gulch.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { worldOf } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/maps/index.ts';
import { buildNav, flood, nodeAt } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/nav.ts';
import { baseAt } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/world.ts';
import { LAYERS, layerOf, regionOf } from './lib.ts';
const D = '/tmp/gold-rush-gulch/review-play/data/', w = worldOf(9);
const f = (v: number, d = 1) => Number.isFinite(v) ? v.toFixed(d) : '-', pct = (a: number, b: number) => b ? `${(a / b * 100).toFixed(0)}%` : '-';
const files = (re: RegExp) => readdirSync(D).filter(n => re.test(n)).map(n => JSON.parse(readFileSync(D + n, 'utf8')));
const base = files(/^g9-normal-[ab]\.json$/), all = files(/^g9-(normal-[ab]|lots|night|more-\d+)\.json$/);
const reg = (x: number, y: number, z: number) => regionOf(w, x, y, z);
const tally = (l: string[]) => { const m = new Map<string, number>(); for (const k of l) m.set(k, (m.get(k) ?? 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
const show = (l: string[], top = 10) => tally(l).slice(0, top).map(([k, v]) => `${k} ${pct(v, l.length)}`).join(', ');
const cluster = (pts: number[][], r = 6) => { const c: { x: number; y: number; z: number; n: number }[] = []; for (const p of pts) { const g = c.find(q => Math.hypot(q.x / q.n - p[0], q.z / q.n - p[2]) < r && Math.abs(q.y / q.n - p[1]) < 2.5); if (g) { g.x += p[0]; g.y += p[1]; g.z += p[2]; g.n++; } else c.push({ x: p[0], y: p[1], z: p[2], n: 1 }); } return c.sort((a, b) => b.n - a.n).map(g => ({ x: g.x / g.n, y: g.y / g.n, z: g.z / g.n, n: g.n })); };
const cl = (pts: number[][], top = 8, r = 6) => cluster(pts, r).slice(0, top).map(g => `(${f(g.x, 0)}, ${f(g.y, 0)}, ${f(g.z, 0)}) x${g.n}`).join(' ');

// --- Capture the Flag: what becomes of a flag taken.
console.log('CAPTURE THE FLAG, 8 players, n=80');
{
  const C = base.flatMap(d => (d.modes[4].matches as any[]).flatMap(g => g.carries as any[]));
  const kinds = ['trestle', 'rope bridge N', 'rope bridge S', 'gulch floor', 'falls rock (N)', 'mill rock (S)', 'mesa walk NW', 'mesa walk SE'];
  const crossOf = (c: any) => { for (const p of c.path as number[][]) { if (!p[3]) continue; const k = reg(p[0], p[1], p[2]); if (kinds.includes(k)) return k; if (Math.abs(p[1]) < 0.6 && Math.abs(Math.abs(p[2]) - 58.5) < 1.2 && Math.abs(p[0]) < 27) return 'ledge under the rock'; } return 'never reached the gulch'; };
  const home = (c: any) => w.stands.find(s => s.side !== c.of)!, from = (c: any) => w.stands.find(s => s.side === c.of)!;
  const progress = (c: any) => { const h = home(c), s = from(c), full = Math.hypot(h.x - s.x, h.z - s.z); return Math.max(0, ...(c.path as number[][]).map(p => 1 - Math.hypot(h.x - p[0], h.z - p[2]) / full)); };
  const sc = C.filter(c => c.end === 'score');
  console.log(`  flags taken off a stand: ${C.length} (${f(C.length / 80)} a match); brought home ${sc.length} (${pct(sc.length, C.length)}); went back to its stand ${C.filter(c => c.end === 'home').length}; still out at the end ${C.filter(c => c.end === 'unfinished').length}`);
  const pr = C.filter(c => c.end !== 'score').map(progress).sort((a, b) => a - b);
  console.log(`  of those that failed, how far home the flag got (0 = its own stand, 1 = the taker's stand): median ${f(pr[pr.length >> 1], 2)}; under a quarter of the way ${pct(pr.filter(v => v < 0.25).length, pr.length)}, a quarter to a half ${pct(pr.filter(v => v >= 0.25 && v < 0.5).length, pr.length)}, a half to three quarters ${pct(pr.filter(v => v >= 0.5 && v < 0.75).length, pr.length)}, further ${pct(pr.filter(v => v >= 0.75).length, pr.length)}`);
  console.log(`  how a carried flag first crossed the gulch, all ${C.length}: ${show(C.map(crossOf))}`);
  console.log(`  the ${sc.length} that scored: ${show(sc.map(crossOf))}; carriers in a run ${f(sc.reduce((s, c) => s + c.by.length, 0) / sc.length, 2)} on average, dropped ${f(sc.reduce((s, c) => s + c.drops, 0) / sc.length, 2)} times`);
  // Where flags are dropped: the last carried place before each drop.
  const drops: number[][] = []; for (const c of C) { const p = c.path as number[][]; for (let i = 1; i < p.length; i++) if (p[i - 1][3] && !p[i][3]) drops.push(p[i]); }
  // Fold blue's (the red flag carried east) onto red's frame: turn half round so every run reads as "taken in the east, going west".
  const fold = (c: any, p: number[]) => c.of === 1 ? p : [-p[0], p[1], -p[2]];
  const fd: number[][] = []; for (const c of C) { const p = c.path as number[][]; for (let i = 1; i < p.length; i++) if (p[i - 1][3] && !p[i][3]) fd.push(fold(c, p[i])); }
  console.log(`  flags dropped ${drops.length} times; where, with blue's runs turned half round so that every run starts at the east stand (76, -17) and goes home west to (-76, 17):`);
  console.log(`    ${cl(fd, 10, 10)}`);
  console.log(`    by place: ${show(fd.map(p => reg(p[0], p[1], p[2]).replace(' E', ' (the flag\'s own bank)').replace(' W', ' (the taker\'s bank)')), 9)}`);
  const O = base.flatMap(d => d.modes[4].outs as any[][]).filter(o => o[13] === 1);
  const nearStand = O.filter(o => { const s = w.stands.find(q => q.side !== o[8])!; return Math.hypot(o[2] - s.x, o[4] - s.z) < 25; });
  console.log(`  splats: ${O.length}; of them within 25 m of the flag stand the victim was attacking ${pct(nearStand.length, O.length)}; victims' places: ${show(O.map(o => reg(o[2], o[3], o[4])), 8)}`);
  writeFileSync(D + 'carries.json', JSON.stringify(C.map(c => ({ of: c.of, end: c.end, path: c.path }))));
}

// --- The hill: who is splatted on it, from where.
for (const [title, sets, mode] of [['CAPTURE THE HILL, 8 players', base, 2], ['CAPTURE THE HILL, 16 players', files(/^g9-lots\.json$/), 2], ['KING OF THE HILL (no teams), 8 players', base, 3]] as const) {
  const O = sets.flatMap(d => d.modes[mode].outs as any[][]).filter(o => o[13] === 1), on = O.filter(o => o[14] === 1);
  const dist = on.map(o => Math.hypot(o[2] - o[5], o[3] - o[6], o[4] - o[7])).sort((a, b) => a - b);
  console.log(`\n${title}: ${O.length} splats, ${on.length} of them of someone on the hill (${pct(on.length, O.length)})`);
  console.log(`  shot from: ${show(on.map(o => reg(o[5], o[6] - 1.5, o[7])), 10)}`);
  console.log(`  distance: median ${f(dist[dist.length >> 1])} m; under 15 m ${pct(dist.filter(v => v < 15).length, dist.length)}, 15-36 ${pct(dist.filter(v => v >= 15 && v < 36).length, dist.length)}, 36-60 ${pct(dist.filter(v => v >= 36 && v < 60).length, dist.length)}, over 60 ${pct(dist.filter(v => v >= 60).length, dist.length)}; by ${show(on.map(o => String(o[12])))}`);
  console.log(`  shooters' places: ${cl(on.map(o => [o[5], o[6] - 1.5, o[7]]), 10, 8)}`);
  const up = on.filter(o => o[6] - 1.5 > 1.3 && !(Math.abs(o[5]) < 11 && Math.abs(o[7]) < 6)), low = on.filter(o => o[6] - 1.5 < -1.3);
  console.log(`  from above (a roof, balcony, tower or rock) ${pct(up.length, on.length)}; from below (the gulch floor) ${pct(low.length, on.length)}`);
  console.log(`  all splats, victims' places: ${show(O.map(o => reg(o[2], o[3], o[4])), 8)}`);
  console.log(`  all splats, shooters' places: ${show(O.map(o => reg(o[5], o[6] - 1.5, o[7])), 8)}`);
}

// --- By mode: where people are splatted, from where, and soon after coming in.
for (const mode of [0, 1, 4, 5, 6]) {
  const O = base.flatMap(d => d.modes[mode].outs as any[][]).filter(o => o[13] === 1), name = base[0].modes[mode].name;
  console.log(`\n${name.toUpperCase()}, 8 players: ${O.length} splats`);
  console.log(`  victims: ${show(O.map(o => reg(o[2], o[3], o[4])), 10)}`);
  console.log(`  shooters: ${show(O.map(o => reg(o[5], o[6] - 1.5, o[7])), 10)}`);
  const hi = O.filter(o => o[6] - 1.5 - 0 > 1.3 && !reg(o[5], o[6] - 1.5, o[7]).startsWith('trestle')), lo = O.filter(o => o[3] < -1.3);
  console.log(`  shot from somewhere high ${pct(hi.length, O.length)}; victims below ground level ${pct(lo.length, O.length)}; victims in a tunnel or cavern ${pct(O.filter(o => /tunnels|cavern/.test(reg(o[2], o[3], o[4]))).length, O.length)}`);
  const early = O.filter(o => o[10] < 5 || (o[11] >= 0 && o[11] < 3));
  console.log(`  out within 5 s of coming in or 3 s of the shield going: ${early.length} (${pct(early.length, O.length)}); where: ${cl(early.map(o => [o[2], o[3], o[4]]), 8, 8)}; shot from: ${cl(early.map(o => [o[5], o[6] - 1.5, o[7]]), 6, 8)}`);
  const far = O.filter(o => Math.hypot(o[2] - o[5], o[4] - o[7]) > 60);
  console.log(`  from over 60 m: ${far.length} (${pct(far.length, O.length)}); shooters: ${show(far.map(o => reg(o[5], o[6] - 1.5, o[7])), 6)}; victims: ${show(far.map(o => reg(o[2], o[3], o[4])), 6)}`);
}

// --- Standing about.
console.log('\nSTANDING IN ONE PLACE 5 s OR MORE (not holding a spot, not fighting), all modes, 8 players');
for (const mode of [0, 2, 4]) {
  const S = base.flatMap(d => d.modes[mode].stuck as any[][]);
  console.log(`  ${base[0].modes[mode].name}: ${S.length}; what they were about (plan/role): ${show(S.map(s => String(s[8])), 8)}`);
  console.log(`    where: ${cl(S.map(s => [s[2], s[3], s[4]]), 12, 6)}`);
  console.log(`    by place: ${show(S.map(s => reg(s[2], s[3], s[4])), 8)}`);
}

// --- Never visited.
{
  const n = buildNav(w), reach = flood(n, w.spawns.map(s => nodeAt(n, s.x, s.y, s.z))), back = flood(n, w.spawns.map(s => nodeAt(n, s.x, s.y, s.z)), { back: true });
  const gx = all[0].gx, gz = all[0].gz, cell = all[0].cell;
  const cellOf = (x: number, z: number) => Math.min(gz - 1, Math.max(0, Math.floor((z + w.d / 2) / cell))) * gx + Math.min(gx - 1, Math.max(0, Math.floor((x + w.w / 2) / cell)));
  const seen = LAYERS.map(() => new Float64Array(gx * gz)); let matches = 0;
  for (const d of all) for (const m of Object.values(d.modes) as any[]) { matches += m.matches.length; m.grids.forEach((l: number[][], i: number) => { for (const s of l) s.forEach((v, c) => { seen[i][c] += v; }); }); }
  const walk = LAYERS.map(() => new Map<number, { x: number; y: number; z: number; n: number }>());
  for (let i = 0; i < n.x.length; i++) if (reach[i] && back[i] && !n.off[i] && !n.low[i] && !baseAt(w, n.x[i], n.y[i], n.z[i])) { const li = LAYERS.indexOf(layerOf(w, n.x[i], n.y[i], n.z[i])), c = cellOf(n.x[i], n.z[i]), q = walk[li].get(c) ?? { x: 0, y: 0, z: 0, n: 0 }; q.x += n.x[i]; q.y += n.y[i]; q.z += n.z[i]; q.n++; walk[li].set(c, q); }
  console.log(`\nNEVER VISITED in ${matches} matches of every mode (2 m squares with at least 6 of 16 standing places, by layer; a visit is one sample every 0.2 s)`);
  const never: number[][] = [], byReg = new Map<string, [number, number]>();
  LAYERS.forEach((l, li) => {
    let cells = 0, zero = 0, few = 0;
    for (const [c, q] of walk[li]) { if (q.n < 6) continue; cells++; const k = reg(q.x / q.n, q.y / q.n, q.z / q.n), r = byReg.get(k) ?? [0, 0]; r[0]++; if (!seen[li][c]) { zero++; r[1]++; never.push([q.x / q.n, q.y / q.n, q.z / q.n, li]); } else if (seen[li][c] < 5) few++; byReg.set(k, r); }
    console.log(`  ${l}: ${cells} squares, never visited ${zero} (${pct(zero, cells)}), fewer than 5 samples ${few}`);
  });
  console.log('  by place (squares, share never visited):');
  for (const [k, r] of [...byReg].sort((a, b) => b[1][1] / b[1][0] - a[1][1] / a[1][0])) if (r[0] >= 4) console.log(`    ${k.padEnd(32)} ${String(r[0]).padStart(5)}  ${pct(r[1], r[0])}`);
  console.log(`  where the unvisited squares are: ${cl(never, 16, 7)}`);
  writeFileSync(D + 'never.json', JSON.stringify(never));
  // Time per square metre by place, all modes together: where robots are for their share of the ground.
  const time = new Map<string, number>(), area = new Map<string, number>(); let tt = 0, ta = 0;
  LAYERS.forEach((_, li) => { for (const [c, q] of walk[li]) { const k = reg(q.x / q.n, q.y / q.n, q.z / q.n).replace(/ [WE]$/, '').replace(/ (N|S|NW|SE)$/, '').replace(/ \((N|S)\)$/, ''); time.set(k, (time.get(k) ?? 0) + seen[li][c]); area.set(k, (area.get(k) ?? 0) + q.n / 4); tt += seen[li][c]; ta += q.n / 4; } });
  console.log('  time against area, all modes (1.0 = its fair share of the walkable ground):');
  for (const [k, a] of [...area].sort((p, q) => q[1] - p[1])) console.log(`    ${k.padEnd(32)} area ${f(a / ta * 100).padStart(5)}%  time ${f((time.get(k) ?? 0) / tt * 100).padStart(5)}%  ratio ${f((time.get(k) ?? 0) / tt / (a / ta), 2)}`);
}
