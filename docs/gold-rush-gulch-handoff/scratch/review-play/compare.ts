// The same measures on Gold Rush Gulch and the shipped maps, so that a number is read against the game and not against a guess.
import { readFileSync, readdirSync } from 'node:fs';
import { worldOf } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/maps/index.ts';
import { buildNav, flood, nodeAt } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/nav.ts';
import { sees } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/world.ts';
import { LAYERS, layerOf } from './lib.ts';
const D = '/tmp/gold-rush-gulch/review-play/data/', f = (v: number, d = 1) => Number.isFinite(v) ? v.toFixed(d) : '-', pct = (a: number, b: number, d = 0) => b ? `${(a / b * 100).toFixed(d)}%` : '-';
const load = (re: RegExp) => readdirSync(D).filter(n => re.test(n)).map(n => JSON.parse(readFileSync(D + n, 'utf8')));
const maps: [string, number, any[]][] = [['Gold Rush Gulch', 9, load(/^g9-normal-[ab]\.json$/)], ['Pirate Cove', 7, load(/^g7-normal\.json$/)], ['Mill Creek', 2, load(/^g2-normal\.json$/)], ['Old Town', 0, load(/^g0-normal\.json$/)]];
const modes: [number, string][] = [[0, 'Team Battle'], [1, 'Free-for-All'], [2, 'Capture the Hill'], [3, 'King of the Hill'], [4, 'Capture the Flag']];
for (const [name, id, sets] of maps) {
  const w = worldOf(id), n = buildNav(w), seeds = w.spawns.map(s => nodeAt(n, s.x, s.y, s.z)), reach = flood(n, seeds);
  const area = LAYERS.map(() => 0); let total = 0;
  for (let i = 0; i < n.x.length; i++) if (reach[i] && !n.off[i] && !n.low[i]) { area[LAYERS.indexOf(layerOf(w, n.x[i], n.y[i], n.z[i]))] += 0.25; total += 0.25; }
  console.log(`\n${name}: ${w.w} x ${w.d} m, ${f(total, 0)} m2 to stand on: ${LAYERS.map((l, i) => `${l} ${pct(area[i], total, 1)}`).join(', ')}`);
  console.log('  mode               time by level (and time / area for tunnel, pit, up)                                   half of all time is spent on   90% on');
  for (const [mode, mn] of modes) {
    const g = sets[0].gx * sets[0].gz, v = new Float64Array(g), lt = LAYERS.map(() => 0);
    for (const d of sets) d.modes[mode].grids.forEach((l: number[][], li: number) => { for (const s of l) s.forEach((x, c) => { v[c] += x; lt[li] += x; }); });
    const tt = lt.reduce((a, b) => a + b, 0), sorted = [...v].sort((a, b) => b - a); let acc = 0, half = 0, ninety = 0;
    for (let i = 0; i < sorted.length; i++) { acc += sorted[i]; if (!half && acc >= tt / 2) half = i + 1; if (!ninety && acc >= tt * 0.9) { ninety = i + 1; break; } }
    console.log(`  ${mn.padEnd(18)} ${LAYERS.map((l, i) => `${l} ${pct(lt[i], tt, 1)}`).join(', ').padEnd(64)} x${f(lt[0] / tt / (area[0] / total), 2)} x${f(lt[1] / tt / (area[1] / total || 1), 2)} x${f(lt[4] / tt / (area[4] / total), 2)}   ${String(half * 4).padStart(5)} m2 (${pct(half * 4, total, 1)})   ${String(ninety * 4).padStart(5)} m2 (${pct(ninety * 4, total)})`);
  }
  for (const mode of [2, 3]) {
    const O = sets.flatMap(d => d.modes[mode].outs as any[][]).filter(o => o[13] === 1), on = O.filter(o => o[14] === 1), dist = on.map(o => Math.hypot(o[2] - o[5], o[4] - o[7])).sort((a, b) => a - b);
    const above = on.filter(o => o[6] - 1.5 - o[3] > 1.5).length, below = on.filter(o => o[6] - 1.5 - o[3] < -1.5).length;
    // How many directions the shots come from: sixteen compass points, counting those with at least 3% of the shots.
    const dirs = new Array(16).fill(0); for (const o of on) dirs[Math.floor(((Math.atan2(o[5] - o[2], o[7] - o[4]) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 8)) % 16]++;
    console.log(`  ${mode === 2 ? 'Capture the Hill' : 'King of the Hill'}: splats of someone on the hill ${on.length} of ${O.length} (${pct(on.length, O.length)}); shot from a median ${f(dist[dist.length >> 1])} m, over 36 m ${pct(dist.filter(d => d > 36).length, dist.length)}; from 1.5 m or more above ${pct(above, on.length)}, below ${pct(below, on.length)}; compass points (of 16) with 3% or more of the shots: ${dirs.filter(d => d >= on.length * 0.03).length}, the two busiest hold ${pct([...dirs].sort((a, b) => b - a).slice(0, 2).reduce((a, b) => a + b, 0), on.length)}`);
  }
  for (const mode of [1, 6]) {
    const O = sets.flatMap(d => d.modes[mode].outs as any[][]).filter(o => o[13] === 1);
    console.log(`  ${mode === 1 ? 'Free-for-All' : 'Last One Standing'}: out within 5 s of coming in ${pct(O.filter(o => o[10] < 5).length, O.length)}; within 3 s of the shield going ${pct(O.filter(o => o[11] >= 0 && o[11] < 3).length, O.length)}; within 8 s of coming in ${pct(O.filter(o => o[10] < 8).length, O.length)}`);
  }
  // Free-for-all spawns: does one see another, and how near are they.
  const sp = w.scattered ?? []; let seen = 0, pairs = 0, nearest = 1e9, mean = 0;
  for (let i = 0; i < sp.length; i++) { let near = 1e9; for (let j = 0; j < sp.length; j++) if (i !== j) { const d = Math.hypot(sp[i].x - sp[j].x, sp[i].z - sp[j].z); near = Math.min(near, d); if (j > i) { pairs++; if (sees(w, sp[i].x, sp[i].y + 1.5, sp[i].z, sp[j].x, sp[j].y + 1.5, sp[j].z) || sees(w, sp[i].x, sp[i].y + 1.5, sp[i].z, sp[j].x, sp[j].y + 0.8, sp[j].z)) seen++; } } nearest = Math.min(nearest, near); mean += near / sp.length; }
  console.log(`  free-for-all spawns: ${sp.length}; pairs in sight of each other ${seen} of ${pairs}; nearest two ${f(nearest)} m apart, mean distance to the nearest other ${f(mean)} m`);
}
