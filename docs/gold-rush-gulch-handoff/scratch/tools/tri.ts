import { readFileSync } from 'node:fs';
const P = '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball';
const { buildLevel } = await import(`${P}/level.ts`); const { vistaOf } = await import(`${P}/land.ts`);
const l = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const run = (g: any) => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
const w = buildLevel({ name: 't', w: l.w, d: l.d, surroundings: l.surroundings, pieces: [{ piece: 'hill-zone', x: 0, z: 0 }] }), v = run(vistaOf(w));
console.log('scenery triangles', [...v.parts, ...v.moving].reduce((n: number, p: any) => n + p.idx.length / 3, 0));
const full = buildLevel(l); console.log('boxes', full.boxes.length, 'solid', full.boxes.filter((b: any) => !b.deco).length, 'lamps', full.lamps.length, 'lanterns', full.lamps.filter((x: any) => x.night).length);
