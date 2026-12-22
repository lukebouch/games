// The balloon everyone comes in on, what lies about to be found, and the smock, out of boxes like the rest of Paintball.
import { GUN_OF, type Kind } from './gear.ts';
import { BASKET_L, BASKET_W, RIM } from './flight.ts';
import { C } from '../paintball/look.ts';
import { STEEL, gunModel } from '../paintball/guns.ts';
import { grenade, sentry } from '../paintball/models.ts';
import type { Rig } from '../../kit/three/rig.ts';

const { ink, cream, yellow } = C;
const RED = '#f0503c', BLUE = '#2f7de0', TEAL = '#12b5b0', ORANGE = '#ff8a1f', PURPLE = '#8f5be8';
const CANE = '#d79b56', REED = '#b87a3d', SHADE = '#8a5630', BOARD = '#c08a52', HIDE = '#7a4526', ROPE = '#e6d3a3', SACK = '#cdb487', TIE = '#a3875a', FIRE = '#ffb52e', HOT = '#ffe680';
const Q = Math.PI / 4;

// ---- The balloon

/** How many strips of cloth go round it, and how far one is turned from the next. */
const GORES = 24, TURN = Math.PI * 2 / GORES, HALF = Math.tan(TURN / 2) * 2;
/** Its envelope from the mouth up, in rings: how far out each is, how high its foot, and how tall it is. */
const RINGS: readonly (readonly [r: number, y: number, h: number])[] = [
  [3.3, 6.7, 1.3], [4.7, 8, 1.6], [6.5, 9.6, 1.8], [8.2, 11.4, 2], [9.6, 13.4, 2.2], [10.6, 15.6, 2.4], [11, 18, 2.6],
  [10.8, 20.6, 2.4], [10.2, 23, 2.2], [9.2, 25.2, 2], [7.8, 27.2, 1.8], [6, 29, 1.5], [3.9, 30.5, 1.2],
];
/** Each ring is thick enough to reach in behind the ones beside it, so no daylight shows through the steps. */
const THICK = RINGS.map(([r], i) => r - Math.min(r, RINGS[i - 1]?.[0] ?? r, RINGS[i + 1]?.[0] ?? 3) + 0.4);
/** Ring by ring, the colour of each strip: red and blue between cream, with a belt of yellow checks round the middle. */
const CLOTH = RINGS.map((_, i) => Array.from({ length: GORES }, (_, g) =>
  i === 0 ? (g & 1 ? ORANGE : yellow) : i === 6 ? (g & 1 ? yellow : cream) : g & 1 ? cream : g & 2 ? BLUE : RED));
/** Paint that has hit it: on which strip, how high, how far out and how big. */
const SPLATS: readonly (readonly [g: number, y: number, r: number, k: number, c: string])[] = [
  [1, 24.6, 10.2, 1, TEAL], [5, 14.9, 9.75, 1.1, PURPLE], [11, 25, 10.1, 1.1, ORANGE], [15, 15.2, 9.8, 1, TEAL], [19, 24.4, 10.2, 1.05, PURPLE], [21, 14.6, 9.7, 0.9, ORANGE],
];
const FLAGS = [RED, yellow, BLUE, TEAL, ORANGE] as const;
/** The walls stand outside the floor, so all of it is there to stand on. */
const X = BASKET_W / 2, Z = BASKET_L / 2, WALL = 0.16;

function envelope(r: Rig) {
  for (let g = 0; g < GORES; g++) {
    // Every other strip is set in and up a little, so they look puffed up, and never share a face.
    const odd = g & 1, inset = odd * 0.28, lift = odd * 0.12;
    r.push().ry(g * TURN);
    for (let i = 0; i < RINGS.length; i++) { const [out, y, h] = RINGS[i], d = THICK[i]; r.up((out - inset) * HALF + 0.04, h, d, CLOTH[i][g], 0, y + lift, d / 2 + inset - out); }
    r.pop();
  }
  for (let i = 0; i < 3; i++) r.push().ry(i * Math.PI / 6).up(6.1, 1.7, 6.1, yellow, 0, 30.9 + i * 0.01, 0).up(3.2, 0.7, 3.2, RED, 0, 32.4 + i * 0.01, 0).pop();
  r.up(0.5, 0.7, 0.5, cream, 0, 33, 0);
  for (const [g, y, out, k, c] of SPLATS) {
    r.push().ry(g * TURN).move(0, y, -out).scale(k);
    r.box(1.5, 1.3, 0.5, c).box(0.9, 1.9, 0.44, c, 0.1, 0, 0).box(2.1, 0.6, 0.4, c, 0, 0.12, 0).box(0.3, 1.5, 0.4, c, -0.45, -1.1, 0).box(0.4, 0.4, 0.42, c, 0.85, 1, 0);
    r.pop();
  }
}
/** One side of the basket, `l` long, from its middle at the rig and facing out along -z, woven of `n` across. */
function side(r: Rig, l: number, n: number) {
  const w = l / n, h = (RIM - 0.1) / 4;
  r.up(l, RIM + 0.05, WALL - 0.08, SHADE, 0, -0.13, -WALL / 2);
  for (let row = 0; row < 4; row++) for (let i = row & 1; i < n; i += 2) r.up(w + 0.05, h - 0.03, WALL, row & 1 ? REED : CANE, (i + 0.5) * w - l / 2, row * h + 0.015, -WALL / 2);
}
/** The front and right of the basket once more, for a drawing seen from there to paint over whoever is inside. */
export function nearSides(r: Rig) {
  r.push().move(0, 0, -Z); side(r, BASKET_W, 7); r.pop();
  r.push().ry(-Math.PI / 2).move(0, 0, -X); side(r, BASKET_L, 11); r.pop();
  r.up(0.3, 0.17, BASKET_L + 0.6, HIDE, X + 0.15, RIM - 0.17, 0).up(BASKET_W, 0.17, 0.3, HIDE, 0, RIM - 0.17, -Z - 0.15).up(0.24, 3.4, 0.24, SHADE, X + 0.16, -0.28, -Z - 0.16);
}
function basket(r: Rig) {
  for (let i = 0; i < 6; i++) r.up(BASKET_W / 6, 0.12, BASKET_L, i & 1 ? BOARD : CANE, (i + 0.5) * BASKET_W / 6 - X, -0.12, 0);
  r.up(BASKET_W + WALL * 2, 0.16, BASKET_L + WALL * 2, HIDE, 0, -0.28, 0);
  for (const s of [-1, 1]) r.up(0.3, 0.16, BASKET_L + 0.9, SHADE, s * 2.3, -0.44, 0);
  // Paint has hit it from below, for whoever looks up.
  r.up(2.2, 0.06, 2.6, yellow, 0, -0.33, 0.4).up(3, 0.05, 1.3, yellow, 0.2, -0.32, 0.7).up(1.1, 0.05, 4.4, yellow, -0.3, -0.325, 0.3).up(0.8, 0.05, 0.8, yellow, 1.1, -0.32, -1.7).up(1, 0.08, 1, RED, 0, -0.35, 0.4);
  for (const s of [-1, 1]) {
    r.push().ry(s > 0 ? 0 : Math.PI).move(0, 0, -Z); side(r, BASKET_W, 7); r.pop();
    r.push().ry(s * Math.PI / 2).move(0, 0, -X); side(r, BASKET_L, 11); r.pop();
    // A padded rail along the top, no nearer than the walls.
    r.up(0.3, 0.17, BASKET_L + 0.6, HIDE, s * (X + 0.15), RIM - 0.17, 0).up(BASKET_W, 0.17, 0.3, HIDE, 0, RIM - 0.17, s * (Z + 0.15));
    // The badge on each side: a splat of yellow with a drip.
    r.push().ry(s * Math.PI / 2).move(0, 0.44, -X - WALL - 0.02).box(0.95, 0.5, 0.08, yellow).box(0.5, 0.68, 0.07, yellow).box(1.3, 0.2, 0.07, yellow, 0, 0.04, 0).box(0.14, 0.5, 0.07, yellow, -0.3, -0.36, 0).box(0.4, 0.26, 0.1, RED).pop();
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (X + 0.16), z = sz * (Z + 0.16);
    r.up(0.24, 3.4, 0.24, SHADE, x, -0.28, z).up(0.34, 0.2, 0.34, yellow, x, 3.05, z);
    // From each corner up to the mouth, one to each side of it.
    r.limb(x, 3.2, z, sx * 1.1, 6.9, sz * 3, 0.07, ROPE).limb(x, 3.2, z, sx * 3, 6.9, sz * 1.1, 0.07, ROPE);
    // Sandbags over the side.
    for (const at of [1.6, 3.6]) r.box(0.05, 0.4, 0.05, ROPE, sx * (X + 0.33), 0.75, sz * at).up(0.34, 0.5, 0.44, SACK, sx * (X + 0.36), 0.08, sz * at).box(0.22, 0.1, 0.3, TIE, sx * (X + 0.36), 0.62, sz * at);
  }
}
/** Little flags on a line that sags, `n` of them over `l`, from its middle at the rig. */
function bunting(r: Rig, l: number, n: number, t: number) {
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n * 2 - 1, y = (u * u - 1) * 0.3;
    r.push().move(u * l / 2, y, 0).rx(Math.sin(t * 2.6 + i * 1.3) * 0.22);
    r.box(l / n, 0.03, 0.03, ROPE).box(0.34, 0.18, 0.03, FLAGS[i % 5], 0, -0.1, 0).box(0.2, 0.14, 0.03, FLAGS[i % 5], 0, -0.25, 0);
    r.pop();
  }
}
function burner(r: Rig, t: number, burn: number) {
  for (const s of [-1, 1]) {
    r.box(0.12, 0.12, BASKET_L + 0.3, STEEL, s * (X + 0.16), 3.1, 0).box(BASKET_W + 0.3, 0.12, 0.12, STEEL, 0, 3.1, s * (Z + 0.16));
    r.box(BASKET_W + 0.3, 0.12, 0.14, STEEL, 0, 3.12, s * 0.5);
    r.up(0.34, 0.8, 0.34, RED, s * 0.62, 3.18, 0).up(0.36, 0.12, 0.36, cream, s * 0.62, 3.5, 0).up(0.14, 0.12, 0.14, ink, s * 0.62, 3.98, 0);
  }
  r.up(0.8, 0.3, 1.2, ink, 0, 3.18, 0);
  for (let i = 0; i < 2; i++) r.push().ry(i * Q).up(0.62, 0.62, 0.62, STEEL, 0, 3.48, 0).up(0.8, 0.12, 0.8, yellow, 0, 4.05 + i * 0.005, 0).pop();
  // A pilot light, and up to a roar that reaches the mouth.
  const k = Math.max(0, Math.min(1, burn)), f = 1 + Math.sin(t * 31) * 0.07 + Math.sin(t * 47) * 0.05, h = (0.35 + 3.9 * k) * f, w = 0.26 + 0.5 * k;
  r.push().move(0, 4.14, 0).ry(t * 2.3).up(w, h * 0.3, w, ORANGE).ry(Q).up(w * 1.25, h * 0.16, w * 1.25, ORANGE).up(w * 0.98, h * 0.4, w * 0.98, FIRE);
  r.ry(0.5).up(w * 0.72, h * 0.62, w * 0.72, FIRE).ry(0.6).up(w * 0.5, h * 0.82, w * 0.5, HOT).up(w * 0.26, h, w * 0.26, '#fffbe6').pop();
}
/** From the middle of its basket's floor, heading along -z. `burn` is how hard its burner roars, 0 to 1. */
export function balloon(r: Rig, t: number, burn: number) {
  envelope(r);
  basket(r);
  for (const s of [-1, 1]) {
    r.push().move(0, 3.05, s * (Z + 0.16)); bunting(r, BASKET_W, 8, t); r.pop();
    r.push().move(s * (X + 0.16), 3.05, 0).ry(Math.PI / 2); bunting(r, BASKET_L, 13, t + 2); r.pop();
  }
  burner(r, t, burn);
}

// ---- What lies about

/** What marks each kind of loot from afar, on its pad and in its paint. */
export const TINTS: Record<Kind, string> = { rifle: BLUE, sniper: PURPLE, machine: ORANGE, rpg: '#e8303a', grenades: TEAL, smock: yellow, sentry: '#ff5fa2' };
/** How big each floats, so a rocket launcher doesn't dwarf a rifle, and how far back its middle is. */
const FLOAT: Partial<Record<Kind, readonly [k: number, z: number]>> = { rifle: [1.25, 0.1], sniper: [1.05, 0.36], machine: [1.2, 0.19], rpg: [1.2, 0.2] };

/** The front of the smock from the middle of its neck, looking along -z, `d` thick. */
function apron(r: Rig, d: number) {
  r.box(0.42, 0.26, d, yellow, 0, -0.13, 0).box(0.62, 0.5, d, yellow, 0, -0.49, 0);
  r.box(0.3, 0.17, 0.02, cream, 0.04, -0.57, -d / 2 - 0.006);
  r.box(0.15, 0.13, 0.02, RED, -0.1, -0.13, -d / 2 - 0.008).box(0.05, 0.2, 0.02, RED, -0.13, -0.22, -d / 2 - 0.006).box(0.17, 0.15, 0.02, BLUE, 0.2, -0.36, -d / 2 - 0.008).box(0.16, 0.16, 0.02, TEAL, -0.2, -0.6, -d / 2 - 0.008);
}
/** Lying on the ground at the rig. */
export function find(r: Rig, kind: Kind, t: number) {
  const c = TINTS[kind];
  // Eight sides, from four boxes laid across each other.
  for (let i = 0; i < 4; i++) r.push().ry(i * Q).up(1.3, 0.1, 0.54, cream, 0, 0, 0).up(1.06, 0.22, 0.44, c, 0, 0, 0).pop();
  floating(r, kind, t);
}
/** What floats over the pad, and its marker. */
export function floating(r: Rig, kind: Kind, t: number) {
  const c = TINTS[kind], gun = GUN_OF[kind], bob = Math.sin(t * 2) * 0.05;
  // A marker bobs above it, to see it by over grass and from far off.
  r.push().move(0, 2 - bob * 1.6, 0).ry(-t).box(0.3, 0.1, 0.3, c).box(0.17, 0.32, 0.17, c, 0, -0.05, 0).pop();
  r.push().move(0, 0.95 + bob, 0).ry(t * 0.8);
  if (gun !== undefined) {
    const [k, z] = FLOAT[kind]!;
    r.rx(0.12).scale(k).move(0, 0, z); gunModel(r, gun, c);
  } else if (kind === 'grenades') {
    for (const s of [-1, 1]) { r.push().move(s * 0.27, -0.08 + s * 0.08, 0).rz(-s * 0.22).scale(1.75); grenade(r, c); r.pop(); }
  } else if (kind === 'sentry') {
    r.move(0, -0.5, 0).scale(0.95); sentry(r, c, 0, 0, 0);
  } else {
    // Hung on a peg like washing.
    r.move(0, 0.42, 0).box(0.08, 0.16, 0.08, STEEL, 0, 0.12, 0).box(0.66, 0.07, 0.07, HIDE, 0, 0.04, 0);
    r.scale(1.15); apron(r, 0.12);
  }
  r.pop();
}
/** Over the front of a fighter who stands at the rig, looking along -z. Their sleeves, back and head show whose side they are on. */
export function smock(r: Rig) {
  r.push().move(0, 1.27, -0.265); apron(r, 0.05); r.pop();
  for (const s of [-1, 1]) r.box(0.09, 0.05, 0.42, yellow, s * 0.2, 1.33, -0.07);
  r.box(0.67, 0.06, 0.42, yellow, 0, 0.82, -0.05);
}
