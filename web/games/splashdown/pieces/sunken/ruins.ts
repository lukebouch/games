// What is left of the town about the drowned temple. It stands on the sea bed, at 0.
import { hash, type Kit } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import { num } from '../../../../engine/pieces/piece.ts';
import {
  barnacles,
  beam,
  column,
  coral,
  courses,
  crystals,
  fallen,
  hanging,
  jar,
  log,
  PATINA,
  round,
  STONE,
  TAU,
  weed,
} from '../growth.ts';
import { piece } from '../piece.ts';
import { DARK, GILT, statue } from './stone.ts';

/** Two pillars and a round arch of cut stones between them, `w` wide inside and `h` high. `ax` is the way it stands. */
function arch(k: Kit, x: number, y: number, z: number, w: number, h: number, along: boolean, seed: number, t = 1) {
  const put = (off: boolean, l: number, hh: number, d: number, c: string, u: number, yy: number, f = {}) =>
    k[off ? 'off' : 'deco'](along ? l : d, hh, along ? d : l, c, x + (along ? u : 0), y + yy, z + (along ? 0 : u), f);
  for (const side of both) {
    put(true, t, h - 0.9 + 0.5, t, STONE[0], (side * (w + t)) / 2, -0.5);
    put(false, t + 0.24, 0.24, t + 0.24, STONE[3], (side * (w + t)) / 2, h - 1);
    put(false, t + 0.2, 0.4, t + 0.2, STONE[2], (side * (w + t)) / 2, 0);
    put(true, t, 0.5, t, STONE[1], side * (w / 2 + t * 0.32), h - 0.76);
    put(true, t * 0.9, 0.46, t, STONE[0], side * (w / 2 - t * 0.12), h - 0.3);
  }
  put(true, w * 0.72, 0.5, t, STONE[1], 0, h);
  put(false, 0.5, 0.66, t + 0.2, STONE[3], 0, h - 0.06);
  if (seed % 3) put(true, w + t * 2.3, 0.36, t + 0.36, STONE[3], 0, h + 0.5);
  else put(true, (w + t * 2) * 0.55, 0.36, t + 0.36, STONE[3], -w * 0.24, h + 0.5);
}

/** How much room something takes and where the find in it lies. */
type Middle = [room: number, x: number, y: number, z: number];

/** A dry fountain, if there can be such a thing down here. Coral has taken it. */
function fountain(k: Kit, seed: number, ground: number, bed: (x: number, z: number) => number): Middle {
  for (let i = 0; i < 8; i++) {
    const angle = (i * TAU) / 8;
    const far = 2.3;
    if (i === seed % 8) continue;
    k.deco(2, 0.8, 0.42, STONE[i % 2 ? 0 : 3], far * Math.sin(angle), ground, far * Math.cos(angle), { ry: angle });
    if (i % 2)
      k.off(1.1, 0.75, 1.1, STONE[1], far * Math.sin(angle) * 0.95, ground, far * Math.cos(angle) * 0.95, {
        hide: true,
      });
    else
      k.off(
        i % 4 ? 0.36 : 1.7,
        0.75,
        i % 4 ? 1.7 : 0.36,
        STONE[1],
        far * Math.sin(angle),
        ground,
        far * Math.cos(angle),
        {
          hide: true,
        },
      );
  }
  k.deco(4.4, 0.12, 4.4, '#7fb6c4', 0, ground, 0, { ry: TAU / 16 });
  round(k, 0, ground, 0, 1.5, 0.9, STONE[1], STONE[0]);
  k.off(2.2, 0.3, 2.2, STONE[3], 0, ground + 1.5, 0);
  k.deco(2, 0.34, 2, STONE[3], 0, ground + 1.48, 0, { ry: TAU / 8 });
  round(k, 0, ground + 1.8, 0, 0.9, 0.5, STONE[1]);
  k.off(1.2, 0.24, 1.2, STONE[3], 0, ground + 2.7, 0);
  // A bronze fish stands on its tail at the top.
  k.off(0.44, 1, 0.5, PATINA[0], 0, ground + 3.1, 0);
  k.deco(0.5, 0.5, 0.7, PATINA[1], 0, ground + 3.8, 0.12, { rx: 0.5 });
  k.deco(0.12, 0.7, 0.5, PATINA[2], 0, ground + 3.4, -0.4, { rx: 0.4 });
  k.deco(0.9, 0.3, 0.2, PATINA[2], 0, ground + 2.92, 0);
  for (const side of both) k.deco(0.08, 0.14, 0.14, GILT, side * 0.26, ground + 4.1, 0.3);
  for (let i = 0; i < 5; i++)
    coral(
      k,
      1.5 * Math.cos(i * 1.3 + seed),
      ground + 0.1,
      1.5 * Math.sin(i * 1.3 + seed),
      0.6 + 0.2 * (i % 2),
      seed + i,
    );
  return [3.4, 0, bed(0, 3.9), 3.9];
}

/** A little theatre: three rows round the north of a stage, and the two masks. */
function theatre(k: Kit, seed: number, ground: number): Middle {
  for (let row = 0; row < 3; row++) {
    const far = 4 + row * 1.15;
    const SEATS = 7;
    for (let i = 0; i < SEATS; i++) {
      if (row === 2 && (i + seed) % 5 === 0) continue;
      const angle = (Math.PI * (i + 0.5)) / SEATS;
      const x = far * Math.cos(angle);
      const z = -far * Math.sin(angle);
      const width = (far * Math.PI) / SEATS + 0.12;
      const high = 0.5 * (row + 1);
      k.deco(width, high + 0.5, 1.2, STONE[(i + row) % 3], x, ground - 0.5, z, { ry: angle - TAU / 4 });
      k.deco(width, 0.1, 0.2, STONE[3], x - 0.5 * Math.cos(angle), ground + high - 0.06, z + 0.5 * Math.sin(angle), {
        ry: angle - TAU / 4,
      });
      k.off(
        0.95 + 0.5 * Math.abs(Math.sin(angle)),
        high,
        0.95 + 0.5 * Math.abs(Math.cos(angle)),
        STONE[1],
        x,
        ground,
        z,
        {
          hide: true,
        },
      );
    }
  }
  // An unbroken stone for the find, even where some of the paving is missing.
  k.deco(1.34, 0.1, 2.54, STONE[1], 0, ground, 0.85);
  for (let i = -2; i <= 2; i++) {
    if (!i) continue;
    for (const j of [0, 1]) {
      if ((i * 3 + j + seed) % 6) k.deco(1.24, 0.1, 1.24, STONE[(i + j + 4) % 3], i * 1.3, ground, j * 1.3 + 0.2);
    }
  }
  for (const side of both) {
    const x = side * 3;
    const z = 3;
    k.off(1.4, 0.7, 1, STONE[2], x, ground, z);
    k.off(1.2, 1.4, 0.5, STONE[3], x, ground + 0.7, z);
    k.deco(0.9, 0.3, 0.56, STONE[3], x, ground + 2.05, z);
    for (const e of both) {
      k.deco(0.3, 0.18, 0.1, DARK, x + e * 0.28, ground + 1.5, z + 0.24, { rz: side * e * 0.3 });
      k.deco(0.34, 0.16, 0.1, DARK, x + e * 0.2, ground + 1, z + 0.24, { rz: side * e * 0.55 });
    }
    k.deco(0.2, 0.3, 0.2, STONE[1], x, ground + 1.2, z + 0.28);
  }
  return [6.6, 0, ground + 0.1, 0.8];
}

/** A ring of columns, some of them still carrying their stones, about a crystal on a stand. */
function crystalRing(
  k: Kit,
  reach: number,
  seed: number,
  bed: (x: number, z: number) => number,
  ground: number,
): Middle {
  const ring = Math.min(4, reach - 1.2);
  for (let i = 0; i < 8; i++) {
    const angle = (i * TAU) / 8 + TAU / 16;
    const x = ring * Math.cos(angle);
    const z = ring * Math.sin(angle);
    const up = (i + seed) % 8 < 5;
    column(k, x, bed(x, z), z, up ? 3.8 : 0.9 + 1.6 * hash(i, seed, 251), 0.4, i, up);
    if (up && (i + 1 + seed) % 8 < 5) {
      const next = angle + TAU / 8;
      const nextX = ring * Math.cos(next);
      const nextZ = ring * Math.sin(next);
      beam(k, [x, ground + 4.02, z], [nextX, ground + 4.02, nextZ], 0.8, 0.5, STONE[1], true);
      beam(k, [x * 1.03, ground + 4.36, z * 1.03], [nextX * 1.03, ground + 4.36, nextZ * 1.03], 1.1, 0.2, STONE[3]);
    }
  }
  k.deco(2 * ring - 0.6, 0.1, 2 * ring - 0.6, STONE[1], 0, ground, 0);
  k.deco(2 * ring - 0.8, 0.14, 2 * ring - 0.8, STONE[0], 0, ground, 0, { ry: TAU / 8 });
  k.off(0.9, 1, 0.9, STONE[2], 0, ground, -1);
  k.deco(1.1, 0.2, 1.1, STONE[3], 0, ground + 0.9, -1);
  crystals(k, 0, ground + 1.1, -1, 0.9, seed);
  k.lamps.push({ x: 0, y: ground + 2, z: -1, i: 3.4 });
  return [ring + 0.9, 0, ground + 0.14, 1];
}

/** A great arch for somebody's victory, long since forgotten. */
function victoryArch(k: Kit, ground: number, seed: number): Middle {
  for (const side of both) {
    k.off(1.8, 5, 2, STONE[0], side * 2.5, ground - 0.8, 0);
    k.off(2.1, 0.6, 2.3, STONE[2], side * 2.5, ground, 0);
    k.deco(2, 0.3, 2.2, STONE[3], side * 2.5, ground + 3.4, 0);
    k.deco(0.5, 3, 0.3, STONE[3], side * 2.5, ground + 0.6, 1.1);
    k.deco(0.9, 0.9, 0.12, PATINA[1], side * 2.5, ground + 1.7, -1.04);
    k.off(0.9, 0.7, 1.9, STONE[1], side * 1.5, ground + 3.7, 0);
  }
  k.off(2.4, 0.5, 2, STONE[3], 0, ground + 4.1, 0);
  k.off(6.8, 0.4, 2.3, STONE[3], 0, ground + 4.55, 0);
  k.off(5.4, 1, 1.7, STONE[1], -0.6, ground + 4.95, 0);
  k.off(3.4, 0.3, 1.9, STONE[3], -1.4, ground + 5.95, 0);
  for (const side of both) {
    for (let i = 0; i < 4; i++)
      k.deco(0.5, 0.5, 0.08, PATINA[i % 3], -2.4 + i * 1.1, ground + 5.2, side * 0.88, { rz: 0.785 });
  }
  hanging(k, 's', 1.15, 1.6, 2, ground + 4.6, 1.3, seed);
  return [3.9, 0, ground, 0];
}

/** What the ruins have in the middle, by their seed. Gives back how much room it takes and where the find lies. */
function heart(k: Kit, of: number, seed: number, reach: number, bed: (x: number, z: number) => number): Middle {
  const ground = bed(0, 0);
  if (of === 0) {
    return fountain(k, seed, ground, bed);
  }
  if (of === 1) {
    return theatre(k, seed, ground);
  }
  if (of === 2) {
    return crystalRing(k, reach, seed, bed, ground);
  }
  return victoryArch(k, ground, seed);
}

/** A place for something to stand: `space` to each side of it, and which way it runs. */
type Spot = { i: number; x: number; y: number; z: number; own: number; space: number; along: boolean };

function grownColumn(k: Kit, { i, x, y, z, own }: Spot, seed: number) {
  const high = 3.4 + 1.6 * hash(i, seed, 259);
  column(k, x, y - 0.1, z, high, 0.46, own);
  if (own % 2) hanging(k, 's', z + 0.77, x, 1.2, y + high - 0.1, 1.4, own);
  barnacles(k, 's', z + 0.44, x, y + 0.9, 0.4, 3, own);
}

function leaningColumn(k: Kit, { i, x, y, z, own }: Spot, seed: number) {
  const lean = hash(i, seed, 260) * TAU;
  const length = 3.6;
  k.off(1.3, 0.4, 1.3, STONE[2], x, y, z);
  log(
    k,
    [x, y + 0.3, z],
    [x + Math.cos(lean) * length * 0.36, y + length, z + Math.sin(lean) * length * 0.36],
    0.86,
    STONE[i % 3],
    true,
    STONE[(i + 1) % 3],
  );
  weed(k, x - Math.cos(lean), y, z - Math.sin(lean), 1.6, own);
}

function fallenColumn(k: Kit, { x, y, z, own, space }: Spot, angle: number) {
  const lie = angle + TAU / 4;
  const half = Math.min(2.6, space + 0.4);
  fallen(
    k,
    [x - Math.cos(lie) * half, y + 0.4, z - Math.sin(lie) * half],
    [x + Math.cos(lie) * half, y + 0.34, z + Math.sin(lie) * half],
    0.46,
    own,
  );
}

/** A wall with its doorway, stepped down where the top of it has gone. */
function doorway(k: Kit, { i, x, y, z, own, space, along }: Spot, seed: number) {
  const length = Math.min(5.4, space * 2);
  const wallHigh = 2.5;
  k.wall(
    along ? 'x' : 'z',
    x,
    z,
    length,
    wallHigh,
    [[0.3 * (hash(i, seed, 261) - 0.5), 1.9, 0, 2.1]],
    STONE[own % 3],
    y - 0.05,
    0.6,
    STONE[3],
  );
  for (const [u, wide, high] of [
    [-length / 2 + 0.7, 1.4, 1.1],
    [-length / 2 + 1.5, 1.3, 0.55],
  ])
    k.off(
      along ? wide : 0.6,
      high,
      along ? 0.6 : wide,
      STONE[(own + 1) % 3],
      along ? x + u : x,
      y + wallHigh - 0.05,
      along ? z : z + u,
    );
  courses(
    k,
    along ? 's' : 'e',
    (along ? z : x) + 0.31,
    (along ? x : z) - length / 2,
    (along ? x : z) + length / 2,
    y + 0.2,
    y + 2.3,
    own,
    STONE,
    u => Math.abs(u - (along ? x : z)) < 1.5,
    2.2,
  );
}

function gate(k: Kit, { x, y, z, own, along }: Spot) {
  for (const e of both) column(k, along ? x + e * 1.5 : x, y, along ? z : z + e * 1.5, 3.4, 0.4, own + e, true);
  k.off(along ? 4.3 : 0.9, 0.5, along ? 0.9 : 4.3, STONE[1], x, y + 3.4, z);
  k.off(along ? 4.6 : 1.2, 0.2, along ? 1.2 : 4.6, STONE[3], x, y + 3.9, z);
}

function steppedStone(k: Kit, { x, y, z, own }: Spot) {
  for (let j = 0; j < 3; j++) k.off(2 - j * 0.5, 0.4, 2 - j * 0.5, STONE[j % 3], x, y + j * 0.4, z);
  coral(k, x, y + 1.2, z, 0.9, own);
}

/**
 * The town: `reach` from its middle, which has `room` kept clear about it. `across` if its street runs east and west.
 */
type Town = { reach: number; room: number; seed: number; across: boolean; bed: (x: number, z: number) => number };

function byTheStreet(k: Kit, { x, y, z, own }: Spot, what: number, across: boolean) {
  if (what < 0.5 && Math.abs(across ? z : x) > 1.5) {
    column(k, x, y, z, 0.8 + 2.6 * what, 0.4, own, false);
  } else {
    jar(k, x, y, z, own, what > 0.7);
    jar(k, x + 0.7, y, z + 0.4, own + 1, what < 0.8);
  }
}

/** The street through the middle of it, what paving is left. */
function street(k: Kit, { reach, room, seed, across, bed }: Town) {
  for (let u = -reach + 1.2, i = 0; u < reach - 1; u += 1.7, i++) {
    for (const v of [-0.85, 0.85]) {
      if (Math.abs(u) > room && hash(i, seed, v < 0 ? 253 : 254) < 0.62) {
        const x = across ? u : v;
        const z = across ? v : u;
        k.deco(1.5, 0.3, 1.5, STONE[(i + (v < 0 ? 0 : 1)) % 3], x, bed(x, z) - 0.2, z, {
          ry: 0.16 * (hash(i, seed, 255) - 0.5),
          rz: 0.1 * (hash(i, seed, 256) - 0.5),
        });
      }
    }
  }
}

/** Stones, weed and coral between. */
function betweenStones(k: Kit, { reach, room, seed, across, bed }: Town, before: number, loots: [number, number][]) {
  for (let i = 0; i < reach * 2.2 && k.boxes.length - before < 385; i++) {
    const far = (reach - 0.5) * Math.sqrt(hash(i, seed, 262));
    const angle = hash(i, seed, 263) * TAU;
    const x = far * Math.cos(angle);
    const z = far * Math.sin(angle);
    const y = bed(x, z);
    if (far < room + 0.3 || Math.abs(across ? z : x) < 1.6 || loots.some(l => Math.hypot(l[0] - x, l[1] - z) < 1))
      continue;
    if (i % 4 === 0) weed(k, x, y, z, 1 + 1.8 * hash(i, seed, 264), i + seed, 3);
    else if (i % 4 === 1) {
      coral(k, x, y, z, 0.5 + 0.6 * hash(i, seed, 265), i + seed);
    } else {
      const size = 0.5 + 0.8 * hash(i, seed, 266);
      k.deco(size, size * 0.5, size * 0.8, STONE[i % 3], x, y - 0.08, z, { ry: i, rz: 0.2 });
    }
  }
}

/** What stands there, by what was drawn for it. */
function standing(k: Kit, spot: Spot, { reach, seed }: Town, what: number, angle: number, loots: [number, number][]) {
  const { x, y, z, own, along } = spot;
  if (what < 0.2) {
    grownColumn(k, spot, seed);
  } else if (what < 0.32) {
    leaningColumn(k, spot, seed);
  } else if (what < 0.46) {
    fallenColumn(k, spot, angle);
  } else if (what < 0.6) arch(k, x, y, z, 2.1, 3.1, along, own, 0.8);
  else if (what < 0.78) {
    doorway(k, spot, seed);
    if (loots.length < 1 + +(reach > 12) + +(reach > 18)) loots.push(along ? [x, z + 1.1] : [x + 1.1, z]);
  } else if (what < 0.88) {
    gate(k, spot);
  } else if (what < 0.95) {
    statue(k, x, y, z, 3, own, Math.sign(-z) || 1);
  } else {
    steppedStone(k, spot);
  }
}

/**
 * Columns, arches and paving of the town round it, standing and fallen, inside `r` metres. Every seed is another town,
 * about a fountain, a theatre, a ring of columns or a great arch.
 */
piece(
  'Landmarks',
  'ground',
  'Drowned ruins',
  { r: num(12, 5, 26, 1), seed: num(1, 0, 99, 1) },
  (k, { r: reach, seed }) => {
    const before = k.boxes.length;
    const bed = (x: number, z: number) => k.surface(x, z, 'point');
    const middle = seed % 4 === 1 && reach < 9 ? 0 : seed % 4;
    const [room, findX, findY, findZ] = heart(k, middle, seed, reach, bed);
    const full = () => k.boxes.length - before > 335;
    k.mark('loot', findX, findY, findZ);
    // The street through the middle of it, what paving is left.
    const across = hash(seed, 1, 252) < 0.5;
    const town: Town = { reach, room, seed, across, bed };
    street(k, town);
    // Whatever stands about it, spread as the seeds of a sunflower are, so that there is always a way between.
    const inner = room + 1.3;
    const outer = reach - 0.9;
    const count = Math.max(3, Math.min(26, Math.round((outer * outer - inner * inner) / 17)));
    const loots: [number, number][] = [];
    for (let i = 0; i < count && !full(); i++) {
      const far = Math.sqrt(inner * inner + ((outer * outer - inner * inner) * (i + 0.5)) / count);
      const angle = i * 2.39996 + seed * 1.7;
      const x = far * Math.cos(angle);
      const z = far * Math.sin(angle);
      const y = bed(x, z);
      const space = Math.min(reach - far, far - room, 3);
      const what = hash(i, seed, 257);
      const along = hash(i, seed, 258) < 0.5;
      const own = seed * 5 + i;
      const spot: Spot = { i, x, y, z, own, space, along };
      // Nothing big on the street itself.
      if (space < 1.7 || Math.abs(across ? z : x) < 2.2) {
        byTheStreet(k, spot, what, across);
        continue;
      }
      standing(k, spot, town, what, angle, loots);
    }
    for (const [x, z] of loots) k.mark('loot', x, bed(x, z), z);
    betweenStones(k, town, before, loots);
  },
);
