// A boat's hull, its sails and who is in it.
import { BufferAttribute, BufferGeometry, SphereGeometry, type Vector3 } from 'three';
import { V, type Parts } from '../plane/parts.ts';

/**
 * How long and wide it is, how high its side is, and how much higher that gets at the bow and at the stern. The higher
 * `full`, the wider it stays toward its ends. A `square` one is cut off at the stern.
 */
export type Lines = {
  long: number;
  wide: number;
  side: number;
  bow: number;
  stern: number;
  full: number;
  square?: boolean;
};
/** What it is painted from the water up and above that, and how high the floor is. */
type Paint = { below: string; strake: string; floor: number };
/** Inside, and the floor. */
const PLANK = '#a77d55';
/** How many pieces it is made in from the stern to the bow. */
const ALONG = 10;
/** Where it is widest, from the stern. */
const BEAM = 0.45;
/** Half as wide as it is there, `t` from the stern to the bow. */
function half({ wide, full, square }: Lines, t: number) {
  if (t < BEAM) return (wide / 2) * (1 - (square ? 0.32 : 1) * ((BEAM - t) / BEAM) ** full);
  return (wide / 2) * (1 - ((t - BEAM) / 0.55) ** full);
}
/** How high its side is there. */
const rail = ({ side, bow, stern }: Lines, t: number) =>
  side + (t > 0.5 ? bow * ((t - 0.5) * 2) ** 2.4 : stern * ((0.5 - t) * 2) ** 2.4);

function shape(spots: number[], index: number[]) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(spots), 3));
  g.setIndex(index);
  return g;
}
/** Which part of its sides, from the keel at 0 to the rail at 1, in how many rows, and how much further in than they are. */
type Skin = { from: number; to: number; rows: number; inset: number; inside: boolean };
function skin(h: Lines, { from, to, rows, inset, inside }: Skin) {
  const spots: number[] = [];
  const index: number[] = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i <= ALONG; i++) {
      for (let j = 0; j <= rows; j++) {
        const t = i / ALONG;
        const up = from + ((to - from) * j) / rows;
        const y = -0.5 + (rail(h, t) + 0.5) * up;
        const out = Math.max(0, half(h, t) - inset) * Math.min(1, 0.25 + 0.75 * up ** 0.55 * 1.02);
        // The ends rake outward as they rise.
        spots.push(side * out, y, (0.5 - t) * h.long * (0.9 + 0.1 * up));
      }
    }
  }
  for (const starboard of [false, true]) {
    const first = starboard ? (ALONG + 1) * (rows + 1) : 0;
    for (let i = 0; i < ALONG; i++) {
      for (let j = 0; j < rows; j++) {
        const a = first + i * (rows + 1) + j;
        const b = a + rows + 1;
        if (starboard !== inside) index.push(a, a + 1, b, b, a + 1, b + 1);
        else index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const g = shape(spots, index);
  g.computeVertexNormals();
  return g;
}
function deck(h: Lines, floor: number) {
  // The first corner is in the middle of it and used by nothing.
  const spots = [0, floor, 0];
  const index: number[] = [];
  for (let i = 0; i <= ALONG; i++) {
    const t = i / ALONG;
    for (const side of [-1, 1])
      spots.push(side * Math.max(0, half(h, t) - 0.06) * 0.93, floor, (0.5 - t) * h.long * 0.95);
  }
  for (let i = 0; i < ALONG; i++) {
    const a = 1 + i * 2;
    index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  }
  const up = spots.map((_, i) => +(i % 3 === 1));
  return shape(spots, index).setAttribute('normal', new BufferAttribute(new Float32Array(up), 3));
}
/** Bows toward -z, planked in two colors from the water up, with a floor inside. */
export function hull(p: Parts, h: Lines, { below, strake, floor }: Paint) {
  p.add(skin(h, { from: 0, to: 0.72, rows: 3, inset: 0, inside: false }), below);
  p.add(skin(h, { from: 0.72, to: 1, rows: 1, inset: 0, inside: false }), strake);
  p.add(skin(h, { from: 0.35, to: 1, rows: 2, inset: 0.1, inside: true }), PLANK);
  for (const side of [-1, 1]) {
    const edge = Array.from({ length: 7 }, (_, i) => {
      const t = i / 6;
      return V(side * half(h, t), rail(h, t) + 0.02, (0.5 - t) * h.long);
    });
    p.tube(edge, 0.07, strake, 8, 3);
  }
  p.add(deck(h, floor), PLANK);
  if (h.square)
    p.box(half(h, 0) * 1.94, rail(h, 0) + 0.3, 0.12, strake, { y: rail(h, 0) / 2 - 0.1, z: h.long * 0.485 });
}
type Corners = [foot: Vector3, clew: Vector3, peak: Vector3, throat: Vector3];
/** Cloth between four corners, filled by the wind from +x. The last two may meet. */
export function sail(p: Parts, [a, b, c, d]: Corners, belly: number, color: string, stripe = color) {
  const stripes = 6;
  const rows = 5;
  const at = (u: number, v: number) => {
    const full = Math.sin(u * Math.PI) * Math.sin((v * 0.85 + 0.12) * Math.PI) * belly;
    return a
      .clone()
      .lerp(b, u)
      .lerp(d.clone().lerp(c, u), v)
      .add(V(-full, 0, 0));
  };
  for (let i = 0; i < stripes; i++) {
    const spots: number[] = [];
    const index: number[] = [];
    for (let j = 0; j <= rows; j++) {
      for (const u of [i / stripes, (i + 1) / stripes]) spots.push(...at(u, j / rows).toArray());
    }
    for (let j = 0; j < rows; j++) {
      const k = j * 2;
      index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
    const g = shape(spots, index);
    g.computeVertexNormals();
    p.add(g, i % 2 ? stripe : color);
  }
}
/** Someone sitting or standing in it. */
export function hand(p: Parts, x: number, y: number, z: number, coat: string) {
  p.cyl(0.15, 0.27, 0.8, coat, { x, y: y + 0.4, z }, 7);
  p.add(new SphereGeometry(0.17, 7, 5), '#c98f6c', { x, y: y + 0.96, z });
  p.cyl(0.13, 0.2, 0.16, '#3c3846', { x, y: y + 1.09, z }, 7);
}
