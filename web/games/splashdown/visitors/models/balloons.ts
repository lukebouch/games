// The balloon meet: a teapot about to go up from its tower, another lying on its side to walk through, and one that is
// up already with a sheep in it.
import type { Kit } from '../../../../engine/kit.ts';
import { word } from '../../../../engine/pieces/parts.ts';
import type { Rig } from '../../../../kit/three/rig.ts';
import {
  CREAM,
  DARK,
  GAY,
  GOLD,
  INK,
  IRON,
  NAVY,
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
  glow,
  off,
  pennants,
  picnic,
  rod,
  wheel,
  type Visitor,
} from './parts.ts';

const WICKER = '#b98548';
const WICKER2 = '#a06f38';
/** A basket, its floor `y` high, open on one side if `way` is given. */
function basket(k: Kit, x: number, y: number, z: number, way?: 'n' | 's' | 'e' | 'w') {
  k.box(2, 0.16, 2, WICKER2, x, y - 0.16, z);
  k.railing([x - 1, z - 1, x + 1, z + 1], y, way ? [[way, 0, 1]] : [], 0.95, WICKER, 0.14);
  for (const s of both) {
    for (const h of [0.2, 0.5, 0.8]) {
      if (way !== (s > 0 ? 's' : 'n')) k.deco(2.04, 0.07, 0.18, WICKER2, x, y + h, z + s * 0.93);
      if (way !== (s > 0 ? 'e' : 'w')) k.deco(0.18, 0.07, 2.04, WICKER2, x + s * 0.93, y + h, z);
    }
    for (const e of both) k.off(0.12, 2.3, 0.12, TIMBER, x + s * 0.92, y, z + e * 0.92);
  }
}
/** The teapot and the tower it goes up from: their middle, the tower's floor, and the pot's middle and size. */
const PX = -4.6;
const PZ = -3.6;
const DECK = 2.6;
const POT = 10.4;
const FAT = 3.7;
/** The pot's colours: a checked band round its middle, and a darker foot. */
function potAt(x: number, y: number, z: number) {
  if (Math.abs(y) < 0.7) return (Math.floor((Math.atan2(z, x) / Math.PI + 1) * 6) + 12) % 2 ? RED : CREAM;
  return y < -2.6 ? TEAL : '#4fb3ae';
}
/** The pot, with its lid, spout and handle, and a collar under it with the burner in. */
function teapot(k: Kit) {
  ball(k, PX, POT, PZ, FAT, 0.62, potAt);
  columns(
    k,
    2.6,
    0.62,
    (x, z) => {
      const d = Math.hypot(x, z);
      return d > 2.2 ? null : [TEAL, POT + 3, POT + (d < 1.4 ? 3.9 : 3.5)];
    },
    off,
    PX,
    PZ,
  );
  ball(k, PX, POT + 4.4, PZ, 0.62, 0.31, () => GOLD);
  for (const [u, v, l, w, a] of [
    [4, -0.6, 2, 1.3, 0.5],
    [5.2, 0.6, 2, 1, 1],
    [5.8, 1.9, 1.4, 1.1, 1.3],
  ] as const)
    k.deco(l, w, w, TEAL, PX + u, POT + v - w / 2, PZ, { rz: a });
  k.deco(0.7, 0.3, 1.2, GOLD, PX + 6.05, POT + 2.5, PZ, { rz: -0.25 });
  k.off(1.6, 1.6, 1, TEAL, PX + 4.6, POT - 0.9, PZ, { hide: true });
  for (let i = 0; i < 7; i++) {
    const a = -1.25 + i * 0.42;
    k.deco(0.62, 1.05, 0.7, GOLD, PX - 3.5 - Math.cos(a) * 1.6, POT + 0.2 + Math.sin(a) * 1.9 - 0.5, PZ, { rz: -a });
  }
  columns(
    k,
    1.6,
    0.4,
    (x, z) => {
      const d = Math.hypot(x, z);
      return d > 1.4 || d < 0.9 ? null : [TEAL, POT - 4.6, POT - 3.3];
    },
    { deco: true },
    PX,
    PZ,
  );
}
/** The basket under the pot, and all its ropes. */
function potBasket(k: Kit) {
  basket(k, PX, DECK + 0.16, PZ, 's');
  for (const i of both) {
    for (const j of both) {
      rod(k, [PX + i * 0.92, DECK + 2.4, PZ + j * 0.92], [PX + i * 0.9, POT - 4.4, PZ + j * 0.9], 0.05, INK);
      rod(k, [PX + i * 3.2, POT - 1.6, PZ + j * 1.6], [PX + i * 5, 0.1, PZ + j * 5.4], 0.05, CREAM);
      k.deco(0.24, 0.4, 0.24, RED, PX + i * 5, 0, PZ + j * 5.4);
    }
  }
  k.deco(1.9, 0.1, 0.16, IRON, PX, DECK + 2.36, PZ);
  k.deco(0.16, 0.1, 1.9, IRON, PX, DECK + 2.36, PZ);
  k.deco(0.7, 0.5, 0.7, STEEL, PX, DECK + 2.4, PZ);
  for (const s of both) k.deco(0.34, 0.9, 0.34, RED, PX + s * 0.66, DECK + 0.16, PZ - 0.66);
}
function tower(k: Kit) {
  k.slab([PX - 2.6, PZ - 2.2, PX + 2.6, PZ + 2.8], DECK, PLANK);
  for (let i = 0; i < 9; i++) k.deco(0.05, 0.02, 5, DARK, PX - 2.4 + i * 0.6, DECK, PZ + 0.3);
  k.deco(5.4, 0.2, 5.2, TIMBER, PX, DECK - 0.36, PZ + 0.3);
  for (const i of both) {
    for (const z of [PZ - 2, PZ + 2.6]) {
      k.off(0.28, DECK - 0.2, 0.28, TIMBER, PX + i * 2.4, 0, z);
      rod(k, [PX + i * 2.4, 0.4, z], [PX + i * 0.9, DECK - 0.3, z], 0.12, STRAW);
    }
  }
  k.railing([PX - 2.6, PZ - 2.2, PX + 2.6, PZ + 2.8], DECK, [['e', 1.75, 1.5]], 0.8, WHITE, 0.1);
  k.stairs(PX + 5.05, 0, PZ + 2.05, 1.4, 5, 'w', PLANK, 0.52, 0.55);
}
/** The one on its side: in at its mouth, along inside it a ring at a time, and out through a gap in the seam. */
const BX = 3.6;
const BZ = 6.4;
const LONG = 11;
const WIDE = 2.7;
const RINGS = 10;
const RING = LONG / RINGS;
/** How far out it is a share of the way along from its mouth. */
const widthAt = (u: number) => WIDE * Math.sqrt(Math.max(0.2, 1 - ((u - 0.55) / 0.62) ** 2));
function lying(k: Kit) {
  for (let i = 0; i < RINGS; i++) {
    const r = widthAt((i + 0.5) / RINGS);
    const x = BX - LONG / 2 + (i + 0.5) * RING;
    const c = GAY[i % 6];
    const gap = i === 7;
    // Each ring sags to the ground on both sides, as cloth does.
    for (const s of both) {
      if (!(gap && s > 0)) k.off(RING, r * 0.86, 0.22, c, x, 0, BZ + s * (r - 0.1));
      k.off(RING, r * 0.2 + 0.06, 0.6, c, x, r * 0.86, BZ + s * (r - 0.36));
      k.off(RING, r * 0.14 + 0.06, 0.8, c, x, r * 1.06, BZ + s * (r - 0.9));
      k.deco(RING, r * 0.3, 0.16, c, x, 0, BZ + s * (r + 0.08), { rx: s * -0.3 });
    }
    k.off(RING, 0.24, Math.max(0.4, 2 * (r - 0.9)), c, x, r * 1.18, BZ);
    k.deco(RING + 0.02, 0.03, r * 1.86, i % 2 ? '#e9dcc0' : '#dfd0b0', x, 0, BZ);
    if (gap) {
      for (const e of both) k.deco(0.18, r * 0.8, 0.2, WHITE, x + (e * RING) / 2, 0, BZ + r - 0.02, { rz: e * -0.12 });
    }
  }
  k.off(0.22, widthAt(1) * 1.1, widthAt(1) * 2 - 0.3, GAY[3], BX + LONG / 2, 0, BZ);
}
/** Its fan, and its own basket, tipped over. */
function fan(k: Kit) {
  const x = BX - LONG / 2 - 1.5;
  k.off(0.4, 1.7, 1.7, IRON, x - 0.9, 0.2, BZ - 1.9, { ry: 0 });
  k.deco(0.5, 1.9, 0.14, RED, x - 0.9, 0.1, BZ - 2.75);
  k.deco(0.5, 1.9, 0.14, RED, x - 0.9, 0.1, BZ - 1.05);
  k.deco(0.5, 0.14, 1.9, RED, x - 0.9, 1.9, BZ - 1.9);
  k.off(1.3, 1.5, 0.16, WICKER, x - 0.2, 0, BZ + 1.5);
  k.off(1.3, 0.16, 1.5, WICKER, x - 0.2, 1.4, BZ + 2.2);
  k.off(0.16, 1.5, 1.5, WICKER2, x - 0.8, 0, BZ + 2.2);
  for (const s of both)
    rod(
      k,
      [x + 0.45, 1.4 * (s > 0 ? 1 : 0.1), BZ + 1.6],
      [BX - LONG / 2 + 0.1, widthAt(0) * (s > 0 ? 1.1 : 0.05), BZ + 0.9],
      0.05,
      INK,
    );
}
/** The small one from its mouth up: how far out each layer is, and how high. */
const LAYERS = [
  [0.9, 0.6],
  [1.5, 0.6],
  [1.95, 0.7],
  [2.15, 0.9],
  [2.1, 0.8],
  [1.75, 0.6],
  [1.2, 0.5],
  [0.5, 0.3],
];
const PURPLE = '#7a5bc0';
/** The small one that is up: a proper striped balloon, with a sheep. */
function aloft(r: Rig, t: number, puffed: boolean) {
  let y = 2.5;
  LAYERS.forEach(([q, h], i) => {
    const c = i % 2 ? GOLD : PURPLE;
    const d = i % 2 ? PURPLE : GOLD;
    r.box(q * 1.5, h, q * 1.5, c, 0, y + h / 2)
      .box(q * 2, h, q * 0.84, d, 0, y + h / 2)
      .box(q * 0.84, h, q * 2, d, 0, y + h / 2);
    y += h;
  });
  for (const i of both) {
    for (const j of both) r.limb(i * 0.45, 0.9, j * 0.45, i * 0.7, 2.6, j * 0.7, 0.05, INK);
  }
  r.box(1.1, 0.8, 1.1, WICKER, 0, 0.45).box(1.2, 0.1, 1.2, WICKER2, 0, 0.86);
  if (puffed || Math.sin(t * 0.9) > 0.86) r.box(0.3, 0.8, 0.3, '#ffb03a', 0, 2.2).box(0.16, 1, 0.16, '#fff0a0', 0, 2.3);
  sheep(r, t);
}
/** She is looking down at you. */
function sheep(r: Rig, t: number) {
  r.push()
    .move(0, 1.12, 0.1)
    .ry(Math.sin(t * 0.4) * 0.9);
  r.box(0.62, 0.5, 0.6, WHITE)
    .box(0.34, 0.4, 0.3, INK, 0, 0.12, -0.4)
    .box(0.36, 0.14, 0.2, WHITE, 0, 0.36, -0.36)
    .box(0.07, 0.08, 0.03, WHITE, 0.09, 0.18, -0.56)
    .box(0.07, 0.08, 0.03, WHITE, -0.09, 0.18, -0.56)
    .box(0.16, 0.08, 0.1, INK, 0.25, 0.2, -0.36)
    .box(0.16, 0.08, 0.1, INK, -0.25, 0.2, -0.36);
  r.pop();
}
/** Where the one in the air is tied, with a crate to stand on and wave from. */
function tie(k: Kit) {
  k.off(1.4, 0.8, 1.4, STRAW, 7.4, 0, -6.6);
  for (const s of both) k.deco(0.1, 0.82, 1.44, DARK, 7.4 + s * 0.4, 0, -6.6);
  k.deco(0.3, 0.4, 0.3, IRON, 7.4, 0.8, -6.6);
}
/** The lorry it all came in. */
function lorry(k: Kit) {
  k.placed(8.6, 0, -1.4, 1, () => {
    k.box(3.6, 0.2, 2.2, IRON, -0.7, 0.7, 0);
    for (const s of both) k.off(3.6, 0.6, 0.12, SKY, -0.7, 0.9, s * 1.05);
    k.off(0.12, 0.6, 2.2, SKY, 1.05, 0.9, 0);
    k.off(1.5, 1.7, 2.2, SKY, 1.95, 0.5, 0);
    k.deco(1.1, 0.7, 2.24, '#bfe4f2', 2.1, 1.3, 0);
    k.deco(1.6, 0.14, 2.3, WHITE, 1.95, 2.2, 0);
    k.deco(0.1, 0.24, 1.8, CREAM, 2.72, 0.6, 0);
    for (const s of both) {
      k.deco(0.12, 0.24, 0.34, '#ffe08a', 2.74, 0.95, s * 0.75, glow);
      wheel(k, 1.9, 0, s * 1.05, 0.42, INK, STEEL, 'z', 0.24);
      wheel(k, -1.5, 0, s * 1.05, 0.42, INK, STEEL, 'z', 0.24);
    }
    k.box(0.9, 0.9, 1.5, GOLD, -0.4, 0.9, 0);
    k.deco(0.94, 0.2, 1.54, PINK, -0.4, 1.3, 0);
    k.box(0.5, 0.45, 1.5, PLANK, -2.75, 0, 0);
  });
}
/** Tea, for whoever is waiting. */
function tea(k: Kit) {
  picnic(k, -8.8, 7.6, 1, PLANK, SKY);
  k.deco(0.3, 0.3, 0.3, TEAL, -8.8, 0.87, 7.6);
  k.deco(0.24, 0.12, 0.12, TEAL, -8.6, 0.98, 7.6);
}
/** The sign, and pennants off each end of it. */
function sign(k: Kit) {
  k.off(4.2, 1.1, 0.14, NAVY, -5.6, 1.4, 10.2);
  for (const s of both) k.off(0.16, 2.8, 0.16, WHITE, -5.6 + s * 1.95, 0, 10.18);
  word(k, 'UP UP AND TEA', -5.6, 1.92, 10.3, 0.076, CREAM);
  pennants(k, [-3.7, 2.7, 10.18], [BX - 2.4, 3.3, BZ + 0.6], 0.4);
  pennants(k, [-7.5, 2.7, 10.18], [-10.6, 2.6, 6.2], 0.3);
  k.off(0.14, 2.7, 0.14, WHITE, -10.6, 0, 6.2);
}
/** A cross to come down on, that somebody has come down beside. */
function landing(k: Kit) {
  for (const a of [0.785, -0.785]) k.deco(3.6, 0.03, 0.6, WHITE, 7.6, 0, -9 + 0.6, { ry: a });
  k.deco(0.5, 0.05, 0.3, DARK, 4.9, 0, -9.4, { ry: 0.4 });
}
/** The burner under the teapot, `s` seconds after that was splatted. */
function drawBurner(r: Rig, t: number, s: number) {
  const on = s < 1.6 || Math.sin(t * 0.6) > 0.8;
  const h = on ? 1.1 + Math.sin(t * 31) * 0.2 : 0.25;
  r.box(0.5, h, 0.5, '#ff8a3c', PX, DECK + 2.9 + h / 2, PZ).box(
    0.26,
    h * 1.25,
    0.26,
    '#fff0a0',
    PX,
    DECK + 2.9 + h * 0.62,
    PZ,
  );
}
/** Up on its rope, over the crate. */
function drawAloft(r: Rig, t: number, s: number) {
  const x = 7.4 + Math.sin(t * 0.31) * 0.7;
  const y = 8.2 + Math.sin(t * 0.47) * 0.45;
  const z = -6.6 + Math.cos(t * 0.27) * 0.6;
  r.limb(7.4, 1.1, -6.6, x, y, z, 0.06, CREAM);
  r.push()
    .move(x, y, z)
    .rz(Math.sin(t * 0.31) * 0.05);
  aloft(r, t, s < 1.6);
  r.pop();
}
/** The blades of the fan. */
function drawFan(r: Rig, t: number) {
  r.push()
    .move(BX - LONG / 2 - 2.15, 1.05, BZ - 1.9)
    .rx(t * 9);
  for (let i = 0; i < 3; i++)
    r.push()
      .rx(i * 2.094)
      .box(0.06, 0.7, 0.3, WHITE, 0, 0.4)
      .pop();
  r.pop();
}

export const balloons: Visitor = {
  id: 'balloons',
  name: 'Balloon Meet',
  c: '#4fb3ae',
  on: 'grass',
  build(k) {
    teapot(k);
    potBasket(k);
    tower(k);
    lying(k);
    fan(k);
    tie(k);
    lorry(k);
    tea(k);
    sign(k);
    landing(k);
  },
  finds: [
    [PX, DECK + 0.16, PZ - 0.2, ['goldRifle', 'goldMachine', 'goldSniper']],
    [BX + 1.2, 0.03, BZ, ['climbers', 'jets']],
    [8.6, 0.9, -3.1, ['smock', 'grenades']],
    [PX, 0, PZ + 0.4, ['paint', 'machine']],
  ],
  answers: [
    { at: [PX, POT, PZ], r: 4.6, sound: 'whoosh' },
    { at: [BX, 1.6, BZ], r: 4.4, sound: 'squeak' },
  ],
  draw(r, t, since) {
    drawBurner(r, t, since(0));
    drawAloft(r, t, since(0));
    drawFan(r, t);
  },
};
