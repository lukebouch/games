// Writes games/paintball/levels/gold-rush-gulch.json. The source of the level: edit here and run
//   node /tmp/gold-rush-gulch/tools/level.ts [out.json]
// Everything solid is put down twice by `both`: on the west (red) bank, and turned half round about the middle for the east.
// Decoration is put down once, wherever it belongs. Heights given as `abs` are worked out into the level's `y` at the end.
import { writeFileSync } from 'node:fs';
const REPO = process.env.REPO ?? '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64';
const P = `${REPO}/games/paintball`;
const { buildLevel } = await import(`${P}/level.ts`);
const { pieceOf } = await import(`${P}/pieces/index.ts`);

import { list, r3, DUST, ROCK, type Placed } from './lib.ts';
import base from './level-base.ts';
import dress from './level-dress.ts';

const head = {
  name: 'Gold Rush Gulch', w: 192, d: 144,
  ground: [DUST, '#dcb072'], soil: '#c0633a', lining: '#a8603c',
  palette: { sky: '#58b7d8', fog: '#ffd9b0', sun: '#ffd49a', hemiSky: '#bfe3f2', hemiGround: '#e8a070', azimuth: Number(process.env.AZ ?? 232), elevation: 25, deep: '#0c9fb0', shallow: '#52e3d2', disc: 1.6 },
  surroundings: {
    base: 'canyon', water: -6, grass: ['#e0b070', '#d9a866', '#e6b877', '#cf9a5a'], shore: '#e6c58a', rock: ROCK, rock2: '#b5693f', wild: 'cactus', thick: 0.3, seed: 31, floor: '#deae72',
    fence: { post: 1.6, thick: 0.14, rails: [0.5, 1.1], c: '#8a5a36', wood: '#7a5232' },
    models: {
      // A Monument Valley spire, 46 m tall at scale 1.
      spire: { pad: 14, blocks: [[0, -4, 0, 22, 10, 18, '#c8744a'], [0, 6, 0, 18, 8, 15, '#d98c5a'], [0, 14, 0, 14, 10, 12, '#b4623f'], [0, 24, 0, 11, 9, 9, '#e6a36e'], [1, 33, 0, 8, 8, 7, '#cf8050'], [1, 41, 0, 6, 5, 5, '#a8583a']] },
      // A mitten butte: a slab with a thumb.
      mitten: { pad: 18, blocks: [[0, -4, 0, 30, 9, 20, '#c8744a'], [0, 5, 0, 26, 7, 17, '#d98c5a'], [-2, 12, 0, 20, 12, 14, '#b4623f'], [-2, 24, 0, 17, 10, 12, '#e6a36e'], [-3, 34, 0, 13, 6, 10, '#cf8050'], [13, 12, 1, 5, 20, 6, '#cf8050'], [13, 32, 1, 4, 5, 5, '#a8583a']] },
      // A prairie wind pump (it does not turn: the one on the ranch does).
      pump: { pad: 4, blocks: [[-1.4, -2, -1.4, 0.4, 14, 0.4, '#7a5436'], [1.4, -2, -1.4, 0.4, 14, 0.4, '#7a5436'], [-1.4, -2, 1.4, 0.4, 14, 0.4, '#7a5436'], [1.4, -2, 1.4, 0.4, 14, 0.4, '#7a5436'], [0, 6, 0, 3.4, 0.3, 3.4, '#8a5f3c'], [0, 12, 0, 3.2, 0.4, 3.2, '#8a5f3c'], [0, 12.4, 0, 0.4, 3, 0.4, '#6b4a2f'], [0, 13, 1.2, 5, 5, 0.3, '#d9dde4'], [0, 14.6, -2.4, 0.3, 1.6, 3.4, '#c8402f'], [4, -1, 0, 3.6, 1.6, 2.4, '#8a5f3c']] },
      // A covered wagon on the trail.
      wagon: { blocks: [[0, 0.8, 0, 4.2, 1.2, 2, '#8a5f3c'], [0, 2, 0, 3.8, 1.9, 2.2, '#f2e8d0'], [-1.3, 0, 1.1, 1.2, 1.2, 0.3, '#6b4a2f'], [1.3, 0, 1.1, 1.2, 1.2, 0.3, '#6b4a2f'], [-1.3, 0, -1.1, 1.2, 1.2, 0.3, '#6b4a2f'], [1.3, 0, -1.1, 1.2, 1.2, 0.3, '#6b4a2f'], [3.4, 0.9, 0, 3, 0.2, 0.2, '#6b4a2f']] },
    } as Record<string, { pad?: number; blocks: unknown[][] }>,
    features: [
      // North, front-lit by the low sun: the long railway trestle between two mesas, with the railway's water stop.
      { kind: 'mesa', x: -150, z: -215, w: 130, d: 80, h: 34 }, { kind: 'mesa', x: 165, z: -215, w: 130, d: 80, h: 38 },
      { kind: 'viaduct', x: 8, z: -205, l: 190, h: 18 }, { kind: 'train', x: 8, z: -205, l: 190, h: 18 },
      { kind: 'water-tower', x: -98, z: -168 },
      { kind: 'landmark', model: 'spire', x: 40, z: -300, scale: 1.3 }, { kind: 'landmark', model: 'mitten', x: -40, z: -330, scale: 1.5 },
      // North-east, over the Motherlode: the rock arch, and another mine up the hill.
      { kind: 'arch', x: 175, z: -110, k: 1.5, turn: 1 }, { kind: 'headframe', x: 150, z: -165 },
      // East, behind the camp: spires and the wagon trail out.
      { kind: 'road', w: 5, c: '#dcb98a', course: [[97, 0], [150, -10], [215, 14], [300, 0], [420, 30]] },
      { kind: 'landmark', model: 'wagon', x: 150, z: -4 },
      { kind: 'landmark', model: 'spire', x: 250, z: 60 }, { kind: 'landmark', model: 'mitten', x: 290, z: -90, scale: 1.2, turn: 1 }, { kind: 'mesa', x: 330, z: 130, w: 150, d: 110, h: 44 },
      // South: the next town over, low mesas.
      { kind: 'village', x: -30, z: 185, r: 24, houses: 7, style: 'frontier', church: false },
      { kind: 'mesa', x: 110, z: 250, w: 160, d: 90, h: 30 }, { kind: 'landmark', model: 'spire', x: -130, z: 230, scale: 1.1 },
      // West, behind the ranch, where the sun goes down: silhouettes, the trail in, a wind pump.
      { kind: 'road', w: 5, c: '#dcb98a', course: [[-97, 0], [-150, 12], [-220, -16], [-310, -6], [-430, -40]] },
      { kind: 'landmark', model: 'pump', x: -140, z: 60 }, { kind: 'crops', x: -165, z: 75, w: 40, d: 30, crop: 'wheat' },
      { kind: 'landmark', model: 'mitten', x: -260, z: 70, scale: 1.4 }, { kind: 'landmark', model: 'spire', x: -240, z: -110, scale: 1.5 }, { kind: 'mesa', x: -340, z: -40, w: 120, d: 160, h: 48 },
      { kind: 'rocks', x: -125, z: -95, n: 7, k: 1.6, c: '#c8744a' }, { kind: 'rocks', x: 130, z: 95, n: 7, k: 1.6, c: '#c8744a' }, { kind: 'rocks', x: 60, z: -140, n: 5, k: 2, c: '#b4623f' },
    ] as Record<string, unknown>[],
  },
  robots: { few: 4, normal: 8, lots: 16 },
};

const parts = (process.env.PARTS ?? 'base,dress').split(',');
if (parts.includes('base')) base();
if (parts.includes('dress')) dress(head.surroundings);

// ---- Work the absolute heights out into `y`, each from the ground under its own middle once the land and all that is dug from above is there.
const order = (p: Placed) => pieceOf(p.piece).phase;
const terrain = buildLevel({ ...head, surroundings: undefined, pieces: [...list.filter(p => order(p) < 2).map(({ abs: _, ...p }) => p), { piece: 'hill-zone', x: 0, z: 0 }] } as never);
const surface = (x: number, z: number) => terrain.terrain.h[Math.floor(z + head.d / 2) * head.w + Math.floor(x + head.w / 2)];
const pieces = list.map(({ abs, ...p }) => {
  if (abs === undefined) return p;
  const { piece, x, z, ...rest } = p;
  return { piece, x, z, y: r3(abs - surface(x, z)), ...rest };
});
const J = (v: unknown) => JSON.stringify(v);
const { surroundings: s, robots, ...top } = head, { models, features, ...land } = s;
const json = `{
${Object.entries(top).map(([k, v]) => `  ${J(k)}: ${J(v)},`).join('\n')}
  "surroundings": {
${Object.entries(land).map(([k, v]) => `    ${J(k)}: ${J(v)},`).join('\n')}
    "models": {
${Object.entries(models).map(([k, m]) => `      ${J(k)}: {\n${m.pad ? `        "pad": ${m.pad},\n` : ''}        "blocks": [\n${m.blocks.map(b => '          ' + J(b)).join(',\n')}\n        ]\n      }`).join(',\n')}
    },
    "features": [
${features.map(f => '      ' + J(f)).join(',\n')}
    ]
  },
  "robots": ${J(robots)},
  "pieces": [
${pieces.map(p => '    ' + J(p)).join(',\n')}
  ]
}
`;
JSON.parse(json);
writeFileSync(process.argv[2] ?? `${P}/levels/gold-rush-gulch.json`, json);
const count = new Map<string, number>();
for (const p of pieces) count.set(p.piece, (count.get(p.piece) ?? 0) + 1);
console.log(`${pieces.length} pieces written (${[...count].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => `${k} ${n}`).join(', ')})`);
