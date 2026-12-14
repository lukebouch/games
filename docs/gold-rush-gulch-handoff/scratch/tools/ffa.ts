// Finds places for everyone-for-themselves spawns that cannot see one another, in twinned pairs (x, z and -x, -z).
//   node /tmp/gold-rush-gulch/tools/ffa.ts [level.json] [pairs wanted, default 12]
// Prints the west-bank half as JSON, for FFA in skeleton.ts (or to copy into a level as free-for-all-spawn pieces with their twins).
// spawns.test.ts wants 16 at least, each 10 m from the hill, out of the bases, with a way to the hill and back,
// and 8 picked one after another to be over 8 m apart and out of each other's sight.
import { readFileSync } from 'node:fs';
const REPO = process.env.REPO ?? '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64';
const P = `${REPO}/games/paintball`;
const { buildLevel } = await import(`${P}/level.ts`);
const { exposed } = await import(`${P}/spawns.ts`);
const { baseAt, groundAt, lieAt, cast } = await import(`${P}/world.ts`);
const { buildNav, flood, nodeAt } = await import(`${P}/nav.ts`);
const { fits } = await import(`${P}/physics.ts`);
const level = JSON.parse(readFileSync(process.argv[2] ?? '/tmp/gold-rush-gulch/skeleton.json', 'utf8')), want = Number(process.argv[3] ?? 12);
level.pieces = level.pieces.filter((p: any) => p.piece !== 'free-for-all-spawn');
const w = buildLevel(level), nav = buildNav(w), hill = [nodeAt(nav, w.zone.x, w.zone.y, w.zone.z)], to = flood(nav, hill, { back: true }), from = flood(nav, hill);
type Spot = { x: number; y: number; z: number; yaw: number; crouch: boolean };
const ok = (x: number, z: number): Spot | null => {
  const y = groundAt(w, x, z);
  // On open ground (the land itself or the gulch floor), under the sky, with room, and a way to the hill and back.
  if (y > lieAt(w, x, z) + 0.01 || (y < lieAt(w, x, z) - 0.01 && y > -3.9)) return null;
  if (!fits(w, x, y, z) || baseAt(w, x, y, z) || Math.hypot(x - w.zone.x, z - w.zone.z) < 14) return null;
  if (cast(w, x, y + 1.7, z, 0, 1, 0, 30)) return null;
  for (const [dx, dz] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) if (!fits(w, x + dx, groundAt(w, x + dx, z + dz), z + dz) || Math.abs(groundAt(w, x + dx, z + dz) - y) > 0.01) return null;
  const at = nodeAt(nav, x, y, z);
  return at >= 0 && to[at] && from[at] ? { x, y, z, yaw: 0, crouch: false } : null;
};
const seen = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z) < 12 || exposed(w, a, b) || exposed(w, b, a);
const cands: Spot[] = [];
for (let x = -w.w / 2 + 6; x < 0; x += 2) for (let z = -w.d / 2 + 6; z <= w.d / 2 - 6; z += 2) { const s = ok(x, z); if (s && ok(-x, -z)) cands.push(s); }
// Greedy, spread out: always the candidate farthest from what is chosen, among those nobody chosen can see.
const twin = (s: Spot): Spot => ({ ...s, x: -s.x, z: -s.z, y: groundAt(w, -s.x, -s.z) });
const chosen: Spot[] = [];
let pool = cands.filter(s => !seen(s, twin(s)));
while (chosen.length < want * 2 && pool.length) {
  let best = pool[0], far = -1;
  for (const s of pool) { const d = chosen.length ? Math.min(...chosen.map(c => Math.hypot(c.x - s.x, c.z - s.z))) : Math.hypot(s.x + 60, s.z + 30) * -1 + 1000; if (d > far) { far = d; best = s; } }
  chosen.push(best, twin(best));
  pool = pool.filter(s => s !== best && !seen(s, best) && !seen(s, twin(best)) && !seen(twin(s), best));
}
console.error(`${cands.length} candidates, ${chosen.length / 2} pairs out of each other's sight`);
console.log(JSON.stringify(chosen.filter((_, i) => i % 2 === 0).map(s => [s.x, s.z])));
