// The white wooden coaster, on its trestles by the sands.
import { door, type Kit, win } from '../../../../engine/kit.ts';
import { both, word } from '../../../../engine/pieces/parts.ts';
import { data, points } from '../../../../engine/pieces/piece.ts';
import { beam, curve, side } from '../../../../engine/pieces/rides.ts';
import type { Track, TrackPoint } from '../../../../engine/world.ts';
import { piece } from '../piece.ts';
import { BULB, bulbs, glow, GOLD, marquee, MIX, NAVY, PAINT, PLANK, RED, TEAL } from './paint.ts';

const GAUGE = 1.05;
const HALF_WIDTH = 1.75;
const BAY = 3.2;
const COASTER = { keys: data(), clear: points() };
/** The course of the track, in points an even way apart: `at` gives one of them and `edge` somewhere across it. */
type Course = {
  keys: TrackPoint[];
  count: number;
  at: (i: number) => TrackPoint;
  edge: (i: number, across: number, y?: number) => TrackPoint;
};

/** The rails on their sleepers, and bulbs along them. */
function rails(k: Kit, { edge }: Course, i: number, joint: number) {
  for (const side of both) {
    beam(k, edge(i, side * GAUGE), edge(i + 1, side * GAUGE), 0.2 + joint, 0.22 + joint, RED);
    beam(
      k,
      edge(i, side * HALF_WIDTH, -0.24),
      edge(i + 1, side * HALF_WIDTH, -0.24),
      0.26 + joint,
      0.42 + joint,
      PAINT,
    );
  }
  beam(k, edge(i, -HALF_WIDTH - 0.2, -0.2), edge(i, HALF_WIDTH + 0.2, -0.2), 0.3, 0.16, PLANK);
  if (i % 3 === 0) {
    for (const side of both) {
      const [x, h, z] = edge(i, side * (HALF_WIDTH + 0.1), -0.07);
      k.deco(0.18, 0.18, 0.18, BULB, x, h, z, glow);
    }
  }
}

/** A pair of legs, braced from above head height up. */
function legsAt(k: Kit, { edge }: Course, i: number, y: number) {
  for (const side of both) {
    const [x, h, z] = edge(i, side * HALF_WIDTH);
    const foot = k.surface(x, z, 'point');
    k.off(0.36, h - 0.6 - foot, 0.36, PAINT, x, foot, z);
    k.off(0.7, 0.45, 0.7, '#cfc4ae', x, foot, z);
  }
  // Braced from above head height up.
  for (let h = BAY; h < y - 1; h += BAY) {
    const up = Math.min(h + BAY, y - 0.6);
    beam(
      k,
      [edge(i, -HALF_WIDTH)[0], h, edge(i, -HALF_WIDTH)[2]],
      [edge(i, HALF_WIDTH)[0], h, edge(i, HALF_WIDTH)[2]],
      0.18,
      0.22,
      PAINT,
    );
    if (up - h > 1) {
      for (const side of both)
        beam(
          k,
          [edge(i, -side * HALF_WIDTH)[0], h, edge(i, -side * HALF_WIDTH)[2]],
          [edge(i, side * HALF_WIDTH)[0], up, edge(i, side * HALF_WIDTH)[2]],
          0.12,
          0.14,
          PAINT,
        );
    }
  }
}

function carriage(k: Kit, i: number, x: number, y: number, z: number) {
  const paint = MIX[i % 6];
  const box = (w: number, h: number, d: number, colour: string, a: number, b: number, u = 0, lit = false) =>
    k.deco(w, h, d, colour, x + a, y + b, z + u, { glow: lit });
  box(3, 0.35, 2.2, NAVY, 0, 0.3);
  box(2.9, 0.7, 2.4, paint, 0, 0.65);
  box(2.96, 0.13, 2.46, GOLD, 0, 1.24, 0, true);
  if (!i) {
    box(0.5, 0.6, 1.8, paint, 1.6, 0.6);
    box(0.12, 0.34, 0.34, BULB, 1.88, 0.8, 0, true);
  }
  for (const side of both) {
    for (const end of both) box(0.6, 0.55, 0.24, NAVY, side * 0.95, 0.05, end * GAUGE);
    box(0.4, 0.75, 0.9, NAVY, -0.95, 1.3, side * 0.55);
  }
}

/** Braces from each pair of legs to the next. */
function longBraces(k: Kit, { count, at, edge }: Course, legs: (number | null)[]) {
  legs.forEach((i, which) => {
    const j = legs[(which + 1) % legs.length];
    if (i === null || j === null || (which === legs.length - 1 && count % 3)) return;
    for (let h = BAY; h < Math.min(at(i)[1], at(j)[1]) - 1; h += BAY) {
      for (const side of both) {
        const a = edge(i, side * HALF_WIDTH);
        const b = edge(j, side * HALF_WIDTH);
        beam(k, [a[0], h, a[2]], [b[0], h, b[2]], 0.14, 0.2, PAINT);
        if ((which + Math.round(h / BAY)) % 2)
          beam(k, [a[0], h, a[2]], [b[0], Math.min(h + BAY, at(j)[1] - 0.5), b[2]], 0.1, 0.12, PAINT);
      }
    }
  });
}

/** The hall: three floors of stairs and queues, and a deck on top level with the cars. */
function boardingHall(k: Kit, { keys }: Course) {
  const [x, , z] = keys[0];
  const hallZ = z + 5.4;
  const top = k.house(x + 1, hallZ, 16, 7, {
    fl: 3,
    r: 'flat',
    c: PAINT,
    rc: RED,
    deck: PLANK,
    n: [door(-5, 2.2), door(0, 3, 2.6), door(5, 2.2)],
    s: [door(-4, 2.2), door(4, 2.2)],
    e: [],
    w: [],
    up: { n: [win(-5, 2), win(0, 3), win(5, 2)], s: [win(-5, 2), win(0, 3), win(5, 2)], e: [], w: [] },
    stair: 'e',
    inner: false,
    parapet: 1,
  });
  for (let floor = 0; floor < 3; floor++) {
    for (const side of both) {
      k.deco(16.4, 0.3, 0.3, RED, x + 1, floor * 3 + 2.7, hallZ + side * 3.56);
      bulbs(k, x - 6.8, x + 8.8, floor * 3 + 2.57, hallZ + side * 3.75, 1.1);
    }
    k.lamp(x + 1, floor * 3 + (floor === 2 ? 2.5 : 2.6), hallZ, 8);
  }
  for (const east of both) {
    for (const south of both) k.deco(0.7, 9, 0.7, RED, x + 1 + east * 7.8, 0, hallZ + south * 3.3);
  }
  for (const east of both) {
    for (const south of both) k.off(0.3, 3.2, 0.3, RED, x + 1 + east * 7.6, top, hallZ + south * 3.2);
  }
  for (let i = 0; i < 4; i++)
    k.off(17.4 - i * 0.5, 0.4, 8.4 - i * 2, i % 2 ? PAINT : RED, x + 1, top + 3.2 + i * 0.4, hallZ);
  for (const side of both) marquee(k, 'COMET', x + 1, top + 4.6, hallZ + side * 0.35, 0.42, NAVY, side);
  // Where the queue leans, and stores above.
  for (const [dx, dz, y, long, deep] of [
    [-4.6, 0.2, 0, 0.7, 2.6],
    [5, 0.3, 0, 0.7, 2.4],
    [-1.5, 0.4, 3, 2.4, 1.2],
    [3.4, -0.8, 3, 1.3, 1.3],
    [0.5, 0, 6, 1.4, 2.4],
    [-4, 0.6, 6, 1.3, 1.3],
    [-3.5, 0.6, 9, 2.4, 0.7],
  ] as const) {
    k.off(long, 1.15, deep, y % 2 ? TEAL : PAINT, x + dx, y, hallZ + dz);
    k.deco(long + 0.12, 0.12, deep + 0.12, RED, x + dx, y + 1.15, hallZ + dz);
  }
  // Where to crouch.
  k.deco(5, 0.05, 3.4, NAVY, x + 1, 0.04, hallZ - 1);
  k.deco(4.6, 0.06, 3, GOLD, x + 1, 0.04, hallZ - 1);
  word(k, 'RIDE', x + 1, 2.1, hallZ + 3.08, 0.12, RED, -1);
}

/**
 * A white wooden coaster in the old seaside style. `keys` is its course, each an x, a height and a z, beginning on a
 * straight heading east 10 m up: whoever crouches in the hall under the first of them, on its south side, boards. No
 * legs come down within 3.6 m of the points in `clear`.
 */
piece('Landmarks', 'ground', 'Boardwalk coaster', COASTER, (k, v) => {
  const keys = (v.keys.length > 3
    ? v.keys
    : [
        [0, 10, 0],
        [12, 10, 0],
        [22, 14, -8],
        [12, 8, -18],
        [-12, 8, -18],
        [-22, 12, -8],
        [-12, 10, 0],
      ]) as unknown as TrackPoint[];
  const { points: line, step } = curve(keys, 1.35, true);
  const count = line.length;
  const at = (i: number) => line[(i + count) % count];
  const edge = (i: number, across: number, y = 0) => side(at(i), at(i - 1), at(i + 1), across, y);
  const course: Course = { keys, count, at, edge };
  const times = [0];
  const legs: (number | null)[] = [];
  for (let i = 0; i < count; i++) {
    const [, y] = at(i);
    const joint = i % 2 ? 0.02 : 0;
    times.push(times[i] + step / Math.sqrt(64 + 15 * Math.max(0, 26 - y)));
    rails(k, course, i, joint);
    if (i % 3) continue;
    const mid = at(i);
    const hall = Math.abs(mid[0] - keys[0][0]) < 9 && Math.abs(mid[2] - keys[0][2]) < 1.5;
    const blocked = v.clear.some(([x, z]) => Math.hypot(mid[0] - x, mid[2] - z) < 3.6);
    if (blocked || (hall && Math.abs(mid[0] - keys[0][0]) < 1.4)) {
      legs.push(null);
      continue;
    }
    legs.push(i);
    legsAt(k, course, i, y);
  }
  longBraces(k, course, legs);
  const track: Track = { points: line, times, step, coaster: true };
  for (let i = 0; i < 5; i++) {
    const offset = i * 3.35;
    const x = keys[0][0] - offset;
    const y = keys[0][1];
    const z = keys[0][2];
    k.moving({ kind: 'train', x, y, z, yaw: 0, track, offset, lit: true }, () => {
      carriage(k, i, x, y, z);
    });
  }
  boardingHall(k, course);
});
