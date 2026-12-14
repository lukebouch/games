import { readFileSync } from 'node:fs';
const P = '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball';
const { buildLevel } = await import(`${P}/level.ts`);
const N = await import(`${P}/nav.ts`);
const level = JSON.parse(readFileSync('/tmp/gold-rush-gulch/yardB.json', 'utf8'));
const w = buildLevel(level), nav = N.buildNav(w);
const at = (p: any) => N.nodeAt(nav, p.x, p.y, p.z);
const red = w.spawns.filter((q: any) => q.side === 0), blue = w.spawns.filter((q: any) => q.side === 1);
console.log(red.map((q: any) => `${q.x},${q.z}`).join(' ; '), '|', blue.map((q: any) => `${q.x},${q.z}`).join(' ; '));
const i = +process.argv[2];
const a = N.path(nav, at(red[i]), at({ x: -1, y: 0, z: 0 })), b = N.path(nav, at(blue[i]), at({ x: 1, y: 0, z: 0 }));
const f = (p: any) => p.map((t: any) => `${t.x.toFixed(1)},${t.z.toFixed(1)}`);
const fa = f(a), fb = f(b.map((t: any) => ({ x: -t.x, z: -t.z })));
console.log(fa.length, fb.length);
for (let j = 0; j < Math.max(fa.length, fb.length); j++) if (fa[j] !== fb[j]) console.log(j, fa[j], '|', fb[j]);
// which nodes exist on one side only near the wagons
for (const [cx, cz] of [[-46, 2.5], [-27, -2.5], [-62, 24]]) for (let z = cz - 4; z <= cz + 4; z += 0.5) for (let x = cx - 4; x <= cx + 4; x += 0.5) {
  const [p, q] = N.columnAt(nav, x, z), [r, s] = N.columnAt(nav, -x, -z);
  if (q - p !== s - r) console.log('differs', x, z, q - p, s - r);
}
