// The code review's "116 of 2037 solids lack a half-turn twin": for each such box, is the space it fills solid at the half-turned place anyway?
import { worldOf } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/maps/index.ts';
const w = worldOf(9) as any, S = 0.125, { start, ids, b } = w.grid, h = w.terrain.h;
const solidAt = (x: number, y: number, z: number) => {
  const i = Math.floor(x + w.w / 2), k = Math.floor(z + w.d / 2), c = k * w.w + i;
  if (i < 0 || k < 0 || i >= w.w || k >= w.d) return 0;
  if (y < h[c]) return 1;
  for (let j = start[c]; j < start[c + 1]; j++) { const o = ids[j] * 6; if (x > b[o] && x < b[o + 3] && y > b[o + 1] && y < b[o + 4] && z > b[o + 2] && z < b[o + 5]) return 2; }
  return 0;
};
const solids = w.boxes.filter((q: any) => !q.deco), E = 0.03;
const twin = (a: any) => solids.some((q: any) => Math.abs(q.x0 + a.x1) < E && Math.abs(q.x1 + a.x0) < E && Math.abs(q.z0 + a.z1) < E && Math.abs(q.z1 + a.z0) < E && Math.abs(q.y0 - a.y0) < E && Math.abs(q.y1 - a.y1) < E && !q.see === !a.see);
const lone = solids.filter((a: any) => !twin(a));
let same = 0, part = 0; const real: string[] = []; let vol = 0;
for (const a of lone) {
  let n = 0, miss = 0;
  for (let x = a.x0 + S / 2; x < a.x1; x += S) for (let y = a.y0 + S / 2; y < a.y1; y += S) for (let z = a.z0 + S / 2; z < a.z1; z += S) { n++; if (!solidAt(-x, y, -z)) miss++; }
  if (!miss) same++; else { part++; vol += miss * S ** 3; real.push(`  x ${a.x0.toFixed(2)}..${a.x1.toFixed(2)} y ${a.y0.toFixed(2)}..${a.y1.toFixed(2)} z ${a.z0.toFixed(2)}..${a.z1.toFixed(2)} ${a.c}${a.off ? ' off' : ''}: ${(miss * S ** 3).toFixed(2)} of ${(n * S ** 3).toFixed(2)} m3 has nothing solid at the half-turned place`); }
}
console.log(`solid boxes ${solids.length}; with no box that is their exact half-turn twin: ${lone.length}`);
console.log(`  of those, the space they fill is solid at the half-turned place all the same (the same shape cut into different boxes, or ground): ${same}`);
console.log(`  really different: ${part} boxes, ${vol.toFixed(2)} m3 in all:`); console.log(real.join('\n'));
