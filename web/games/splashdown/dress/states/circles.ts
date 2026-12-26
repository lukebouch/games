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

/** The middle of the maze, and how far it goes from there east and west, and north and south. */
const GROUND = 3.5;
const X = 8;
const Z = -6;
const WIDE = 15;
const DEEP = 11;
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

/**
 * The maze as it usually is (pieces/wilds.ts): how many cells it has each way, how wide each is, and its two ways in.
 */
const ACROSS = 7;
const DOWN = 5;
const CELL = 4;
const DOOR = [2, 4];
const SIDE = [2, 1];

/** Whether corn stands `u` and `q` metres into cell `i`, `j`, which are -1 in the hedge along the west and north. */
function stands({ v, h }: ReturnType<typeof labyrinth>, i: number, j: number, u: number, q: number): boolean {
  const beyond = (n: number, of: number) => n < 0 || n >= of;
  if (beyond(i, ACROSS) && beyond(j, DOWN)) return true;
  if (i < 0) return !(j === SIDE[0] && q >= 0 && q < 2);
  if (j < 0) return !(i === DOOR[0] && u >= 0 && u < 2);
  if (u >= 2 && q >= 2) return true;
  if (u >= 2) return i === ACROSS - 1 ? j !== SIDE[1] : v.has(j * ACROSS + i);
  if (q >= 2) return j === DOWN - 1 ? i !== DOOR[1] : h.has(j * ACROSS + i);
  return false;
}

/** Where corn stands in the maze as it usually is. */
function usual(): Set<string> {
  const maze = labyrinth(ACROSS, DOWN, 3, 0.12);
  const all = new Set<string>();
  for (let x = 0.5; x < 2 * WIDE; x++) {
    for (let z = 0.5; z < 2 * DEEP; z++) {
      const i = Math.floor((x - 2) / CELL);
      const j = Math.floor((z - 2) / CELL);
      const u = x < 2 ? -1 : (x - 2) % CELL;
      const q = z < 2 ? -1 : (z - 2) % CELL;
      const cx = x - WIDE;
      const cz = z - DEEP;
      if (Math.hypot(cx, cz) >= 4.6 && stands(maze, i, j, u, q)) all.add(`${cx},${cz}`);
    }
  }
  return all;
}

/** Corn, as the maze is made of, that would be standing where it now lies. */
const gone = (b: Box) => {
  const x = (b.x0 + b.x1) / 2 - X;
  const z = (b.z0 + b.z1) / 2 - Z;
  return (
    !!b.veil && Math.abs(x) < WIDE && Math.abs(z) < DEEP && lies(Math.floor(x) + 0.5, Math.floor(z) + 0.5) !== null
  );
};

/** Where they have camped. */
const CAMP_X = X + 3.2;
const CAMP_Z = Z + 13.1;

/** Corn where there is usually a way through, and the flat ground in the circles. */
function corn(k: Kit) {
  const had = usual();
  const more: [number, number][] = [];
  for (let x = 0.5 - WIDE; x < WIDE; x++) {
    for (let z = 0.5 - DEEP; z < DEEP; z++) {
      if (!had.has(`${x},${z}`) && !lies(x, z)) more.push([x + X, z + Z]);
    }
  }
  const from = k.boxes.length;
  stalks(k, 'corn', more, 3);
  for (let i = from; i < k.boxes.length; i++) {
    k.boxes[i].y0 += GROUND;
    k.boxes[i].y1 += GROUND;
  }
  columns(
    k,
    WIDE + 1,
    0.5,
    (x, z) => (Math.abs(x) < WIDE && Math.abs(z) < DEEP && lies(x, z) ? ['#ecd48a', GROUND, GROUND + 0.03] : null),
    { deco: true },
    X,
    Z,
  );
}

/** It is laid down in rings, all one way round, each stalk over the last. */
function laidDown(k: Kit) {
  let n = 0;
  for (let x = 0.25 - WIDE; x < WIDE; x += 0.75) {
    for (let z = 0.25 - DEEP; z < DEEP; z += 0.75) {
      const middle = lies(x, z);
      if (!middle) continue;
      const angle = Math.atan2(z - middle[1], x - middle[0]);
      const j = n++;
      k.deco(
        1.25,
        0.05,
        0.3,
        ['#f3dfa0', '#ffeeb8', '#d9ba62', '#f7e6ae'][(j * 7) % 4],
        X + x + 0.2 * (((j * 5) % 3) - 1),
        GROUND + 0.015 + 0.02 * (j % 3),
        Z + z,
        { ry: -angle + Math.PI / 2 + 0.12 * ((j % 3) - 1) },
      );
    }
  }
}

/** What was left behind: a disc, still warm. */
function saucer(k: Kit) {
  disc(k, X, GROUND, Z, 1.75, 0.16, '#6b7486', { off: true });
  disc(k, X, GROUND + 0.16, Z, 1.45, 0.24, STEEL, { off: true });
  disc(k, X, GROUND + 0.4, Z, 1.05, 0.2, '#b9c4d4', { off: true });
  k.box(1.3, 0.24, 1.3, '#dfe8f2', X, GROUND + 0.6, Z);
  disc(k, X, GROUND + 0.6, Z, 0.72, 0.22, '#dfe8f2', {});
  k.deco(0.9, 0.05, 0.9, '#8dfcd8', X, GROUND + 0.84, Z, { glow: true });
  k.lamps.push({ x: X, y: GROUND + 1.6, z: Z, i: 14 });
  k.mark('bounce', X, GROUND + 0.86, Z, { n: 13, is: 'disc' });
}

/** The plan of whoever did it. */
function plan(k: Kit) {
  k.placed(CAMP_X, GROUND, CAMP_Z, 0, () => {
    for (const side of both) rod(k, [side * 0.55, 0, 0.1], [side * 0.2, 1.95, -0.1], 0.08, TIMBER);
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
}

/** Their planks, and what they had to eat. */
function planks(k: Kit) {
  for (const [x, z, ry] of [
    [CAMP_X - 1.7, CAMP_Z + 0.2, 0.3],
    [CAMP_X - 1.4, CAMP_Z + 0.75, 0.15],
  ]) {
    k.deco(1.7, 0.08, 0.32, PLANK, x, GROUND + 0.02, z, { ry });
    for (const side of both)
      rod(k, [x + side * 0.7, GROUND + 0.08, z], [x + side * 0.12, GROUND + 0.1, z + 0.75], 0.05, CREAM);
  }
  k.off(0.8, 0.5, 0.55, TEAL, CAMP_X + 1.4, GROUND, CAMP_Z + 0.3);
  k.deco(0.84, 0.1, 0.59, WHITE, CAMP_X + 1.4, GROUND + 0.5, CAMP_Z + 0.3);
  k.deco(0.16, 0.36, 0.16, RED, CAMP_X + 1.25, GROUND + 0.6, CAMP_Z + 0.3);
  k.deco(0.18, 0.1, 0.18, STEEL, CAMP_X + 1.25, GROUND + 0.96, CAMP_Z + 0.3);
  k.lantern(CAMP_X + 1.6, GROUND + 0.78, CAMP_Z + 0.25);
}

/** Two pairs of boots, and somebody in each, under a rug. */
function sleepers(k: Kit) {
  k.deco(2, 0.42, 1.5, '#8c3b4a', CAMP_X + 3.3, GROUND, CAMP_Z + 0.1);
  k.deco(2.04, 0.44, 0.24, GOLD, CAMP_X + 3.3, GROUND, CAMP_Z - 0.2);
  k.deco(2.04, 0.44, 0.24, GOLD, CAMP_X + 3.3, GROUND, CAMP_Z + 0.5);
  k.deco(1.4, 0.18, 1.2, '#a24a5b', CAMP_X + 3.4, GROUND + 0.4, CAMP_Z + 0.1);
  for (const z of [-0.45, -0.15, 0.35, 0.65]) {
    k.deco(0.3, 0.38, 0.2, z < 0 ? DARK : '#4c9a48', CAMP_X + 2.2, GROUND + 0.02, CAMP_Z + z);
    k.deco(0.12, 0.12, 0.24, z < 0 ? DARK : '#4c9a48', CAMP_X + 2.1, GROUND + 0.38, CAMP_Z + z);
  }
  for (const [z, c] of [
    [-0.3, INK],
    [0.5, '#c9785a'],
  ] as const) {
    k.deco(0.4, 0.38, 0.38, '#e8b48c', CAMP_X + 4.55, GROUND + 0.05, CAMP_Z + z);
    k.deco(0.26, 0.42, 0.42, c, CAMP_X + 4.75, GROUND + 0.05, CAMP_Z + z);
    k.deco(0.5, 0.12, 0.6, WHITE, CAMP_X + 4.6, GROUND, CAMP_Z + z);
  }
}

function build(k: Kit) {
  corn(k);
  laidDown(k);
  saucer(k);
  plan(k);
  planks(k);
  sleepers(k);
  // The cow is on the barn. Nobody is saying anything about the cow.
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
  for (const side of both) {
    k.deco(0.1, 0.14, 0.06, INK, 0.27 + side * 0.17, 1.86, 1.5 - side * 0.1, { ry: 0.5 });
    k.deco(0.34, 0.14, 0.12, INK, 0.1 + side * 0.44, 1.98, 1.18 - side * 0.24, { ry: 0.5 });
    k.deco(0.1, 0.26, 0.1, BONE, 0.1 + side * 0.2, 2.14, 1.16 - side * 0.1);
  }
  rod(k, [0, 1.75, -0.95], [0.1, 0.9, -1.2], 0.08, WHITE);
  k.deco(0.16, 0.26, 0.16, INK, 0.1, 0.72, -1.2);
  k.deco(0.24, 0.28, 0.24, GOLD, 0.24, 1.16, 1.28, { voice: 'cowbell' });
}

export const circles: State = {
  id: 'circles',
  on: d => (d.season === 'summer' ? 1.2 : d.season === 'autumn' ? 0.6 : 0),
  at: [X, GROUND + 1, Z],
  r: 22,
  build,
  alters: b => (gone(b) ? null : b),
  finds: [
    [X + 10.9, GROUND, Z - 6.9, ['radar', 'smock', 'hook']],
    [X - 10.9, GROUND, Z + 6.9, ['bubbles', 'bouncer', 'pad']],
    [X - 12, GROUND, Z, ['smoke', 'duck', 'bush']],
  ],
  answers: [{ at: [-12, 17.4, -26.4], r: 1.8, sound: moo, lasts: 1.5 }],
  hums: [{ at: [X, GROUND + 1, Z], every: [1.4, 1.4], far: 24, loud: 0.7, sound: hum }],
  draw(r, t) {
    // Rings of light going up from the disc, which is what will happen to whoever stands on it.
    for (let i = 0; i < 4; i++) {
      const u = (t * 0.45 + i / 4) % 1;
      const q = 1.15 * (1 - u * 0.45);
      const s = 0.09 * (1 - u);
      r.push()
        .move(X, GROUND + 1 + u * 5.5, Z)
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
        GROUND + 0.44,
        Z + Math.sin(a) * 1.5,
      );
    }
  },
};
