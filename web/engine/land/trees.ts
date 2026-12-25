// The country's trees: some of their own accord, and thick where there is a wood.
import { rgb } from '../../kit/three/color.ts';
import { hash } from '../kit.ts';
import type { Tree } from '../surroundings.ts';
import type { Country } from './country.ts';
import type { LandMesh } from './mesh.ts';
import { noise, smooth } from './noise.ts';
import type { Setting } from './ring.ts';
import { shadeOf, tree, type Detail, type Planted } from './tree.ts';

/** There is a place for one in every square of so many metres. */
const SPACING = 6;
/** How far beyond the fence there are any, and how far off they get plainer. */
const REACH = {
  quick: { all: 320, plain: 80, block: 140 },
  fine: { all: 430, plain: 110, block: 220 },
};
/** From here on a quick map's trees are a single box each. */
const SINGLE = 160;
/** How much darker a tree in the shade of a hill is. */
const SHADED = 0.75;

type Placed = Planted & { out: number };

export function plantTrees(set: Setting) {
  const { country, world, quick } = set;
  const { thick } = country.ground;
  const far = REACH[quick ? 'quick' : 'fine'].all;
  const likeliest = Math.max(thick * 0.64, country.thickest * 1.15);
  if (likeliest <= 0) return;
  const across = world.w / 2 + far;
  const deep = world.d / 2 + far;
  for (let k = Math.floor(-deep / SPACING); k <= Math.floor(deep / SPACING); k++) {
    for (let i = Math.floor(-across / SPACING); i <= Math.floor(across / SPACING); i++) {
      if (hash(i, k, 14) > likeliest || thinned(country.out(i * SPACING, k * SPACING), hash(i, k, 11), quick)) continue;
      const placed = place(set, i, k, far);
      if (placed) draw(set, placed);
    }
  }
}
/** Fewer of them the farther off. */
function thinned(out: number, roll: number, quick: boolean) {
  return (out > 180 && roll > 0.55) || (quick && out > 260 && roll > 0.35);
}

/** The tree in the square at `i` and `k`, if one grows there. */
function place(set: Setting, i: number, k: number, far: number): Placed | null {
  const { country, quick } = set;
  const { ground } = country;
  const x = (i + hash(i, k, 12) * 0.8) * SPACING;
  const z = (k + hash(i, k, 13) * 0.8) * SPACING;
  const out = country.out(x, z);
  if (out < 7 || out > far) return null;
  const patch = noise(x / 70, z / 70, ground.seed + 40);
  const wild = ground.thick * smooth(0.45, 0.75, patch) * 0.6 + ground.thick * 0.04;
  const roll = hash(i, k, 14);
  // `on` is dear, so first ask whether even a wood could grow one.
  if (roll > Math.max(wild, country.thickest * 1.15)) return null;
  const { wood, keep } = country.on(x, z);
  if (keep || roll > (wood ? wood.thick : wild)) return null;
  const y = groundAt(country, x, z, out, quick);
  if (y < ground.water + (ground.base === 'coast' ? 1.4 : 0.5)) return null;
  const treeLine = (ground.base === 'alpine' ? 50 : 60) + (patch - 0.5) * 20;
  if (y > treeLine && ground.base !== 'canyon') return null;
  if (tooSteep(set, x, z)) return null;
  return {
    kind: wood?.kind ?? wildAt(ground.wild, y, roll, ground.thick),
    x,
    y,
    z,
    scale: 1.1 + hash(i, k, 15) * (out > 180 ? 1.6 : 1.1),
    tint: hash(i, k, 16),
    out,
  };
}
/** How high the block there stands, `out` from the fence. */
function groundAt(country: Country, x: number, z: number, out: number, quick: boolean) {
  let size = 8;
  if (out < 14) size = 1;
  else if (out < 40) size = 2;
  else if (out < 150) size = 4;
  return country.block(middleOf(x, size), middleOf(z, size), size, quick && size === 8 ? 2 : 4);
}
/** The middle of the block of a size that a place is in, along one axis. */
export const middleOf = (at: number, size: number) => Math.floor(at / size) * size + size / 2;

function tooSteep({ country, coarse, quick }: Setting, x: number, z: number) {
  if (quick && coarse.fall(x, z) <= 12) return false;
  return (
    Math.abs(country.height(x + 3, z) - country.height(x - 3, z)) +
      Math.abs(country.height(x, z + 3) - country.height(x, z - 3)) >
    9
  );
}
/** What grows of its own accord. Palms keep to the shore, and leave some of that to others. */
function wildAt(wild: Tree, y: number, roll: number, thick: number): Tree {
  return wild === 'palm' && (y > 4 || roll > thick * 0.3) ? 'leafy' : wild;
}

const colours = new Map<string, readonly number[]>();
function colourOf(c: string) {
  let r = colours.get(c);
  if (!r) colours.set(c, (r = rgb(c)));
  return r;
}

function draw({ sheets, coarse, quick, bound }: Setting, t: Placed) {
  const { kind, x, y, z, out } = t;
  const mesh = sheets.forTree(x, z, out);
  const shaded = coarse.sunlight(x, y + 2, z) < 1;
  const dye = (c: string) => (shaded ? colourOf(c).map(v => v * SHADED) : colourOf(c));
  if (quick && out > SINGLE && kind !== 'palm' && kind !== 'cactus') {
    drawSingle(mesh, t, dye(shadeOf(kind, t.tint)), bound);
    return;
  }
  const { plain, block } = REACH[quick ? 'quick' : 'fine'];
  let detail: Detail = 'full';
  if (out > block) detail = 'block';
  else if (out > plain) detail = 'plain';
  const sways = out < 110 && kind !== 'cactus';
  tree(
    (w, h, d, c, bx, by, bz) => {
      const from = mesh.n;
      mesh.box({ w, h, d, x: bx, y: by, z: bz }, dye(c), out < 60 && by > y + 0.2, bound);
      if (sways && by > y) mesh.sway(from, y);
    },
    t,
    detail,
  );
}
function drawSingle(mesh: LandMesh, { kind, x, y, z, scale }: Planted, colour: readonly number[], bound: number) {
  const w = (kind === 'pine' ? 2.6 : 2.8) * scale;
  const h = (kind === 'pine' ? 4.8 : 3.4) * scale;
  mesh.box({ w, h, d: w, x, y: y + 0.6 * scale, z }, colour, false, bound);
}
