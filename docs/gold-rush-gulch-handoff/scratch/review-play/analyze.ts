// Tables from the harness's files. node analyze.ts
import { readFileSync, existsSync } from 'node:fs';
const D = '/tmp/gold-rush-gulch/review-play/data/';
const load = (...names: string[]) => {
  const files = names.filter(n => existsSync(D + n)).map(n => JSON.parse(readFileSync(D + n, 'utf8')));
  const a = files[0];
  for (const b of files.slice(1)) for (const k of Object.keys(b.modes)) {
    const p = a.modes[k], q = b.modes[k];
    p.matches.push(...q.matches); p.outs.push(...q.outs); p.backs.push(...q.backs); p.stuck.push(...q.stuck);
    p.grids.forEach((l: number[][], i: number) => l.forEach((s, j) => s.forEach((_, c) => { s[c] += q.grids[i][j][c]; })));
    p.still.forEach((l: number[][], i: number) => l.forEach((s, j) => s.forEach((_, c) => { s[c] += q.still[i][j][c]; })));
    p.layerTime.forEach((l: number[], i: number) => { l[0] += q.layerTime[i][0]; l[1] += q.layerTime[i][1]; });
    for (const [r, v] of Object.entries(q.regions) as [string, number[]][]) { const t = p.regions[r] ??= [0, 0]; t[0] += v[0]; t[1] += v[1]; }
  }
  return a;
};
const sets: [string, any][] = [
  ['Gold Rush Gulch, 8 players', load('g9-normal-a.json', 'g9-normal-b.json')],
  ['Pirate Cove, 8 players', load('g7-normal.json')],
  ['Mill Creek, 8 players', load('g2-normal.json')],
  ['Old Town, 8 players', load('g0-normal.json')],
  ['Gold Rush Gulch, 16 players', load('g9-lots.json')],
  ['Pirate Cove, 16 players', load('g7-lots.json')],
  ['Gold Rush Gulch, 8 players, night', load('g9-night.json')],
];
const f = (v: number, d = 1) => Number.isFinite(v) ? v.toFixed(d) : '-';
const mean = (l: number[]) => l.length ? l.reduce((a, b) => a + b, 0) / l.length : NaN;
const med = (l: number[]) => { const s = [...l].filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };
const sd = (l: number[]) => { const m = mean(l); return Math.sqrt(mean(l.map(v => (v - m) ** 2)) * l.length / Math.max(1, l.length - 1)); };
const pct = (a: number, b: number) => b ? `${f(a / b * 100, 0)}%` : '-';
const TEAM = [0, 2, 4, 5];
for (const [title, d] of sets) {
  console.log(`\n=== ${title}`);
  for (const k of Object.keys(d.modes)) {
    const m = d.modes[k], M = m.matches as any[], n = M.length, mode = +k, teams = TEAM.includes(mode);
    const mins = M.reduce((s, g) => s + g.playTicks, 0) / 3600, players = M[0].n;
    const foe = (m.outs as any[][]).filter(o => o[13] === 1);
    let line = `${m.name}: n=${n}, ${f(mean(M.map(g => g.playTicks / 60)), 0)} s long`;
    if (teams) {
      const r = M.filter(g => g.won === 0).length, b = M.filter(g => g.won === 1).length, dr = n - r - b, diff = M.map(g => g.score[0] - g.score[1]);
      const p = r / Math.max(1, r + b), se = Math.sqrt(0.25 / Math.max(1, r + b));
      line += `; red wins ${r}, blue ${b}, drawn ${dr} (red ${f(p * 100, 0)}% of decided, 95% noise +-${f(196 * se, 0)}); mean score ${f(mean(M.map(g => g.score[0])))} to ${f(mean(M.map(g => g.score[1])))}, margin red-blue ${f(mean(diff), 2)} +-${f(1.96 * sd(diff) / Math.sqrt(n), 2)}; median |margin| ${f(med(diff.map(Math.abs)))}`;
    } else line += `; top score ${f(mean(M.map(g => g.score[0])))}, second ${f(mean(M.map(g => g.score[1])))}, last ${f(mean(M.map(g => g.score.at(-1))))}`;
    console.log(line);
    console.log(`   splats ${f(foe.length / n)} a match, ${f(foe.length / mins)} a minute, ${f(foe.length / mins / players, 2)} a player-minute; first sight ${f(med(M.map(g => g.firstSeen)))} s, first hit ${f(med(M.map(g => g.firstHit)))} s, first splat ${f(med(M.map(g => g.firstSplat)))} s (median)`);
    const lifes = foe.map(o => o[10] as number), early = foe.filter(o => o[10] < 5).length, bare = foe.filter(o => o[11] >= 0 && o[11] < 3).length;
    const dist = foe.filter(o => o[12] !== 'grenade' && o[12] !== 'ring').map(o => Math.hypot(o[2] - o[5], o[3] - o[6], o[4] - o[7]));
    console.log(`   life ${f(med(lifes))} s median; out within 5 s of coming in ${pct(early, foe.length)}, within 3 s of the shield going ${pct(bare, foe.length)}; splat distance median ${f(med(dist))} m, 90th centile ${f([...dist].sort((a, b) => a - b)[Math.floor(dist.length * 0.9)] ?? NaN)} m, over 60 m ${pct(dist.filter(v => v > 60).length, dist.length)}`);
    const B = m.backs as any[][];
    if (B.length) console.log(`   coming in: ${B.length} times; in sight of someone on the other side ${pct(B.filter(b => b[6] > 0).length, B.length)}; nearest of them median ${f(med(B.map(b => b[7])))} m, under 18 m ${pct(B.filter(b => b[7] < 18).length, B.length)}`);
    if (M[0].hill) {
      const t = M.reduce((s, g) => s + g.playTicks, 0), H = M.map(g => g.hill), st = H.flatMap(h => h.stints.map((s: number[]) => s[1]));
      console.log(`   hill: ${teams ? `red ${pct(H.reduce((s, h) => s + h.held[0], 0), t)}, blue ${pct(H.reduce((s, h) => s + h.held[1], 0), t)}` : `held ${pct(H.reduce((s, h) => s + h.held[0], 0), t)}`}, contested ${f(H.reduce((s, h) => s + h.contested, 0) / t * 100)}%, empty ${pct(H.reduce((s, h) => s + h.empty, 0), t)}; changes hands ${f(mean(H.map(h => h.changes)))} a match; a hold lasts ${f(med(st))} s median, ${f(mean(st))} mean, longest ${f(Math.max(...st), 0)} s; splats on the hill ${pct(foe.filter(o => o[14] === 1).length, foe.length)}`);
    }
    if (mode === 4) {
      const C = M.flatMap(g => g.carries as any[]), sc = C.filter(c => c.end === 'score');
      console.log(`   flags: taken ${f(mean(M.map(g => g.takes[0] + g.takes[1])))} a match, captured ${f(mean(M.map(g => g.caps[0] + g.caps[1])), 2)} a match (red ${M.reduce((s, g) => s + g.caps[0], 0)}, blue ${M.reduce((s, g) => s + g.caps[1], 0)}), matches with none ${M.filter(g => !(g.caps[0] + g.caps[1])).length} of ${n}; ${pct(sc.length, C.length)} of flags taken off the stand get home; a capture takes ${f(med(sc.map(c => (c.t1 - c.t0) / 60)))} s median from the take; first capture at ${f(med(M.map(g => { const s = (g.carries as any[]).filter(c => c.end === 'score').map(c => c.t1 / 60); return s.length ? Math.min(...s) : NaN; })))} s median`);
    }
    if (mode >= 5) {
      const ring = (m.outs as any[][]).filter(o => o[12] === 'ring').length;
      console.log(`   ring: ${ring} outs from the ring of ${m.outs.length} (${pct(ring, m.outs.length)}); match lengths s: min ${f(Math.min(...M.map(g => g.playTicks / 60)), 0)}, median ${f(med(M.map(g => g.playTicks / 60)), 0)}, max ${f(Math.max(...M.map(g => g.playTicks / 60)), 0)}`);
    }
    const lt = m.layerTime as number[][], all = lt.reduce((s, l) => s + l[0] + l[1], 0);
    console.log(`   time by layer: ${d.layers.map((l: string, i: number) => `${l} ${f((lt[i][0] + lt[i][1]) / all * 100)}%`).join(', ')}`);
    const S = m.stuck as any[][], way = S.filter(s => s[7] >= s[6] * 0.5);
    console.log(`   stood 5 s or more in one place, not holding a spot or fighting: ${f(S.length / n)} times a match, ${f(S.reduce((s, r) => s + r[6], 0) / (mins * 60 * players) * 100, 2)}% of player time; of those while meaning to go somewhere ${f(way.length / n)} a match; longest ${f(Math.max(0, ...S.map(s => s[6])), 0)} s`);
  }
}
