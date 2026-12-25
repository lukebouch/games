// The words maps are drawn in: colours, sides of the compass, openings and rectangles.
import type { Box, Palette, Zone } from '../world.ts';

export const C = {
  red: '#f0503c',
  blue: '#2f7de0',
  yellow: '#ffcf3f',
  cream: '#f4ecd6',
  wood: '#c98d4d',
  dark: '#a96f38',
  stone: '#b9b4a8',
  stone2: '#a19c92',
  dirt: '#c9a468',
  ink: '#2d3142',
  leaf: '#3f9148',
  leaf2: '#4faa52',
  leaf3: '#66bd5c',
  trunk: '#8c5a35',
  steel: '#8d97a8',
  floor: '#b58955',
  green: '#3f9148',
  grass: '#78bd4e',
  grass2: '#83c957',
};
/** Grass up a hillside, and on its top, where the ground is grass. */
export const GRASS = [
  [C.grass, C.grass2],
  ['#8bbf55', '#95c95e'],
  ['#a3c066', '#adc970'],
] as const;
export const SUNNY: Palette = {
  sky: '#7fd0f2',
  fog: '#a5def2',
  ground: C.grass,
  sun: '#ffebc8',
  hemiSky: '#bdd8ff',
  hemiGround: '#b08d92',
  azimuth: 239,
  elevation: 42.5,
  deep: '#2c88c2',
  shallow: '#61d7d9',
};
export type Side = 'n' | 's' | 'e' | 'w';
export type Axis = 'x' | 'z';
/** A hole in a wall: middle along it, width, bottom and top. */
export type Opening = [at: number, w: number, y0: number, y1: number];
export type Rect = [x0: number, z0: number, x1: number, z1: number];
/** A gap in a railing: the side it is on, the middle along that, and its width. */
export type RailGap = [side: Side, at: number, w: number];
/** What a box can be besides solid. */
export type Flags = Partial<
  Pick<
    Box,
    | 'deco'
    | 'see'
    | 'veil'
    | 'off'
    | 'hide'
    | 'glow'
    | 'breeze'
    | 'emit'
    | 'roost'
    | 'voice'
    | 'note'
    | 'rx'
    | 'ry'
    | 'rz'
    | 'panel'
  >
>;

export const OUT: Record<Side, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
export const FACING: Record<Side, Side> = { n: 's', s: 'n', e: 'w', w: 'e' };
/** Yaw that looks that way, or from one point to another. */
export const yawOf = (s: Side) => ({ n: 0, w: Math.PI / 2, s: Math.PI, e: -Math.PI / 2 })[s];
export const yawTo = (x0: number, z0: number, x1: number, z1: number) => Math.atan2(x0 - x1, z0 - z1);
/** The four yellow lines marking the capture area. */
export function outline({ x, y, z, w, d }: Zone): Box[] {
  const line = (x: number, z: number, w: number, d: number): Box => ({
    x0: x - w / 2,
    x1: x + w / 2,
    y0: y,
    y1: y + 0.06,
    z0: z - d / 2,
    z1: z + d / 2,
    c: C.yellow,
    deco: true,
    outline: true,
  });
  return [-1, 1].flatMap(s => [line(x, z + (s * d) / 2, w, 0.2), line(x + (s * w) / 2, z, 0.2, d)]);
}
export const door = (at = 0, w = 1.7, h = 2.3): Opening => [at, w, 0, h];
export const win = (at = 0, w = 1.5): Opening => [at, w, 1.1, 2.2];

/** A length along an axis and one across it, as x and z. */
export const lay = (ax: Axis, along: number, across: number): [x: number, z: number] =>
  ax === 'x' ? [along, across] : [across, along];
/** A point so far along an axis from x, z, and so far across it. */
export const offset = (ax: Axis, x: number, z: number, along: number, across = 0): [x: number, z: number] =>
  ax === 'x' ? [x + along, z + across] : [x + across, z + along];
/** A point turned about 0, 0 by quarters, clockwise as seen from above. */
export const spin = (x: number, z: number, turn: number): [number, number] => {
  for (let i = 0; i < turn; i++) [x, z] = [-z + 0, x];
  return [x, z];
};
/** Turn the axes of an angled decoration with its piece. Apply the tilts in their
 * original order or a sloping branch will point away from the trunk. */
export function turnAxes(b: Pick<Box, 'rx' | 'ry' | 'rz' | 'xFirst' | 'form'>, q: number) {
  if (b.form && q) b.form = { ...b.form, turn: (b.form.turn + q) % 4 };
  if (!b.rx && !b.rz) return;
  if (q % 2 && (b.ry || (b.rx && b.rz))) b.xFirst = !b.xFirst;
  for (let n = 0; n < q; n++) [b.rx, b.rz] = [-(b.rz ?? 0), b.rx ?? 0];
}
/** Repeatable chance from 0 to 1, from whole numbers: a place and, to tell uses apart, a seed. */
export const hash = (x: number, z: number, s = 0) => {
  let n = (Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(s, 982451653)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

/** Cuts holes out of a rectangle, leaving rectangles. */
export function cut(r: Rect, holes: Rect[]): Rect[] {
  let out: Rect[] = [r];
  for (let hi = 0; hi < holes.length; hi++) {
    const h = holes[hi];
    const a = h[0];
    const b = h[1];
    const c = h[2];
    const d = h[3];
    const next: Rect[] = [];
    for (let qi = 0; qi < out.length; qi++) {
      const q = out[qi];
      const x0 = q[0];
      const z0 = q[1];
      const x1 = q[2];
      const z1 = q[3];
      if (a >= x1 || c <= x0 || b >= z1 || d <= z0) {
        next.push(q);
        continue;
      }
      if (b - z0 > 1e-6) next.push([x0, z0, x1, b]);
      if (z1 - d > 1e-6) next.push([x0, d, x1, z1]);
      const yLo = z0 > b ? z0 : b;
      const yHi = z1 < d ? z1 : d;
      if (yHi - yLo > 1e-6) {
        if (a - x0 > 1e-6) next.push([x0, yLo, a, yHi]);
        if (x1 - c > 1e-6) next.push([c, yLo, x1, yHi]);
      }
    }
    out = next;
    if (!out.length) break;
  }
  return out;
}

export const FLOOR = 3;
export const RISE = 0.5;
export const RUN = 0.6;
export const STAIR_W = 1.3;
export const STAIR_L = 3;
/** How long and how deep a base is. */
export const BASE_L = 9;
export const BASE_W = 5.2;
/** Centres of the base doors either side of the middle, and their width. */
export const BASE_DOOR = [2.1, 3.1] as const;
