// What Parrot Keys is covered with.
import { fbm, hash, lerp, noise, smooth } from '../sums.mjs';
import { cells, islandOf, N } from './grid.mjs';
import { ISLANDS, W } from './plan.mjs';
import { lagoon } from './sea.mjs';

export const COLOURS = {
  bed: '#ead7a2',
  coralsand: '#f1e4bd',
  sand: '#f0d9a0',
  sand2: '#e6cb8e',
  dune: '#b9c572',
  meadow: '#8fcb57',
  lush: '#74b54c',
  wood: '#6fa24c',
  wood2: '#628f48',
  moss: '#7d9a4a',
  path: '#e0bb7c',
  path2: '#d5ac69',
  clay: '#c4683c',
  clay2: '#d07c4c',
  gold: '#dba65e',
  lime: '#d9cfb4',
  lime2: '#c9bd9e',
  basalt: '#5f6672',
  basalt2: '#6d7480',
  pave: '#dcd6c2',
  pave2: '#c7c4a8',
  scute: '#86a348',
  scute2: '#74923f',
  scute3: '#98b356',
  seam: '#54723a',
  skin: '#a9c26a',
  mud: '#6d6244',
  gravel: '#b9b4a8',
  weed: '#7f9a62',
  sand3: '#cdbb8a',
  deepsand: '#b0a585',
  ooze: '#8f9484',
  searock: '#7f8790',
  searock2: '#6d7480',
  abyss: '#5d6872',
};
/** What comes up on each, as in engine/undergrowth.ts. */
export const GROWS = {
  meadow: ['meadow', 'scute', 'scute2', 'scute3'],
  lush: ['lush', 'skin'],
  woods: ['wood', 'wood2', 'moss', 'seam'],
  dune: ['dune'],
  sand: ['sand', 'sand2'],
  path: ['path', 'path2'],
  stones: ['lime2'],
};
export const NAMES_OF = Object.keys(COLOURS);
export const ID = Object.fromEntries(NAMES_OF.map((n, i) => [n, i + 1]));
const id = ID;

/** The bed of the sea, by how deep it is and how steep. */
function under(x, z, y, steep, ragged) {
  const calm = lagoon(x, z);
  if (y < -14) return id.abyss;
  if (steep >= 1.5) return hash(x >> 1, z >> 1, 335) < 0.5 ? id.searock : id.searock2;
  if (y > -9 && y < -2.6 && ragged > lerp(0.3, 0.36, calm)) return id.weed;
  if (y > -4.5 + 2 * ragged) return id.coralsand;
  if (y > -7.5 + 2 * ragged) return id.bed;
  if (y > -10 + 3 * ragged) return id.sand3;
  return ragged > 0.3 ? id.ooze : id.deepsand;
}

/** Open ground, in patches: from, and what, down to anything lower. */
const PATCHES = {
  macaw: [
    [0.18, id.clay2],
    [0.02, id.gold],
    [-0.22, id.lush],
    [-9, id.wood],
  ],
  coco: [
    [0.1, id.lush],
    [-9, id.meadow],
  ],
  moon: [
    [0.1, id.lush],
    [-9, id.meadow],
  ],
};
const USUAL = [
  [0.22, id.wood2],
  [0, id.wood],
  [-0.25, id.lush],
  [-9, id.meadow],
];

/** An island, away from its water. */
function ground(g, { c, x, z, d, w, ragged, warm }) {
  const { rocky, steep, bankOff, crag, trail } = g;
  const sandy = (1 - smooth(0.3, 0.6, rocky[c])) * 19 - d + 9 * ragged;
  let k;
  if (trail[c]) k = noise(x / 2, z / 2, 131) > 0.66 ? id.path2 : id.path;
  else if (crag[c] || steep[c]) {
    const s = hash(x >> 1, z >> 1, 119);
    // Green on top wherever a cliff is as high as the land behind it.
    const top = d > 3 && s < 0.62;
    k = top ? (s < 0.3 ? id.lush : id.wood) : warm ? (s > 0.8 ? id.clay2 : id.clay) : s > 0.8 ? id.lime : id.lime2;
  } else if (sandy > 4) k = ragged > 0.25 ? id.sand2 : id.sand;
  else if (sandy > -4 && rocky[c] < 0.5) k = id.dune;
  else if (bankOff[c] < 2.2 + 2 * ragged) k = id.moss;
  else {
    const n = fbm(x, z, 30, 117) + 0.4 * ragged;
    k = (PATCHES[ISLANDS[w - 1]?.key] ?? USUAL).find(q => n > q[0])[1];
  }
  return k;
}

/** What the ground is covered with, and which of it is bare rock. */
export function paint(g) {
  const { Y, inland, rocky, which, crag, steep, trail, wet, shell, seam, plate } = g;
  const cover = new Uint8Array(N);
  const rock = new Uint8Array(N);
  const [macaw, keel, coco, tangle, turtle, star] = ['macaw', 'keel', 'coco', 'tangle', 'turtle', 'star'].map(islandOf);
  for (const [c, x, z] of cells()) {
    const y = Y[c] / 2;
    const d = inland[c];
    const w = which[c];
    const ragged = fbm(x, z, 24, 111) * 0.6 + fbm(x, z, 7, 113) * 0.55;
    const fall = Math.max(...[c - 1, c + 1, c - W, c + W].map(n => (n < 0 || n >= N ? 0 : (Y[c] - Y[n]) / 2)));
    const rise = Math.max(
      ...[c - 1, c + 1, c - W, c + W].map(n => (n < 0 || n >= N || inland[n] > 0 ? 0 : (Y[n] - Y[c]) / 2)),
    );
    const warm = w === macaw || w === keel || w === coco;
    let k;
    if (d <= 0) k = under(x, z, y, Math.max(rise, fall), ragged);
    else if (!Number.isNaN(wet[c]))
      k = w === tangle ? (ragged > 0.1 ? id.mud : id.sand3) : ragged > 0.15 ? id.lime2 : id.gravel;
    else if (w === tangle)
      k = trail[c] ? id.path : y < 0.6 ? (ragged > 0.2 ? id.mud : id.sand2) : ragged > 0 ? id.moss : id.wood2;
    else if (w === star) k = d < 13 + 5 * ragged ? (ragged > 0.25 ? id.sand2 : id.sand) : d < 17 ? id.dune : id.meadow;
    else if (w === turtle && shell[c] < 1)
      k = trail[c] ? id.path : seam[c] ? id.seam : [id.scute, id.scute2, id.scute3][(plate[c] * 7) % 3];
    else if (w === turtle) k = trail[c] ? id.path : d < 2.6 + ragged ? id.sand : ragged > 0.2 ? id.lush : id.skin;
    else k = ground(g, { c, x, z, d, w, ragged, warm });
    cover[c] = k;
    if (d > 0 && Number.isNaN(wet[c]) && (crag[c] || steep[c] || (d < 7 && rocky[c] > 0.45)) && w !== turtle)
      rock[c] = warm ? 1 : 3;
    if (w === turtle && steep[c]) rock[c] = 3;
  }
  return { cover, rock };
}
