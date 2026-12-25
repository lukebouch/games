// The bank, assay office, sheriff's office and general store, which are one building with a strongroom in its corner.
import { type Axis, C, door, type Kit, type Side, win } from '../../kit.ts';
import { bar, BOARD, both, BRASS, DARK, GOLD, hatch, IRON, K1, K2, TIMBER, WHITE } from '../parts.ts';
import { front, posts, veranda } from './front.ts';
import { bed, bottles, counter, grille, poster } from './furniture.ts';
import { boards, CANDY, disc, GLASS, glow, put, RED, SACK, shade, TEAL } from './paint.ts';

type Office = {
  look: 'bank' | 'assay' | 'sheriff' | 'store';
  walls: string;
  trim: string;
  gaps: [Side, number, number][];
};
const PLATE = '#aab3bf';
const FLOUR = '#cbb98e';
const TIN = '#dfe5ee';

/** What is in each, and on its false front, whose panel is `pw` wide. */
const FITTINGS: Record<Office['look'], (k: Kit, trim: string, pw: number) => void> = { bank, sheriff, assay, store };

export function office(k: Kit, v: Office) {
  const { look } = v;
  const barred = look === 'sheriff' || look === 'store';
  const dug = look === 'bank' || look === 'sheriff';
  const s = [door(), win(-3.5), win(3.5)];
  const west = [win(2)];
  k.house(0, 0, 12, 10, {
    r: 'flat',
    c: v.walls,
    s,
    w: west,
    n: [],
    e: [],
    stair: 'e',
    gaps: v.gaps,
    inner: false,
    deck: BOARD,
  });
  hatch(k, [-1, -2, 1, 0]);
  const text = look.toUpperCase();
  const floors = [{ s, w: west }];
  const pw = front(k, { w: 12, d: 10, top: 1.8, c: v.walls, trim: v.trim, text, floors, gaps: v.gaps });
  veranda(k, 12, 5, 2, 2.7, posts(12, s), v.trim, false, text);
  k.lamp(0, 2.5, 3, 5);
  k.lamp(0, 2.5, -3, 4);
  // The strongroom: boards or steel, or for the cell and the stock cage bars, which stop people and let paint by.
  const side = barred ? cage : planked(look === 'bank' ? PLATE : BOARD);
  // Leave a landing between the hatch and the shelves, leading straight out.
  for (const x of [-2.15, 3.05]) side(k, 0.3, 2.7, 5.3, x, 0, -1.95);
  side(k, 2.6, 2.7, 0.3, -0.7, 0, 0.55);
  side(k, 0.5, 2.7, 0.3, 2.65, 0, 0.55);
  side(k, 1.8, 0.5, 0.3, 1.5, 2.2, 0.55);
  put(k, -3.85, 0, 1.4, 0, () => counter(k, 3.5, look === 'bank' ? DARK : TIMBER));
  if (dug) brokenFloor(k);
  else trapdoor(k);
  if (barred) {
    for (let z = 0.85; z < 2.1; z += 0.3) k.deco(0.07, 2.1, 0.07, C.ink, 0.56, 0, z);
    for (const y of [0, 1.1, 2.1]) k.deco(0.1, 0.1, 1.4, C.ink, 0.56, y, 1.4);
  }
  FITTINGS[look](k, v.trim, pw);
}

type Wall = (k: Kit, w: number, h: number, d: number, x: number, y: number, z: number) => void;
/** A wall of the strongroom in boards or steel, with seams on both faces if it is more than a lintel. */
const planked =
  (plate: string): Wall =>
  (k, w, h, d, x, y, z) => {
    k.off(w, h, d, plate, x, y, z);
    if (h <= 1) return;
    const [ax, u, v]: [Axis, number, number] = w > d ? ['x', x, z] : ['z', z, x];
    const half = Math.max(w, d) / 2;
    for (const o of both) boards(k, ax, v + o * 0.15, o, u - half, u + half, 0.45, h, shade(plate));
  };
const cage: Wall = (k, w, h, d, x, y, z) => {
  k.barrier(w, h, d, x, y, z);
  const [ax, u, v]: [Axis, number, number] = w > d ? ['x', x, z] : ['z', z, x];
  const l = Math.max(w, d);
  for (let a = 0.15 - l / 2; a < l / 2; a += 0.3) bar(k, ax, 0.07, h, 0.07, C.ink, u + a, y, v);
  for (const a of h > 1 ? [0, 1.1, h - 0.1] : [0]) bar(k, ax, l, 0.1, 0.12, C.ink, u, y + a, v);
};
/** The hole broken through from below. */
function brokenFloor(k: Kit) {
  for (const i of both) {
    k.deco(2.3, 0.05, 0.16, C.dirt, 0, 0.03, -1 + i * 1.07);
    k.deco(0.16, 0.05, 2, C.dirt, i * 1.07, 0.03, -1);
  }
  for (const [x, z, r] of [
    [0.7, -2.1, 0.5],
    [-0.3, 0.08, -0.4],
    [1.12, -0.5, 0.7],
  ])
    k.deco(0.5, 0.05, 0.16, C.floor, x, 0.14, z, r > 0.6 ? { rx: r, ry: 1.57 } : { rz: r });
}
/** The hole with its trapdoor stood open. */
function trapdoor(k: Kit) {
  k.deco(2, 1, 0.07, TIMBER, 0, 0.02, -2.2, { rx: -0.3 });
  k.deco(0.2, 0.2, 0.06, IRON, 0, 0.6, -2.14, { rx: -0.3 });
  for (const i of both) k.deco(0.12, 0.06, 2.1, TIMBER, i * 1.06, 0.03, -1);
}

function bank(k: Kit, trim: string, pw: number) {
  put(k, -3.85, 0, 1.4, 0, () => grille(k, 3.5));
  k.deco(0.16, 0.1, 0.16, BRASS, -2.6, 1.15, 1.5);
  k.deco(0.5, 0.04, 0.36, WHITE, -4.9, 1.15, 1.4, { ry: -0.2 });
  vaultDoor(k);
  // Bare shelves, an empty strongbox, the bags the gold came in, and the one bar that was dropped.
  for (const y of [0.7, 1.3, 1.9]) k.deco(0.3, 0.05, 3.6, TIMBER, 2.75, y, -2.3);
  for (const y of [1.3, 1.9]) k.deco(1.9, 0.05, 0.3, TIMBER, -0.95, y, -4.45);
  k.off(1.9, 0.45, 0.8, IRON, -0.95, 0, -4.2);
  k.deco(1.7, 0.04, 0.6, C.ink, -0.95, 0.42, -4.2);
  k.deco(1.9, 0.8, 0.08, IRON, -0.95, 0.4, -4.5, { rx: -0.12 });
  for (const x of [-1.6, -0.3]) k.deco(0.1, 0.47, 0.84, BRASS, x, 0, -4.2);
  k.off(0.8, 0.5, 0.6, SACK, 1.5, 0, -3.5);
  k.deco(0.5, 0.14, 0.4, SACK, 1.55, 0.5, -3.45, { ry: 0.4 });
  k.deco(0.2, 0.12, 0.2, FLOUR, 1.2, 0.5, -3.5);
  k.deco(0.42, 0.09, 0.2, GOLD, 2.35, 0.04, -2.7, { ry: 0.5, glow: true });
  k.deco(0.34, 0.07, 0.13, '#ffe07a', 2.35, 0.13, -2.7, { ry: 0.5, glow: true });
  for (let i = 0; i < 3; i++) k.deco(pw * (0.62 - i * 0.2), 0.22, 0.4, trim, 0, 4.98 + i * 0.22, 4.85);
}
/** The vault's door, swung wide. */
function vaultDoor(k: Kit) {
  const a = 2;
  const dx = Math.cos(a);
  const dz = Math.sin(a);
  const at = (out: number): [number, number] => [0.55 + dx * 0.9 + dz * out, 0.72 + dz * 0.9 - dx * out];
  const f = { ry: -a };
  for (const [r, t, c, out] of [
    [0.9, 0.16, C.steel, 0],
    [0.66, 0.1, PLATE, 0.1],
    [0.2, 0.12, BRASS, 0.18],
  ] as const)
    disc(k, at(out)[0], 1.15, at(out)[1], r, t, c, f);
  for (let i = 0; i < 3; i++)
    k.deco(0.86, 0.06, 0.06, BRASS, at(0.26)[0], 1.12, at(0.26)[1], { rz: (i * Math.PI) / 3, ...f });
  for (const y of [0.7, 1.5]) k.deco(0.18, 0.22, 0.18, C.ink, 0.55, y, 0.76);
}
function sheriff(k: Kit, trim: string) {
  put(k, -0.95, 0, -4.2, 0, () => bed(k, C.steel, 0.8));
  // The dirt had to go somewhere. So did the spoon.
  k.off(0.8, 0.5, 0.6, C.dirt, 1.5, 0, -3.5);
  k.deco(0.5, 0.2, 0.4, shade(C.dirt), 1.45, 0.5, -3.5);
  k.deco(0.04, 0.34, 0.04, TIN, 1.5, 0.66, -3.45, { rz: 0.3 });
  k.deco(0.1, 0.14, 0.04, TIN, 1.44, 0.97, -3.45, { rz: 0.3 });
  k.deco(0.5, 0.03, 0.36, WHITE, -4.6, 1.15, 1.35, { ry: 0.2 });
  k.deco(0.16, 0.18, 0.16, TEAL, -3, 1.15, 1.5);
  k.deco(0.44, 0.04, 0.44, DARK, -3.7, 1.15, 1.4);
  k.deco(0.24, 0.16, 0.24, DARK, -3.7, 1.19, 1.4);
  for (const x of [-5.1, -4.4]) put(k, x, 1.3, -4.6, 0, () => poster(k));
  put(k, -1.7, 1.3, 5, 0, () => poster(k));
  // The rack of paint guns, hoppers and all.
  for (const y of [0.9, 1.6]) k.deco(1.5, 0.08, 0.14, DARK, -3.2, y, -4.53);
  for (let i = 0; i < 3; i++) {
    const x = -3.7 + i * 0.5;
    k.deco(0.07, 1.1, 0.07, C.ink, x, 0.75, -4.48);
    k.deco(0.1, 0.3, 0.16, C.ink, x, 0.75, -4.44);
    k.deco(0.18, 0.18, 0.18, CANDY[i], x, 1.4, -4.4);
  }
  k.deco(0.16, 0.16, 0.03, BRASS, 3.05, 1.4, 0.305, { rz: 0.785 });
  k.deco(1.2, 0.2, 0.4, trim, 0, 4.98, 4.85);
  k.deco(0.12, 0.4, 0.08, TIMBER, 0, 5.18, 4.85);
  disc(k, 0, 5.75, 4.85, 0.3, 0.12, GOLD);
  for (let i = 0; i < 3; i++) k.deco(1.1, 0.2, 0.1, GOLD, 0, 5.65, 4.85, { rz: Math.PI / 6 + (i * Math.PI) / 3 });
  k.deco(0.24, 0.24, 0.16, BRASS, 0, 5.63, 4.85);
}
function assay(k: Kit, trim: string, pw: number) {
  k.off(1.9, 0.45, 0.8, TIMBER, -0.95, 0, -4.2);
  k.deco(1.96, 0.12, 0.86, DARK, -0.95, 0.45, -4.2);
  k.deco(0.16, 0.2, 0.06, BRASS, -0.95, 0.3, -3.78);
  for (const x of [-1.6, -0.3]) k.deco(0.1, 0.59, 0.9, IRON, x, 0, -4.2);
  k.off(0.8, 0.5, 0.6, K2, 1.5, 0, -3.5);
  k.deco(0.45, 0.25, 0.4, K1, 1.4, 0.5, -3.5, { ry: 0.5 });
  for (const [x, y, z] of [
    [1.25, 0.62, -3.3],
    [1.7, 0.4, -3.19],
    [1.5, 0.74, -3.55],
  ])
    k.deco(0.09, 0.07, 0.09, GOLD, x, y, z, glow);
  scales(k);
  for (let i = 0; i < 3; i++) k.deco(0.18, 0.12, 0.16, [K1, K2, IRON][i], -5.1 + i * 0.3, 1.15, 1.35 + (i % 2) * 0.15);
  k.deco(0.6, 0.6, 0.5, SACK, -4.9, 0.04, -0.3);
  k.deco(0.5, 0.5, 0.5, SACK, -4.3, 0.04, -0.6, { ry: 0.4 });
  k.deco(0.2, 0.1, 0.2, K2, -4.9, 0.64, -0.3);
  k.deco(0.08, 2.2, 1.4, TIMBER, 0.56, 0, 1.42);
  for (const y of [0.4, 1.1, 1.8]) k.deco(0.11, 0.1, 1.43, IRON, 0.56, y, 1.42);
  for (const i of both) {
    k.deco(0.26, 0.5, 0.26, trim, i * (pw / 2 - 0.1), 4.98, 4.85);
    k.deco(0.36, 0.3, 0.36, GOLD, i * (pw / 2 - 0.1), 5.48, 4.85);
  }
}
/** The scales, never quite still. */
function scales(k: Kit) {
  k.deco(0.3, 0.05, 0.2, BRASS, -3.85, 1.15, 1.4);
  k.deco(0.06, 0.5, 0.06, BRASS, -3.85, 1.15, 1.4);
  k.moving({ kind: 'rock', x: -3.85, y: 1.64, z: 1.4, yaw: 0, axis: 'across', swing: 0.1, rate: 1.1 }, () => {
    k.deco(0.96, 0.04, 0.05, BRASS, -3.85, 1.62, 1.4);
    for (const i of both) {
      k.deco(0.02, 0.26, 0.02, BRASS, -3.85 + i * 0.44, 1.37, 1.4);
      k.deco(0.28, 0.03, 0.28, BRASS, -3.85 + i * 0.44, 1.35, 1.4);
    }
    k.deco(0.11, 0.08, 0.11, GOLD, -4.29, 1.38, 1.4, glow);
  });
}
function store(k: Kit, trim: string, pw: number) {
  k.off(1.9, 0.45, 0.8, C.wood, -0.95, 0, -4.2);
  for (const x of [-1.8, -0.95, -0.1]) k.deco(0.12, 0.47, 0.84, C.dark, x, 0, -4.2);
  k.off(0.8, 0.5, 0.6, SACK, 1.5, 0, -3.5);
  k.deco(0.6, 0.26, 0.45, SACK, 1.5, 0.5, -3.5, { ry: 0.3 });
  k.deco(0.2, 0.1, 0.2, FLOUR, 1.5, 0.76, -3.5);
  // Shelves of tins, a till, and jars of sweets on the counter.
  for (const y of [0.8, 1.4, 2]) {
    k.deco(3.1, 0.05, 0.3, TIMBER, -3.95, y, -4.45);
    bottles(k, -5.4, -2.5, y + 0.05, -4.45, false);
  }
  for (const y of [0.7, 1.3, 1.9]) {
    k.deco(0.44, 0.05, 3.6, TIMBER, 2.82, y, -2.3);
    for (let i = 0; i < 5; i++) k.deco(0.2, 0.2, 0.24, CANDY[(i + y * 10) % 5], 2.75, y + 0.05, -3.8 + i * 0.7);
  }
  k.deco(0.5, 0.3, 0.4, BRASS, -2.7, 1.15, 1.4);
  k.deco(0.4, 0.14, 0.3, BRASS, -2.7, 1.45, 1.36);
  k.deco(0.56, 0.06, 0.2, DARK, -2.7, 1.15, 1.68);
  for (let i = 0; i < 3; i++) {
    k.deco(0.2, 0.3, 0.2, GLASS, -4.9 + i * 0.4, 1.15, 1.4);
    k.deco(0.16, 0.2, 0.16, CANDY[i], -4.9 + i * 0.4, 1.17, 1.4);
    k.deco(0.22, 0.05, 0.22, RED, -4.9 + i * 0.4, 1.45, 1.4);
  }
  k.deco(0.05, 1.5, 0.05, BOARD, 1.6, 0.1, 5.12, { rz: 0.12 });
  k.deco(0.3, 0.3, 0.1, BRASS, 1.69, 0, 5.12);
  for (let i = 0; i < 2; i++) k.deco(pw * (0.7 - i * 0.3), 0.22, 0.4, trim, 0, 4.98 + i * 0.22, 4.85);
}
