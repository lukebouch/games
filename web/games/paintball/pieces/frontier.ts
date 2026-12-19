// Paydirt, the false-fronted town of Gold Rush Gulch: its buildings, and what stands in and against them.
// A `look` changes colour and decoration, and what is solid is the same in every look, so twins across the gulch play alike, but for one thing:
// the office's strongroom is solid for the bank and the assay office and bars that let paint by for the sheriff and the store. Pair those like with like.
import { C, FLOOR, cut, door, spin, turnAxes, win, type Axis, type Kit, type Opening, type Rect, type Side } from '../kit.ts';
import type { Mechanism } from '../world.ts';
import { BOARD, BRASS, DARK, GOLD, INK, IRON, K1, K2, TIMBER, WHITE, bar, both, hatch, word } from './parts.ts';
import { choice, colour, gaps, num, openings, piece, upstairs, yes } from './piece.ts';

const MINT = '#a8e0c4', BUTTER = '#f6dc8a', SALMON = '#f4a58c', SACK = '#e2d3ae', RED = '#c8402f';
const CANDY = ['#e4572e', '#3fa7a0', '#f2c14a', '#7fb069', '#a4d4ee'], glow = { glow: true };
const WORDS = ['none', 'BARBER', 'GAZETTE', 'DOC', 'TELEGRAPH', 'LIVERY', 'SMITHY', 'BATHS', 'STORE', 'HOTEL', 'SALOON', 'BANK', 'SHERIFF', 'ASSAY', 'DEPOT'] as const;
type Flags = NonNullable<Parameters<Kit['deco']>[7]>;

/** A colour darkened, for the shadow under a board. */
const shade = (c: string, by = 0.86) => '#' + (c.length < 7 ? c.replace(/\w/g, '$&$&') : c).match(/\w\w/g)!.map(h => Math.min(255, Math.round(parseInt(h, 16) * by)).toString(16).padStart(2, '0')).join('');
/** Draws round 0, 0 facing south, then turns that by quarters and sets it down at x, y, z: furniture for any wall. No lamps. */
function put(k: Kit, x: number, y: number, z: number, q: number, draw: () => void) {
  const from = k.boxes.length, axles = new Set<Mechanism>();
  draw();
  for (const b of k.boxes.slice(from)) {
    const p = spin(b.x0, b.z0, q), r = spin(b.x1, b.z1, q);
    b.x0 = x + Math.min(p[0], r[0]); b.x1 = x + Math.max(p[0], r[0]); b.z0 = z + Math.min(p[1], r[1]); b.z1 = z + Math.max(p[1], r[1]); b.y0 += y; b.y1 += y;
    turnAxes(b, q);
    if (b.axle) axles.add(b.axle);
  }
  for (const a of axles) { [a.x, a.z] = spin(a.x, a.z, q); a.x += x; a.y += y; a.z += z; a.yaw -= q * Math.PI / 2; }
}
/** Eight sides, near enough round, on a face that looks south. x, y is its middle. */
function disc(k: Kit, x: number, y: number, z: number, r: number, t: number, c: string, f: Flags = {}) { for (let i = 0; i < 4; i++) k.deco(2 * r, 0.83 * r, t, c, x, y - 0.415 * r, z, { rz: i * Math.PI / 4, ...f }); }
/** What clapboards leave clear round doors and windows, `y` up the wall. */
const clear = (ops: Opening[], y = 0): Rect[] => ops.map(([at, w, lo, hi]) => [at - w / 2 - 0.2, y + lo - (lo ? 0.2 : 0), at + w / 2 + 0.2, y + hi + 0.2]);
/** The shadow lines of clapboards from a to b along a wall whose face is at v and looks `out` (1 south or east). */
function boards(k: Kit, ax: Axis, v: number, out: number, a: number, b: number, y0: number, y1: number, c: string, holes: Rect[] = []) {
  for (let y = y0; y < y1; y += 0.3) for (const [p, lo, q, hi] of cut([a, y, b, y + 0.04], holes)) bar(k, ax, q - p, hi - lo, 0.06, c, (p + q) / 2, lo, v + out * 0.01);
}
/** The face a lot shows the street: clapboards, corner boards, and over the roof deck a false front whose panel rises `top`, braced from behind, with a cornice and the lot's word. `floors` are the openings, storey by storey. Returns the panel's width. */
function front(k: Kit, w: number, d: number, top: number, c: string, trim: string, text: string, floors: Partial<Record<Side, Opening[]>>[], gaps: [Side, number, number][]) {
  const z = d / 2, y = floors.length * FLOOR, pw = Math.max(4, 0.45 * w), size = Math.min(0.22, (pw - 0.6) / (4 * text.length + 2)), bw = (4 * text.length + 2) * size, mid = y + top / 2, line = shade(c);
  k.off(pw, top - 0.8, 0.3, c, 0, y + 0.8, z - 0.15);
  k.deco(pw + 0.5, 0.18, 0.56, trim, 0, y + top, z - 0.15); k.deco(pw + 0.24, 0.12, 0.42, trim, 0, y + top - 0.12, z - 0.15);
  for (const s of both) {
    k.deco((w - pw) / 2 + 0.1, 0.1, 0.42, trim, s * (w + pw + 0.2) / 4, y + 0.8, z - 0.15);
    for (const j of both) k.deco(0.6, y + 0.8, 0.6, trim, s * (w / 2 - 0.2), 0, j * (z - 0.2));
    k.deco(0.12, (top - 0.3) * 1.42, 0.12, TIMBER, s * pw / 3, y + (top - 0.3) * -0.21, z - 0.3 - (top - 0.3) / 2, { rx: Math.PI / 4 });
  }
  const holes = (s: Side) => [
    ...floors.flatMap((o, f) => clear(o[s] ?? [], f * FLOOR)),
    ...gaps.filter(([side]) => side === s).map(([, at, width]): Rect => [at - width / 2, y, at + width / 2, y + 0.8]),
  ];
  // A blind at the head of each front window, lit from inside: by night the windows glow.
  floors.forEach((o, f) => { for (const [at, l, lo, hi] of o.s ?? []) if (lo) k.deco(l - 0.04, 0.24, 0.06, '#ffd98a', at, f * FLOOR + hi - 0.25, z - 0.2, glow); });
  boards(k, 'x', z, 1, 0.5 - w / 2, w / 2 - 0.5, 0.3, y + 0.75, line, holes('s')); k.deco(w - 1, 0.3, 0.1, trim, 0, y - 0.3, z);
  for (const s of both) { boards(k, 'z', s * w / 2, s, 0.5 - z, z - 0.5, 0.3, y + 0.75, line, holes(s > 0 ? 'e' : 'w')); k.deco(0.1, 0.3, d - 1, trim, s * w / 2, y - 0.3, 0); }
  boards(k, 'x', z, 1, -pw / 2, pw / 2, y + 0.95, y + top - 0.2, line, text === 'none' ? [] : [[-bw / 2 - 0.1, mid - 4 * size, bw / 2 + 0.1, mid + 4 * size]]);
  if (text !== 'none') { k.deco(bw + 0.12, 7 * size + 0.12, 0.06, INK, 0, mid - 3.5 * size - 0.06, z + 0.03); k.deco(bw, 7 * size, 0.1, trim, 0, mid - 3.5 * size, z + 0.05); word(k, text, 0, mid, z + 0.1, size, INK); }
  return pw;
}
/** Where a porch's posts stand: at its ends and every 3.5 m or so between, but in no doorway. */
const posts = (w: number, s: Opening[], n = Math.max(1, Math.round(w / 3.5))) =>
  Array.from({ length: n + 1 }, (_, i) => (i / n - 0.5) * (w - 0.4)).filter(x => !s.some(q => !q[2] && Math.abs(x - q[0]) < 1));
/** A boardwalk `d` out from a wall at z, and posts at `xs` carrying whatever has its underside at y: a roof nobody stands on, or with `deck` a balcony and its railing. */
function veranda(k: Kit, w: number, z: number, d: number, y: number, xs: number[], c: string, deck = false) {
  const m = z + d / 2;
  k.deco(w, 0.03, d, BOARD, 0, 0, m);
  for (let x = 0.5 - w / 2; x < w / 2; x++) k.deco(0.04, 0.035, d, TIMBER, x, 0, m);
  for (const x of xs) { k.off(0.18, y, 0.18, c, x, 0, z + d - 0.2); for (const i of [1, 2]) k.deco(0.84 - i * 0.22, 0.1, 0.2, c, x, y - i * 0.1, z + d - 0.2); }
  if (!deck) { k.off(w + 0.3, 0.15, d + 0.15, TIMBER, 0, y, m + 0.075); k.deco(w + 0.36, 0.22, 0.08, c, 0, y - 0.04, z + d + 0.17); return; }
  k.box(w, 0.2, d, BOARD, 0, y, m);
  k.rail('x', 0, y + 0.2, z + d - 0.08, w, [], 0.7, BOARD); for (const s of both) k.rail('z', s * (w / 2 - 0.08), y + 0.2, m - 0.08, d - 0.16, [], 0.7, BOARD);
  k.deco(w + 0.1, 0.08, 0.26, c, 0, y + 0.9, z + d - 0.08); k.deco(w + 0.06, 0.2, 0.06, c, 0, y, z + d + 0.03);
  for (let x = 0.25 - w / 2; x < w / 2; x += 0.5) k.deco(0.1, 0.7, 0.05, c, x, y + 0.2, z + d + 0.02);
}

// ---- Furniture, each drawn at 0, 0 with its front to the south

/** Bottles, tins and jars along a shelf. */
function bottles(k: Kit, x0: number, x1: number, y: number, z: number, neck = true) {
  for (let i = 0, n = Math.round((x1 - x0) / 0.32); i < n; i++) {
    const x = x0 + (i + 0.5) * (x1 - x0) / n, h = 0.2 + i * 7 % 3 * 0.05, c = CANDY[i * 3 % 5];
    k.deco(0.13, h, 0.13, c, x, y, z); if (neck) k.deco(0.05, 0.1, 0.05, c, x, y + h, z);
  }
}
/** A counter served over its south side, with a brass rail to rest a boot on. */
function counter(k: Kit, l: number, c: string = TIMBER) {
  k.off(l, 1.1, 0.8, c, 0, 0, 0);
  k.deco(l + 0.12, 0.07, 0.96, DARK, 0, 1.08, 0); k.deco(l - 0.3, 0.06, 0.06, BRASS, 0, 0.2, 0.5);
  for (const s of both) k.deco(0.08, 0.08, 0.13, BRASS, s * (l / 2 - 0.3), 0.19, 0.44);
  for (let i = 0, n = Math.round(l / 1.1); i < n; i++) k.deco(l / n - 0.24, 0.66, 0.05, shade(c, 1.18), (i + 0.5) * l / n - l / 2, 0.24, 0.4);
}
/** A brass grille over a counter, with a wicket in the middle. */
function grille(k: Kit, l: number) {
  for (let x = 0.1 - l / 2; x < l / 2; x += 0.25) k.deco(0.05, Math.abs(x) > Math.min(0.4, l / 4) ? 0.9 : 0.36, 0.05, BRASS, x, Math.abs(x) > Math.min(0.4, l / 4) ? 1.15 : 1.69, 0.3);
  for (const y of [1.62, 2.05]) k.deco(l, 0.07, 0.08, BRASS, 0, y, 0.3);
}
/** A saloon's piano with its back to the north, which plays itself; or as much luggage, waiting to be carried up. */
function upright(k: Kit, plays = true) {
  if (!plays) {
    k.off(1.5, 1.3, 0.7, '#8a5f3c', 0, 0, -0.35);
    for (const x of [-0.45, 0.45]) k.deco(0.1, 1.32, 0.74, DARK, x, 0, -0.35);
    k.deco(1.54, 0.06, 0.74, DARK, 0, 0.66, -0.35); k.deco(0.2, 0.14, 0.05, BRASS, 0, 0.9, 0.02); k.deco(0.2, 0.14, 0.05, BRASS, 0, 0.3, 0.02);
    k.deco(0.7, 0.42, 0.42, RED, -0.3, 1.3, -0.35, { ry: 0.2 }); k.deco(0.3, 0.1, 0.06, DARK, -0.3, 1.72, -0.35, { ry: 0.2 }); k.deco(0.44, 0.3, 0.44, SACK, 0.45, 1.3, -0.35); k.deco(0.48, 0.06, 0.48, '#3fa7a0', 0.45, 1.6, -0.35);
    return;
  }
  k.off(1.5, 1.3, 0.7, DARK, 0, 0, -0.35, { voice: 'piano' });
  k.deco(1.6, 0.07, 0.78, INK, 0, 1.3, -0.35); k.deco(1.5, 0.12, 0.3, DARK, 0, 0.66, 0.15); k.deco(0.7, 0.26, 0.03, SACK, 0, 0.94, 0.012);
  for (const s of both) { k.deco(0.1, 0.66, 0.1, DARK, s * 0.68, 0, 0.24); k.deco(0.06, 0.16, 0.06, BRASS, s * 0.55, 1, 0.04); k.deco(0.05, 0.1, 0.05, '#fff0b0', s * 0.55, 1.16, 0.04, glow); }
  // Six hands' worth of keys, each rising and falling by itself.
  for (let i = 0; i < 6; i++) k.moving({ kind: 'rock', x: 0, y: 0.78, z: 0.17, yaw: 0, axis: 'lift', swing: 0.035, rate: 6 + i % 3 * 2.5, phase: i * 2.2 }, () => { for (let j = i; j < 14; j += 6) k.deco(0.085, 0.04, 0.22, WHITE, (j - 6.5) * 0.1, 0.78, 0.17); });
  for (let j = 0; j < 13; j++) if (j % 7 !== 2 && j % 7 !== 6) k.deco(0.05, 0.06, 0.12, C.ink, (j - 6) * 0.1, 0.81, 0.11);
  k.deco(0.36, 0.08, 0.36, RED, 0, 0.46, 0.75); k.deco(0.1, 0.46, 0.1, DARK, 0, 0, 0.75);
}
/** A bed with its head to the west. */
function bed(k: Kit, c: string, d = 0.9) {
  k.off(1.9, 0.45, d, TIMBER, 0, 0, 0);
  k.deco(0.1, 0.95, d + 0.06, DARK, -0.95, 0, 0); k.deco(0.08, 0.6, d + 0.06, DARK, 0.95, 0, 0);
  k.deco(1.3, 0.1, d + 0.02, c, 0.27, 0.45, 0); k.deco(0.22, 0.11, d + 0.02, WHITE, -0.48, 0.45, 0); k.deco(0.34, 0.13, d - 0.2, WHITE, -0.72, 0.45, 0);
}
/** A wanted poster on a wall that looks south: a hat, a red bandana, and a reward nobody can read. */
function poster(k: Kit) {
  k.deco(0.5, 0.66, 0.03, '#ecdcae', 0, 0, 0.015);
  k.deco(0.4, 0.07, 0.02, INK, 0, 0.55, 0.035); k.deco(0.3, 0.04, 0.02, INK, 0, 0.07, 0.035);
  k.deco(0.22, 0.2, 0.02, '#d9a27c', 0, 0.2, 0.035); k.deco(0.22, 0.09, 0.03, RED, 0, 0.2, 0.04);
  k.deco(0.36, 0.04, 0.03, DARK, 0, 0.4, 0.04); k.deco(0.2, 0.09, 0.03, DARK, 0, 0.43, 0.04);
  for (const s of both) k.deco(0.03, 0.03, 0.03, C.ink, s * 0.05, 0.33, 0.04);
}
/** Batwing doors in a doorway `w` wide, each leaf swinging on its own hinge. */
function doors(k: Kit, w: number) {
  for (const s of both) k.moving({ kind: 'rock', x: s * w / 2, y: 0.6, z: 0, yaw: 0, axis: 'up', swing: 0.5, rate: 1.3, phase: s + 1 }, () => {
    const l = w / 2 - 0.06, x = s * (w / 2 - l / 2);
    k.deco(l, 0.9, 0.06, TIMBER, x, 0.6, 0); k.deco(l * 0.6, 0.2, 0.06, TIMBER, s * (w / 2 - l * 0.3), 1.5, 0);
    for (const y of [0.74, 0.94, 1.14, 1.34]) k.deco(l - 0.16, 0.08, 0.09, BOARD, x, y, 0);
  });
}
/** A horseshoe with its heels up, to keep the luck in. x, y is its middle. */
function horseshoe(k: Kit, x: number, y: number, z: number, s: number, f: Flags = {}) {
  k.deco(0.56 * s, 0.2 * s, 0.08, GOLD, x, y - 0.5 * s, z, f);
  for (const i of both) { k.deco(0.2 * s, 0.62 * s, 0.08, GOLD, x + i * 0.4 * s, y - 0.2 * s, z, f); k.deco(0.2 * s, 0.36 * s, 0.08, GOLD, x + i * 0.3 * s, y - 0.5 * s, z, { ...f, rz: -i * 0.8 }); k.deco(0.14 * s, 0.14 * s, 0.08, GOLD, x + i * 0.32 * s, y + 0.36 * s, z, f); for (const a of [-0.1, 0.15]) k.deco(0.06 * s, 0.08 * s, 0.1, INK, x + i * 0.4 * s, y + a * s, z, f); }
}
/** A wagon wheel of candles under a ceiling at y, and its light. */
function chandelier(k: Kit, x: number, y: number, z: number) {
  k.deco(0.05, 0.4, 0.05, C.ink, x, y - 0.4, z); k.lamp(x, y - 0.6, z, 7);
  for (const s of [-1, 0, 1]) { k.deco(1.3, 0.07, 0.1, TIMBER, x, y - 0.55, z + s * 0.6); k.deco(0.1, 0.07, 1.3, TIMBER, x + s * 0.6, y - 0.55, z); }
  for (const i of both) for (const j of both) k.deco(0.08, 0.16, 0.08, '#fff0b0', x + i * 0.6, y - 0.48, z + j * 0.6, glow);
}

// ---- Buildings

/** Any ordinary lot on Main Street. Its roof is somewhere to shoot from: over the shoulders of the false front, and hidden behind its panel. */
piece('Buildings', 'ground', 'Frontier shop', {
  w: num(10, 6, 16, 0.5), d: num(8, 6, 12, 0.5), storeys: num(1, 1, 2, 1), walls: colour(MINT), trim: colour(WHITE), sign: choice('none', ...WORDS), porch: yes(),
  stair: choice<Side | 'any'>('any', 'any', 'n', 'e', 'w'), gaps: gaps(), n: openings(), e: openings(win()), s: openings(door(-2), win(1.4, 2)), west: openings(win()), upN: upstairs(), upE: upstairs(), upS: upstairs(), upWest: upstairs(),
}, (k, v) => {
  const two = v.storeys > 1, up: Partial<Record<Side, Opening[]>> = {};
  // A balcony wants a door onto it.
  for (const [s, o] of [['n', v.upN], ['e', v.upE], ['s', v.upS ?? (two && v.porch ? [door(), ...both.filter(() => v.w >= 8).map(i => win(i * (v.w / 2 - 1.7)))] : null)], ['w', v.upWest]] as const) if (o) up[s] = o;
  k.house(0, 0, v.w, v.d, { fl: v.storeys, r: 'flat', c: v.walls, n: v.n, e: v.e, s: v.s, w: v.west, up, stair: v.stair === 'any' ? undefined : v.stair, gaps: v.gaps, inner: false, deck: BOARD });
  for (let f = 0; f < v.storeys; f++) k.lamp(0, f * FLOOR + (two && !f ? 2.6 : 2.5), 0, 5);
  front(k, v.w, v.d, 1.8, v.walls, v.trim, v.sign, [{ s: v.s, e: v.e, w: v.west }, { s: v.s.map(q => win(q[0])), e: v.e.map(q => win(q[0])), w: v.west.map(q => win(q[0])), ...up }].slice(0, v.storeys), v.gaps);
  if (v.porch) veranda(k, v.w, v.d / 2, 2, two ? 2.8 : 2.7, posts(v.w, v.s), v.trim, two);
});

/** The Lucky Horseshoe, and across the gulch the hotel: the tallest fronts in town, with a balcony over the hill. */
piece('Buildings', 'ground', 'Saloon', { look: choice('saloon', 'saloon', 'hotel'), walls: colour(SALMON), trim: colour(WHITE), gaps: gaps() }, (k, v) => {
  const bar = v.look === 'saloon', s = [door(0, 2.4), win(-4), win(4)], e = [door(1)], up = { s: [door(), win(-4), win(4)], e: [win(3.5)], n: [win(-4), win(4)], w: [] };
  k.house(0, 0, 13, 11, { fl: 2, r: 'flat', c: v.walls, s, e, n: [door(4)], w: [], up, stair: 'w', gaps: v.gaps, inner: false, deck: BOARD });
  front(k, 13, 11, 2.2, v.walls, v.trim, bar ? 'SALOON' : 'HOTEL', [{ s, e }, up], v.gaps);
  veranda(k, 13, 5.5, 2, 2.8, [-6.3, -2.2, 2.2, 6.3], v.trim, true);
  chandelier(k, 0, 2.8, 0.6); k.lamp(0, 5.5, 2.6, 6);
  put(k, 0, 0, -3.9, 0, () => counter(k, 6));
  put(k, 5.35, 0, 3.75, 1, () => upright(k, bar));
  for (const [x, z] of [[-1.5, 1.5], [2.5, 2]]) { k.off(1.4, 0.8, 1.4, DARK, x, 0, z); k.deco(1.5, 0.06, 1.5, bar ? '#3f8f5f' : WHITE, x, 0.8, z); }
  // Upstairs, three small rooms off a landing.
  for (const i of both) {
    k.wall('z', i * 2, -2.55, 5.1, 2.7, [[1.25, 1.2, 0, 2.1]], v.trim, FLOOR, 0.2, TIMBER);
    put(k, i * 3.45, FLOOR, -4.65, 0, () => bed(k, bar ? CANDY[i + 1] : '#b8433a'));
    k.deco(1.6, 0.03, 1.1, bar ? '#8a5f3c' : '#3fa7a0', i * 3.6, FLOOR + 0.01, -3.2);
    k.deco(0.4, 0.5, 0.4, TIMBER, i * 2.4, FLOOR, -4.8); k.deco(0.07, 0.16, 0.07, '#fff0b0', i * 2.4, FLOOR + 0.5, -4.8, glow); k.lamps.push({ x: i * 3.6, y: FLOOR + 1.4, z: -3.4, i: 3 });
  }
  k.deco(3.4, 0.03, 1.4, RED, 0, FLOOR + 0.01, 3.4); k.deco(1.3, 0.9, 0.05, DARK, 0, FLOOR + 1.1, -5.07); k.deco(1.14, 0.74, 0.05, '#a4d4ee', 0, FLOOR + 1.18, -5.05); k.deco(1.14, 0.2, 0.06, '#e2a86a', 0, FLOOR + 1.18, -5.04); k.deco(0.4, 0.4, 0.06, K2, -0.2, FLOOR + 1.3, -5.04); k.deco(0.16, 0.16, 0.06, '#ffd98a', 0.34, FLOOR + 1.62, -5.04);
  k.off(0.4, 1.9, 0.4, IRON, -4.5, 6, -3.6); k.deco(0.6, 0.14, 0.6, C.ink, -4.5, 7.8, -3.6, bar ? { emit: 'smoke' } : {});
  if (bar) {
    put(k, 0, 0, 5.3, 0, () => doors(k, 2.4));
    // Behind the bar, a mirror and two shelves of bottles.
    k.deco(2.7, 1.3, 0.04, BRASS, 0.4, 1.15, -5.08); k.deco(2.4, 1, 0.04, '#bfe6ee', 0.4, 1.3, -5.06);
    for (const y of [1.15, 1.8]) { k.deco(4.8, 0.06, 0.24, DARK, 0.4, y, -4.98); bottles(k, -1.9, 2.7, y + 0.06, -4.98); }
    for (const x of [-1.2, 0.3, 2.6]) { k.deco(0.16, 0.2, 0.16, '#f2c14a', x, 1.15, -3.8); k.deco(0.16, 0.05, 0.16, WHITE, x, 1.35, -3.8); }
    // A hand of cards left face down, and the pot nobody took.
    for (let i = 0; i < 5; i++) k.deco(0.12, 0.012, 0.18, i % 2 ? WHITE : RED, -1.75 + i * 0.07, 0.86 + i * 0.012, 1.9, { ry: 0.5 - i * 0.25 });
    for (let i = 0; i < 4; i++) k.deco(0.1, 0.04 + i % 3 * 0.04, 0.1, CANDY[i], -1.4 + i % 2 * 0.18, 0.86, 1.3 + (i >> 1) * 0.18);
    k.deco(0.5, 0.04, 0.5, DARK, 2.6, 0.86, 2.2); k.deco(0.28, 0.16, 0.28, DARK, 2.6, 0.9, 2.2); k.deco(0.13, 0.26, 0.13, CANDY[3], 2.15, 0.86, 1.7); k.deco(0.05, 0.1, 0.05, CANDY[3], 2.15, 1.12, 1.7);
    // The horseshoe: one over the door on its chains, and its big brother on the false front.
    for (const i of both) k.deco(0.04, 0.3, 0.04, C.ink, i * 0.16, 2.5, 7.4);
    horseshoe(k, 0, 2.3, 7.4, 0.5, { breeze: 0.5 });
    k.deco(1.5, 0.22, 0.4, v.trim, 0, 8.38, 5.35); horseshoe(k, 0, 9.17, 5.35, 1.15);
    put(k, -1.9, 1.35, 5.5, 0, () => poster(k)); put(k, 6.1, 1.4, -2.5, 1, () => poster(k));
  } else {
    for (const i of both) k.deco(0.07, 2.2, 1.15, DARK, i * 1.24, 0, 4.5);
    k.deco(2.2, 0.03, 4.2, '#b8433a', 0, 0.04, 2.9); for (const i of both) k.deco(0.12, 0.035, 4.2, GOLD, i * 0.9, 0.04, 2.9);
    // The key rack: most of the keys are out.
    k.deco(2.7, 1.3, 0.06, DARK, 0.4, 1.15, -5.07);
    for (let i = 0; i < 15; i++) { const x = 0.4 + (i % 5 - 2) * 0.5, y = 1.26 + Math.floor(i / 5) * 0.38; k.deco(0.38, 0.28, 0.05, SACK, x, y, -5.03); if (i % 4 === 1) k.deco(0.06, 0.16, 0.04, BRASS, x, y + 0.06, -5); }
    k.deco(0.2, 0.1, 0.2, BRASS, -1.2, 1.15, -3.8); k.deco(0.06, 0.06, 0.06, BRASS, -1.2, 1.25, -3.8); k.deco(0.6, 0.04, 0.4, WHITE, 0.4, 1.15, -3.8, { ry: 0.15 }); k.deco(0.03, 0.05, 0.4, DARK, 0.4, 1.19, -3.8, { ry: 0.15 });
    for (const [x, z] of [[-1.5, 1.5], [2.5, 2]]) { k.deco(0.16, 0.2, 0.16, '#3fa7a0', x, 0.86, z); for (let i = 0; i < 3; i++) k.deco(0.12, 0.12, 0.12, CANDY[i], x + (i - 1) * 0.1, 1.06 + i % 2 * 0.07, z + (i - 1) * 0.06); }
    // A flag on the false front, to find the hotel by.
    k.deco(1.5, 0.22, 0.4, v.trim, 0, 8.38, 5.35); k.deco(0.08, 1.9, 0.08, WHITE, 0, 8.6, 5.35); k.deco(1.1, 0.6, 0.05, RED, 0.6, 9.85, 5.35, { breeze: 0.6 }); k.deco(1.1, 0.14, 0.06, WHITE, 0.6, 10.08, 5.35, { breeze: 0.6 });
  }
});

/** The bank, assay office, sheriff's office and general store share a strongroom.
 * Centre a ladder shaft at local (0, -1) and turn it half a turn from the building
 * so the rungs come up on the open door's side of the hole. */
piece('Buildings', 'ground', 'Frontier office', { look: choice('bank', 'bank', 'assay', 'sheriff', 'store'), walls: colour(BUTTER), trim: colour(WHITE), gaps: gaps() }, (k, v) => {
  const { look } = v, bars = look === 'sheriff' || look === 'store', dug = look === 'bank' || look === 'sheriff', s = [door(), win(-3.5), win(3.5)], west = [win(2)], plate = look === 'bank' ? '#aab3bf' : BOARD;
  k.house(0, 0, 12, 10, { r: 'flat', c: v.walls, s, w: west, n: [], e: [], stair: 'e', gaps: v.gaps, inner: false, deck: BOARD });
  hatch(k, [-1, -2, 1, 0]);
  const pw = front(k, 12, 10, 1.8, v.walls, v.trim, look.toUpperCase(), [{ s, w: west }], v.gaps);
  veranda(k, 12, 5, 2, 2.7, posts(12, s), v.trim);
  k.lamp(0, 2.5, 3, 5); k.lamp(0, 2.5, -3, 4);
  // The strongroom: boards or steel, or for the cell and the stock cage bars, which stop people and let paint by.
  const side = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    if (!bars) { k.off(w, h, d, plate, x, y, z); if (h > 1) for (const o of both) boards(k, w > d ? 'x' : 'z', (w > d ? z : x) + o * 0.15, o, (w > d ? x : z) - Math.max(w, d) / 2, (w > d ? x : z) + Math.max(w, d) / 2, 0.45, h, shade(plate), []); return; }
    k.barrier(w, h, d, x, y, z);
    const ax: Axis = w > d ? 'x' : 'z', l = Math.max(w, d), u = ax === 'x' ? x : z, at = ax === 'x' ? z : x;
    for (let a = 0.15 - l / 2; a < l / 2; a += 0.3) bar(k, ax, 0.07, h, 0.07, C.ink, u + a, y, at);
    for (const a of h > 1 ? [0, 1.1, h - 0.1] : [0]) bar(k, ax, l, 0.1, 0.12, C.ink, u, y + a, at);
  };
  // Leave a landing between the hatch and the shelves, leading straight out.
  for (const x of [-2.15, 3.05]) side(0.3, 2.7, 5.3, x, 0, -1.95);
  side(2.6, 2.7, 0.3, -0.7, 0, 0.55); side(0.5, 2.7, 0.3, 2.65, 0, 0.55);
  side(1.8, 0.5, 0.3, 1.5, 2.2, 0.55);
  put(k, -3.85, 0, 1.4, 0, () => counter(k, 3.5, look === 'bank' ? DARK : TIMBER));
  // The hole: broken through from below, or a trapdoor stood open.
  if (dug) {
    for (const i of both) { k.deco(2.3, 0.05, 0.16, C.dirt, 0, 0.03, -1 + i * 1.07); k.deco(0.16, 0.05, 2, C.dirt, i * 1.07, 0.03, -1); }
    for (const [x, z, r] of [[0.7, -2.1, 0.5], [-0.3, 0.08, -0.4], [1.12, -0.5, 0.7]]) k.deco(0.5, 0.05, 0.16, C.floor, x, 0.14, z, r > 0.6 ? { rx: r, ry: 1.57 } : { rz: r });
  } else { k.deco(2, 1, 0.07, TIMBER, 0, 0.02, -2.2, { rx: -0.3 }); k.deco(0.2, 0.2, 0.06, IRON, 0, 0.6, -2.14, { rx: -0.3 }); for (const i of both) k.deco(0.12, 0.06, 2.1, TIMBER, i * 1.06, 0.03, -1); }
  if (bars) { for (let z = 0.85; z < 2.1; z += 0.3) k.deco(0.07, 2.1, 0.07, C.ink, 0.56, 0, z); for (const y of [0, 1.1, 2.1]) k.deco(0.1, 0.1, 1.4, C.ink, 0.56, y, 1.4); }
  if (look === 'bank') {
    put(k, -3.85, 0, 1.4, 0, () => grille(k, 3.5));
    k.deco(0.16, 0.1, 0.16, BRASS, -2.6, 1.15, 1.5); k.deco(0.5, 0.04, 0.36, WHITE, -4.9, 1.15, 1.4, { ry: -0.2 });
    // The vault door, swung wide.
    const a = 2, dx = Math.cos(a), dz = Math.sin(a), at = (out: number): [number, number] => [0.55 + dx * 0.9 + dz * out, 0.72 + dz * 0.9 - dx * out], f = { ry: -a };
    for (const [r, t, c, out] of [[0.9, 0.16, C.steel, 0], [0.66, 0.1, plate, 0.1], [0.2, 0.12, BRASS, 0.18]] as const) disc(k, at(out)[0], 1.15, at(out)[1], r, t, c, f);
    for (let i = 0; i < 3; i++) k.deco(0.86, 0.06, 0.06, BRASS, at(0.26)[0], 1.12, at(0.26)[1], { rz: i * Math.PI / 3, ...f });
    for (const y of [0.7, 1.5]) k.deco(0.18, 0.22, 0.18, C.ink, 0.55, y, 0.76);
    // Bare shelves, an empty strongbox, the bags the gold came in, and the one bar that was dropped.
    for (const y of [0.7, 1.3, 1.9]) k.deco(0.3, 0.05, 3.6, TIMBER, 2.75, y, -2.3);
    for (const y of [1.3, 1.9]) k.deco(1.9, 0.05, 0.3, TIMBER, -0.95, y, -4.45);
    k.off(1.9, 0.45, 0.8, IRON, -0.95, 0, -4.2); k.deco(1.7, 0.04, 0.6, C.ink, -0.95, 0.42, -4.2); k.deco(1.9, 0.8, 0.08, IRON, -0.95, 0.4, -4.5, { rx: -0.12 });
    for (const x of [-1.6, -0.3]) k.deco(0.1, 0.47, 0.84, BRASS, x, 0, -4.2);
    k.off(0.8, 0.5, 0.6, SACK, 1.5, 0, -3.5); k.deco(0.5, 0.14, 0.4, SACK, 1.55, 0.5, -3.45, { ry: 0.4 }); k.deco(0.2, 0.12, 0.2, '#cbb98e', 1.2, 0.5, -3.5);
    k.deco(0.42, 0.09, 0.2, GOLD, 2.35, 0.04, -2.7, { ry: 0.5, glow: true }); k.deco(0.34, 0.07, 0.13, '#ffe07a', 2.35, 0.13, -2.7, { ry: 0.5, glow: true });
    for (let i = 0; i < 3; i++) k.deco(pw * (0.62 - i * 0.2), 0.22, 0.4, v.trim, 0, 4.98 + i * 0.22, 4.85);
  } else if (look === 'sheriff') {
    put(k, -0.95, 0, -4.2, 0, () => bed(k, C.steel, 0.8));
    // The dirt had to go somewhere. So did the spoon.
    k.off(0.8, 0.5, 0.6, C.dirt, 1.5, 0, -3.5); k.deco(0.5, 0.2, 0.4, shade(C.dirt), 1.45, 0.5, -3.5);
    k.deco(0.04, 0.34, 0.04, '#dfe5ee', 1.5, 0.66, -3.45, { rz: 0.3 }); k.deco(0.1, 0.14, 0.04, '#dfe5ee', 1.44, 0.97, -3.45, { rz: 0.3 });
    k.deco(0.5, 0.03, 0.36, WHITE, -4.6, 1.15, 1.35, { ry: 0.2 }); k.deco(0.16, 0.18, 0.16, '#3fa7a0', -3, 1.15, 1.5); k.deco(0.44, 0.04, 0.44, DARK, -3.7, 1.15, 1.4); k.deco(0.24, 0.16, 0.24, DARK, -3.7, 1.19, 1.4);
    for (const x of [-5.1, -4.4]) put(k, x, 1.3, -4.6, 0, () => poster(k));
    put(k, -1.7, 1.3, 5, 0, () => poster(k));
    // The rack of paint markers, hoppers and all.
    for (const y of [0.9, 1.6]) k.deco(1.5, 0.08, 0.14, DARK, -3.2, y, -4.53);
    for (let i = 0; i < 3; i++) { const x = -3.7 + i * 0.5; k.deco(0.07, 1.1, 0.07, C.ink, x, 0.75, -4.48); k.deco(0.1, 0.3, 0.16, C.ink, x, 0.75, -4.44); k.deco(0.18, 0.18, 0.18, CANDY[i], x, 1.4, -4.4); }
    k.deco(0.16, 0.16, 0.03, BRASS, 3.05, 1.4, 0.305, { rz: 0.785 });
    k.deco(1.2, 0.2, 0.4, v.trim, 0, 4.98, 4.85); k.deco(0.12, 0.4, 0.08, TIMBER, 0, 5.18, 4.85); disc(k, 0, 5.75, 4.85, 0.3, 0.12, GOLD); for (let i = 0; i < 3; i++) k.deco(1.1, 0.2, 0.1, GOLD, 0, 5.65, 4.85, { rz: Math.PI / 6 + i * Math.PI / 3 }); k.deco(0.24, 0.24, 0.16, BRASS, 0, 5.63, 4.85);
  } else if (look === 'assay') {
    k.off(1.9, 0.45, 0.8, TIMBER, -0.95, 0, -4.2); k.deco(1.96, 0.12, 0.86, DARK, -0.95, 0.45, -4.2); k.deco(0.16, 0.2, 0.06, BRASS, -0.95, 0.3, -3.78);
    for (const x of [-1.6, -0.3]) k.deco(0.1, 0.59, 0.9, IRON, x, 0, -4.2);
    k.off(0.8, 0.5, 0.6, K2, 1.5, 0, -3.5); k.deco(0.45, 0.25, 0.4, K1, 1.4, 0.5, -3.5, { ry: 0.5 });
    for (const [x, y, z] of [[1.25, 0.62, -3.3], [1.7, 0.4, -3.19], [1.5, 0.74, -3.55]]) k.deco(0.09, 0.07, 0.09, GOLD, x, y, z, glow);
    // The scales, never quite still.
    k.deco(0.3, 0.05, 0.2, BRASS, -3.85, 1.15, 1.4); k.deco(0.06, 0.5, 0.06, BRASS, -3.85, 1.15, 1.4);
    k.moving({ kind: 'rock', x: -3.85, y: 1.64, z: 1.4, yaw: 0, axis: 'across', swing: 0.1, rate: 1.1 }, () => {
      k.deco(0.96, 0.04, 0.05, BRASS, -3.85, 1.62, 1.4);
      for (const i of both) { k.deco(0.02, 0.26, 0.02, BRASS, -3.85 + i * 0.44, 1.37, 1.4); k.deco(0.28, 0.03, 0.28, BRASS, -3.85 + i * 0.44, 1.35, 1.4); }
      k.deco(0.11, 0.08, 0.11, GOLD, -4.29, 1.38, 1.4, glow);
    });
    for (let i = 0; i < 3; i++) k.deco(0.18, 0.12, 0.16, [K1, K2, IRON][i], -5.1 + i * 0.3, 1.15, 1.35 + i % 2 * 0.15);
    k.deco(0.6, 0.6, 0.5, SACK, -4.9, 0.04, -0.3); k.deco(0.5, 0.5, 0.5, SACK, -4.3, 0.04, -0.6, { ry: 0.4 }); k.deco(0.2, 0.1, 0.2, K2, -4.9, 0.64, -0.3);
    k.deco(0.08, 2.2, 1.4, TIMBER, 0.56, 0, 1.42); for (const y of [0.4, 1.1, 1.8]) k.deco(0.11, 0.1, 1.43, IRON, 0.56, y, 1.42);
    for (const i of both) { k.deco(0.26, 0.5, 0.26, v.trim, i * (pw / 2 - 0.1), 4.98, 4.85); k.deco(0.36, 0.3, 0.36, GOLD, i * (pw / 2 - 0.1), 5.48, 4.85); }
  } else {
    k.off(1.9, 0.45, 0.8, C.wood, -0.95, 0, -4.2); for (const x of [-1.8, -0.95, -0.1]) k.deco(0.12, 0.47, 0.84, C.dark, x, 0, -4.2);
    k.off(0.8, 0.5, 0.6, SACK, 1.5, 0, -3.5); k.deco(0.6, 0.26, 0.45, SACK, 1.5, 0.5, -3.5, { ry: 0.3 }); k.deco(0.2, 0.1, 0.2, '#cbb98e', 1.5, 0.76, -3.5);
    // Shelves of tins, a till, and jars of sweets on the counter.
    for (const y of [0.8, 1.4, 2]) { k.deco(3.1, 0.05, 0.3, TIMBER, -3.95, y, -4.45); bottles(k, -5.4, -2.5, y + 0.05, -4.45, false); }
    for (const y of [0.7, 1.3, 1.9]) { k.deco(0.44, 0.05, 3.6, TIMBER, 2.82, y, -2.3); for (let i = 0; i < 5; i++) k.deco(0.2, 0.2, 0.24, CANDY[(i + y * 10) % 5], 2.75, y + 0.05, -3.8 + i * 0.7); }
    k.deco(0.5, 0.3, 0.4, BRASS, -2.7, 1.15, 1.4); k.deco(0.4, 0.14, 0.3, BRASS, -2.7, 1.45, 1.36); k.deco(0.56, 0.06, 0.2, DARK, -2.7, 1.15, 1.68);
    for (let i = 0; i < 3; i++) { k.deco(0.2, 0.3, 0.2, '#bfe6ee', -4.9 + i * 0.4, 1.15, 1.4); k.deco(0.16, 0.2, 0.16, CANDY[i], -4.9 + i * 0.4, 1.17, 1.4); k.deco(0.22, 0.05, 0.22, RED, -4.9 + i * 0.4, 1.45, 1.4); }
    k.deco(0.05, 1.5, 0.05, BOARD, 1.6, 0.1, 5.12, { rz: 0.12 }); k.deco(0.3, 0.3, 0.1, BRASS, 1.69, 0, 5.12);
    for (let i = 0; i < 2; i++) k.deco(pw * (0.7 - i * 0.3), 0.22, 0.4, v.trim, 0, 4.98 + i * 0.22, 4.85);
  }
});

/** The church that closes one end of the street and the stage depot that closes the other. The tower is the tallest perch in town, and its bell rings when paint hits it. */
piece('Buildings', 'ground', 'Chapel', { look: choice('church', 'church', 'depot'), walls: colour(WHITE), roof: colour('#6f8fb0') }, (k, v) => {
  const church = v.look === 'church', tall: Opening[] = [[-2.8, 1.1, 0.8, 2.5], [2.8, 1.1, 0.8, 2.5]], wood = church ? WHITE : TIMBER;
  k.house(0, 0, 10, 12, { c: v.walls, rc: v.roof, s: [door(0, 2)], n: [door(2.5)], e: tall, w: tall, inner: false });
  k.deco(9, 0.05, 11, WHITE, 0, 2.96, 0); k.lamp(0, 2.76, 0, 6);
  for (const i of both) { boards(k, 'z', i * 5, i, -5.5, 5.5, 0.3, 2.9, shade(v.walls), clear(tall)); for (const j of both) k.deco(0.6, 3, 0.6, WHITE, i * 4.8, 0, j * 5.8); }
  // The tower: open at the ground, so the way in is through it.
  for (const i of both) {
    for (const j of both) k.off(0.4, 10.2, 0.4, wood, i * 1.82, 0, 8 + j * 1.82);
    for (const j of both) k.deco(0.14, 4.8, 0.14, wood, i * 1.82, 2.7, 8, { rx: j * 0.727 });
    k.deco(0.2, 0.2, 3.3, wood, i * 1.82, 3.1, 8); k.deco(0.2, 0.3, 3.3, wood, i * 1.82, 9.9, 8);
    k.bracket(i * 1.82, 2.3, 10.02, 's');
  }
  k.deco(3.3, 0.2, 0.2, wood, 0, 3.1, 9.82); k.deco(3.3, 0.3, 0.2, wood, 0, 9.9, 9.82);
  k.box(4, 0.3, 4, BOARD, 0, 7, 8); k.railing([-2, 6, 2, 10], 7.3, [['s', 0, 1.4]], 0.7, church ? WHITE : BOARD);
  k.ladder(0, 10, 0, 7.3, 's');
  k.off(4.6, 0.3, 4.6, v.roof, 0, 10.2, 8);
  k.off(0.9, 0.8, 0.9, BRASS, 0, 9.25, 8, { voice: 'bell' });
  k.deco(1.08, 0.14, 1.08, BRASS, 0, 9.18, 8); k.deco(0.4, 0.15, 0.4, BRASS, 0, 10.05, 8); k.deco(3.3, 0.14, 0.2, TIMBER, 0, 10.06, 8); k.deco(0.14, 0.2, 0.14, C.ink, 0, 8.98, 8);
  k.deco(0.05, 6.9, 0.05, SACK, 0, 2.1, 8, { breeze: 0.2 }); k.deco(0.12, 0.16, 0.12, SACK, 0, 2, 8, { breeze: 0.2 });
  // Four benches a side and something to stand behind.
  for (const i of both) for (let n = 0; n < 4; n++) {
    const z = 3.4 - n * 1.8;
    k.off(3.2, 0.5, 0.6, church ? TIMBER : BOARD, i * 2.6, 0, z); k.deco(3.2, 0.5, 0.1, DARK, i * 2.6, 0.5, z + 0.25);
    for (const e of both) k.deco(0.1, 0.8, 0.66, DARK, i * 2.6 + e * 1.6, 0, z);
  }
  k.off(1, 1.1, 0.8, church ? WHITE : TIMBER, -2.5, 0, -4.5); k.deco(1.1, 0.07, 0.9, DARK, -2.5, 1.08, -4.5);
  if (church) {
    for (let i = 0; i < 4; i++) k.deco(3.8 - i * 1.05, 0.55, 3.8 - i * 1.05, v.roof, 0, 10.5 + i * 0.5, 8);
    k.deco(0.14, 1.2, 0.14, WHITE, 0, 12.5, 8); k.deco(0.62, 0.14, 0.14, WHITE, 0, 13.2, 8);
    // A round window in each gable, lit from inside.
    for (const s of both) { disc(k, 0, 3.95, s * 6.52, 0.7, 0.1, WHITE); disc(k, 0, 3.95, s * 6.55, 0.52, 0.1, '#ffd98a', glow); for (const rz of [0, 1.57]) k.deco(1.1, 0.07, 0.14, WHITE, 0, 3.92, s * 6.55, { rz }); }
    k.deco(0.5, 0.04, 0.36, WHITE, -2.5, 1.17, -4.45, { rx: 0.3 }); k.deco(0.04, 0.05, 0.36, RED, -2.5, 1.18, -4.45, { rx: 0.3 });
    k.deco(0.12, 1, 0.08, TIMBER, -2.5, 1.5, -5.56); k.deco(0.6, 0.12, 0.08, TIMBER, -2.5, 2.1, -5.56);
    for (const x of [-3.6, -1.4]) { k.deco(0.1, 0.9, 0.1, BRASS, x, 0.04, -4.9); k.deco(0.07, 0.16, 0.07, '#fff0b0', x, 0.94, -4.9, glow); }
    k.deco(0.26, 0.24, 0.26, '#3fa7a0', 0.6, 0.04, -5.2); for (let i = 0; i < 3; i++) k.deco(0.16, 0.16, 0.16, CANDY[i * 2 % 5], 0.5 + i * 0.1, 0.28 + i % 2 * 0.1, -5.2);
  } else {
    // The water tank, lettered so the stage knows where it is.
    k.deco(3.6, 2.2, 3.6, BOARD, 0, 10.5, 8); for (const y of [10.6, 12.4]) k.deco(3.72, 0.12, 3.72, DARK, 0, y, 8);
    for (let i = 0; i < 3; i++) k.deco(4 - i * 1.5, 0.22, 4 - i * 1.5, v.roof, 0, 12.7 + i * 0.22, 8);
    for (const s of both) { word(k, 'DEPOT', 0, 11.5, 8 + s * 1.82, 0.16, WHITE, s); k.deco(2.6, 0.9, 0.1, WHITE, 0, 3.5, s * 6.52); k.deco(2.76, 1.06, 0.06, INK, 0, 3.42, s * 6.5); word(k, 'DEPOT', 0, 3.95, s * 6.58, 0.11, INK, s); }
    k.deco(1.9, 0.2, 0.2, IRON, 2.5, 9.9, 8, { rz: -0.5 }); k.deco(0.04, 1.1, 0.04, C.ink, 3.2, 8.5, 8);
    put(k, -2.5, 0, -4.5, 0, () => grille(k, 1));
    // The timetable in chalk, the clock it is checked against, and luggage for the next stage.
    k.deco(2.16, 1.36, 0.06, TIMBER, -0.5, 1.02, -5.57); k.deco(2, 1.2, 0.06, '#3b4a4a', -0.5, 1.1, -5.55);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 3; i++) k.deco(0.3 + (r + i) % 2 * 0.16, 0.05, 0.03, WHITE, -1.2 + i * 0.7, 1.3 + r * 0.25, -5.52);
    disc(k, -3.6, 2.2, -5.56, 0.32, 0.08, WHITE); k.deco(0.04, 0.24, 0.1, C.ink, -3.6, 2.2, -5.55); k.deco(0.18, 0.04, 0.1, C.ink, -3.52, 2.18, -5.55);
    k.deco(0.8, 0.45, 0.5, '#8a5f3c', 2.3, 0.5, 1.6); for (const x of [2.05, 2.55]) k.deco(0.08, 0.47, 0.52, DARK, x, 0.5, 1.6); k.deco(0.5, 0.36, 0.34, RED, -2.9, 0.5, -0.2, { ry: 0.3 }); k.deco(0.6, 0.7, 0.5, SACK, 4, 0.04, -4.6);
  }
});

// ---- Parts, for these and for lots built from other houses

/** Stands against a wall at 0, out to the south. */
piece('Building parts', 'ground', 'Porch', { w: num(8, 3, 16), d: num(2, 1.5, 3), h: num(2.7, 2.4, 3.2), bays: num(0, 0, 6, 1), c: colour(WHITE) }, (k, v) => veranda(k, v.w, 0, v.d, v.h, posts(v.w, [], v.bays || undefined), v.c));
/** A lettered board, read from both sides. Hung, it sways and creaks. */
piece('Building parts', 'ground', 'Shop sign', { text: choice('SALOON', ...WORDS.slice(1)), c: colour(INK), board: colour(WHITE), hung: yes(false) }, (k, v) => {
  const size = 0.16, w = (4 * v.text.length + 2) * size, f: Flags = v.hung ? { breeze: 0.4 } : {};
  k.deco(w + 0.12, 7 * size + 0.12, 0.06, v.c, 0, -0.06, 0, v.hung ? { ...f, voice: 'creak' } : f); k.deco(w, 7 * size, 0.1, v.board, 0, 0, 0, f);
  for (const s of both) { word(k, v.text, 0, 3.5 * size, s * 0.05, size, v.c, s, f); if (v.hung) k.deco(0.04, 0.5, 0.04, C.ink, s * (w / 2 - 0.2), 7 * size, 0); }
}, 3.3);
/** Flags on a line that sags, `l` from end to end along x, for across a street; or a week's washing, left out. Its ends are at the height it stands. */
piece('Building parts', 'ground', 'Bunting', { l: num(12, 3, 30), look: choice('flags', 'flags', 'washing', 'long johns') }, (k, { l, look }) => {
  const wash = look !== 'flags', suit = look === 'long johns';
  const n = suit ? 2 * Math.floor(l / 2) + 1 : Math.max(2, Math.round(l / (wash ? 0.9 : 0.62)));
  // Leave bare cord at the supports, with extra room for long washing lines tied into trees.
  const ties = Math.min(wash ? 2 : 1, Math.floor(n / 5));
  const sag = (i: number) => (wash ? 0.12 : 0.05) * l * ((2 * i / n - 1) ** 2 - 1);
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * l / n - l / 2, y = (sag(i) + sag(i + 1)) / 2, dy = sag(i + 1) - sag(i), h = 0.5 + i % 3 * 0.18;
    const rz = Math.atan2(dy, l / n);
    k.deco(Math.hypot(l / n, dy) + 0.02, 0.04, 0.06, INK, x, y, 0, { rz });
    if (i < ties || i >= n - ties) continue;
    // Measure down from the sloping cord. The two parts of a flag need the
    // same wind response at their shared edge and none at the cord.
    const cloth = (width: number, top: number, bottom: number, colour: string, sway: number) => {
      const half = (bottom - top) / 2, mid = top + half;
      k.deco(width, bottom - top, 0.04, colour, x + mid * Math.sin(rz), y + 0.01 - mid * Math.cos(rz) - half, 0,
        { rz, breeze: [sway * bottom, sway * top] });
    };
    if (suit && i === (n - 1) / 2) {
      // Hang the outfit from the centre of the line so it follows the sag.
      k.deco(0.5, 0.58, 0.05, RED, x, y - 0.58, 0);
      k.deco(0.08, 0.32, 0.06, WHITE, x, y - 0.38, 0);
      for (const s of both) {
        k.deco(0.2, 0.48, 0.05, RED, x + 0.15 * s, y - 1.06, 0);
        k.deco(0.3, 0.18, 0.05, RED, x + 0.4 * s, y - 0.25, 0);
      }
    } else if (wash) cloth(0.44 + i * 5 % 3 * 0.12, 0, h, [WHITE, RED, WHITE, '#a4d4ee', SACK][i % 5], 0.5 / h);
    else {
      cloth(0.4, 0, 0.2, CANDY[i % 5], 1.5);
      cloth(0.2, 0.2, 0.34, CANDY[i % 5], 1.5);
    }
  }
}, 4.4);
piece('Building parts', 'ground', 'Swing doors', { w: num(2.4, 1.6, 3) }, (k, v) => doors(k, v.w));
piece('Building parts', 'ground', 'Wanted poster', {}, k => poster(k), 1.4);
/** Jump it, or shoot through it. */
piece('Cover and props', 'ground', 'Hitching rail', { l: num(4, 2, 8) }, (k, v) => {
  for (const s of both) { k.off(0.2, 1.15, 0.2, TIMBER, s * (v.l / 2 - 0.1), 0, 0); k.deco(0.26, 0.06, 0.26, DARK, s * (v.l / 2 - 0.1), 1.15, 0); }
  k.deco(v.l - 0.2, 0.12, 0.12, BOARD, 0, 0.92, 0); k.barrier(v.l - 0.4, 1.05, 0.12, 0, 0, 0);
  disc(k, v.l / 2 - 0.1, 0.8, 0.13, 0.19, 0.07, SACK); disc(k, v.l / 2 - 0.1, 0.8, 0.14, 0.1, 0.07, TIMBER);
});
/** Something to crouch behind, with a pump at one end. */
piece('Cover and props', 'ground', 'Horse trough', {}, k => {
  k.off(2.2, 0.7, 0.8, BOARD, 0, 0, 0); k.deco(2, 0.05, 0.6, '#52c3d2', 0, 0.66, 0);
  for (const s of both) k.deco(0.1, 0.72, 0.86, DARK, s * 0.8, 0, 0);
  k.deco(0.14, 1.2, 0.14, IRON, 1.25, 0, 0); k.deco(0.4, 0.1, 0.1, IRON, 1.05, 0.95, 0); k.deco(0.08, 0.08, 0.6, IRON, 1.25, 1.2, 0.2, { rx: 0.5 });
});
piece('Furniture', 'ground', 'Piano', {}, k => upright(k));
piece('Furniture', 'ground', 'Bar counter', { l: num(6, 2, 10) }, (k, v) => { counter(k, v.l); bottles(k, -v.l / 2 + 0.3, v.l / 2 - 0.3, 1.15, -0.15); });
