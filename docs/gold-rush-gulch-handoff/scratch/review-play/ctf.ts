// Capture the Flag compared across level files: as built, the variants, and the shipped maps.
import { readFileSync, existsSync } from 'node:fs';
const D = '/tmp/gold-rush-gulch/review-play/data/';
const f = (v: number, d = 2) => Number.isFinite(v) ? v.toFixed(d) : '-';
const sets: [string, string[]][] = [
  ['GRG as built, 8p', ['g9-normal-a', 'g9-normal-b', 'g9-ctf-80', 'g9-ctf-120']], ['GRG variant A (58,20), 8p', ['varA-ctf-0', 'varA-ctf-40']], ['GRG variant B (46,23), 8p', ['varB-ctf-0', 'varB-ctf-40', 'varB-ctf-80', 'varB-ctf-120', 'varB-ctf-160']], ['GRG variant E (B + drifts), 8p', ['varE-0', 'varE-40', 'varE-80', 'varE-120', 'varE-160']],
  ['Pirate Cove, 8p', ['g7-normal']], ['Mill Creek, 8p', ['g2-normal']], ['Old Town, 8p', ['g0-normal']],
  ['GRG as built, 16p', ['g9-lots']], ['GRG variant A, 16p', ['varA-ctf-lots']], ['GRG variant B, 16p', ['varB-ctf-lots']], ['Pirate Cove, 16p', ['g7-lots']],
];
console.log('set'.padEnd(28) + ' n   caps/match  red:blue  none   drawn  takes/match  home%  median s  near-stand drops  early outs  splats/match');
for (const [name, files] of sets) {
  const ds = files.filter(n => existsSync(D + n + '.json')).map(n => JSON.parse(readFileSync(D + n + '.json', 'utf8')));
  if (!ds.length) { console.log(name.padEnd(28) + ' (missing)'); continue; }
  const M = ds.flatMap(d => d.modes[4].matches as any[]), O = ds.flatMap(d => d.modes[4].outs as any[][]).filter(o => o[13] === 1);
  const C = M.flatMap(m => m.carries as any[]), sc = C.filter(c => c.end === 'score');
  const caps = [0, 0]; for (const m of M) { caps[0] += m.caps[0] ?? 0; caps[1] += m.caps[1] ?? 0; }
  const none = M.filter(m => (m.caps[0] ?? 0) + (m.caps[1] ?? 0) === 0).length, drawn = M.filter(m => m.won < 1 || m.won > 2).length;
  const t = sc.map(c => c.t1 - c.t0).sort((a, b) => a - b);
  // A drop within 12 m of where the flag was first carried from (its stand).
  let drops = 0, near = 0; for (const c of C) { const p = c.path as number[][]; if (!p.length) continue; const s = p[0]; for (let i = 1; i < p.length; i++) if (p[i - 1][3] && !p[i][3]) { drops++; if (Math.hypot(p[i][0] - s[0], p[i][2] - s[2]) < 12) near++; } }
  const early = O.filter(o => o[10] < 5 || (o[11] >= 0 && o[11] < 3)).length;
  console.log(name.padEnd(28) + String(M.length).padStart(3) + f(sc.length / M.length).padStart(10) + `${caps[0]}:${caps[1]}`.padStart(11) + `${none}`.padStart(6) + `${drawn}`.padStart(8) + f(C.length / M.length, 1).padStart(10) + `${(sc.length / C.length * 100).toFixed(0)}%`.padStart(10) + f(t[t.length >> 1] / 60, 1).padStart(9) + `${(near / drops * 100).toFixed(0)}%`.padStart(14) + `${(early / O.length * 100).toFixed(0)}%`.padStart(14) + f(O.length / M.length, 1).padStart(12));
}
