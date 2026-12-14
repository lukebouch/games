// How high things are at places in a level, for working out a piece's `y` (which is measured from the ground under the piece's middle).
//   node /tmp/gold-rush-gulch/tools/height.ts level.json x,z [x,z ...]
// Prints, for each place: `lie` (the land as the landforms left it), `surface` (the ground under the sky there once everything is dug:
// what `y` is measured from for pieces that are not landforms; a pit's or a creek's bed, but NOT a tunnel's floor, whose surface is the ground above it),
// `floor` (the lowest ground there, a tunnel's floor included), and the tops of any solid boxes over it.
// To put a piece's own zero at absolute height H: y = H - surface.
import { readFileSync } from 'node:fs';
const REPO = process.env.REPO ?? '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64';
const P = `${REPO}/games/paintball`;
const { buildLevel } = await import(`${P}/level.ts`);
const { pieceOf } = await import(`${P}/pieces/index.ts`);
const { groundAt, lieAt } = await import(`${P}/world.ts`);
const [file, ...places] = process.argv.slice(2);
const level = JSON.parse(readFileSync(file, 'utf8'));
const w = buildLevel(level);
// The surface is the ground before anything is dug under it: build the land and what is dug from above only.
const open = buildLevel({ ...level, surroundings: undefined, pieces: [...level.pieces.filter((p: any) => pieceOf(p.piece).phase < 2), { piece: 'hill-zone', x: 0, z: 0 }] });
for (const p of places) {
  const [x, z] = p.split(',').map(Number);
  const tops = w.boxes.filter((b: any) => !b.deco && !b.hide && b.x0 <= x && b.x1 > x && b.z0 <= z && b.z1 > z).map((b: any) => +b.y1.toFixed(2)).sort((a: number, b: number) => a - b);
  console.log(`${x}, ${z}: lie ${lieAt(w, x, z)}  surface ${+groundAt(open, x, z).toFixed(2)}  floor ${+groundAt(w, x, z).toFixed(2)}  box tops [${[...new Set(tops)].join(', ')}]`);
}
