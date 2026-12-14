// Counts the standing places a lamp lights on and before each of the two rocks, mirrored spot for mirrored spot.
import { readFileSync } from 'node:fs';
const P = '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball';
const { buildLevel } = await import(`${P}/level.ts`);
const N = await import(`${P}/nav.ts`);
const { glows } = await import(`${P}/night.ts`);
const w = buildLevel(JSON.parse(readFileSync(process.argv[2], 'utf8'))), nav = N.buildNav(w);
for (const [name, lo, hi] of [['on top', 4, 99], ['below', -99, 4]] as const) {
  let spots = 0, falls = 0, mill = 0, differ = 0;
  for (let q = 0; q < nav.x.length; q++) {
    const x = nav.x[q], y = nav.y[q], z = nav.z[q], px = x - 14, pz = z + 64;
    if (Math.abs(px) > 13 || pz < -5.5 || pz > 14 || y < lo || y >= hi) continue;
    const a = glows(w, x, y + 1, z), b = glows(w, -x, y + 1, -z);
    spots++; falls += +a; mill += +b; differ += +(a !== b);
  }
  console.log(`${name}: ${spots} mirrored spots, lit at the falls ${falls}, at the mill ${mill}, lit at one and not the other ${differ}`);
}
