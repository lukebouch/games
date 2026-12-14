import { readFileSync, existsSync } from 'node:fs';
const D = '/tmp/gold-rush-gulch/review-play/data/', L = ['tunnel', 'pit', 'ground', 'indoor', 'up'];
const sets: [string, string[]][] = [['as built', ['g9-normal-a', 'g9-normal-b']], ['with cross drifts (D)', ['varD-0', 'varD-40']], ['stands moved + cross drifts (E)', ['varE-0', 'varE-40']]];
for (const [name, files] of sets) {
  const ds = files.filter(f => existsSync(D + f + '.json')).map(f => JSON.parse(readFileSync(D + f + '.json', 'utf8'))); if (!ds.length) { console.log(name, '(missing)'); continue; }
  for (const mode of Object.keys(ds[0].modes)) {
    const lt = L.map(() => 0); let drift = 0, tot = 0;
    for (const d of ds) d.modes[mode].grids.forEach((l: number[][], li: number) => { for (const s of l) s.forEach((v, c) => { lt[li] += v; tot += v; if (li === 0) { const x = (c % d.gx) * 2 - d.w / 2 + 1, z = Math.floor(c / d.gx) * 2 - d.d / 2 + 1; if (Math.abs(z) < 2 && Math.abs(x) > 11 && Math.abs(x) < 35) drift += v; } }); });
    const M = ds.flatMap(d => d.modes[mode].matches as any[]), O = ds.flatMap(d => d.modes[mode].outs as any[][]).filter(o => o[13] === 1);
    const far = O.filter(o => Math.hypot(o[2] - o[5], o[4] - o[7]) > 60).length, under = O.filter(o => o[3] < -1.3).length;
    const wins = [0, 0]; for (const m of M) if (m.won === 0 || m.won === 1) wins[m.won]++;
    const h = M[0].hill ? `; hill red ${(M.reduce((s, m) => s + m.hill.held[0], 0) / M.reduce((s, m) => s + m.playTicks, 0) * 100).toFixed(0)}% blue ${(M.reduce((s, m) => s + m.hill.held[1], 0) / M.reduce((s, m) => s + m.playTicks, 0) * 100).toFixed(0)}%, changes ${(M.reduce((s, m) => s + m.hill.changes, 0) / M.length).toFixed(1)}` : '';
    console.log(`${name.padEnd(32)} ${ds[0].modes[mode].name.padEnd(17)} n=${M.length}  ${L.map((l, i) => `${l} ${(lt[i] / tot * 100).toFixed(1)}%`).join(' ')}  in the drifts ${(drift / tot * 100).toFixed(2)}%  splats/match ${(O.length / M.length).toFixed(1)}, over 60 m ${(far / O.length * 100).toFixed(1)}%, victims below ground ${(under / O.length * 100).toFixed(1)}%  wins ${wins.join(':')}${h}`);
  }
}
