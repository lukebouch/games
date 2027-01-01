// A whole country's land in one piece: any coast, slope, cliff and river, a metre at a time. Splashdown's island stands
// on one, drawn by scripts/splashdown-island/land.mjs.
import { hash, type Kit } from '../../../engine/kit.ts';
import { colour, data, num } from '../../../engine/pieces/piece.ts';
import { CAP } from '../../../engine/world.ts';
import { type Values, piece } from './piece.ts';

const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * Packs rows of whole numbers for `drawn-land`: how each differs from the one north of it, as runs of `count` and
 * `change`.
 */
export function pack(rows: ArrayLike<number>[]): string[] {
  const n = (v: number): string => {
    let s = '';
    do {
      s = DIGITS[(v % 31) + (s ? 31 : 0)] + s;
      v = Math.floor(v / 31);
    } while (v);
    return s;
  };
  return rows.map((row, k) => {
    let out = '';
    for (let i = 0; i < row.length;) {
      const at = (j: number) => row[j] - (k ? rows[k - 1][j] : 0);
      const v = at(i);
      let j = i + 1;
      while (j < row.length && at(j) === v) j++;
      out += n(j - i) + n(v < 0 ? -v * 2 - 1 : v * 2);
      i = j;
    }
    return out;
  });
}

export function unpack(rows: readonly string[], w: number): Int16Array {
  const out = new Int16Array(rows.length * w);
  rows.forEach((s, k) => {
    let p = 0;
    let i = 0;
    // A digit of 31 or more has another after it.
    const next = () => {
      let v = 0;
      for (;;) {
        const q = DIGITS.indexOf(s[p++]);
        if (q < 0) throw new Error('This land is written wrongly');
        v = v * 31 + (q % 31);
        if (q < 31) return v;
      }
    };
    while (p < s.length) {
      const n = next();
      const z = next();
      const v = z % 2 ? -(z + 1) / 2 : z / 2;
      for (const e = Math.min(w, i + n); i < e; i++) out[k * w + i] = v + (k ? out[(k - 1) * w + i] : 0);
    }
  });
  return out;
}

const DRAWN = {
  w: num(8, 2, 1000, 2),
  heights: data(),
  cover: data(),
  colours: data(),
  water: data(),
  falls: data(),
  foam: colour('#f4fdff'),
  rock: data(),
  strata: data(),
  stone: data(),
  bed: num(1.5, 0.5, 6, 0.5),
  snow: colour('#e8eff7'),
};
type Drawn = Values<typeof DRAWN>;
// Keep the layers in front of the cliff even from the far shore with a fixed-point depth buffer.
const FACING = 0.1;
const THICK = 0.06;
const LEAST = [0, 2, 1, 3];
/** The side of a bed that has no colour of its own. */
const BANK = '#8f8f90';

/** The sheets down one face, a layer at a time, or all of it at once if it is snow. `put` lays one of them. */
function sheet(v: Drawn, key: number, put: (y0: number, y1: number, colour: string) => void) {
  const kind = key % 4;
  const heights = (key - kind) / 4;
  const layers = (kind === 3 ? v.stone : v.strata) as string[];
  const top = Math.floor(heights / 1000) / 2 - CAP;
  const low = ((heights % 1000) - 100) / 2;
  if (kind === 2) {
    put(low, top, v.snow);
    return;
  }
  const bed = kind === 3 ? v.bed * 2 : v.bed;
  for (let y = low; y < top;) {
    const i = Math.floor(y / bed + 1e-6);
    const to = Math.min(top, (i + 1) * bed);
    put(y, to, layers[((i % layers.length) + layers.length) % layers.length]);
    y = to;
  }
}

/** The lie of the land, `w` by `d`, its middle at 0: how high each column is, in half metres. */
type Land = { w: number; d: number; halfWide: number; halfDeep: number; levels: Int16Array };

/** The faces to the north or the south, each as long as it goes on at the same heights. */
function facesAlongX(
  k: Kit,
  { w, d, halfWide, halfDeep }: Land,
  faceAt: (column: number, next: number) => number,
  side: number,
  v: Drawn,
) {
  for (let j = 0; j < d; j++) {
    for (let i = 0; i < w;) {
      const column = j * w + i;
      const key = faceAt(column, column + side * w);
      let end = i + 1;
      if (key) {
        while (end < w && faceAt(column + end - i, column + end - i + side * w) === key) end++;
        const z = j - halfDeep + (side > 0 ? 1 : 0);
        sheet(v, key, (y0, y1, colour) =>
          k.deco(end - i, y1 - y0, FACING, colour, (i + end) / 2 - halfWide, y0, z + (side * FACING) / 2),
        );
      }
      i = end;
    }
  }
}

/** The same of those to the east or the west. */
function facesAlongZ(
  k: Kit,
  { w, d, halfWide, halfDeep }: Land,
  side: number,
  faceAt: (column: number, next: number) => number,
  v: Drawn,
) {
  for (let i = 0; i < w; i++) {
    for (let j = 0; j < d;) {
      const faceIn = (r: number) => (i + side < 0 || i + side >= w ? 0 : faceAt(r * w + i, r * w + i + side));
      const key = faceIn(j);
      let end = j + 1;
      if (key) {
        while (end < d && faceIn(end) === key) end++;
        const x = i - halfWide + (side > 0 ? 1 : 0);
        sheet(v, key, (y0, y1, colour) =>
          k.deco(FACING, y1 - y0, end - j, colour, x + (side * FACING) / 2, y0, (j + end) / 2 - halfDeep),
        );
      }
      j = end;
    }
  }
}

/** How many rows of it are dug at a time. */
const ROWS = 32;
function* digAndTint(
  k: Kit,
  { w, d, halfWide, halfDeep, levels }: Land,
  cover: Int16Array,
  colours: string[],
): Generator<void> {
  for (let j = 0; j < d; j++) {
    for (let i = 0; i < w; i++) {
      const column = j * w + i;
      const x = i - halfWide;
      const z = j - halfDeep;
      const y = levels[column] / 2;
      if (k.surface(x, z) !== y) k.dig(x, z, x + 1, z + 1, y);
      if (cover[column]) k.tint(x, z, x + 1, z + 1, colours[cover[column] - 1]);
    }
    if (j % ROWS === ROWS - 1) yield;
  }
}

function waters(k: Kit, v: Drawn) {
  for (const [x0, z0, x1, z1, y, dx, dz, off] of v.water as number[][])
    k.water(x0, z0, x1, z1, y, dx === undefined ? undefined : [dx, dz, off]);
  for (const [x, z, a, b, y, t] of v.falls as number[][])
    k.deco(a, t, b, v.foam, x, y, z, { breeze: 0.1 + 0.2 * hash(x, z) });
}

/** How far a bank stands over the water it holds in, so that no light gets through between them. */
const LIP = 0.02;
/** How far out over the edge it stands, or its face and the ends of white water would cut holes in each other. */
const PROUD = 0.01;
/** A drop of a metre, between these, is white water. Lower ones are in `falls`, and higher ones are waterfalls. */
const RAPID = [0.9, 1.2];

/**
 * Closes the side of any water that stands higher than what is next to it. The ground under it isn't drawn, so anyone
 * who looked in there would see through the map.
 */
function closeWaters(k: Kit, { w, d, halfWide, halfDeep, levels }: Land, cover: Int16Array, v: Drawn) {
  const strips = v.water as number[][];
  const colours = v.colours as string[];
  // All of it is at one height, but for how that was rounded.
  const sea = Math.min(...strips.map(q => q[4])) + 0.01;
  const wet = new Float64Array(w * d).fill(-Infinity);
  for (const [x0, z0, x1, z1, y] of strips) {
    for (let j = z0 + halfDeep; j < z1 + halfDeep; j++) {
      for (let i = x0 + halfWide; i < x1 + halfWide; i++) wet[j * w + i] = Math.max(wet[j * w + i], y);
    }
  }
  for (let column = 0; column < w * d; column++) {
    const y = wet[column];
    const bed = levels[column] / 2;
    if (y <= sea || bed >= y) continue;
    const i = column % w;
    const j = Math.floor(column / w);
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      if (i + dx < 0 || i + dx >= w || j + dz < 0 || j + dz >= d) continue;
      const next = column + dx + dz * w;
      const ground = levels[next] / 2;
      if (Math.max(ground, wet[next]) > y - LIP) continue;
      /** A sheet down this side, so thick, its middle so far out from that of the column. */
      const put = (thick: number, out: number, low: number, high: number, colour: string, breeze?: number) =>
        k.deco(
          dx ? thick : 1,
          high - low,
          dz ? thick : 1,
          colour,
          i + 0.5 - halfWide + dx * out,
          low,
          j + 0.5 - halfDeep + dz * out,
          breeze === undefined ? {} : { breeze },
        );
      const drop = wet[next] > ground ? y - wet[next] : Infinity;
      // White water shuts its own side, and a sheet behind it would end level with it, so that neither end was drawn.
      // Only the sea can be seen into, so there the side goes on down below it.
      const isWhite = drop < RAPID[1];
      const high = isWhite ? wet[next] - 0.05 + LIP : y + LIP;
      if (high > bed && (!isWhite || wet[next] <= sea))
        put(THICK, 0.5 + PROUD - THICK / 2, bed, high, cover[column] ? colours[cover[column] - 1] : BANK);
      if (drop > RAPID[0] && drop < RAPID[1]) {
        // Its middle is over the higher water. Over the lower, it would pass for a bush to whatever lives here.
        put(0.46, 0.49, wet[next] - 0.05, y + 0.05, v.foam, 0.1 + 0.2 * hash(i, j));
      }
    }
  }
}

/**
 * Land drawn a column at a time, round its middle, `w` across. It is the whole of a map's land, so no other landform
 * goes with it. `heights` are in half metres and `cover` is which of `colours` each column is, 0 for the map's own
 * grass, both packed. Slopes up to half a metre a metre are the lie of the land, and anything steeper is a cliff of its
 * soil. `water` is still water, x0, z0, x1, z1 and its height, or running water with which way it runs and how far off
 * its middle that is. `falls` are white water from one level to the next: middle, w, d, top and height. `rock` marks
 * the columns, packed too, whose cliffs show layers of `strata`, each `bed` metres thick, level all over the map as
 * real ones are. Those marked 2 are plain `snow` down their sides, and those marked 3 are layers of `stone`.
 */
piece('Landforms', 'ground', 'Drawn land', DRAWN, function* (k, v) {
  const { w } = v;
  const rows = v.heights as string[];
  const d = rows.length;
  if (!d) return;
  const levels = unpack(rows, w);
  const cover = unpack(v.cover as string[], w);
  const colours = v.colours as string[];
  yield;
  const halfWide = w / 2;
  const halfDeep = d / 2;
  const land: Land = { w, d, halfWide, halfDeep, levels };
  k.form(
    0,
    (x, z, was) => {
      const i = Math.floor(x + halfWide);
      const j = Math.floor(z + halfDeep);
      return i < 0 || j < 0 || i >= w || j >= d ? was : Math.max(0, levels[j * w + i] / 2);
    },
    [-halfWide, -halfDeep, halfWide, halfDeep],
  );
  yield;
  yield* digAndTint(k, land, cover, colours);
  yield;
  waters(k, v);
  closeWaters(k, land, cover, v);
  yield;
  if (!v.rock.length) return;
  // Thin sheets over the faces of a cliff, each as long as the face goes on at the same heights.
  const rock = unpack(v.rock as string[], w);
  const faceAt = (column: number, next: number) =>
    rock[column] && next >= 0 && next < levels.length && levels[column] - levels[next] >= LEAST[rock[column]]
      ? (levels[column] * 1000 + Math.max(levels[next], -4) + 100) * 4 + rock[column]
      : 0;
  for (const side of [-1, 1]) {
    facesAlongX(k, land, faceAt, side, v);
    yield;
    facesAlongZ(k, land, side, faceAt, v);
    yield;
  }
});
