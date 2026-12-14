// The solid world sampled every 0.25 m against itself turned half round. Two passes: what stops bodies, and what stops paint and sight.
import { worldOf } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/maps/index.ts';
const w = worldOf(9), S = 0.25, { start, ids, b, see } = w.grid, h = w.terrain.h;
const f = (v: number) => (Math.round(v * 100) / 100).toString();
const solidAt = (x: number, y: number, z: number, paint: boolean) => {
  const i = Math.floor(x + w.w / 2), k = Math.floor(z + w.d / 2), c = k * w.w + i;
  if (y < h[c]) return 1;
  for (let j = start[c]; j < start[c + 1]; j++) { const id = ids[j], o = id * 6; if (paint && see[id]) continue; if (x > b[o] && x < b[o + 3] && y > b[o + 1] && y < b[o + 4] && z > b[o + 2] && z < b[o + 5]) return 2 + id; }
  return 0;
};
for (const paint of [false, true]) {
  const bad: [number, number, number, number, number][] = [];
  for (let x = -w.w / 2 + S / 2; x < 0; x += S) for (let z = -w.d / 2 + S / 2; z < w.d / 2; z += S) for (let y = -6 + S / 2; y < 18; y += S) {
    const a = solidAt(x, y, z, paint), c = solidAt(-x, y, -z, paint);
    if (!a !== !c) bad.push([x, y, z, a, c]);
  }
  console.log(`\n${paint ? 'STOPS PAINT AND SIGHT' : 'STOPS BODIES'}: ${bad.length} samples of 0.25 m differ (${f(bad.length * S ** 3)} m3)`);
  // Gather those that touch.
  const key = (x: number, y: number, z: number) => `${Math.round(x / S * 2)}|${Math.round(y / S * 2)}|${Math.round(z / S * 2)}`, left = new Map(bad.map(p => [key(p[0], p[1], p[2]), p]));
  const groups: { n: number; x0: number; x1: number; y0: number; y1: number; z0: number; z1: number; west: number; east: number; cols: Set<string> }[] = [];
  for (const p of bad) {
    if (!left.delete(key(p[0], p[1], p[2]))) continue;
    const q = [p], g = { n: 0, x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9, west: 0, east: 0, cols: new Set<string>() };
    while (q.length) {
      const [x, y, z, a, c] = q.pop()!;
      g.n++; g.x0 = Math.min(g.x0, x); g.x1 = Math.max(g.x1, x); g.y0 = Math.min(g.y0, y); g.y1 = Math.max(g.y1, y); g.z0 = Math.min(g.z0, z); g.z1 = Math.max(g.z1, z);
      if (a) { g.west++; if (a >= 2) g.cols.add('W ' + w.boxes[a - 2].c + (w.boxes[a - 2].see ? ' see' : '') + (w.boxes[a - 2].off ? ' off' : '')); else g.cols.add('W ground'); }
      if (c) { g.east++; if (c >= 2) g.cols.add('E ' + w.boxes[c - 2].c + (w.boxes[c - 2].see ? ' see' : '') + (w.boxes[c - 2].off ? ' off' : '')); else g.cols.add('E ground'); }
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) { const k = key(x + dx * S, y + dy * S, z + dz * S), o = left.get(k); if (o) { left.delete(k); q.push(o); } }
    }
    groups.push(g);
  }
  groups.sort((p, q) => q.n - p.n);
  for (const g of groups) console.log(`  ${f(g.n * S ** 3).padStart(6)} m3  west x ${f(g.x0 - S / 2)}..${f(g.x1 + S / 2)} z ${f(g.z0 - S / 2)}..${f(g.z1 + S / 2)} y ${f(g.y0 - S / 2)}..${f(g.y1 + S / 2)}  (east twin x ${f(-g.x1 - S / 2)}..${f(-g.x0 + S / 2)} z ${f(-g.z1 - S / 2)}..${f(-g.z0 + S / 2)})  solid only on west in ${g.west}, only on east in ${g.east}  ${[...g.cols].join(', ')}`);
}
