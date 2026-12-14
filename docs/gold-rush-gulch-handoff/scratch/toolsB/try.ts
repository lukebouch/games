import { readFileSync } from 'node:fs';
const P = '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball';
const { buildLevel } = await import(`${P}/level.ts`);
const N = await import(`${P}/nav.ts`);
const level = JSON.parse(readFileSync('/tmp/gold-rush-gulch/yardB.json', 'utf8'));
for (const z of [0, 5, -5, 6]) {
  const lv = { ...level, pieces: level.pieces.map((p: any) => p.piece === 'wagon' && Math.abs(p.x) === 27 ? { ...p, z: p.x < 0 ? z : -z } : p) };
  const w = buildLevel(lv), nav = N.buildNav(w);
  const at = (p: any) => N.nodeAt(nav, p.x, p.y, p.z);
  const len = (from: any, to: any) => { const p = N.path(nav, at(from), at(to)); let d = 0, q = from; for (const t of p) { d += Math.hypot(t.x - q.x, t.y - q.y, t.z - q.z); q = t; } return d; };
  const s = (side: number) => w.spawns.filter((q: any) => q.side === side).map((q: any) => len(q, w.zone));
  const m = (l: number[]) => (l.reduce((a, b) => a + b, 0) / l.length).toFixed(3);
  console.log(z, m(s(0)), m(s(1)));
}
