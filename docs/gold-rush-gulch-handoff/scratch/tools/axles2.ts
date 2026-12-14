import { readFileSync } from 'node:fs';
const P = '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball';
const { buildLevel } = await import(`${P}/level.ts`);
for (const f of ['games/paintball/levels/gold-rush-gulch.json', '/tmp/gold-rush-gulch/skeleton.json']) {
  const w = buildLevel(JSON.parse(readFileSync(f, 'utf8'))), kinds = new Map<string, number>();
  for (const a of new Set(w.boxes.map((b: any) => b.axle).filter(Boolean))) kinds.set((a as any).kind, (kinds.get((a as any).kind) ?? 0) + 1);
  console.log(f.split('/').pop(), [...kinds.values()].reduce((a, b) => a + b, 0), Object.fromEntries(kinds), 'smoke', w.boxes.filter((b: any) => b.emit === 'smoke').length, 'spray', w.boxes.filter((b: any) => b.emit === 'spray').length);
}
