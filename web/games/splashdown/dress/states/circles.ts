// Something came down in the corn at Harvest Farm. The maze has grown shut but for a pattern that is only plain from
// the air, with a disc left behind in the middle that throws things up. Whoever really did it has left their planks
// out.
import type { Kit } from '../../../../engine/kit.ts';
import { labyrinth, stalks } from '../../pieces/wilds.ts';
import { word } from '../../../../engine/pieces/parts.ts';
import type { Box } from '../../../../engine/world.ts';
import {
  BONE,
  CREAM,
  DARK,
  GOLD,
  INK,
  NAVY,
  PINK,
  PLANK,
  RED,
  STEEL,
  TEAL,
  TIMBER,
  WHITE,
  both,
  columns,
  disc,
  rod,
} from '../../visitors/models/parts.ts';
import type { State } from '../state.ts';
import { hum, moo } from '../sounds.ts';

const G = 3.5;
const X = 8;
const Z = -6;
const W = 15;
const D = 11;
const sq = (a: number, b: number) => Math.sqrt(a * a + b * b);
/** Which way the corn lies there if it is flat, as a circle's middle, or null where it stands. */
function lies(x: number, z: number): readonly [number, number] | null {
  const d = sq(x, z);
  const a = Math.abs(x);
  const b = Math.abs(z);
  if (d < 4 || (d > 5.6 && d < 7.9)) return [0, 0];
  // Spokes out to four circles, and a smaller one at each end.
  if (sq(a - 10.9, b - 6.9) < 3.1) return [x > 0 ? 10.9 : -10.9, z > 0 ? 6.9 : -6.9];
  if (sq(a - 12, b) < 2) return [x > 0 ? 12 : -12, 0];
  if (a < 1 || (a > 7 && b < 1)) return [0, 0];
  return d > 7 && a < 10.9 && Math.abs(b - a * 0.633) < 1.1 ? [0, 0] : null;
}
/** Where corn stands in the maze as it usually is (pieces/wilds.ts). */
function usual(): Set<string> {
  const nx = 7;
  const nz = 5;
  const P = 4;
  const { v, h } = labyrinth(nx, nz, 3, 0.12);
  const all = new Set<string>();
  const door = [2, 4];
  const side = [2, 1];
  for (let x = 0.5; x < 2 * W; x++) {
    for (let z = 0.5; z < 2 * D; z++) {
      const i = Math.floor((x - 2) / P);
      const j = Math.floor((z - 2) / P);
      const u = x < 2 ? -1 : (x - 2) % P;
      const q = z < 2 ? -1 : (z - 2) % P;
      const cx = x - W;
      const cz = z - D;
      const edge = (n: number, of: number) => n < 0 || n >= of;
      let on = false;
      if (x < 2) on = !(j === side[0] && q >= 0 && q < 2);
      else if (z < 2) on = !(i === door[0] && u >= 0 && u < 2);
      else if (u >= 2 && q >= 2) on = true;
      else if (u >= 2) on = i === nx - 1 ? j !== side[1] : v.has(j * nx + i);
      else if (q >= 2) on = j === nz - 1 ? i !== door[1] : h.has(j * nx + i);
      if (edge(i, nx) && edge(j, nz)) on = true;
      if (Math.hypot(cx, cz) >= 4.6 && on) all.add(`${cx},${cz}`);
    }
  }
  return all;
}
/** Corn, as the maze is made of, that would be standing where it now lies. */
const gone = (b: Box) => {
  const x = (b.x0 + b.x1) / 2 - X;
  const z = (b.z0 + b.z1) / 2 - Z;
  return !!b.veil && Math.abs(x) < W && Math.abs(z) < D && lies(Math.floor(x) + 0.5, Math.floor(z) + 0.5) !== null;
};

function build(k: Kit) {
  const had = usual();
  const more: [number, number][] = [];
  for (let x = 0.5 - W; x < W; x++) {
    for (let z = 0.5 - D; z < D; z++) {
      if (!had.has(`${x},${z}`) && !lies(x, z)) more.push([x + X, z + Z]);
    }
  }
  const from = k.boxes.length;
  stalks(k, 'corn', more, 3);
  for (let i = from; i < k.boxes.length; i++) {
    k.boxes[i].y0 += G;
    k.boxes[i].y1 += G;
  }
  columns(
    k,
    W + 1,
    0.5,
    (x, z) => (Math.abs(x) < W && Math.abs(z) < D && lies(x, z) ? ['#ecd48a', G, G + 0.03] : null),
    { deco: true },
    X,
    Z,
  );
  // It is laid down in rings, all one way round, each stalk over the last.
  let n = 0;
  for (let x = 0.25 - W; x < W; x += 0.75) {
    for (let z = 0.25 - D; z < D; z += 0.75) {
      const c = lies(x, z);
      if (!c) continue;
      const a = Math.atan2(z - c[1], x - c[0]);
      const j = n++;
      k.deco(
        1.25,
        0.05,
        0.3,
        ['#f3dfa0', '#ffeeb8', '#d9ba62', '#f7e6ae'][(j * 7) % 4],
        X + x + 0.2 * (((j * 5) % 3) - 1),
        G + 0.015 + 0.02 * (j % 3),
        Z + z,
        { ry: -a + Math.PI / 2 + 0.12 * ((j % 3) - 1) },
      );
    }
  }
  // ---- What was left behind: a disc, still warm.
  disc(k, X, G, Z, 1.75, 0.16, '#6b7486', { off: true });
  disc(k, X, G + 0.16, Z, 1.45, 0.24, STEEL, { off: true });
  disc(k, X, G + 0.4, Z, 1.05, 0.2, '#b9c4d4', { off: true });
  k.box(1.3, 0.24, 1.3, '#dfe8f2', X, G + 0.6, Z);
  disc(k, X, G + 0.6, Z, 0.72, 0.22, '#dfe8f2', {});
  k.deco(0.9, 0.05, 0.9, '#8dfcd8', X, G + 0.84, Z, { glow: true });
  k.lamps.push({ x: X, y: G + 1.6, z: Z, i: 14 });
  k.mark('bounce', X, G + 0.86, Z, { n: 13, is: 'disc' });
  // ---- And who did it. Their plan, their planks, and them.
  const px = X + 3.2;
  const pz = Z + 13.1;
  k.placed(px, G, pz, 0, () => {
    for (const s of both) rod(k, [s * 0.55, 0, 0.1], [s * 0.2, 1.95, -0.1], 0.08, TIMBER);
    rod(k, [0, 0, -0.8], [0, 1.9, -0.15], 0.08, TIMBER);
    k.deco(1.5, 1.15, 0.07, WHITE, 0, 0.75, 0.05, { rx: -0.1 });
    for (const [x, y, s] of [
      [0, 1.3, 0.32],
      [-0.52, 1.56, 0.16],
      [0.52, 1.56, 0.16],
      [-0.52, 1.04, 0.16],
      [0.52, 1.04, 0.16],
      [0.6, 1.3, 0.12],
      [-0.6, 1.3, 0.12],
    ]) {
      k.deco(s, s, 0.03, NAVY, x, y - s / 2, 0.11, { rx: -0.1 });
      k.deco(s * 0.6, s * 0.6, 0.04, WHITE, x, y - s * 0.3, 0.115, { rx: -0.1 });
    }
    word(k, 'PLAN B', 0, 0.86, 0.13, 0.03, RED);
  });
  for (const [x, z, ry] of [
    [px - 1.7, pz + 0.2, 0.3],
    [px - 1.4, pz + 0.75, 0.15],
  ]) {
    k.deco(1.7, 0.08, 0.32, PLANK, x, G + 0.02, z, { ry });
    for (const s of both) rod(k, [x + s * 0.7, G + 0.08, z], [x + s * 0.12, G + 0.1, z + 0.75], 0.05, CREAM);
  }
  k.off(0.8, 0.5, 0.55, TEAL, px + 1.4, G, pz + 0.3);
  k.deco(0.84, 0.1, 0.59, WHITE, px + 1.4, G + 0.5, pz + 0.3);
  k.deco(0.16, 0.36, 0.16, RED, px + 1.25, G + 0.6, pz + 0.3);
  k.deco(0.18, 0.1, 0.18, STEEL, px + 1.25, G + 0.96, pz + 0.3);
  k.lantern(px + 1.6, G + 0.78, pz + 0.25);
  // Two pairs of boots, and somebody in each, under a rug.
  k.deco(2, 0.42, 1.5, '#8c3b4a', px + 3.3, G, pz + 0.1);
  k.deco(2.04, 0.44, 0.24, GOLD, px + 3.3, G, pz - 0.2);
  k.deco(2.04, 0.44, 0.24, GOLD, px + 3.3, G, pz + 0.5);
  k.deco(1.4, 0.18, 1.2, '#a24a5b', px + 3.4, G + 0.4, pz + 0.1);
  for (const z of [-0.45, -0.15, 0.35, 0.65]) {
    k.deco(0.3, 0.38, 0.2, z < 0 ? DARK : '#4c9a48', px + 2.2, G + 0.02, pz + z);
    k.deco(0.12, 0.12, 0.24, z < 0 ? DARK : '#4c9a48', px + 2.1, G + 0.38, pz + z);
  }
  for (const [z, c] of [
    [-0.3, INK],
    [0.5, '#c9785a'],
  ] as const) {
    k.deco(0.4, 0.38, 0.38, '#e8b48c', px + 4.55, G + 0.05, pz + z);
    k.deco(0.26, 0.42, 0.42, c, px + 4.75, G + 0.05, pz + z);
    k.deco(0.5, 0.12, 0.6, WHITE, px + 4.6, G, pz + z);
  }
  // ---- The cow is on the barn. Nobody is saying anything about the cow.
  k.placed(-12, 16, -25.4, 3, () => cow(k));
}
/** Side on, looking out to its right, a little put out. */
function cow(k: Kit) {
  k.deco(0.95, 1.05, 1.9, WHITE, 0, 0.85, 0);
  for (const [x, y, z, w, h, d] of [
    [0.3, 1.25, 0.4, 0.4, 0.68, 0.8],
    [-0.3, 1.05, -0.45, 0.4, 0.6, 0.7],
    [0.32, 0.95, -0.7, 0.36, 0.4, 0.44],
  ])
    k.deco(w, h, d, INK, x, y, z);
  for (const a of both) {
    for (const b of both) {
      k.deco(0.26, 0.9, 0.26, WHITE, a * 0.3, 0, b * 0.72);
      k.deco(0.28, 0.2, 0.28, INK, a * 0.3, 0, b * 0.72);
    }
  }
  k.deco(0.5, 0.26, 0.5, PINK, 0, 0.68, -0.4);
  k.deco(0.6, 0.66, 0.62, WHITE, 0.1, 1.5, 1.2, { ry: 0.5 });
  k.deco(0.52, 0.36, 0.42, PINK, 0.3, 1.46, 1.58, { ry: 0.5 });
  for (const s of both) {
    k.deco(0.1, 0.14, 0.06, INK, 0.27 + s * 0.17, 1.86, 1.5 - s * 0.1, { ry: 0.5 });
    k.deco(0.34, 0.14, 0.12, INK, 0.1 + s * 0.44, 1.98, 1.18 - s * 0.24, { ry: 0.5 });
    k.deco(0.1, 0.26, 0.1, BONE, 0.1 + s * 0.2, 2.14, 1.16 - s * 0.1);
  }
  rod(k, [0, 1.75, -0.95], [0.1, 0.9, -1.2], 0.08, WHITE);
  k.deco(0.16, 0.26, 0.16, INK, 0.1, 0.72, -1.2);
  k.deco(0.24, 0.28, 0.24, GOLD, 0.24, 1.16, 1.28, { voice: 'cowbell' });
}
export const circles: State = {
  id: 'circles',
  on: d => (d.season === 'summer' ? 1.2 : d.season === 'autumn' ? 0.6 : 0),
  at: [X, G + 1, Z],
  r: 22,
  build,
  alters: b => (gone(b) ? null : b),
  finds: [
    [X + 10.9, G, Z - 6.9, ['radar', 'smock', 'hook']],
    [X - 10.9, G, Z + 6.9, ['bubbles', 'bouncer', 'pad']],
    [X - 12, G, Z, ['smoke', 'duck', 'bush']],
  ],
  answers: [{ at: [-12, 17.4, -26.4], r: 1.8, sound: moo, lasts: 1.5 }],
  hums: [{ at: [X, G + 1, Z], every: [1.4, 1.4], far: 24, loud: 0.7, sound: hum }],
  draw(r, t) {
    // Rings of light going up from the disc, which is what will happen to whoever stands on it.
    for (let i = 0; i < 4; i++) {
      const u = (t * 0.45 + i / 4) % 1;
      const q = 1.15 * (1 - u * 0.45);
      const s = 0.09 * (1 - u);
      r.push()
        .move(X, G + 1 + u * 5.5, Z)
        .ry(t + i);
      for (let j = 0; j < 8; j++)
        r.push()
          .ry((j * Math.PI) / 4)
          .box(q * 0.62, s, s, j % 2 ? '#8dfcd8' : '#d8fff2', 0, 0, q)
          .pop();
      r.pop();
    }
    for (let j = 0; j < 10; j++) {
      const a = (j * Math.PI) / 5;
      const on = Math.floor(t * 6) % 10 === j;
      r.box(
        0.16,
        0.14,
        0.16,
        on ? '#ffffff' : ['#ff6b5b', '#ffc53d', '#8dfcd8'][j % 3],
        X + Math.cos(a) * 1.5,
        G + 0.44,
        Z + Math.sin(a) * 1.5,
      );
    }
  },
};
