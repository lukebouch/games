import { readFileSync } from 'node:fs';
const P = '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball';
const { buildLevel } = await import(`${P}/level.ts`);
const N = await import(`${P}/nav.ts`);
const level = JSON.parse(readFileSync('/tmp/gold-rush-gulch/yardB.json', 'utf8'));
const measure = (lv: any) => {
  const w = buildLevel(lv), nav = N.buildNav(w);
  const at = (p: any) => N.nodeAt(nav, p.x, p.y, p.z);
  const len = (from: any, to: any) => { const p = N.path(nav, at(from), at(to)); if (!p) return NaN; let d = 0, q = from; for (const t of p) { d += Math.hypot(t.x - q.x, t.y - q.y, t.z - q.z); q = t; } return d; };
  const s = (side: number, x: number) => w.spawns.filter((q: any) => q.side === side).map((q: any) => len(q, { x, y: 0, z: 0 }));
  const a = s(0, -1), b = s(1, 1);
  return [w.spawns.filter((q: any) => q.side === 0).slice(6).map((q: any) => `${q.x},${q.z}`).join(' ; '), a.map((v, i) => (v - b[i]).toFixed(2)).join(' ')];
};
console.log('all', measure(level));
const names = ['chickens', 'rocking-chair', 'graves', 'twisted-tree', 'cactus', 'campfire', 'open-grave', 'winding-wheel', 'vulture', 'ore-tram', 'weather-vane', 'wagon', 'prospector-tent', 'corral-fence', 'windmill-pump', 'sagebrush', 'cottonwood', 'rock-outcrop', 'mesa', 'falls-head', 'gulch-wall', 'flume', 'sluice-box', 'gold-pile', 'boarded-drift', 'dig-heap', 'bedroll', 'camp-light', 'canoe', 'treasure-chest', 'golden-duck'];
for (const n of names) console.log(n, measure({ ...level, pieces: level.pieces.filter((p: any) => p.piece !== n) })[1]);
