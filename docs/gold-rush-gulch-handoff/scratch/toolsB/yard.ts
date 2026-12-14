// Writes /tmp/gold-rush-gulch/yardB.json: the skeleton with Package B's pieces swapped in and set out. node toolsB/yard.ts
import { readFileSync, writeFileSync } from 'node:fs';
const REPO = '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64', P = `${REPO}/games/paintball`;
const { buildLevel } = await import(`${P}/level.ts`);
const { pieceOf } = await import(`${P}/pieces/index.ts`);
type Placed = { piece: string; x: number; z: number; y?: number; turn?: number; set?: Record<string, any>; abs?: number };
const level = JSON.parse(readFileSync('/tmp/gold-rush-gulch/skeleton.json', 'utf8'));
const ROCKC = '#c9683c';
let seed = 0;
const out: Placed[] = [];
for (const p of level.pieces as Placed[]) {
  const s = p.set ?? {};
  if (p.piece === 'block' && p.x === 0 && Math.abs(p.z) < 5) continue;                                  // the trestle's stand-ins
  if (p.piece === 'butte' && s.d === 12) { out.push({ ...p, piece: 'mesa', set: { w: s.w, d: s.d, h: s.h, seed: Math.abs(p.x) > 30 ? 3 : 7, gaps: Math.abs(p.x) === 22 ? [['s', 0, 1.6]] : [] } }); continue; }
  if (p.piece === 'butte' && s.d === 10) { out.push({ piece: 'falls-head', x: p.x, z: p.z, ...(p.turn ? { turn: p.turn } : {}), set: { look: p.z < 0 ? 'falls' : 'mill' } }); continue; }
  if (p.piece === 'block' && s.c === ROCKC && s.standable === false) { const west = p.x < 0 || (p.x === 0 && p.z < 0); const key = `${Math.abs(p.x)},${Math.abs(p.z)}`; out.push({ ...p, piece: 'rock-outcrop', set: { w: s.w, d: s.d, h: s.h, seed: (Math.abs(p.x) * 3 + Math.abs(p.z)) % 10 } }); continue; }
  if (p.piece === 'lookout-tower' && Math.abs(p.x) === 84) { out.push({ piece: 'windmill-pump', x: p.x, z: p.z, ...(p.turn ? { turn: p.turn } : {}), set: { h: 5, look: p.x < 0 ? 'windmill' : 'claim' } }); continue; }
  out.push(p);
}
const put = (piece: string, x: number, z: number, o: Partial<Placed> = {}) => out.push({ piece, x, z, ...o });
const both = (piece: string, x: number, z: number, o: Partial<Placed> = {}, east: Record<string, any> = {}) => { put(piece, x, z, o); put(piece, -x || 0, -z || 0, { ...o, turn: ((o.turn ?? 0) + 2) % 4, set: { ...o.set, ...east } }); };
put('trestle-bridge', 0, 0, { abs: 0, set: { clock: true } });
put('open-grave', -37, 38); put('winding-wheel', 37, -38);

// Gulch walls: every edge of the pits but the two end walls (the falls heads dress those) and the adits' mouths.
const PITS = [[1, -58, 27, -38], [-3, -38, 15, -10], [-10, -10, 10, 10], [-15, 10, 3, 38], [-27, 38, -1, 58]];
const inPit = (x: number, z: number) => PITS.some(([a, b, c, d]) => x >= a && x < c && z >= b && z < d);
const skip = (ax: string, v: number, u: number) => (ax === 'x' && Math.abs(v) === 58) || (ax === 'z' && Math.abs(v) === 27 && Math.abs(Math.abs(u + 0.5) - 44) < 2);
let walls = 0;
const run = (ax: 'x' | 'z', v: number, a: number, b: number, turn: number) => {
  for (let n = Math.ceil((b - a) / 14), i = 0; i < n; i++) {
    const p = Math.round(a + (b - a) * i / n), q = Math.round(a + (b - a) * (i + 1) / n), m = (p + q) / 2;
    put('gulch-wall', ax === 'x' ? m : v, ax === 'x' ? v : m, { abs: -4, turn, set: { l: q - p, h: 4, seed: ++walls * 7 % 100 } });
  }
};
// Walls along x (at z = v): pit to the south is turn 0, to the north turn 2. Walls along z (at x = v): pit to the east turn 3, west turn 1.
for (let v = -60; v <= 60; v++) for (const [ax, turnA, turnB] of [['x', 0, 2], ['z', 3, 1]] as const) for (const side of [0, 1]) {
  let start: number | null = null;
  for (let u = -30; u <= 62; u++) {
    const here = ax === 'x' ? [inPit(u, v), inPit(u, v - 1)] : [inPit(v, u), inPit(v - 1, u)];
    const wall = (side ? here[1] && !here[0] : here[0] && !here[1]) && !skip(ax, v, u);
    if (wall && start === null) start = u;
    if (!wall && start !== null) { run(ax, v, start, u, side ? turnB : turnA); start = null; }
  }
}
// The flume, from the falls' trough down the west walls to the mill's launder.
for (const [ax, v, a, b] of [['z', 1, -58, -37.15], ['x', -38, -3, 1.85], ['z', -3, -38, -9.15], ['x', -10, -10, -2.15], ['z', -10, -10, 10.85], ['x', 10, -15, -9.15], ['z', -15, 10, 38.85], ['x', 38, -27, -14.15], ['z', -27, 38, 58]] as const)
  put('flume', ax === 'x' ? (a + b) / 2 : v, ax === 'x' ? v : (a + b) / 2, { abs: -1.5, turn: ax === 'x' ? 0 : 3, set: { l: Math.round((b - a) * 100) / 100 } });

// The life.
both('wagon', -46, 2.5, { set: { load: 'canvas' } }, { load: 'hay' });
both('wagon', -27, 0, { turn: 2, set: { load: 'coach' } }, { load: 'canvas' });
both('wagon', -62, 24, { turn: 1, set: { load: 'open' } }, { load: 'ore' });
both('corral-fence', -68, 16, { set: { l: 12, gate: true } }); both('corral-fence', -74, 22, { turn: 1, set: { l: 12 } }); both('corral-fence', -62, 22, { turn: 1, set: { l: 12 } });
both('prospector-tent', -70, -12, { turn: 1 }, { c: '#efe3c2' }); both('prospector-tent', -66, -20, {}, { c: '#e6d2a8' });
both('sluice-box', -8, 22, { abs: -4, turn: 1 }); both('sagebrush', -55, -44, { set: { k: 1.2 } }); both('sagebrush', -30, 44); both('sagebrush', -44, 22, { set: { k: 0.8 } }); both('sagebrush', -13, -50, { set: { k: 1.5 } });
for (const [x, z, k] of [[-13, -30, 1.3], [-12.5, 13, 1.1], [-18, 30, 1.5], [-6, -41, 1.2]]) both('cottonwood', x, z, { set: { k } });
put('gold-pile', 14, -65, { abs: -4, set: { n: 1.6 } }); put('gold-pile', 10, -62.5, { abs: -4, set: { n: 1 } }); put('gold-pile', 17.5, -66, { abs: -4, set: { n: 0.9 } });
put('gold-pile', 0.2, 3.4, { abs: -4.2, set: { n: 0.5 } }); put('gold-pile', 13, -57, { abs: -4, set: { n: 0.5 } });
put('golden-duck', 14, -65, { abs: -4 + 1.2 * 1.6 + 0.02 });
put('bedroll', 19, -62, { abs: -4, turn: 1 }); put('dig-heap', 8, -66.5, { abs: -4 }); put('campfire', 17.5, -62.5, { abs: -4 }); put('treasure-chest', 11.5, -66.6, { abs: -4 }); put('canoe', 12.2, -60.6, { abs: -4, turn: 1 });
put('boarded-drift', 21.4, -64, { abs: -4, turn: 1, set: { w: 2 } });
put('dig-heap', -9, 66.5, { abs: -4 });
put('ore-tram', 49, -44, { set: { l: 18, h: 2.8 } });
put('twisted-tree', -43, 41, { set: { h: 7 } });
put('vulture', -38.4, 39.5, { y: 2.72 }); put('vulture', -40, 40, { y: 13, set: { mode: 'circling', r: 9 } }); put('vulture', 50, 58, { abs: 6.4, set: { mode: 'perched' } });
put('graves', -42, 45, { turn: 2 });
put('chickens', -75, 6); put('chickens', -72, -19, { turn: 1 });
put('weather-vane', -80, -26, { abs: 8.72 });
put('rocking-chair', -25.5, -6.2); put('rocking-chair', -76, -18.6, { turn: 3 });
put('campfire', 72, 10); put('camp-light', 72, 10); put('bedroll', 73.5, 11, { turn: 2 });
put('sagebrush', 60, 40); put('cactus', 58, -46); put('cactus', -66, 44);

const terrain = buildLevel({ ...level, surroundings: undefined, pieces: [...out.filter(p => pieceOf(p.piece).phase < 2).map(({ abs: _, ...p }) => p), { piece: 'hill-zone', x: 0, z: 0 }] });
const surface = (x: number, z: number) => terrain.terrain.h[Math.floor(z + level.d / 2) * level.w + Math.floor(x + level.w / 2)];
level.pieces = out.map(({ abs, ...p }) => { if (abs === undefined) return p; const { piece, x, z, ...rest } = p; return { piece, x, z, y: Math.round((abs - surface(x, z)) * 1e6) / 1e6, ...rest }; });
const { pieces, surroundings, ...top } = level;
writeFileSync('/tmp/gold-rush-gulch/yardB.json', `{\n${Object.entries(top).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join('\n')}\n  "surroundings": ${JSON.stringify(surroundings)},\n  "pieces": [\n${pieces.map((p: Placed) => '    ' + JSON.stringify(p)).join(',\n')}\n  ]\n}\n`);
console.log(`${pieces.length} pieces, ${walls} gulch walls`);
