// A level as text, north up: one character is 2 m across and 4 m down.  node /tmp/gold-rush-gulch/tools/ascii.ts [level.json]
//   ~ water   : gulch floor (open, below the land)   = tunnel or room underground   # building or rock you cannot stand on
//   M rock or roof you can stand on, 3 m up or more   - bridge deck or plank   L ladder   R B spawn bases   r b flag stands   H hill   * everyone-for-themselves spawn
import { readFileSync } from 'node:fs';
const REPO = process.env.REPO ?? '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64';
const P = `${REPO}/games/paintball`;
const { buildLevel } = await import(`${P}/level.ts`);
const { groundAt, lieAt, waterAt, baseAt } = await import(`${P}/world.ts`);
const level = JSON.parse(readFileSync(process.argv[2] ?? '/tmp/gold-rush-gulch/skeleton.json', 'utf8')), w = buildLevel(level);
// Where tunnels and rooms are, from the pieces themselves (a tunnel's roof and a bridge's deck look alike from above).
const dug: [number, number, number, number][] = level.pieces.filter((p: any) => ['tunnel', 'crawlway', 'room', 'pillared-hall'].includes(p.piece)).map((p: any) => {
  const l = p.set?.l ?? p.set?.w ?? 10, across = p.piece === 'tunnel' ? p.set?.w ?? 4 : p.piece === 'crawlway' ? 2 : p.set?.d ?? 8, odd = (p.turn ?? 0) % 2;
  const [a, b] = odd ? [across, l] : [l, across];
  return [p.x - a / 2, p.z - b / 2, p.x + a / 2, p.z + b / 2];
});
const under = (x: number, z: number) => dug.some(r => x > r[0] && x < r[2] && z > r[1] && z < r[3]);
const rows: string[] = [];
const tick = (x: number) => (x % 20 === 0 ? String(x) : '');
let head = '      ';
for (let x = -w.w / 2; x < w.w / 2; x += 2) { const t = tick(x); if (t && head.length <= 6 + (x + w.w / 2) / 2) head = head.padEnd(6 + (x + w.w / 2) / 2) + t; }
rows.push(head);
for (let z = -w.d / 2; z < w.d / 2; z += 4) {
  let row = (z % 8 === 0 ? String(z) : '').padStart(5) + ' ';
  for (let x = -w.w / 2; x < w.w / 2; x += 2) {
    const count: Record<string, number> = {};
    const vote = (c: string, n = 1) => { count[c] = (count[c] ?? 0) + n; };
    for (let dz = 0.5; dz < 4; dz++) for (let dx = 0.5; dx < 2; dx++) {
      const px = x + dx, pz = z + dz, g = groundAt(w, px, pz), lie = lieAt(w, px, pz);
      let c = ' ';
      let top = -99, solid = false, stand = false;
      for (const b of w.boxes) if (!b.deco && !b.hide && b.x0 <= px && b.x1 > px && b.z0 <= pz && b.z1 > pz && b.y1 > top) { top = b.y1; solid = true; stand = !b.off; }
      const open = !solid || top <= g + 0.2;
      if (waterAt(w, px, g + 0.1, pz) !== undefined && open) c = '~';
      else if (g < lie - 1.3 && open) c = ':';
      else if (g < lie - 1.3) c = '=';
      else if (solid && top - lie >= 2.5) c = stand ? 'M' : '#';
      else if (solid && top - lie > 0.2) c = '+';
      if (solid && g < lie - 1.3 && top >= lie - 0.5 && top <= lie + 0.6 && stand && (top - g) > 2) c = under(px, pz) ? '=' : '-';
      else if (c === '=' && !under(px, pz) && top <= lie + 0.6) c = '-';
      if (baseAt(w, px, 1, pz)) c = baseAt(w, px, 1, pz).side ? 'B' : 'R';
      vote(c);
    }
    let c = Object.entries(count).sort((a, b) => b[1] - a[1] || (a[0] === ' ' ? 1 : -1))[0][0];
    if (w.ladders.some((l: any) => l.x0 < x + 2 && l.x1 > x && l.z0 < z + 4 && l.z1 > z)) c = 'L';
    if (w.scattered.some((s: any) => s.x >= x && s.x < x + 2 && s.z >= z && s.z < z + 4)) c = '*';
    for (const s of w.stands) if (s.x >= x && s.x < x + 2 && s.z >= z && s.z < z + 4) c = s.side ? 'b' : 'r';
    if (Math.abs(w.zone.x - x - 1) <= 1 && Math.abs(w.zone.z - z - 2) <= 2) c = 'H';
    row += c;
  }
  rows.push(row);
}
console.log(rows.join('\n'));
