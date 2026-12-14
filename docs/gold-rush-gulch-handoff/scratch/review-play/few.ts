import { readFileSync } from 'node:fs';
const D = '/tmp/gold-rush-gulch/review-play/data/', med = (l: number[]) => l.sort((a, b) => a - b)[l.length >> 1];
for (const [name, file] of [['Gold Rush Gulch', 'g9-few'], ['Pirate Cove', 'g7-few'], ['Old Town', 'g0-few'], ['GRG stands moved (B)', 'varB-few']]) {
  const d = JSON.parse(readFileSync(D + file + '.json', 'utf8'));
  for (const m of Object.values(d.modes) as any[]) {
    const M = m.matches as any[], O = (m.outs as any[][]).filter(o => o[13] === 1), n = M[0].n, mins = M.reduce((s, x) => s + x.playTicks, 0) / 3600;
    const caps = M.reduce((s, x) => s + (x.caps?.[0] ?? 0) + (x.caps?.[1] ?? 0), 0), none = M.filter(x => !((x.caps?.[0] ?? 0) + (x.caps?.[1] ?? 0))).length;
    const T = M.reduce((s, x) => s + x.playTicks, 0);
    console.log(`${name.padEnd(22)} ${m.name.padEnd(17)} ${n} players n=${M.length}: splats ${(O.length / M.length).toFixed(1)} a match, ${(O.length / mins / n).toFixed(2)} a player-minute; first splat ${med(M.map(x => x.firstSplat)).toFixed(1)} s; life ${med(O.map(o => o[10])).toFixed(1)} s${m.mode === 4 ? `; captures ${(caps / M.length).toFixed(2)} a match, none in ${none}` : ''}${M[0].hill ? `; hill empty ${(M.reduce((s, x) => s + x.hill.empty, 0) / T * 100).toFixed(0)}%` : ''}`);
  }
}
