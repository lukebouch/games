import { readFileSync } from 'node:fs';
const P = '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball';
const { buildLevel } = await import(`${P}/level.ts`);
const W = await import(`${P}/world.ts`);
const w = buildLevel(JSON.parse(readFileSync('/tmp/gold-rush-gulch/yardB.json', 'utf8')));
const sheets = w.boxes.filter((b: any) => Math.abs(b.y1 - b.y0 - 9.65) < 1e-6 && b.z0 < 0);
console.log(sheets.length, sheets.map((b: any) => `${b.x0.toFixed(2)}..${b.x1.toFixed(2)} z ${b.z0.toFixed(3)}..${b.z1.toFixed(3)} ${b.c}`).join('\n'));
for (const s of sheets) for (const [name, z] of [['back', s.z0 - 0.012], ['front', s.z1 + 0.012]] as const) {
  const hits = new Set<string>();
  for (let y = s.y0 + 0.1; y < s.y1; y += 0.3) for (const x of [s.x0 + 0.02, (s.x0 + s.x1) / 2, s.x1 - 0.02]) {
    for (const b of w.boxes) if (b !== s && x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && z > b.z0 && z < b.z1) hits.add(`${b.c} ${(b.x1 - b.x0).toFixed(2)}x${(b.y1 - b.y0).toFixed(2)}x${(b.z1 - b.z0).toFixed(2)} y${b.y0.toFixed(2)} ${b.axle ? 'axle:' + b.axle.kind : ''}${b.deco ? ' deco' : ''}${b.hide ? ' hide' : ''}`);
  }
  if (hits.size) console.log(((s.x0 + s.x1) / 2).toFixed(2), name, [...hits]);
}
