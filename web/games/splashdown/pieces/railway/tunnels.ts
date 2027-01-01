// What lets the line through a hill: what is dug, and what lines it.
import { hash } from '../../../../engine/kit.ts';
import { both, IRON } from '../../../../engine/pieces/parts.ts';
import { type Cell, LANTERN, type Line, PLANKS, STONE, type Tunnel, type Way } from './line.ts';

const LINING = ['#8b7f74', '#7d7268', '#978a7e', '#72685f'];
/** Half how wide a tunnel is, and how high. */
const BORE = 3.1;
const TALL = 5;
/** How far out a refuge is dug, and a way in from the side. */
const REFUGE = 4.9;
const WAY = 5.6;

/** Whether another way opens into it there. */
const openTo = (line: Line, c: Cell) =>
  line.places.ways.some(([at, side, width]) => line.apart(c.s, at) < width / 2 && c.off * side > 0);

/** Whether that column is dug out for a tunnel. */
export function isDug(line: Line, c: Cell) {
  if (!line.tunnel(c.s)) return false;
  const off = Math.abs(c.off);
  return off <= BORE || (off < REFUGE && line.refuge(c)) || (off < WAY && openTo(line, c));
}

/** How high the roof is over the bed beside the bore, in a refuge or a way in. */
const sideHeight = (line: Line, c: Cell) => (openTo(line, c) ? 3.2 : 2.6);

/** How high its rounded roof is there. */
function roofHeight(line: Line, c: Cell) {
  const off = Math.abs(c.off);
  if (off > BORE) return sideHeight(line, c);
  if (off > 2.3) return 4;
  return off > 1.4 ? 4.6 : TALL;
}

export function digTunnel(line: Line, c: Cell, floor: string) {
  const { k } = line;
  k.sink(c.x, c.z, c.x + 1, c.z + 1, c.y, floor);
  const under = Math.min(c.y + roofHeight(line, c), k.surface(c.x, c.z) - 0.6);
  k.roof(c.x, c.z, c.x + 1, c.z + 1, undefined, LINING[3], under);
}

/** Its walls in courses of stone, but for where something else opens into it. */
function walls(line: Line, tunnel: Tunnel) {
  const { k } = line;
  for (const [i, j] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    for (const c of line.cells.values()) {
      if (!line.within(c.s, tunnel) || !isDug(line, c)) continue;
      const next = line.cell(c.x + i, c.z + j);
      const goesOn = next && (isDug(line, next) || !line.tunnel(next.s));
      const inTheOpen = k.height(c.x + i, c.z + j) < c.y + 2;
      const wayIn =
        openTo(line, c) && (!next || (Math.abs(next.off) >= WAY && Math.abs(next.off) - Math.abs(c.off) > 0.7));
      if (goesOn || inTheOpen || wayIn) continue;
      const height = Math.abs(c.off) > BORE ? sideHeight(line, c) : TALL;
      const top = Math.min(c.y + height, k.surface(c.x, c.z) - 0.6);
      let course = 0;
      for (let y = c.y - 0.1; y < top; y += 0.85, course++)
        k.deco(
          i ? 0.08 : 1,
          Math.min(0.85, top - y),
          i ? 1 : 0.08,
          LINING[(course + (hash(c.x + c.z, course, 7) > 0.6 ? 1 : 0)) & 3],
          c.x + 0.5 + i * 0.46,
          y,
          c.z + 0.5 + j * 0.46,
        );
    }
  }
}

/** Timber sets, with a lantern on every third. */
function timbers(line: Line, [from, length]: Tunnel) {
  for (let s = 2.5, set = 0; s < length - 1; s += 4, set++) {
    const at = from + s;
    const opening = (e: number) => line.places.refuges.some(([a, side]) => refugeBy(line, a, from, s) && side === e);
    for (const e of both) {
      if (opening(e)) continue;
      line.put(0.3, 3.9, 0.3, PLANKS[0], at, e * 2.62, 0);
      line.beam([at, e * 2.6, 3.2], [at, e * 1.5, 4.6], 0.22, 0.22, PLANKS[1]);
    }
    line.put(0.32, 0.32, 5.3, PLANKS[2], at, 0, 4.7);
    if (set % 3 === 1) {
      const preferred = set % 2 ? 1 : -1;
      const e = opening(preferred) ? -preferred : preferred;
      const [x, y, z] = line.by(at, e * 2.3, 3);
      line.put(0.08, 0.08, 0.36, IRON, at, e * 2.45, 3.2);
      line.put(0.24, 0.3, 0.24, LANTERN, at, e * 2.3, 2.9, { glow: true });
      line.put(0.3, 0.08, 0.3, IRON, at, e * 2.3, 3.2);
      line.k.lamps.push({ x, y, z, i: 7 });
    }
  }
}

/** Whether a refuge is right by where a set would stand, `s` metres into a tunnel. */
const refugeBy = (line: Line, refuge: number, from: number, s: number) =>
  Math.min(line.wrap(refuge - from - s), line.wrap(from + s - refuge)) < 1.8;

/** A board over a hole in the wall to stand in, with a red light. */
function refugeFrame(line: Line, s: number, side: number) {
  line.put(2.5, 0.3, 0.2, PLANKS[2], s, side * 3, 2.45);
  for (const o of both) line.put(0.22, 2.5, 0.22, PLANKS[0], s + o * 1.15, side * 3, 0);
  line.put(0.18, 0.22, 0.18, '#e2483d', s, side * 2.86, 2.5, { glow: true });
}

/** Older timber, and a board to say so, where another way comes in. */
function wayFrame(line: Line, [s, side, width]: Way) {
  for (const out of [3.05, 4.7]) {
    for (const o of both) line.put(0.34, 3, 0.34, PLANKS[1], s + o * (width / 2 - 0.1), side * out, 0);
    line.put(width + 0.7, 0.34, 0.36, PLANKS[2], s, side * out, 2.86);
  }
  line.put(1.9, 0.5, 0.1, '#8a6a45', s, side * 2.84, 3.3);
  line.put(0.24, 0.3, 0.24, LANTERN, s, side * 2.8, 2.56, { glow: true });
  const [x, y, z] = line.by(s, side * 2.6, 2.4);
  line.k.lamps.push({ x, y, z, i: 6 });
}

/** A portal of cut stone at one of its ends, `e` -1 for the first. */
function portal(line: Line, [from, length]: Tunnel, e: number) {
  const s = e < 0 ? from - 0.1 : from + length + 0.1;
  for (const o of both) {
    for (let i = 0; i < 7; i++) {
      const colour = STONE[(i + (o > 0 ? 1 : 0)) & 3];
      line.put(1.3, 0.82, i % 2 ? 1.5 : 1.2, colour, s, o * (3.75 + (i % 2 ? 0 : 0.12)), i * 0.82 - 0.1);
    }
  }
  for (let i = 0; i < 9; i++) {
    const t = (i - 4) / 4;
    const h = 5.05 - 1.15 * t * t;
    line.put(1.36, 5.9 - h, 0.78, STONE[(i * 3) & 3], s, t * 2.8, h);
  }
  line.put(1.5, 0.45, 9.2, STONE[2], s, 0, 5.85);
  line.put(1.5, 1.2, 0.8, STONE[2], s + e * 0.06, 0, 4.95);
  line.put(1.2, 0.5, 8.2, STONE[1], s, 0, 6.3);
}

export function buildTunnel(line: Line, tunnel: Tunnel) {
  const { refuges, ways } = line.places;
  walls(line, tunnel);
  timbers(line, tunnel);
  for (const [s, side] of refuges) if (line.within(s, tunnel)) refugeFrame(line, s, side);
  for (const way of ways) if (line.within(way[0], tunnel)) wayFrame(line, way);
  for (const e of both) portal(line, tunnel, e);
}
