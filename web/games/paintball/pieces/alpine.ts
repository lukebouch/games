// Alpine Pass buildings: chalets, the hospice, alp huts, barns and chapels.
// A `look` changes only decoration: what is solid and what is lit is the same in every look, so the two villages play alike.
import { cut, door, win, type Axis, type Kit, type Opening, type Rect } from '../kit.ts';
import { edelweiss, FIR, GILT } from './summit.ts';
import { both, word } from './parts.ts';
import { choice, colour, num, piece } from './piece.ts';

const LARCH = '#b8784d', LARCH2 = '#7a5236', WEATHERED = '#8c6a4c', STONE = '#d9d4c7', STONE2 = '#b9b4a8', SLATE = '#6c717c', PLASTER = '#f2ead8';
const SNOW = '#f4f8fc', SNOW2 = '#d5e3f0', ICE = '#a9d8ee', GRANITE = '#8e929c', GRANITE2 = '#787d89', GRANITE3 = '#a3a7b0';
const GERANIUM = '#e23d3d', SHUTTER = '#3d7a55', EDELWEISS = '#fbfbf0';
const LEAF = '#4d8f3f', HAY = '#e8c45a', HAY2 = '#c9a23f', CHEESE = '#f2c75c', RIND = '#d9a441', COPPER = '#c9783a', IRON = '#4a4e57', BRASS = '#d9a441';
const STEEL = '#cfd5dc', LIT = '#ffd98a', EMBER = '#ff8a3c', INK = '#2d3142', FUR = '#6b4528';
const glow = { glow: true };
type Flags = NonNullable<Parameters<Kit['deco']>[7]>;

/** A box by its corners, with u across `ax` and v along it. */
function local(k: Kit, ax: Axis, u0: number, y0: number, v0: number, u1: number, y1: number, v1: number, c: string, f: Flags = {}) {
  return ax === 'z' ? k.span(u0, y0, v0, u1, y1, v1, c, f) : k.span(v0, y0, u0, v1, y1, u1, c, f);
}
type Gable = { ax: Axis; across: number; y: number; n: number; rise: number; top: number; ends: [number, number]; walls: [number, number]; c: string; face: string };
/** A stepped gable roof with its ridge along `ax`, its eaves at y: `across` wide at the eaves and `top` at the ridge, from `ends[0]` to `ends[1]` along it.
 * Over the walls the courses are whole; past them only the steps show, so from below an overhang is rafters and the gable is faced in `face` at the wall. Returns the height of the ridge. */
function gable(k: Kit, { ax, across, y, n, rise, top, ends: [a0, a1], walls: [b0, b1], c, face }: Gable) {
  const wide = (i: number) => across - (across - top) * i / (n - 1);
  for (let i = 0; i < n; i++) {
    const h = wide(i) / 2, y0 = y + i * rise, y1 = y0 + rise, inner = i < n - 1 ? wide(i + 1) / 2 : 0;
    local(k, ax, -h, y0, b0, h, y1, b1, c, { off: true });
    for (const [p, q] of [[a0, b0], [b1, a1]]) {
      if (q - p < 0.01) continue;
      if (!inner) { local(k, ax, -h, y0, p, h, y1, q, c, { off: true }); continue; }
      for (const s of both) local(k, ax, s > 0 ? inner : -h, y0, p, s > 0 ? h : -inner, y1, q, c, { off: true });
    }
    if (inner) for (const [v, s] of [[b0, -1], [b1, 1]] as const) local(k, ax, -inner, y0, s > 0 ? v : v - 0.05, inner, y1, s > 0 ? v + 0.05 : v, face, { deco: true });
  }
  local(k, ax, -0.22, y + n * rise, a0 - 0.05, 0.22, y + n * rise + 0.12, a1 + 0.05, c === SLATE ? '#5a5f69' : LARCH2, { deco: true });
  return y + n * rise;
}
/** Boxes over the face of a wall along `ax` that looks `out` (1 south or east, -1 north or west) at v, from a to b along it and y0 to y1 up it, with holes cut for openings. */
function skin(k: Kit, ax: Axis, v: number, out: number, a: number, b: number, y0: number, y1: number, c: string, holes: Rect[], t = 0.06) {
  for (const [p, lo, q, hi] of cut([a, y0, b, y1], holes)) local(k, ax, v + (out > 0 ? 0 : -t), lo, p, v + (out > 0 ? t : 0), hi, q, c, { deco: true });
}
/** What a face keeps clear for each opening, `y` up the wall: the opening and the trim round it. */
const clear = (ops: Opening[], y = 0, by = 0.12): Rect[] => ops.map(([at, w, lo, hi]) => [at - w / 2 - by, y + lo - (lo ? by + 0.04 : 0), at + w / 2 + by, y + hi + by]);
/** Eight sides, near enough round, on a face that looks south. x, y is its middle. */
function disc(k: Kit, x: number, y: number, z: number, r: number, t: number, c: string, f: Flags = {}) {
  // Turn all four bars for consistent shading and step their faces apart by a millimetre.
  for (let i = 1; i <= 4; i++) k.deco(2 * r, 0.83 * r, t + i * 0.002, c, x, y - 0.415 * r, z, { rz: i * Math.PI / 4, ...f });
}
/** A round thing lying flat, eight-sided, its bottom at y. */
const round = (k: Kit, x: number, y: number, z: number, r: number, h: number, c: string, f: Flags = {}) => { k.deco(2 * r * 0.83, h, 2 * r * 0.83, c, x, y, z, f); k.deco(2 * r * 0.83, h, 2 * r * 0.83, c, x, y, z, { ...f, ry: Math.PI / 4 }); };
/** A trough of geraniums, its bottom at y, `l` long across x on a face that looks south. */
function geraniums(k: Kit, x: number, y: number, z: number, l: number, ax: Axis = 'x') {
  const n = Math.max(2, Math.round(l / 0.32)), put = (u: number, yy: number, w: number, h: number, d: number, c: string, out = 0, f: Flags = {}) => ax === 'x' ? k.deco(w, h, d, c, x + u, yy, z + out, f) : k.deco(d, h, w, c, x + out, yy, z + u, f);
  put(0, y, l, 0.22, 0.26, LARCH2);
  put(0, y + 0.2, l + 0.04, 0.12, 0.3, LEAF, 0, { breeze: 0.1 });
  for (let i = 0; i < n; i++) put((i + 0.5) * l / n - l / 2, y + 0.3, 0.2, 0.14 + i % 2 * 0.06, 0.2, i % 3 === 1 ? '#f06a5a' : GERANIUM, i % 2 ? 0.05 : -0.04, { breeze: 0.3 });
}
/** Shutters either side of each window in the face of a wall along `ax` that looks `out` at v, its openings `y` up. */
function shutters(k: Kit, ax: Axis, v: number, out: number, ops: Opening[], y: number, c: string, room: number) {
  for (const [at, w, lo, hi] of ops) if (lo > 0) for (const s of both) {
    const u = at + s * (w / 2 + 0.35);
    if (Math.abs(u) + 0.25 > room || ops.some(o => o !== ops.find(q => q[0] === at) && Math.abs(u - o[0]) < o[1] / 2 + 0.3)) continue;
    local(k, ax, v + (out > 0 ? 0.06 : -0.12), y + lo - 0.05, u - 0.24, v + (out > 0 ? 0.12 : -0.06), y + hi + 0.05, u + 0.24, c, { deco: true });
    local(k, ax, v + (out > 0 ? 0.1 : -0.14), y + (lo + hi) / 2 - 0.05, u - 0.18, v + (out > 0 ? 0.14 : -0.1), y + (lo + hi) / 2 + 0.05, u + 0.18, EDELWEISS, { deco: true });
  }
}
/** A cheese wheel lying flat, its bottom at y. */
function cheese(k: Kit, x: number, y: number, z: number, r = 0.24) { round(k, x, y, z, r, 0.16, CHEESE); k.deco(r * 1.2, 0.02, r * 1.2, RIND, x, y + 0.16, z); }
/** A milk churn, its bottom at y. Solid if `off`. */
function churn(k: Kit, x: number, y: number, z: number, off = false) {
  (off ? k.off : k.deco).call(k, 0.44, 0.62, 0.44, STEEL, x, y, z);
  k.deco(0.48, 0.06, 0.48, '#aeb6c1', x, y + 0.08, z); k.deco(0.48, 0.06, 0.48, '#aeb6c1', x, y + 0.5, z);
  k.deco(0.32, 0.12, 0.32, STEEL, x, y + 0.62, z); k.deco(0.22, 0.16, 0.22, STEEL, x, y + 0.74, z); k.deco(0.3, 0.06, 0.3, '#aeb6c1', x, y + 0.9, z);
  for (const s of both) k.deco(0.07, 0.1, 0.12, IRON, x + s * 0.19, y + 0.7, z);
}
/** A carved bear standing on its hind legs, looking south, its feet at y. About 1.3 m. */
function bear(k: Kit, x: number, y: number, z: number, s = 1) {
  const p = (w: number, h: number, d: number, c: string, dx: number, dy: number, dz: number, f: Flags = {}) => k.deco(w * s, h * s, d * s, c, x + dx * s, y + dy * s, z + dz * s, f);
  p(0.6, 0.12, 0.5, LARCH2, 0, 0, 0);
  for (const e of both) p(0.18, 0.34, 0.22, FUR, e * 0.13, 0.12, 0.02);
  p(0.46, 0.5, 0.36, FUR, 0, 0.44, 0); p(0.3, 0.32, 0.06, '#9a6a42', 0, 0.52, 0.18);
  for (const e of both) p(0.12, 0.4, 0.14, FUR, e * 0.27, 0.6, 0.12, { rz: -e * 0.5 });
  p(0.34, 0.3, 0.3, FUR, 0, 0.92, 0.02); p(0.16, 0.12, 0.12, '#9a6a42', 0, 0.98, 0.2); p(0.07, 0.05, 0.05, INK, 0, 1.06, 0.26);
  for (const e of both) { p(0.09, 0.09, 0.06, FUR, e * 0.12, 1.2, 0.02); p(0.04, 0.04, 0.02, INK, e * 0.07, 1.1, 0.17); }
  // It holds a fish, as carved bears do.
  p(0.5, 0.1, 0.08, '#8fb6c8', 0, 0.7, 0.21, { rz: 0.3 }); p(0.08, 0.14, 0.08, '#8fb6c8', 0.25, 0.79, 0.21);
}
/** A saw horse along x, its feet at y. */
function sawHorse(k: Kit, x: number, y: number, z: number) {
  k.deco(1.3, 0.1, 0.12, WEATHERED, x, y + 0.72, z);
  for (const s of both) for (const e of both) k.deco(0.08, 0.84, 0.08, WEATHERED, x + s * 0.5, y - 0.02, z + e * 0.14, { rx: e * 0.32 });
}
/** Planks stacked with sticks between, along x. */
function planks(k: Kit, x: number, y: number, z: number, l = 2.2) {
  for (let i = 0; i < 5; i++) { k.deco(l - i % 2 * 0.1, 0.06, 0.7, i % 2 ? '#d29c6c' : '#c98d5d', x, y + 0.08 + i * 0.12, z); k.deco(0.06, 0.06, 0.76, LARCH2, x + (i % 2 ? -0.7 : 0.7), y + 0.02 + i * 0.12, z); }
}
/** A cowbell on its strap, hanging from y against a wall along `ax`. */
function cowbell(k: Kit, x: number, y: number, z: number, s = 1, ax: Axis = 'x') {
  const a = ax === 'x', box = (w: number, h: number, d: number, c: string, dy: number) => k.deco(a ? w : d, h, a ? d : w, c, x, y + dy, z);
  box(0.06, 0.26 * s, 0.03, GERANIUM, -0.26 * s); box(0.2 * s, 0.24 * s, 0.14 * s, BRASS, -0.5 * s); box(0.24 * s, 0.05, 0.18 * s, '#b8862e', -0.52 * s);
}

// ---- Buildings

/** An alpine farmhouse: a pale stone ground storey, larch above, a wide shallow roof over a balcony across the front, the gable to the south.
 * The front door is on the south, a back door on the north and, upstairs, a door onto the balcony; the stairs run up the west wall. A woodpile along the west wall and a bench by the door are cover in every look. */
piece('Buildings', 'ground', 'Chalet', {
  storeys: num(2, 1, 2, 1), walls: colour(LARCH), roof: colour(SLATE), trim: colour(SHUTTER), look: choice('home', 'home', 'dairy', 'carver'),
}, (k, v) => {
  const W = 9, D = 8, fl = v.storeys, H = fl * 3, two = fl > 1, hz = D / 2, hx = W / 2;
  const ground: Record<'n' | 's' | 'e' | 'w', Opening[]> = { s: [door(-2.4, 1.4), win(0.6, 1.2), win(3, 1.2)], n: [door(2.4, 1.3), win(-1.6, 1.2)], e: [win(-1.6, 1.2), win(1.6, 1.2)], w: [] };
  const up: Record<'n' | 's' | 'e' | 'w', Opening[]> = { s: [door(0, 1.2), win(-2.6, 1.2), win(2.6, 1.2)], n: [win(-2, 1.2), win(2, 1.2)], e: [win(0, 1.2)], w: [win(-2.2, 1)] };
  k.house(0, 0, W, D, { fl, r: 'none', c: v.walls, ...ground, up, stair: 'w', inner: false });
  // The stone storey, or on a one-storey chalet a stone footing, faced over the larch.
  const stone = two ? 3 : 1;
  for (const s of both) {
    const sideZ: 'n' | 's' = s > 0 ? 's' : 'n', sideX: 'e' | 'w' = s > 0 ? 'e' : 'w';
    skin(k, 'x', s * hz, s, -hx - 0.06, hx + 0.06, 0, stone, STONE, clear(ground[sideZ]));
    skin(k, 'z', s * hx, s, -hz, hz, 0, stone, STONE, clear(ground[sideX]));
    // A few darker stones in it, and the log courses of the larch above.
    for (let i = 0; i < 5; i++) {
      const u = -3.6 + i * 1.8 + (i % 2) * 0.4, y = 0.15 + (i * 7 % 5) * (stone - 0.5) / 5;
      if (!clear(ground[sideZ]).some(([a, lo, b, hi]) => u + 0.4 > a && u - 0.4 < b && y + 0.3 > lo && y < hi)) k.deco(0.7, 0.3, 0.04, STONE2, u, y, s * (hz + 0.08));
      if (Math.abs(u) < hz - 0.5 && !clear(ground[sideX]).some(([a, lo, b, hi]) => u + 0.4 > a && u - 0.4 < b && y + 0.3 > lo && y < hi)) k.deco(0.04, 0.3, 0.7, STONE2, s * (hx + 0.08), y, u);
    }
    skin(k, 'x', s * hz, s, -hx - 0.1, hx + 0.1, stone - 0.05, stone + 0.05, STONE2, clear(ground[sideZ]), 0.1); k.deco(0.1, 0.1, D + 0.2, STONE2, s * (hx + 0.05), stone - 0.05, 0);
    for (let y = stone + 0.55; y < H - 0.1; y += 0.6) {
      const holes = (side: 'n' | 's' | 'e' | 'w') => [...clear(ground[side], 0, 0.1), ...(two ? clear(up[side], 3, 0.1) : [])];
      skin(k, 'x', s * hz, s, -hx - 0.2, hx + 0.2, y, y + 0.05, LARCH2, holes(sideZ), 0.04);
      skin(k, 'z', s * hx, s, -hz - 0.2, hz + 0.2, y + 0.2, y + 0.25, LARCH2, holes(sideX), 0.04);
    }
    shutters(k, 'x', s * hz, s, ground[sideZ], 0, v.trim, hx - 0.2);
    shutters(k, 'z', s * hx, s, ground[sideX], 0, v.trim, hz - 0.2);
    if (two) { shutters(k, 'x', s * hz, s, up[sideZ], 3, v.trim, hx - 0.2); shutters(k, 'z', s * hx, s, up[sideX], 3, v.trim, hz - 0.2); }
  }
  // Lit blinds at the heads of the front windows, so by night the house is at home.
  for (const [at, w, lo, hi] of ground.s) if (lo) k.deco(w - 0.04, 0.26, 0.06, LIT, at, hi - 0.27, hz - 0.43, glow);
  if (two) for (const [at, w, lo, hi] of up.s) if (lo) k.deco(w - 0.04, 0.26, 0.06, LIT, at, 3 + hi - 0.27, hz - 0.43, glow);
  for (let f = 0; f < fl; f++) k.lamp(0.6, f * 3 + (f === fl - 1 ? 2.75 : 2.6), 0.4, 5);
  k.deco(W - 0.8, 0.05, D - 0.8, PLASTER, 0, H - 0.05, 0);
  // The balcony across the front, upstairs; on one storey, flower boxes under the windows instead.
  const front = hz + (two ? 1.5 : 0.4);
  if (two) {
    k.box(W, 0.22, 1.5, LARCH, 0, 2.78, hz + 0.75);
    k.rail('x', 0, 3, hz + 1.44, W, [], 0.95, LARCH2, 0.12);
    for (const s of both) k.rail('z', s * (hx - 0.06), 3, hz + 0.75, 1.26, [], 0.95, LARCH2, 0.12);
    k.deco(W - 0.1, 0.6, 0.05, LARCH, 0, 3.15, hz + 1.52);
    for (let x = -3.75; x <= 3.76; x += 0.75) k.deco(0.18, 0.18, 0.02, LARCH2, x, 3.36, hz + 1.55, { rz: Math.PI / 4 });
    k.deco(W + 0.1, 0.1, 0.2, LARCH2, 0, 3.92, hz + 1.44);
    for (const x of [-3.2, 0, 3.2]) { geraniums(k, x, 3.97, hz + 1.5, 1.6); k.deco(0.16, 0.7, 0.16, LARCH2, x, 2.4, hz + 0.5, { rx: -0.8 }); }
  } else for (const [at, w, lo] of ground.s) if (lo) geraniums(k, at, lo - 0.3, hz + 0.17, w);
  for (const [at, w, lo] of up.e) if (two && lo) geraniums(k, hx + 0.17, 3 + lo - 0.3, at, w, 'z');
  // The roof: wide and shallow, out over the balcony, with stones to hold it down in the wind.
  const ridge = gable(k, { ax: 'z', across: W + 2.4, y: H, n: 4, rise: 0.34, top: 2.6, ends: [-hz - 0.8, front + 0.3], walls: [-hz, hz], c: v.roof, face: v.walls });
  for (const [x, z, i] of [[-4.4, -2.5, 0], [-4.5, 1.5, 0], [4.3, -0.5, 0], [4.5, 3.6, 0], [-3.1, 4.2, 1], [3, -3, 1], [-1.6, -1, 2], [1.7, 2.4, 2]]) k.deco(0.5, 0.24, 0.42, i % 2 ? GRANITE : GRANITE3, x, H + (i + 1) * 0.34, z);
  // A sun in the gable, and the chimney.
  disc(k, 0, H + 0.62, hz + 0.07, 0.32, 0.05, '#f3c93c');
  k.off(0.8, ridge - H + 0.9, 0.8, STONE, 2.4, H, -1.8); k.deco(1, 0.16, 1, STONE2, 2.4, ridge + 0.74, -1.8); k.deco(0.5, 0.04, 0.5, INK, 2.4, ridge + 0.9, -1.8, { emit: 'smoke' });
  // Cover in every look: a bench by the door, a woodpile along the west wall.
  k.off(1.8, 0.46, 0.5, LARCH2, 1.8, 0, hz + 0.35); k.deco(1.9, 0.08, 0.56, LARCH, 1.8, 0.42, hz + 0.35);
  k.off(0.8, 1.4, 5.6, '#a5704a', -hx - 0.45, 0, -0.4);
  for (let i = 0; i < 9; i++) k.deco(0.04, 0.26, 0.26, i % 3 ? '#e0b07a' : '#c99561', -hx - 0.87, 0.14 + (i % 3) * 0.42, -2.7 + Math.floor(i / 3) * 1.9 + (i % 2) * 0.5);
  k.deco(0.9, 0.12, 5.8, LARCH2, -hx - 0.45, 1.4, -0.4);
  // Inside: the tiled stove, a table and a bench; upstairs a bed.
  k.off(0.9, 1.5, 1.1, '#3f8f6f', 3.6, 0, -2.95); k.deco(0.98, 0.14, 1.2, '#2f6f55', 3.6, 1.5, -2.95);
  k.off(1.6, 0.8, 1, LARCH2, 1.2, 0, 0.2); k.deco(1.7, 0.08, 1.1, LARCH, 1.2, 0.78, 0.2); k.deco(1.4, 0.02, 0.8, '#e05555', 1.2, 0.86, 0.2);
  if (two) { k.off(1.3, 0.5, 2.1, LARCH2, 3, 3, -2.6); k.deco(1.2, 0.14, 1.5, '#e05555', 3, 3.5, -2.3); k.deco(1, 0.16, 0.45, EDELWEISS, 3, 3.5, -3.3); }
  // Dressing, by look.
  if (v.look === 'home') {
    // A cat asleep on the bench, boots by the door and a heart cut in the shutters' frame.
    k.deco(0.4, 0.18, 0.26, '#f0a04b', 2.3, 0.5, hz + 0.35); k.deco(0.18, 0.16, 0.18, '#f0a04b', 2.53, 0.52, hz + 0.32); for (const e of both) k.deco(0.05, 0.06, 0.05, '#f0a04b', 2.57, 0.68, hz + 0.32 + e * 0.06);
    k.deco(0.4, 0.06, 0.06, '#f0a04b', 2.02, 0.5, hz + 0.45, { ry: 0.6 });
    for (const x of [-1.35, -1.12]) { k.deco(0.14, 0.32, 0.28, '#3b3530', x, 0, hz + 0.4); k.deco(0.14, 0.08, 0.16, '#3b3530', x, 0, hz + 0.58); }
    for (const x of [-3.7, -1.1]) { k.deco(0.36, 0.34, 0.36, '#bd5839', x, 0, hz + 0.45); k.deco(0.42, 0.2, 0.42, LEAF, x, 0.34, hz + 0.45, { breeze: 0.2 }); k.deco(0.16, 0.14, 0.16, GERANIUM, x - 0.06, 0.52, hz + 0.5); k.deco(0.14, 0.12, 0.14, GERANIUM, x + 0.1, 0.5, hz + 0.38); }
  } else if (v.look === 'dairy') {
    // Churns by the door, the herd's bells on a rack, and cheeses on a shelf under the eaves.
    churn(k, -3.75, 0, hz + 0.4); churn(k, -3.6, 0, hz + 0.95); churn(k, -1.05, 0, hz + 0.42);
    k.deco(0.2, 0.12, 3.2, LARCH2, -hx - 0.14, 2.3, -0.4); for (const z of [-1.6, -0.8, 0, 0.8]) cowbell(k, -hx - 0.2, 2.3, z, z % 1.6 ? 1 : 1.3, 'z');
    k.deco(0.3, 0.06, 3.6, LARCH2, hx + 0.2, H - 0.5, 0); for (const z of [-1.4, -0.7, 0, 0.7, 1.4]) { k.deco(0.32, 0.2, 0.32, CHEESE, hx + 0.2, H - 0.44, z); k.deco(0.32, 0.2, 0.32, CHEESE, hx + 0.2, H - 0.44, z, { ry: Math.PI / 4 }); }
    k.deco(1.2, 0.5, 0.05, EDELWEISS, -2.4, 2.45, hz + 0.08); k.deco(0.5, 0.26, 0.06, '#3b3530', -2.4, 2.57, hz + 0.1); k.deco(0.16, 0.16, 0.06, '#3b3530', -2.1, 2.72, hz + 0.1);
  } else {
    // The carver's bear keeps the door; planks drying and a saw horse along the east wall.
    bear(k, -3.6, 0, hz + 0.5, 1.05);
    planks(k, hx + 0.8, 0, 1.5); sawHorse(k, hx + 0.9, 0, -1.6);
    k.deco(0.06, 0.4, 0.06, LARCH2, hx + 1.2, 0.8, -1.6, { rz: 0.9 }); k.deco(0.5, 0.12, 0.02, STEEL, hx + 1.05, 0.95, -1.6, { rz: 0.9 });
    for (let i = 0; i < 3; i++) k.deco(0.22, 0.36, 0.1, ['#e0b07a', '#c99561', '#d29c6c'][i], -1.5 + i * 0.3, 2.35, hz + 0.08);
  }
});

/** A gilt clock on the chapel. A game second advances the dial by a minute.
 * At rest the hands show ten past ten, also in the settings picture. */
function mountainClock(k: Kit, x: number) {
  const y = 11.64;
  disc(k, x, y, 1.755, 1.26, .15, LARCH2);
  disc(k, x, y, 1.86, 1.16, .095, GILT);
  disc(k, x, y, 1.94, 1.02, .086, '#fff2cc');
  for (let j = 0; j < 12; j++) {
    const a = j * Math.PI / 6, h = j % 3 ? .14 : .26;
    k.deco(.09, h, .05, INK, x + Math.sin(a) * .84, y + Math.cos(a) * .84 - h / 2, 2, { rz: -a });
  }
  for (const [period, length, z, color] of [[720, .55, 2.08, INK], [60, .79, 2.17, GERANIUM]] as const) {
    const a = 610 * Math.PI * 2 / period;
    k.moving({ kind: 'clock', x, y, z, period, yaw: 0 }, () => {
      k.deco(.12, length, .08, color, x + Math.sin(a) * length / 2, y + (Math.cos(a) - 1) * length / 2, z, { rz: -a });
    });
  }
  k.deco(.28, .28, .24, BRASS, x, y - .14, 2.14, { rz: Math.PI / 4 });
}

/** Snow slips off the steep roof in sheets, leaving the eaves bare. */
function cornice(k: Kit, trim: string) {
  for (const s of both) {
    // The tower rises through the east end of the ridge.
    for (let i = 0; i < 5; i++) {
      const y = 6.56 + i * .56, z = 2.85 - i * .56;
      const left = i < 2 ? -7.9 + i * 1.1 : -8.46, right = i < 2 ? -2 + i * 3.2 : 3.93;
      k.deco(right - left, .15, .69, SNOW, (left + right) / 2, y - .04, s * z);
      if (i < 2) k.deco(5 - i, .12, .68, SNOW2, 5 + .45 * i, y - .03, s * z);
    }
    k.deco(16.86, .17, .22, LARCH2, 0, 5.88, s * 3.02);
    k.deco(16.93, .09, .2, trim, 0, 6.05, s * 3.06);
    for (const x of [-7.6, -5.2, -2.6, 0, 2.6, 5.2, 7.6]) k.deco(.24, .26, .77, LARCH2, x, 5.7, s * 2.8);
    // Carved eaves above the little window on each gable end.
    for (const j of both) k.deco(.13, .2, 3.69, LARCH2, s * 8.08, 7.26, j * 1.25, { rx: j * .8 });
    k.deco(.12, 2.57, .23, LARCH2, s * 8.1, 6, 0);
    k.deco(.17, .21, 4.91, LARCH2, s * 8.08, 5.9, 0);
  }
  k.deco(12.44, .19, .83, SNOW, -2.27, 9.46, 0);
  k.deco(3.9, .1, .51, SNOW2, -5.7, 9.64, 0);
}

/** The old fort's hospice: two storeys of stone with a steep slate roof, its back to the fort wall on the north and an arcade of pillars along its front.
 * The ground floor is a refectory with two doors under the arcade and one at the west end. Over the east end rises a tower whose open top is 14 m up:
 * a belfry whose bell rings when paint hits it, high enough to be hit from the yard or from outside the wall; or, for the `refuge`, a drying loft under a chimney. */
piece('Buildings', 'ground', 'Hospice', { look: choice('chapel', 'chapel', 'refuge'), walls: colour(STONE), roof: colour(SLATE), trim: colour(SHUTTER) }, (k, v) => {
  const W = 16, D = 5, hx = W / 2, hz = D / 2, A = hz + 2.2, chapel = v.look === 'chapel';
  const s = [win(-6.45, 1.1), door(-3.9, 1.5), win(-1.3, 1.1), win(1.3, 1.1), door(3.9, 1.5), win(6.45, 1.1)];
  k.house(0, 0, W, D, { r: 'none', c: v.walls, s, n: [], e: [win(0, 1)], w: [door(0, 1.4)], inner: false });
  // The upper storey, shut: nobody goes up.
  k.off(W, 3, D, v.walls, 0, 3, 0);
  k.deco(W + 0.12, 0.16, D + 0.12, STONE2, 0, 2.95, 0);
  for (const i of both) for (const j of both) k.deco(0.6, 6, 0.6, STONE2, i * (hx - 0.25), 0, j * (hz - 0.25));
  for (const x of [-6.45, -3.9, 3.9, 6.45]) {
    const lit = Math.abs(x) < 4;
    k.deco(1.2, 1.5, 0.06, PLASTER, x, 4.15, hz + 0.02); k.deco(0.9, 1.2, 0.06, lit ? LIT : '#41526a', x, 4.3, hz + 0.05, lit ? glow : {});
    k.deco(0.06, 1.2, 0.07, PLASTER, x, 4.3, hz + 0.05); k.deco(1.4, 0.12, 0.2, STONE2, x, 4.1, hz + 0.08);
    for (const e of both) k.deco(0.45, 1.3, 0.1, v.trim, x + e * 0.85, 4.25, hz + 0.04);
  }
  for (const x of [-5, 0, 5]) { k.deco(0.9, 1.2, 0.06, '#41526a', x, 4.3, -hz - 0.04); k.deco(1.1, 1.4, 0.04, PLASTER, x, 4.2, -hz - 0.02); }
  for (const e of both) { k.deco(0.06, 1.2, 0.9, '#41526a', e * (hx + 0.04), 4.3, 0); k.deco(0.04, 1.4, 1.1, PLASTER, e * (hx + 0.02), 4.2, 0); }
  gable(k, { ax: 'x', across: D + 1.2, y: 6, n: 6, rise: 0.56, top: 0.6, ends: [-hx - 0.4, hx + 0.4], walls: [-hx, hx], c: v.roof, face: v.walls });
  cornice(k, v.trim);
  for (const x of [-6.45, -3.9, 3.9, 6.45]) geraniums(k, x, 3.93, hz + .2, 1.54);
  for (const x of [-7.59, -2.37, 2.37, 7.59]) k.deco(.17, 2.1, .17, LARCH2, x, 3.83, hz + .05);
  // The arcade: pillars to fight round, round-headed bays, and a lean-to roof.
  const P = [-7.7, -5.2, -2.6, 0, 2.6, 5.2, 7.7];
  for (const x of P) {
    k.off(0.6, 2.6, 0.6, v.walls, x, 0, A - 0.3);
    k.deco(0.8, 0.3, 0.8, STONE2, x, 0, A - 0.3); k.deco(0.76, 0.16, 0.76, STONE2, x, 2.44, A - 0.3);
    for (const e of both) if (Math.abs(x + e * 0.5) < hx) { k.deco(0.36, 0.22, 0.6, v.walls, x + e * 0.48, 2.38, A - 0.3); k.deco(0.22, 0.18, 0.6, v.walls, x + e * 0.75, 2.42, A - 0.3); }
  }
  k.off(W, 0.6, 0.6, v.walls, 0, 2.6, A - 0.3); k.deco(W + 0.1, 0.12, 0.66, STONE2, 0, 3.1, A - 0.3);
  k.span(-hx - 0.2, 3.2, hz, hx + 0.2, 3.42, A + 0.35, v.roof, { off: true });
  k.span(-hx - 0.2, 3.42, hz, hx + 0.2, 3.64, A - 0.5, v.roof, { off: true });
  k.span(-hx - 0.2, 3.64, hz, hx + 0.2, 3.86, hz + 0.8, v.roof, { off: true });
  k.deco(W - 0.2, 0.04, 1.6, STONE2, 0, 0.01, hz + 0.95);
  k.deco(W - 0.4, 0.04, 2.2, PLASTER, 0, 3.16, hz + 1.1);
  for (const e of both) k.hang(e * 6.45, 3.2, hz + 1.2, 0.55);
  k.deco(W + .52, .14, .13, LARCH2, 0, 3.13, A + .35);
  for (const x of P) {
    k.deco(.69, .2, .69, v.trim, x, 2.24, A - .3);
    k.deco(.71, .073, .71, GILT, x, 2.17, A - .3);
    k.deco(.68, .12, .68, LARCH2, x, .3, A - .3);
  }
  for (const x of [-6.45, -3.9, -1.3, 1.3, 3.9, 6.45]) k.deco(.35, .35, .1, v.trim, x, 2.69, A, { rz: Math.PI / 4 });
  // Benches under the arcade and, inside, the long table, the hearth and lamps.
  for (const x of [-5.2, 0, 5.2]) { k.off(1.6, 0.45, 0.45, LARCH2, x, 0, hz + 0.25); k.deco(1.7, 0.07, 0.5, LARCH, x, 0.42, hz + 0.25); }
  // The table's bench on the north meets the wall, leaving no slot to be stuck in.
  const tz = -hz + 0.4 + 1.15;
  k.off(8, 0.8, 1.1, LARCH2, -0.5, 0, tz); k.deco(8.1, 0.08, 1.2, LARCH, -0.5, 0.78, tz);
  for (const e of both) k.off(7.6, 0.45, 0.4, LARCH, -0.5, 0, tz + e * 0.95);
  for (const x of [-3.5, -0.5, 2.5]) { k.deco(0.3, 0.16, 0.3, '#ece4d0', x, 0.86, tz); k.deco(0.12, 0.2, 0.12, '#b8433a', x + 0.4, 0.86, tz + 0.1); }
  k.off(1.8, 1.4, 0.6, STONE2, -hx + 1.6, 0, -hz + 0.7); k.deco(1, 0.6, 0.08, INK, -hx + 1.6, 0.1, -hz + 1.01); k.deco(0.7, 0.3, 0.06, EMBER, -hx + 1.6, 0.12, -hz + 1.03, { glow: true, emit: 'embers' });
  k.lamp(-3.5, 2.75, 0, 6); k.lamp(3.5, 2.75, 0, 6);
  // A St Bernard asleep in the arcade, its keg on its collar.
  const dx = -2.9, dz = hz + 1.15;
  k.deco(0.95, 0.42, 0.5, '#a0522d', dx, 0, dz); k.deco(0.5, 0.44, 0.52, EDELWEISS, dx + 0.32, 0, dz + 0.01); k.deco(0.36, 0.34, 0.36, '#a0522d', dx + 0.7, 0.08, dz + 0.04);
  k.deco(0.22, 0.18, 0.2, EDELWEISS, dx + 0.92, 0.08, dz + 0.06); k.deco(0.06, 0.06, 0.06, INK, dx + 1.03, 0.2, dz + 0.06);
  for (const e of both) k.deco(0.12, 0.24, 0.06, '#6b3a1e', dx + 0.66, 0.18, dz + 0.04 + e * 0.2);
  k.deco(0.42, 0.14, 0.14, '#a0522d', dx - 0.6, 0.05, dz + 0.2, { ry: 0.4 }); k.deco(0.2, 0.18, 0.18, LARCH, dx + 0.6, 0.0, dz + 0.3); k.deco(0.22, 0.04, 0.2, BRASS, dx + 0.6, 0.08, dz + 0.3);
  // The name over the arcade.
  k.deco(3.6, 1.1, 0.08, PLASTER, 0, 4.25, hz + 0.03); k.deco(3.8, 0.1, 0.1, STONE2, 0, 4.2, hz + 0.06); word(k, 'HOSPIZ', 0, 4.8, hz + 0.1, 0.13, '#6b3a1e');
  // The tower over the east end: solid to 14 m, then open on all four sides.
  const tx = 5.6, F = 14, B = F + 1.75, T = F + 3.3;
  k.off(3.4, F - 6, 3.4, v.walls, tx, 6, 0);
  for (const y of [9.5, F - 0.3]) k.deco(3.6, 0.2, 3.6, STONE2, tx, y, 0);
  for (const i of both) for (const j of both) k.deco(0.5, F - 6, 0.5, STONE2, tx + i * 1.5, 6, j * 1.5);
  k.off(3.8, 0.3, 3.8, STONE2, tx, F - 0.3, 0);
  for (const i of both) for (const j of both) k.off(0.5, T - F, 0.5, v.walls, tx + i * 1.45, F, j * 1.45);
  k.off(4.2, 0.3, 4.2, v.roof, tx, T, 0);
  for (let i = 0; i < 6; i++) k.off(3.6 - i * 0.6, 0.6, 3.6 - i * 0.6, v.roof, tx, T + 0.3 + i * 0.6, 0);
  // Exposed timbers, painted rails and a few inches of snow on the cap.
  for (const [y, h, c] of [[9.5, .18, LARCH2], [13.39, .35, v.trim], [13.74, .14, GILT], [13.88, .17, LARCH2], [17.14, .21, GILT]] as const) {
    k.deco(3.92, h, 3.92, c, tx, y, 0);
  }
  for (const i of both) for (const j of both) {
    k.deco(.29, 3.72, .29, LARCH2, tx + i * 1.65, 9.68, j * 1.65);
    k.deco(.57, .28, .57, v.trim, tx + i * 1.45, 16.79, j * 1.45);
  }
  for (const s of both) {
    k.deco(.11, 2.59, 1.63, v.trim, tx + 1.77 * s, 10.41, 0);
    for (const y of [10.59, 12.67]) k.deco(.13, .11, 1.65, GILT, tx + s * 1.78, y, 0);
    for (let j = 0; j < 4; j++) k.deco(.09 + j * .006, 1.18, .23, SNOW, tx + s * 1.84, 11.05, 0, { rx: j * Math.PI / 4 });
    k.deco(.12, .4, .4, GILT, tx + s * 1.89, 11.44, 0);
  }
  for (let i = 2; i <= 5; i++) k.deco(3.79 - i * .6, .17, 3.79 - i * .6, SNOW, tx, T + .76 + i * .6, 0);
  // A timber across each pair of piers bears the crossbeam and its iron hanger.
  for (const e of both) k.deco(0.24, 0.2, 2.9, LARCH2, tx + e * 1.45, B + 0.72, 0);
  k.deco(3.2, 0.2, 0.24, LARCH2, tx, B + 0.92, 0);
  k.deco(0.12, 0.42, 0.12, INK, tx, B + 0.5, 0);
  k.hang(tx + 1, T, 1, 0.45);
  // What hangs in it is solid either way, so the two looks stop paint alike.
  k.off(0.9, 1, 0.9, chapel ? '#c9a13a' : HAY, tx, B - 0.5, 0, chapel ? { voice: 'bell' } : {});
  const peak = T + 0.3 + 6 * 0.6;
  if (chapel) {
    k.deco(1.06, 0.14, 1.06, '#a8842a', tx, B - 0.58, 0); k.deco(0.5, 0.18, 0.5, '#c9a13a', tx, B + 0.5, 0); k.deco(0.14, 0.24, 0.14, INK, tx, B - 0.8, 0);
    // A clock on the south face, and a cross on top.
    mountainClock(k, tx);
    k.deco(0.14, 1.3, 0.14, '#c9a13a', tx, peak, 0); k.deco(0.7, 0.14, 0.14, '#c9a13a', tx, peak + 0.8, 0);
    for (const e of both) { k.deco(0.18, 0.6, 0.05, INK, tx + e * 0.6, 10.8, 1.72); k.deco(0.05, 0.6, 0.18, INK, tx + 1.72, 10.8, e * 0.6); }
  } else {
    // Hay and washing hung up to dry, and a tall chimney out of the top.
    k.deco(1.1, 0.2, 1.1, HAY2, tx, B - 0.6, 0);
    for (const e of both) {
      k.deco(3, 0.04, 0.04, INK, tx, B + 0.6, e * 1.35);
      for (let i = 0; i < 4; i++) k.deco(0.4, 0.5 + i % 2 * 0.2, 0.04, [EDELWEISS, GERANIUM, '#3f63d8', EDELWEISS][i], tx - 1.05 + i * 0.7, B + 0.1 - i % 2 * 0.2, e * 1.35, { breeze: 0.5 });
    }
    k.deco(0.7, 2.4, 0.7, STONE, tx, peak - 1, 0); k.deco(0.9, 0.2, 0.9, STONE2, tx, peak + 1.4, 0); k.deco(0.5, 0.04, 0.5, INK, tx, peak + 1.6, 0, { emit: 'smoke' });
    disc(k, tx, 11.6, 1.76, 1.25, .15, LARCH2);
    disc(k, tx, 11.6, 1.86, 1.13, .09, GILT);
    disc(k, tx, 11.6, 1.94, 1.01, .09, FIR);
    edelweiss(k, tx, 11.6, 2.02, 1.64);
  }
});

/** A herders' hut on the summer alp: dry-stone walls, a plank roof held down with stones, and on the east an open lean-to where cheese is made over a fire. One room, a door to the south and a window to the west. */
piece('Buildings', 'ground', 'Alp hut', {}, k => {
  const x0 = -3, x1 = 1.6, hz = 2.5, H = 2.5, mx = (x0 + x1) / 2, w = x1 - x0;
  k.wall('x', mx, hz - 0.25, w, H, [[0.6, 1.2, 0, 2.15]], GRANITE, 0, 0.5, LARCH2);
  k.wall('x', mx, -hz + 0.25, w, H, [], GRANITE, 0, 0.5);
  k.wall('z', x0 + 0.25, 0, 2 * hz - 1, H, [[0, 0.8, 1.1, 1.9]], GRANITE, 0, 0.5, LARCH2);
  k.wall('z', x1 - 0.25, 0, 2 * hz - 1, H, [], GRANITE, 0, 0.5);
  k.deco(w - 1, 0.04, 2 * hz - 1, '#b39a78', mx, 0, 0);
  // Stones of the dry walls, lighter and darker, standing proud.
  for (let i = 0; i < 18; i++) {
    const side = i % 4, t = ((i * 7) % 9) / 9, y = 0.2 + ((i * 5) % 7) * 0.3, c = [GRANITE3, GRANITE2, STONE2][i % 3];
    if (side === 0) { const x = x0 + 0.4 + t * (w - 0.8); if (Math.abs(x - mx - 0.6) > 0.8) k.deco(0.6, 0.26, 0.06, c, x, y, hz + 0.02); }
    else if (side === 1) k.deco(0.6, 0.26, 0.06, c, x0 + 0.4 + t * (w - 0.8), y, -hz - 0.02);
    else if (side === 2) { const z = -hz + 0.5 + t * (2 * hz - 1); if (Math.abs(z) > 0.6 || y < 1 || y > 1.95) k.deco(0.06, 0.26, 0.6, c, x0 - 0.02, y, z); }
    else k.deco(0.06, 0.26, 0.6, c, x1 + 0.02, y, -hz + 0.5 + t * (2 * hz - 1));
  }
  gable(k, { ax: 'z', across: w + 1, y: H, n: 3, rise: 0.36, top: 1.4, ends: [-hz - 0.3, hz + 0.5], walls: [-hz, hz], c: WEATHERED, face: '#a08060' });
  k.deco(w - 1, 0.04, 2 * hz - 1, '#6e5640', mx, H - 0.04, 0);
  for (const [x, z, i] of [[-0.3 - 2.3, -1.6, 0], [-2.7, 1.2, 0], [1.4, -0.6, 0], [1.5, 2.2, 0], [-1.7, 0.3, 1], [0.3, -1.9, 1], [0.4, 1.6, 1]]) k.deco(0.42, 0.22, 0.38, i ? GRANITE : GRANITE3, x, H + (i + 1) * 0.36, z);
  k.lamp(mx, H - 0.24, 0, 4);
  k.off(1, 0.4, 2, LARCH2, x0 + 1.1, 0, -1); k.deco(0.9, 0.12, 1.9, HAY, x0 + 1.1, 0.4, -1); k.deco(0.8, 0.1, 0.5, '#b8433a', x0 + 1.1, 0.5, -1.6);
  // The lean-to: two posts, a roof of planks, and the cauldron over its fire.
  for (const z of [-2.2, 2.2]) k.off(0.2, 2.2, 0.2, LARCH2, 3.1, 0, z);
  k.span(x1, 2.3, -2.6, 2.4, 2.52, 2.6, WEATHERED, { off: true });
  k.span(2.4, 2.08, -2.6, 3.4, 2.3, 2.6, WEATHERED, { off: true });
  k.deco(1.8, 0.04, 5, '#9c7647', 2.4, 0, 0);
  const cx = 2.3, cz = 0.6;
  k.off(1.3, 0.28, 1.3, GRANITE2, cx, 0, cz);
  k.deco(0.7, 0.2, 0.7, EMBER, cx, 0.24, cz, { glow: true, emit: 'embers' }); k.deco(0.3, 0.3, 0.3, '#ffcf3f', cx, 0.28, cz, glow);
  k.off(0.7, 0.75, 0.7, COPPER, cx, 0.48, cz); round(k, cx, 0.62, cz, 0.6, 0.5, COPPER); round(k, cx, 0.5, cz, 0.46, 0.12, '#a85f2a'); round(k, cx, 1.12, cz, 0.62, 0.1, '#a85f2a');
  k.deco(0.8, 0.04, 0.8, EDELWEISS, cx, 1.2, cz, { emit: 'smoke' });
  k.deco(0.12, 1.9, 0.12, IRON, cx, 0, cz - 0.75); k.deco(0.08, 0.08, 0.8, IRON, cx, 1.85, cz - 0.4); k.deco(0.04, 0.6, 0.04, IRON, cx, 1.25, cz);
  k.deco(0.06, 1.1, 0.06, LARCH, cx + 0.3, 1.1, cz + 0.2, { rz: -0.5 });
  k.hang(2.6, 2.08, -1.4, 0.4);
  // Cheese moulds drying on the wall, and the bench in the sun.
  for (const z of [-1.6, -0.9]) { k.deco(0.06, 0.2, 0.5, LARCH, x1 + 0.03, 1.4, z); k.deco(0.06, 0.16, 0.4, CHEESE, x1 + 0.06, 1.42, z); }
  k.off(1.8, 0.45, 0.45, LARCH2, -2, 0, hz + 0.4); k.deco(1.9, 0.07, 0.5, WEATHERED, -2, 0.42, hz + 0.4);
});

/** A small dark log barn raised on staddle stones against the mice, its hay loft a perch 2.5 m up: a ladder on the east climbs to a side door, and the wide loft door to the south has a low parapet to shoot over. */
piece('Buildings', 'ground', 'Hay barn', {}, k => {
  const S = 5, h = S / 2, F = 2.5, top = F + 2.2, LOG = '#6b4a32', LOG2 = '#523726';
  for (const x of [-h + 0.4, 0, h - 0.4]) for (const z of [-h + 0.4, h - 0.4]) { k.off(0.34, 0.6, 0.34, GRANITE3, x, 0, z); k.deco(0.72, 0.14, 0.72, GRANITE, x, 0.56, z); }
  // Filled underneath, so nobody wedges in, but paint goes by.
  k.barrier(S - 0.2, 0.7, S - 0.2, 0, 0, 0);
  k.box(S, F - 0.7, S, LOG, 0, 0.7, 0);
  const ops = { s: [[0, 2.4, 0.8, 1.95]] as Opening[], e: [[0, 1.2, 0, 1.95]] as Opening[] };
  k.wall('x', 0, h - 0.15, S, top - F, ops.s, LOG, F, 0.3, LOG2);
  k.wall('x', 0, -h + 0.15, S, top - F, [], LOG, F, 0.3);
  k.wall('z', -h + 0.15, 0, S - 0.6, top - F, [], LOG, F, 0.3);
  k.wall('z', h - 0.15, 0, S - 0.6, top - F, ops.e, LOG, F, 0.3, LOG2);
  // Log courses, crossing at the corners.
  for (let y = 0.85, i = 0; y < top - 0.1; y += 0.34, i++) for (const s of both) {
    const holes = (o: Opening[]) => clear(o, F, 0.08);
    if (i % 2) skin(k, 'x', s * h, s, -h - 0.18, h + 0.18, y, y + 0.06, LOG2, s > 0 ? holes(ops.s) : [], 0.05);
    else skin(k, 'z', s * h, s, -h - 0.18, h + 0.18, y, y + 0.06, LOG2, s > 0 ? holes(ops.e) : [], 0.05);
  }
  k.deco(S - 0.6, 0.03, S - 0.6, '#9c7647', 0, F, 0);
  gable(k, { ax: 'z', across: S + 1.2, y: top, n: 4, rise: 0.42, top: 0.8, ends: [-h - 0.4, h + 0.9], walls: [-h, h], c: LARCH2, face: LOG });
  // The hay: a bank at the back to crouch behind, and wisps at the loft door.
  k.off(S - 0.6, 1, 1.3, HAY, 0, F, -h + 0.95); k.deco(S - 1, 0.3, 0.8, HAY2, 0, F + 1, -h + 0.85);
  for (let i = 0; i < 7; i++) k.deco(0.3 + i % 3 * 0.1, 0.12, 0.3, i % 2 ? HAY : HAY2, -1.1 + i * 0.36, F + 0.8, h + 0.02 + i % 2 * 0.06, { rx: 0.4, breeze: 0.4 });
  for (const [x, z] of [[-1.5, 0.6], [1.6, 1.1], [0.4, 1.8]]) k.deco(0.6, 0.12, 0.5, HAY, x, F, z, { ry: x });
  // The hoist beam over the door, and a lantern inside it.
  k.deco(0.2, 0.2, 1.4, LOG2, 0, top + 0.3, h + 0.2); k.deco(0.12, 0.36, 0.3, IRON, 0, top - 0.05, h + 0.75); k.deco(0.03, 1.2, 0.03, '#d8bf73', 0, top - 1.2, h + 0.75, { breeze: 0.4 });
  k.hang(-1.4, top, 1.6, 0.5);
  k.ladder(h, 0, 0, F, 'e', LARCH);
});

/** A tiny white chapel by the path, open to the south with a bench inside, a bell in its spire for paint to ring and candles lit at night. */
piece('Buildings', 'ground', 'Wayside chapel', { walls: colour('#f7f3e8'), roof: colour(WEATHERED) }, (k, v) => {
  const W = 4, D = 5, H = 2.8, hx = W / 2, hz = D / 2;
  k.wall('x', 0, hz - 0.2, W, H, [[0, 1.8, 0, 2.4]], v.walls, 0, 0.4, STONE2);
  k.wall('x', 0, -hz + 0.2, W, H, [], v.walls, 0, 0.4);
  for (const s of both) k.wall('z', s * (hx - 0.2), 0, D - 0.8, H, [[0.6, 0.5, 1.3, 2.1]], v.walls, 0, 0.4, STONE2);
  // A round head to the doorway, and a stone step.
  for (const s of both) { k.deco(0.34, 0.24, 0.5, v.walls, s * 0.74, 2.16, hz - 0.2); k.deco(0.16, 0.14, 0.5, v.walls, s * 0.52, 2.26, hz - 0.2); }
  k.deco(2.2, 0.12, 0.6, STONE2, 0, 0, hz + 0.2);
  for (const i of both) for (const j of both) k.deco(0.46, H, 0.46, PLASTER, i * (hx - 0.2), 0, j * (hz - 0.2));
  k.deco(W - 0.8, 0.04, D - 0.8, STONE2, 0, 0, 0);
  const ridge = gable(k, { ax: 'z', across: W + 0.8, y: H, n: 5, rise: 0.42, top: 0.6, ends: [-hz - 0.3, hz + 0.6], walls: [-hz, hz], c: v.roof, face: v.walls });
  k.deco(W - 0.8, 0.04, D - 0.8, '#5b7fc4', 0, H - 0.04, 0);
  for (const [x, z] of [[-0.6, -1.2], [0.7, -0.2], [-0.3, 0.9]]) k.deco(0.08, 0.02, 0.08, '#f3c93c', x, H - 0.06, z);
  // The spire over the doorway end: a little open belfry and a steep shingled point.
  const sz = hz - 0.6, b = ridge - 0.2;
  k.off(1.1, 0.5, 1.1, v.walls, 0, b, sz);
  for (const i of both) for (const j of both) k.off(0.14, 0.9, 0.14, LARCH2, i * 0.45, b + 0.5, sz + j * 0.45);
  k.off(0.45, 0.5, 0.45, '#c9a13a', 0, b + 0.72, sz, { voice: 'bell' }); k.deco(0.56, 0.08, 0.56, '#a8842a', 0, b + 0.68, sz); k.deco(0.06, 0.18, 0.06, INK, 0, b + 1.22, sz);
  for (let i = 0; i < 5; i++) k.off(1.3 - i * 0.25, 0.45, 1.3 - i * 0.25, v.roof, 0, b + 1.4 + i * 0.45, sz);
  const tip = b + 1.4 + 5 * 0.45;
  k.deco(0.08, 0.8, 0.08, '#c9a13a', 0, tip, sz); k.deco(0.4, 0.08, 0.08, '#c9a13a', 0, tip + 0.5, sz);
  // Inside: a bench, the altar with its picture, and candles.
  k.off(1.8, 0.45, 0.45, LARCH2, 0, 0, 0.5); k.deco(1.8, 0.5, 0.1, LARCH2, 0, 0.45, 0.68);
  k.off(1.4, 0.95, 0.6, PLASTER, 0, 0, -hz + 0.7); k.deco(1.5, 0.06, 0.66, '#f6f2e6', 0, 0.95, -hz + 0.7); k.deco(1.5, 0.3, 0.02, '#c03a3a', 0, 0.62, -hz + 1.01);
  k.deco(1, 1.1, 0.04, '#c9a13a', 0, 1.3, -hz + 0.42); k.deco(0.84, 0.94, 0.04, '#3f63d8', 0, 1.38, -hz + 0.44); k.deco(0.3, 0.5, 0.04, EDELWEISS, 0, 1.5, -hz + 0.46); k.deco(0.22, 0.22, 0.04, '#f3c93c', 0, 2.02, -hz + 0.46);
  for (const x of [-0.5, -0.3, 0.35, 0.55]) { k.deco(0.06, 0.18 + Math.abs(x) * 0.2, 0.06, EDELWEISS, x, 1.01, -hz + 0.6); k.deco(0.05, 0.07, 0.05, LIT, x, 1.2 + Math.abs(x) * 0.2, -hz + 0.6, glow); }
  k.lamps.push({ x: 0, y: 1.5, z: -hz + 1.1, i: 3, night: true });
  // Edelweiss and gentians at the door.
  for (const s of both) { k.deco(0.4, 0.14, 0.3, LEAF, s * 1.45, 0, hz + 0.3); k.deco(0.1, 0.08, 0.1, s > 0 ? '#3f63d8' : EDELWEISS, s * 1.45 - 0.08, 0.14, hz + 0.28); k.deco(0.1, 0.08, 0.1, s > 0 ? '#3f63d8' : EDELWEISS, s * 1.45 + 0.1, 0.14, hz + 0.36); }
});

// ---- Furniture, props and parts

/** A rack against a wall, its back to the north: cheeses in a cellar, or a carver's figures and tools. Solid the same either way. */
piece('Furniture', 'ground', 'Cellar shelves', { look: choice('cheese', 'cheese', 'carvings') }, (k, v) => {
  k.off(2.4, 2, 0.5, LARCH2, 0, 0, -0.05);
  for (const y of [0.1, 0.75, 1.4]) k.deco(2.44, 0.06, 0.6, LARCH, 0, y, 0);
  for (const s of both) k.deco(0.1, 2.04, 0.62, LARCH2, s * 1.17, 0, 0);
  if (v.look === 'cheese') {
    for (const y of [0.16, 0.81, 1.46]) for (let i = 0; i < 4; i++) { const x = -0.84 + i * 0.56; cheese(k, x, y, 0.08, 0.25); if ((i + y * 10) % 3 < 1) cheese(k, x, y + 0.17, 0.08, 0.22); }
    k.deco(0.5, 0.1, 0.12, EDELWEISS, 0.9, 1.95, 0.24); k.deco(0.12, 0.2, 0.04, INK, -0.9, 1.7, 0.22);
  } else {
    // A bear, a cow, a goat; bowls and spoons; chisels and a mallet.
    bear(k, -0.75, 1.46, 0.05, 0.4); bear(k, 0.75, 0.16, 0.05, 0.38);
    for (const [x, y, c] of [[0.1, 1.46, '#d29c6c'], [-0.6, 0.81, '#e0b07a']] as const) { k.deco(0.42, 0.22, 0.16, c, x, y + 0.14, 0.05); k.deco(0.16, 0.16, 0.14, c, x + 0.26, y + 0.28, 0.05); for (const e of both) k.deco(0.06, 0.14, 0.06, c, x + e * 0.15, y, 0.05); }
    for (const x of [0.55, 0.9]) round(k, x, 1.46, 0.05, 0.16, 0.12, '#c99561');
    for (let i = 0; i < 4; i++) { k.deco(0.04, 0.24, 0.04, LARCH2, 0.1 + i * 0.12, 0.84, 0.25); k.deco(0.03, 0.1, 0.02, STEEL, 0.1 + i * 0.12, 0.76, 0.25); }
    k.deco(0.3, 0.14, 0.14, '#c99561', -0.5, 0.16, 0.08); k.deco(0.05, 0.3, 0.05, LARCH2, -0.36, 0.16, 0.2, { rz: -1 });
    for (let i = 0; i < 3; i++) k.deco(0.06, 0.06, 0.4, ['#e0b07a', '#c99561', '#d29c6c'][i], 0, 0.18 + i * 0.07, 0.08, { ry: i * 0.3 });
  }
});
/** A sawmill's bench: a log on a carriage against a big round blade. Cover a crouching player can hide behind. */
piece('Cover and props', 'ground', 'Saw bench', {}, k => {
  k.off(3.2, 0.75, 1, WEATHERED, 0, 0, 0);
  for (const s of both) for (const e of both) k.deco(0.14, 0.77, 0.14, LARCH2, s * 1.45, 0, e * 0.42);
  k.deco(3.3, 0.08, 1.1, LARCH2, 0, 0.7, 0);
  for (const x of [-1.2, 1.2]) k.deco(0.12, 0.12, 1.1, IRON, x, 0.62, 0);
  k.off(2.8, 0.46, 0.5, '#a5704a', -0.2, 0.75, 0); k.deco(0.04, 0.42, 0.42, '#e0b07a', -1.61, 0.77, 0); k.deco(0.04, 0.24, 0.24, '#c99561', -1.62, 0.86, 0);
  k.deco(2.8, 0.06, 0.06, '#7a5236', -0.2, 1.21, 0.1);
  // The blade, half sunk in the bench, cutting along the log.
  disc(k, 1.25, 0.9, 0.4, 0.62, 0.03, STEEL); disc(k, 1.25, 0.9, 0.42, 0.14, 0.03, IRON);
  for (let i = 0; i < 6; i++) k.deco(0.08, 0.08, 0.035, '#9aa3ad', 1.25 + Math.cos(i * 0.6) * 0.64, 0.86 + Math.sin(i * 0.6) * 0.64, 0.4, { rz: 0.785 });
  k.deco(0.6, 0.3, 0.06, '#e0b07a', 1.7, 0.76, 0.3); for (let i = 0; i < 5; i++) k.deco(0.1, 0.04, 0.1, '#e8c79a', 1.4 + i * 0.25, 0, 0.6 + i % 2 * 0.2);
});
/** Three milk churns standing together, about 1 m high. */
piece('Cover and props', 'ground', 'Milk churns', {}, k => {
  for (const [x, z] of [[-0.28, 0.1], [0.28, 0.18], [0, -0.3]]) churn(k, x, 0, z, true);
});
/** Old snow lying on a roof or a wall top, `w` by `d`, sagging over its edges with icicles. Lay it with its bottom at the top of what it lies on. */
piece('Building parts', 'ground', 'Snow roof', { w: num(6, 1, 16), d: num(4, 1, 16) }, (k, v) => {
  k.deco(v.w, 0.22, v.d, SNOW, 0, 0, 0);
  k.deco(Math.max(0.2, v.w - 0.6), 0.12, Math.max(0.2, v.d - 0.6), SNOW, 0, 0.22, 0);
  for (const s of both) {
    k.deco(v.w + 0.12, 0.3, 0.16, SNOW, 0, -0.14, s * (v.d / 2 + 0.06));
    k.deco(v.w + 0.04, 0.08, 0.1, SNOW2, 0, -0.2, s * (v.d / 2 + 0.1));
    k.deco(0.12, 0.24, v.d, SNOW2, s * (v.w / 2 + 0.05), -0.06, 0);
    const n = Math.max(1, Math.round(v.w / 1.1));
    for (let i = 0; i < n; i++) { const l = 0.1 + (i * 5 % 4) * 0.06; k.deco(0.07, l, 0.07, ICE, (i + 0.5) * v.w / n - v.w / 2, -0.14 - l, s * (v.d / 2 + 0.1)); }
  }
});
