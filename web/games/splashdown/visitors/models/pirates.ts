// Pirates have landed: the front half of a ship for a house, with a crow's nest, a cannon, buried treasure that
// somebody is still looking for, and a shark in a paddling pool.
import type { Kit } from '../../../../engine/kit.ts';
import { word } from '../../../../engine/pieces/parts.ts';
import type { Rig } from '../../../../kit/three/rig.ts';
import {
  BONE,
  CREAM,
  DARK,
  EARTH,
  GOLD,
  INK,
  PINK,
  PLANK,
  RED,
  SKY,
  STEEL,
  STRAW,
  TEAL,
  TIMBER,
  WHITE,
  ball,
  both,
  columns,
  disc,
  glow,
  pennants,
  rod,
  turned,
  wheel,
  type Visitor,
} from './parts.ts';

const SAND = '#d9b878';
const HULL = '#7a4a2c';
const HULL2 = '#8f5a36';
const TRIM = '#e0b23f';
/** A column of something round: its colour, bottom and top. */
type Column = [c: string, y0: number, y1: number];
/** The ship: its middle line, where it is sawn off, how far its bow is from there, its deck, and the nest. */
const Z = -4.4;
const STERN = -9.6;
const BOW = 6.6;
const DECK = 2.7;
const MX = -3;
const NEST = 7.4;
/** How long each stretch of its sides and deck is. */
const PLANKS = 0.8;
/** Half how wide it is at a place along it. */
const beam = (x: number) => 3.3 * Math.sqrt(Math.max(0, 1 - Math.max(0, (x + 2) / (BOW + 2)) ** 2.2));
/** Both sides over one stretch, leaning out as they go up, open near the stern to walk in under the deck. */
function sides(k: Kit, x: number, half: number) {
  const door = x > -1.7 && x < 0.2;
  for (const s of both) {
    for (let j = 0; j < 7; j++) {
      if (door && s > 0 && j < 5) continue;
      const c = j === 5 ? TRIM : j % 2 ? HULL : HULL2;
      k.off(0.82, 0.5, 0.3, c, x + 0.4, j * 0.5, Z + s * (half - 0.35 + j * 0.06));
    }
    if (x < 4.6) k.deco(0.12, 3.5, 0.12, DARK, x, 0, Z + s * (half + 0.1));
  }
}
/** The deck over one stretch, with a hatch for the ladder, and its rail. */
function deck(k: Kit, x: number, half: number) {
  const hatch = x > -6.6 && x < -5.1;
  k.span(x, DECK - 0.2, Z - half + 0.1, x + PLANKS, DECK, Z + (hatch ? -0.9 : half - 0.1), PLANK);
  if (hatch) k.span(x, DECK - 0.2, Z + 0.4, x + PLANKS, DECK, Z + half - 0.1, PLANK);
  k.deco(0.05, 0.02, 2 * half - 0.4, hatch ? PLANK : DARK, x, DECK, Z);
  for (const s of both) k.off(0.82, 0.16, 0.36, TRIM, x + 0.4, 3.5, Z + s * (half + 0.06));
}
/** Its bow, and on it a duck in gold. */
function bow(k: Kit) {
  k.off(0.5, 4.2, 0.9, DARK, BOW - 0.3, 0, Z);
  k.deco(1.4, 0.5, 0.5, HULL, BOW - 0.6, 3.5, Z, { rz: 0.3 });
  rod(k, [BOW - 1, 3.6, Z], [BOW + 3.6, 5.4, Z], 0.26, TIMBER);
  ball(k, BOW + 0.3, 3, Z, 0.44, 0.22, () => GOLD, { deco: true });
  ball(k, BOW + 0.62, 3.55, Z, 0.3, 0.15, () => GOLD, { deco: true });
  k.deco(0.3, 0.1, 0.24, '#ff8a3c', BOW + 0.98, 3.48, Z);
}
/** Where it was sawn off: the saw is still in it. */
function stern(k: Kit) {
  for (const s of both) k.off(0.3, 2.4, 1.6, HULL2, STERN, 0, Z + s * 2.2);
  k.off(0.3, 0.8, 6, HULL, STERN, DECK, Z);
  k.deco(0.34, 0.1, 6.2, STRAW, STERN - 0.02, 3.5, Z);
  k.deco(0.05, 0.44, 2.2, STEEL, STERN - 0.1, 3.2, Z + 2.4, { rx: 0.2 });
  k.deco(0.16, 0.5, 0.5, RED, STERN - 0.1, 3.45, Z + 3.5, { rx: 0.2 });
  k.ladder(-5.9, Z - 0.9, 0, DECK, 's', GOLD);
}
/** Ports, with nothing in them but a cat's bowl and curtains. */
function ports(k: Kit) {
  for (const x of [-7.6, -4.4, 1.4, 3]) {
    for (const s of both) {
      const b = beam(x) - 0.08;
      k.deco(0.8, 0.7, 0.1, INK, x, 1.3, Z + s * (b + 0.07));
      k.deco(0.86, 0.12, 0.2, TRIM, x, 2.02, Z + s * (b + 0.1));
      k.deco(0.3, 0.6, 0.06, PINK, x - 0.24, 1.38, Z + s * (b + 0.13));
    }
  }
}
/** Down below: hammocks, barrels, and lamps. */
function below(k: Kit) {
  k.deco(12, 0.03, 4, '#6b4630', -3.4, 0, Z);
  for (const [x, c] of [
    [-8.6, RED],
    [2.4, SKY],
  ] as const) {
    k.deco(0.7, 0.1, 2.6, c, x, 1.1, Z);
    for (const s of both) rod(k, [x, 1.15, Z + s * 1.25], [x, 2.1, Z + s * 1.75], 0.05, CREAM);
  }
  for (const x of [-7.4, 0.8]) {
    k.deco(0.05, 0.4, 0.05, INK, x, 2.1, Z);
    k.deco(0.26, 0.3, 0.26, '#ffcf6a', x, 1.85, Z, glow);
  }
}
function ship(k: Kit) {
  for (let x = STERN; x < BOW - 0.2; x += PLANKS) {
    const half = Math.max(0.5, beam(x + 0.4));
    sides(k, x, half);
    deck(k, x, half);
  }
  bow(k);
  stern(k);
  ports(k);
  below(k);
}
/** The mast, its sail with a patch on, and a barrel at the top that sees the whole meadow. */
function mast(k: Kit) {
  turned(
    k,
    MX,
    DECK,
    Z,
    [
      [0.34, 3],
      [0.28, NEST - DECK - 3.2],
    ],
    TIMBER,
  );
  k.off(0.5, DECK, 0.5, TIMBER, MX, 0, Z);
  k.slab([MX - 1.2, Z - 1.2, MX + 1.2, Z + 1.2], NEST, PLANK, [[MX + 0.35, Z - 0.5, MX + 1.2, Z + 0.5]]);
  for (const s of both) {
    k.off(2.4, 0.9, 0.12, HULL2, MX, NEST, Z + s * 1.14);
    k.off(0.12, 0.9, 2.3, HULL2, MX + s * 1.14, NEST, Z);
    k.deco(2.5, 0.1, 0.2, TRIM, MX, NEST + 0.86, Z + s * 1.14);
    k.deco(0.2, 0.1, 2.5, TRIM, MX + s * 1.14, NEST + 0.86, Z);
  }
  k.ladder(MX + 0.34, Z, DECK, NEST, 'e', GOLD);
  k.off(0.16, 3, 0.16, TIMBER, MX - 0.6, NEST, Z);
  k.flag(MX - 0.6, NEST + 1.2, Z, INK);
  // The sail, across the ship, billowing toward the bow.
  k.off(0.2, 0.2, 6.6, TIMBER, MX + 0.5, 6.9, Z, { deco: true });
  k.deco(0.18, 0.18, 6, TIMBER, MX + 0.4, 3.9, Z);
  for (let i = 0; i < 6; i++) {
    for (const s of both)
      k.deco(
        0.12,
        0.52,
        2.2,
        i % 2 ? RED : CREAM,
        MX + 0.6 + Math.sin(((i + 0.5) / 6) * Math.PI) * 0.7,
        3.95 + i * 0.5,
        Z + s * 2,
        { breeze: 0.12 },
      );
  }
  k.deco(0.14, 0.7, 0.8, SKY, MX + 1.36, 5.1, Z + 2.2, { rx: 0.2, breeze: 0.12 });
  for (const s of both) {
    for (const x of [-6.4, 0.6]) rod(k, [MX, 7, Z], [x, 3.6, Z + s * (beam(x) + 0.05)], 0.05, INK);
  }
}
/** The gun they land with. */
const GX = 8.4;
const GZ = 4.4;
function gun(k: Kit) {
  const up = 0.35;
  const at = (u: number): [number, number] => [GX + Math.cos(up) * u, 1.1 + Math.sin(up) * u];
  for (const [u, l, t] of [
    [-1.1, 0.4, 0.5],
    [-0.5, 1, 0.95],
    [0.4, 1.2, 0.8],
    [1.2, 0.7, 0.7],
    [1.65, 0.3, 0.88],
  ]) {
    const [x, y] = at(u);
    k.deco(l, t, t, l < 0.5 ? GOLD : INK, x, y - t / 2, GZ, { rz: up });
  }
  k.off(2.4, 1.1, 0.8, INK, GX, 0.6, GZ, { hide: true });
  k.off(2, 0.4, 1, RED, GX - 0.3, 0.4, GZ);
  for (const s of both) {
    for (const x of [-0.9, 0.4]) wheel(k, GX + x, 0, GZ + s * 0.62, 0.36, DARK, GOLD, 'z', 0.16);
  }
  for (const [i, j, y] of [
    [0, 0, 0],
    [0.5, 0, 0],
    [0.25, 0.4, 0],
    [0.25, 0.15, 0.4],
  ])
    ball(k, GX - 2.4 + i, 0.24 + y, GZ - 0.8 + j, 0.25, 0.125, () => INK, { deco: true });
}
/** The pool. It is the paddling sort, and so is he. */
const PX = 1.8;
const PZ = 5.6;
function poolAt(x: number, z: number): Column | null {
  const q = Math.hypot(x, z);
  if (q > 2.4) return null;
  if (q > 1.9) return [Math.floor((Math.atan2(z, x) / Math.PI + 1) * 6) % 2 ? RED : WHITE, 0, 0.5];
  return ['#58c4e8', 0, 0.3];
}
function pool(k: Kit) {
  columns(k, 2.6, 0.4, poolAt, {}, PX, PZ);
  k.box(0.7, 0.14, 4.4, PLANK, PX, 1.7, PZ - 2.8);
  k.off(0.5, 1.7, 0.5, TIMBER, PX, 0, PZ - 4.4);
  k.box(1.3, 0.55, 0.9, PLANK, PX, 0, PZ - 5.6);
  k.box(1.3, 1.1, 0.6, PLANK, PX, 0, PZ - 5);
  k.deco(1.3, 0.8, 0.08, CREAM, PX + 2.6, 0.9, PZ + 2);
  k.off(0.1, 1, 0.1, TIMBER, PX + 2.6, 0, PZ + 2);
  word(k, 'NO', PX + 2.6, 1.46, PZ + 2.06, 0.06, RED);
  word(k, 'DIVING', PX + 2.6, 1.1, PZ + 2.06, 0.045, INK);
}
/** The sand they dug out, a ring of it round the hole. */
function heapAt(x: number, z: number): Column | null {
  const q = Math.hypot(x, z);
  if (q > 1.9 || q < 0.9) return null;
  const c = (Math.floor(x * 2) + Math.floor(z * 2)) & 1 ? SAND : '#cfab68';
  return [c, 0, Math.round((0.65 - Math.abs(q - 1.35)) * 5) / 10];
}
/** The hole, the heap out of it, and the box they were after. */
function treasure(k: Kit) {
  columns(k, 2, 0.4, heapAt, {}, -7.2, 5.6);
  disc(k, -7.2, 0, 5.6, 0.95, 0.03, EARTH, { deco: true });
  k.off(1.1, 0.55, 0.75, TIMBER, -7.2, 0.02, 5.4);
  k.deco(1.14, 0.1, 0.8, GOLD, -7.2, 0.3, 5.4);
  k.deco(1.1, 0.5, 0.2, TIMBER, -7.2, 0.6, 5, { rx: -0.4 });
  for (let i = 0; i < 7; i++)
    k.deco(0.2, 0.08, 0.2, GOLD, -7.6 + i * 0.13, 0.56 + (i % 3) * 0.05, 5.4 + (i % 2) * 0.15, { ry: i });
  rod(k, [-6, 0.4, 6.8], [-5.5, 1.7, 7], 0.08, PLANK);
  k.deco(0.36, 0.44, 0.08, STEEL, -6.05, 0.06, 6.78, { rz: -0.3 });
}
/** The other holes, and the cross that marks the spot. */
function otherHoles(k: Kit) {
  for (const [x, z] of [
    [-9.8, 8.8],
    [-3.8, 8.9],
    [-4.4, 1.6],
    [9.6, 9.4],
    [5.6, 9.8],
  ]) {
    disc(k, x, 0, z, 0.6, 0.02, EARTH, { deco: true });
    k.deco(0.7, 0.24, 0.4, SAND, x + 0.8, 0, z, { ry: 0.4 });
  }
  for (const a of [0.785, -0.785]) k.deco(1.5, 0.03, 0.26, RED, -1.4, 0, 9.4, { ry: a });
}
/** Where the camp fire is. */
const FX = -2.6;
const FZ = 5;
/** The fire, with a pot on and a seat by it. */
function campFire(k: Kit) {
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785;
    k.deco(0.3, 0.22, 0.3, '#8f8a80', FX + Math.cos(a) * 0.8, 0, FZ + Math.sin(a) * 0.8, { ry: a });
  }
  for (const a of [0.4, 1.5, 2.6]) k.deco(1.1, 0.16, 0.18, DARK, FX, 0.05, FZ, { ry: a });
  for (const s of both) rod(k, [FX + s * 1, 0, FZ], [FX, 1.9, FZ], 0.08, TIMBER);
  k.deco(0.04, 0.6, 0.04, INK, FX, 1.3, FZ);
  disc(k, FX, 0.75, FZ, 0.42, 0.55, INK, { deco: true });
  k.off(1.2, 0.9, 1.2, INK, FX, 0, FZ, { hide: true, see: true });
  k.box(0.6, 0.44, 1.7, TIMBER, FX - 1.9, 0, FZ);
}
/** Bones, who has been waiting a while for his soup. */
function bones(k: Kit) {
  const x = FX + 1.9;
  const z = FZ + 0.5;
  k.off(0.7, 0.6, 0.7, PLANK, x, 0, z);
  for (const s of both) {
    k.deco(0.1, 0.1, 0.6, BONE, x - 0.3, 0.6, z + s * 0.14, { ry: 1.57 });
    k.deco(0.1, 0.6, 0.1, BONE, x - 0.62, 0, z + s * 0.14);
    k.deco(0.09, 0.6, 0.09, BONE, x - 0.12, 0.85, z + s * 0.3, { rx: s * 0.2 });
  }
  k.deco(0.1, 0.8, 0.1, BONE, x, 0.6, z);
  for (let i = 0; i < 4; i++) k.deco(0.26, 0.07, 0.46 - i * 0.04, BONE, x, 1.2 - i * 0.14, z);
  k.deco(0.42, 0.4, 0.42, BONE, x, 1.4, z);
  for (const s of both) k.deco(0.04, 0.12, 0.11, INK, x - 0.21, 1.56, z + s * 0.1);
  k.deco(0.5, 0.14, 0.5, RED, x, 1.76, z);
  k.deco(0.08, 0.05, 0.3, INK, x - 0.22, 1.44, z);
  k.deco(0.12, 0.3, 0.05, INK, x - 0.22, 1.55, z + 0.1);
}
function barrels(k: Kit) {
  for (const [x, z, y] of [
    [5.4, 0.2, 0],
    [6.3, 0.4, 0],
    [5.8, -0.5, 0],
    [5.85, 0.1, 0.95],
  ]) {
    turned(
      k,
      x,
      y,
      z,
      [
        [0.36, 0.2],
        [0.42, 0.55, '#a96f38'],
        [0.36, 0.2],
      ],
      '#96602e',
    );
  }
}
/** Palms in pots, brought from home. */
function palms(k: Kit) {
  for (const [x, z] of [
    [9.8, -8.6],
    [-10, 1.4],
  ]) {
    k.off(0.7, 0.6, 0.7, TEAL, x, 0, z);
    for (let i = 0; i < 5; i++) k.off(0.3, 0.7, 0.3, i % 2 ? '#a8794a' : '#96683c', x + i * 0.08, 0.6 + i * 0.7, z);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047;
      rod(
        k,
        [x + 0.4, 4.05, z],
        [x + 0.4 + Math.cos(a) * 1.5, 3.5, z + Math.sin(a) * 1.5],
        0.1,
        i % 2 ? '#4fa552' : '#5fb95c',
        {},
        0.5,
      );
    }
    for (const s of both) k.deco(0.24, 0.24, 0.24, DARK, x + 0.4 + s * 0.2, 3.75, z + s * 0.15);
  }
}
function sign(k: Kit) {
  k.off(3, 1, 0.14, INK, 3.6, 1, 10.2);
  for (const s of both) k.off(0.16, 2.3, 0.16, TIMBER, 3.6 + s * 1.3, 0, 10.18);
  word(k, 'AHOY', 3.6, 1.5, 10.3, 0.13, BONE);
}
/** He goes round the pool, and up when he is hit `hit` seconds ago. */
function drawShark(r: Rig, t: number, hit: number) {
  const up = hit < 1 ? Math.sin(hit * Math.PI) * 0.8 : 0;
  const a = t * 0.9;
  r.push()
    .move(PX + Math.cos(a) * 1.1, 0.34 + up, PZ + Math.sin(a) * 1.1)
    .ry(-a);
  r.box(0.42, 0.34, 1.2, '#7d8fa6', 0, 0.02)
    .box(0.36, 0.14, 1, WHITE, 0, -0.12)
    .box(0.08, 0.4, 0.34, '#6c7e95', 0, 0.36, 0)
    .box(0.07, 0.5, 0.24, '#6c7e95', 0, 0.2, 0.68)
    .box(0.3, 0.05, 0.08, INK, 0, -0.03, -0.6);
  for (const s of both) r.box(0.07, 0.07, 0.07, INK, s * 0.22, 0.12, -0.4);
  r.pop();
}
function drawFire(r: Rig, t: number) {
  for (let i = 0; i < 5; i++) {
    const u = (t * 1.3 + i * 0.2) % 1;
    r.push()
      .move(FX + Math.sin(i * 2.4) * 0.25, 0.2 + u * 0.7, FZ + Math.cos(i * 2.4) * 0.25)
      .ry(i + t)
      .box(0.34 * (1.1 - u), 0.34 * (1.1 - u), 0.34 * (1.1 - u), i % 2 ? '#ffd34a' : '#ff7a2a')
      .pop();
  }
}
/** What the cannon had in it, `s` seconds after it went off: fish. */
function drawFish(r: Rig, s: number) {
  if (s >= 3) return;
  for (let i = 0; i < 9; i++) {
    const v = 7 + (i % 3) * 1.3;
    const x = s * v;
    const y = 1.6 + s * (5 + (i % 4)) - 4.9 * s * s;
    if (y <= 0) continue;
    r.push()
      .move(GX + 1.6 + x, y, GZ + (i - 4) * 0.35 * s)
      .rz(s * 5 + i)
      .box(0.5, 0.22, 0.1, i % 2 ? '#8fb3d9' : '#f0a04a')
      .box(0.14, 0.3, 0.08, i % 2 ? '#6f95be' : '#d9862f', -0.3)
      .pop();
  }
}
/** A parrot on the rail who has seen it all before. */
function drawParrot(r: Rig, t: number) {
  r.push()
    .move(1, 3.66, Z + 3.0)
    .ry(Math.sin(t * 0.8) * 0.8 + Math.PI);
  r.up(0.22, 0.36, 0.24, RED)
    .up(0.24, 0.22, 0.24, RED, 0, 0.32)
    .box(0.08, 0.12, 0.12, INK, 0, 0.4, -0.16)
    .box(0.06, 0.06, 0.02, WHITE, 0.08, 0.46, -0.13)
    .box(0.06, 0.06, 0.02, WHITE, -0.08, 0.46, -0.13)
    .box(0.06, 0.26, 0.2, SKY, 0.13, 0.2, 0.02)
    .box(0.06, 0.26, 0.2, GOLD, -0.13, 0.2, 0.02)
    .box(0.12, 0.34, 0.06, SKY, 0, 0.04, 0.16);
  r.pop();
}

export const pirates: Visitor = {
  id: 'pirates',
  name: 'Pirate Camp',
  c: '#2d3142',
  build(k) {
    ship(k);
    mast(k);
    gun(k);
    pool(k);
    treasure(k);
    otherHoles(k);
    campFire(k);
    bones(k);
    barrels(k);
    palms(k);
    pennants(k, [MX, NEST - 0.4, Z], [BOW + 3, 5.2, Z], 0.5, 0.9, [INK, WHITE]);
    sign(k);
  },
  finds: [
    [MX - 0.4, NEST, Z + 0.7, ['goldSniper', 'goldRifle']],
    [-0.6, 0.03, Z - 0.4, ['smock', 'boots']],
    [4, DECK, Z, ['machine', 'jets']],
    [-7.4, 0.03, 8.4, ['paint', 'grenades']],
  ],
  answers: [
    { at: [GX + 0.4, 1.2, GZ], r: 1.9, sound: 'boom' },
    { at: [PX, 0.6, PZ], r: 2, sound: 'squeak' },
  ],
  draw(r, t, since) {
    drawShark(r, t, since(1));
    drawFire(r, t);
    drawFish(r, since(0));
    drawParrot(r, t);
  },
};
