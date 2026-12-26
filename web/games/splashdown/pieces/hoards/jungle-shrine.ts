// The shrine in the jungle.
import { hash, type Kit } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import { FLOOR, plan, TAU } from './shrine.ts';

const STONES = ['#7d8873', '#8b957f', '#6f7a67', '#99a28b'];
const MOSS = ['#5f8f3c', '#74a548', '#4f7d34'];
const ROOT = '#6a4d36';
const jungleHash = (i: number) => hash(i, 3, 229);
/** One of the monkeys, on the side its face is turned to. */
type Monkey = { x: number; z: number; seat: number; side: number; forward: (n: number) => number };

function monkeyKey(k: Kit, forward: (n: number) => number, seat: number, z: number) {
  const keyX = forward(0.44);
  const keyY = seat + 0.42;
  k.deco(0.05, 0.06, 0.34, '#ffc21a', keyX, keyY + 0.02, z + 0.04);
  k.deco(0.05, 0.2, 0.06, '#ffc21a', keyX, keyY - 0.05, z - 0.2);
  k.deco(0.05, 0.2, 0.06, '#ffc21a', keyX, keyY - 0.05, z - 0.06);
  k.deco(0.05, 0.05, 0.18, '#ffe88a', keyX, keyY + 0.13, z - 0.13);
  k.deco(0.05, 0.05, 0.18, '#d9930f', keyX, keyY - 0.06, z - 0.13);
  k.deco(0.05, 0.12, 0.05, '#ffc21a', keyX, keyY - 0.05, z + 0.17);
}

function monkeyHands(k: Kit, { z, seat, side, forward }: Monkey, i: number, FUR: string) {
  const hands = [
    [0.3, 0.76, 0.11],
    [0.06, 0.68, 0.34],
    [0.36, 0.6, 0.07],
    [0.42, 0.24, 0.16],
  ][i];
  for (const e of both) {
    k.deco(0.18, 0.18, 0.18, FUR, forward(hands[0]), seat + hands[1], z + e * hands[2]);
    k.deco(0.14, 0.44, 0.14, FUR, forward(hands[0] * 0.55), seat + 0.26 + 0.16 * hands[1], z + e * 0.29, {
      rz: side * (i === 3 ? 0.9 : -0.35),
    });
  }
  if (i === 3) {
    monkeyKey(k, forward, seat, z);
  }
}

function mossyColumns(k: Kit) {
  plan(k, [STONES[1], STONES[3]], STONES[2], (x, z, i) => {
    k.off(1, 0.4, 1, STONES[2], x, FLOOR, z);
    for (let j = 0; j < 4; j++)
      k.off(0.76 + 0.06 * (j % 2), 0.56, 0.76 + 0.06 * (j % 2), STONES[(i + j) % 2], x, FLOOR + 0.4 + j * 0.54, z);
    k.off(1, 0.24, 1, STONES[3], x, 2.76, z);
    // Moss hangs off its top and has gathered round its foot.
    for (let j = 0; j < 8; j++) {
      const angle = (Math.floor(j / 2) * TAU) / 4;
      const along = (j % 2 ? 0.22 : -0.2) + 0.1 * jungleHash(i * 8 + j);
      const long = 0.25 + 0.75 * jungleHash(i * 8 + j + 40);
      const out = 0.5 * Math.sin(angle) + along * Math.cos(angle);
      const across = 0.5 * Math.cos(angle) - along * Math.sin(angle);
      k.deco(0.34, long, 0.07, MOSS[j % 3], x + out, 2.98 - long, z + across, { ry: angle });
      if (j % 2)
        k.deco(
          0.5,
          0.16 + 0.12 * jungleHash(j + i),
          0.24,
          MOSS[(j + 1) % 3],
          x + out * 1.15,
          FLOOR + 0.34,
          z + across * 1.15,
          {
            ry: angle,
          },
        );
    }
  });
}

/** Three courses of roof, a comb of stone along the top, and grass where the leaves have rotted. */
function mossyRoof(k: Kit) {
  k.off(8.2, 0.34, 8.2, STONES[0], 0, 3, 0);
  k.off(6.4, 0.32, 6.4, STONES[1], 0, 3.34, 0);
  k.off(4.2, 0.28, 4.2, STONES[3], 0, 3.66, 0);
  k.deco(8.3, 0.08, 8.3, STONES[2], 0, 3.02, 0);
  k.deco(6.5, 0.07, 6.5, STONES[2], 0, 3.36, 0);
  for (let i = 0; i < 9; i++) {
    const angle = i * 0.7 + 0.2;
    const far = 2.4 + 1.3 * jungleHash(i + 20);
    k.deco(
      0.9 + jungleHash(i),
      0.07,
      0.8,
      MOSS[i % 3],
      far * Math.cos(angle),
      far > 3.1 ? 3.34 : 3.66,
      far * Math.sin(angle) * 0.95,
      {
        ry: angle,
      },
    );
  }
  // Grass and creepers over every edge, clear of the face.
  for (let i = 0; i < 40; i++) {
    const side = i % 4;
    const along = -4 + 0.82 * Math.floor(i / 4) + 0.5 * jungleHash(i + 60);
    const long = 0.22 + 0.6 * jungleHash(i + 70);
    const x = side < 2 ? along : side === 2 ? -4.12 : 4.12;
    const z = side === 0 ? 4.12 : side === 1 ? -4.12 : along;
    if (side === 0 && Math.abs(along) < 1.8) continue;
    k.deco(side < 2 ? 0.75 : 0.1, long, side < 2 ? 0.1 : 0.75, MOSS[i % 3], x, 3.4 - long, z, { breeze: [0.3, 0] });
    if (i % 2) {
      for (let j = 0; j < 3; j++)
        k.deco(0.06, 0.34, 0.12, MOSS[j], x + 0.14 * (j - 1), 3.34, z * 0.98, { rz: 0.4 * (1 - j), breeze: [0, 0.6] });
    }
  }
}

/** The face over the way in. It is asleep, but for one eye. */
function sleepingFace(k: Kit) {
  k.off(2.3, 1, 0.5, STONES[1], 0, 2.98, 4);
  k.deco(2.5, 0.2, 0.6, STONES[3], 0, 3.8, 4);
  k.deco(0.5, 0.42, 0.3, STONES[3], 0, 3.18, 4.2);
  k.deco(1.3, 0.14, 0.1, '#3e463a', 0, 3.02, 4.24);
  for (let i = 0; i < 5; i++) k.deco(0.14, 0.1, 0.06, '#e9e2c8', -0.48 + i * 0.24, 3.06, 4.29);
  k.deco(0.56, 0.3, 0.08, '#3e463a', -0.66, 3.4, 4.23);
  k.deco(0.56, 0.12, 0.12, STONES[3], -0.66, 3.44, 4.25);
  k.deco(0.56, 0.3, 0.08, '#3e463a', 0.66, 3.4, 4.23);
  k.deco(0.26, 0.24, 0.1, '#ffd23f', 0.62, 3.43, 4.24, { glow: true });
  k.deco(0.09, 0.2, 0.12, '#3e463a', 0.6, 3.45, 4.25);
  for (const side of both) k.deco(0.4, 0.55, 0.3, STONES[0], side * 1.3, 3.25, 4);
}

/** The back wall, its middle carved with a sun, and a tree that has taken hold of it all. */
function sunWall(k: Kit) {
  k.off(6, 2.7, 0.5, STONES[0], 0, FLOOR, -3.55);
  for (let i = 0; i < 14; i++)
    k.deco(
      0.95,
      0.5,
      0.04,
      STONES[i % 4],
      -2.5 + (i % 6) * 1 + 0.2 * (i % 2),
      FLOOR + 0.1 + Math.floor(i / 6) * 0.85,
      -3.29,
    );
  k.deco(1.1, 1.1, 0.08, '#d9a441', 0, 1.35, -3.27);
  k.deco(1.1, 1.1, 0.07, '#d9a441', 0, 1.35, -3.27, { rz: 0.78 });
  k.deco(0.66, 0.66, 0.1, '#ffd23f', 0, 1.57, -3.26);
  for (const side of both) k.deco(0.1, 0.1, 0.04, '#6b4a1c', side * 0.15, 1.95, -3.2);
  k.deco(0.34, 0.07, 0.04, '#6b4a1c', 0, 1.75, -3.2);
  k.off(1.1, 0.7, 1, ROOT, 2.2, 3.62, -2.4);
  for (const [x, y, z, w, h, d, rz, rx] of [
    [3.7, 0, -2.4, 0.3, 3.5, 0.34, 0.06, 0],
    [3.9, 0, -1.2, 0.22, 3.4, 0.24, -0.05, 0.12],
    [2.6, 0, -4.05, 0.32, 3.8, 0.28, 0.1, 0],
    [1.2, 0.2, -3.98, 0.22, 3.4, 0.2, -0.16, 0],
    [4.05, 0, -3.4, 0.36, 3.3, 0.36, 0.1, 0.1],
  ])
    k.deco(w, h, d, x > 3 ? ROOT : '#7a5a40', x, y, z, { rz, rx });
  for (const [x, z, long, a] of [
    [2.9, -2.2, 1.9, 0.2],
    [2.1, -3.2, 1.8, 1.4],
    [1.1, -1.7, 1.8, -0.5],
  ])
    k.deco(long, 0.24, 0.26, ROOT, x, 3.52, z, { ry: a });
  for (const [x, y, z, w, h, c] of [
    [2.2, 3.9, -2.4, 3.2, 0.1, 1],
    [2.6, 3.72, -2.9, 1.7, 0.28, 0],
  ] as const)
    k.deco(w, h, w * 0.9, MOSS[c], x, y, z, { breeze: 0.1 });
}

function vines(k: Kit) {
  for (let i = 0; i < 13; i++) {
    const south = i < 7;
    const x = south ? -3.9 + i * 1.3 : i % 2 ? -4.12 : 4.12;
    const z = south ? 4.12 : -3 + (i - 7) * 1.1;
    if (south && Math.abs(x) < 1.4) continue;
    const long = 0.7 + 1.1 * jungleHash(i + 40);
    k.deco(0.06, long, 0.06, MOSS[2], x, 3.1 - long, z, { breeze: [0.5, 0] });
    for (let j = 0; j < 4; j++)
      k.deco(0.2, 0.12, 0.14, MOSS[(i + j) % 3], x + 0.08 * (j % 2 ? 1 : -1), 3 - long + (j * long) / 4.5, z, {
        breeze: 0.4,
        ry: i + j,
      });
    if (i % 3 === 0) k.deco(0.16, 0.16, 0.16, '#ff5a8a', x, 2.9 - long * 0.6, z + 0.1, { breeze: 0.3 });
  }
}

/**
 * The monkeys, facing each other across the floor: hands to the eyes, the ears, the mouth, and the last with a hand
 * held out.
 */
function monkeys(k: Kit) {
  for (const [i, [x, z]] of [
    [-2.7, 1.5],
    [2.7, 1.5],
    [-2.7, -0.9],
    [2.7, -0.9],
  ].entries()) {
    const side = x < 0 ? 1 : -1;
    const FUR = '#939c88';
    const FACE = '#a9b19c';
    const seat = FLOOR + 0.5;
    const forward = (o: number) => x + side * o;
    const monkey: Monkey = { x, z, seat, side, forward };
    k.off(0.8, 0.5, 0.8, STONES[2], x, FLOOR, z);
    k.deco(0.9, 0.1, 0.9, STONES[3], x, FLOOR + 0.42, z);
    k.off(0.46, 0.56, 0.5, FUR, x, seat, z);
    k.deco(0.5, 0.2, 0.6, FUR, forward(0.16), seat, z);
    k.off(0.46, 0.44, 0.5, FUR, x, seat + 0.55, z);
    k.deco(0.06, 0.3, 0.38, FACE, forward(0.25), seat + 0.6, z);
    k.deco(0.14, 0.16, 0.28, FACE, forward(0.27), seat + 0.58, z);
    for (const e of both) {
      k.deco(0.16, 0.2, 0.1, FACE, x, seat + 0.68, z + e * 0.29);
      if (i !== 0) k.deco(0.03, 0.07, 0.07, '#2f352b', forward(0.285), seat + 0.8, z + e * 0.1);
    }
    monkeyHands(k, monkey, i, FUR);
  }
}

function jungleFloor(k: Kit) {
  for (let i = 0; i < 12; i++) {
    const angle = i * 0.52 + 0.4;
    const x = 4.15 * Math.cos(angle);
    const z = 4.15 * Math.sin(angle);
    if (z > 3 && Math.abs(x) < 2) continue;
    for (let j = 0; j < 3; j++)
      k.deco(0.14, 0.7, 0.05, MOSS[j], x, 0, z, { ry: angle + j * 1.05, rz: 0.5, breeze: [0, 0.6] });
  }
  k.lamp(-1.7, FLOOR + 0.55, -2.9, 5);
  k.lamp(1.7, FLOOR + 0.55, -2.9, 5);
  for (const side of both) {
    k.off(0.5, 0.5, 0.5, STONES[2], side * 1.7, FLOOR, -2.9);
    k.deco(0.24, 0.2, 0.24, '#ff9a3c', side * 1.7, FLOOR + 0.72, -2.9, { glow: true, emit: 'embers' });
  }
}

/**
 * Overgrown, under a stepped roof with a face on it, and kept by four stone monkeys. One sees no evil, one hears none,
 * one speaks none, and one has a key.
 */
export function jungle(k: Kit) {
  mossyColumns(k);
  mossyRoof(k);
  sleepingFace(k);
  sunWall(k);
  vines(k);
  monkeys(k);
  jungleFloor(k);
}
