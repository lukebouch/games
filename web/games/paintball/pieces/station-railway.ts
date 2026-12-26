// The model railway over the station doors. The full-size coaches down the street
// are walkable cover and stay at their platforms.
import type { Kit } from '../../../engine/kit.ts';
import { both } from '../../../engine/pieces/parts.ts';
import type { Car, Track, TrackPoint } from '../../../engine/world.ts';

const INK = '#182842';
const RED = '#e03c24';
const GOLD = '#ffc03b';
const CREAM = '#fff1d1';
const JADE = '#148772';
const Y = 5.33;
const X = 8.25;
const Z = 5.25;
const R = 8 / Math.PI;
const STEP = 0.25;

// Start on the south straight, travelling east. Each quarter circle is four metres
// long, so both the straights and the bends take a whole number of quarter-metre steps.
function bend(corner: number, t: number, r = R): TrackPoint {
  const angle = ((corner + t) * Math.PI) / 2;
  return [
    (corner < 2 ? X : -X) + r * Math.sin(angle),
    Y,
    (corner === 0 || corner === 3 ? Z : -Z) + r * Math.cos(angle),
  ];
}

function circuit(k: Kit): Track {
  const points: TrackPoint[] = [];
  for (let i = 0; i < 4; i++) {
    const previous = (i + 3) % 4;
    const a = bend(previous, 1);
    const b = bend(i, 0);
    const n = (2 * (i % 2 ? Z : X)) / STEP;
    for (let j = 0; j < n; j++) points.push([a[0] + ((b[0] - a[0]) * j) / n, Y, a[2] + ((b[2] - a[2]) * j) / n]);
    for (let j = 0; j < 4 / STEP; j++) points.push(bend(i, (j * STEP) / 4));
    // Two brass rails on an enamelled bed. Only bends need more than one piece.
    for (const [radius, width, h, bottom, c] of [
      [R, 0.82, 0.15, -0.24, INK],
      [R - 0.33, 0.1, 0.09, -0.09, GOLD],
      [R + 0.33, 0.1, 0.09, -0.09, GOLD],
    ] as const) {
      const beam = ([ax, , az]: TrackPoint, [bx, , bz]: TrackPoint) => {
        const dx = bx - ax;
        const dz = bz - az;
        k.deco(Math.hypot(dx, dz) + width * 0.17, h, width, c, (ax + bx) / 2, Y + bottom, (az + bz) / 2, {
          ry: Math.atan2(-dz, dx),
        });
      };
      beam(bend(previous, 1, radius), bend(i, 0, radius));
      for (let j = 0; j < 6; j++) beam(bend(i, j / 6, radius), bend(i, (j + 1) / 6, radius));
    }
  }
  for (const s of both) {
    for (const x of [-8, -4, 0, 4, 8]) k.deco(0.22, Y - 4.39, 0.45, RED, x, 4.15, s * (Z + R));
    for (const z of [-5, 0, 5]) k.deco(0.45, Y - 4.39, 0.22, RED, s * (X + R), 4.15, z);
  }
  // Park in front of the station for the map picture and reduced motion.
  points.push(...points.splice(0, 14));
  const times = [0];
  for (const [x, , z] of points) {
    const arrival = z > 7.7 ? Math.max(0, 1 - Math.abs(x - 1.5) / 2.2) : 0;
    times.push(times.at(-1)! + STEP / (1.72 - 1.54 * arrival ** 2));
  }
  return { points, times, step: STEP, miniature: true };
}

/** Draws a box of a car, `u` along it from its middle and `v` above the rails. */
type CarBox = (w: number, h: number, d: number, c: string, u: number, v: number, lit?: boolean) => void;

/** The faces are carved into both sides of one block so they read from the yard and the gallery. */
function passenger(box: CarBox, u: number, animal: 'fox' | 'rabbit' | 'bear') {
  const rabbit = animal === 'rabbit';
  const coat = rabbit ? CREAM : animal === 'fox' ? '#ff8d26' : '#754336';
  box(0.5, 0.33, 0.91, coat, u, 0.69);
  for (const s of both) {
    box(0.13, rabbit ? 0.24 : 0.14, 0.89, coat, u + s * 0.18, 1.02);
    box(0.064, 0.08, 0.94, INK, u + s * 0.12, 0.87);
  }
  box(0.28, 0.13, 0.95, rabbit ? '#ffc1b4' : CREAM, u, 0.69);
  box(0.09, 0.07, 0.98, INK, u, 0.77);
  if (animal === 'fox') {
    box(0.39, 0.05, 0.98, INK, u, 1.02);
    box(0.28, 0.11, 0.96, INK, u, 1.07);
    box(0.08, 0.07, 0.99, GOLD, u, 1.09);
  }
}

function engine(box: CarBox) {
  box(1.28, 0.07, 0.98, GOLD, 0, 0.175);
  box(1.28, 0.57, 0.81, RED, 0.39, 0.46);
  for (const u of [0.1, 0.89]) box(0.1, 0.61, 0.85, GOLD, u, 0.44);
  box(0.08, 0.33, 0.33, CREAM, 1.06, 0.6, true);
  box(0.27, 0.37, 0.27, INK, 0.61, 1.03);
  box(0.42, 0.15, 0.42, GOLD, 0.61, 1.4);
  box(0.9, 0.22, 0.94, RED, -0.6, 0.46);
  box(0.9, 0.62, 0.77, '#ffd687', -0.6, 0.68, true);
  for (const u of [-0.99, -0.21]) box(0.12, 0.62, 0.92, RED, u, 0.68);
  box(1.12, 0.16, 1.04, INK, -0.6, 1.3);
  passenger(box, -0.6, 'fox');
}

function coach(box: CarBox) {
  box(2.1, 0.22, 0.94, JADE, 0, 0.46);
  box(2.05, 0.62, 0.77, '#ffd687', 0, 0.68, true);
  for (const u of [-0.98, 0, 0.98]) box(0.14, 0.62, 0.92, JADE, u, 0.68);
  box(2.22, 0.16, 1.04, INK, 0, 1.3);
  box(2.05, 0.08, 0.86, JADE, 0, 1.46);
  passenger(box, -0.48, 'rabbit');
  passenger(box, 0.48, 'bear');
}

export function stationRailway(k: Kit) {
  const track = circuit(k);
  for (const offset of [0, 2.7]) {
    const [start, y, z] = track.points[0];
    const x = start - offset;
    const car: Car = { kind: 'train', x, y, z, yaw: 0, track, offset, lit: true };
    const box: CarBox = (w, h, d, c, u, v, lit = false) => k.deco(w, h, d, c, x + u, y + v, z, { glow: lit });
    k.moving(car, () => {
      box(2.1, 0.2, 0.84, INK, 0, 0.18);
      box(2.24, 0.08, 0.98, GOLD, 0, 0.38);
      box(0.5, 0.12, 0.22, INK, offset ? 1.28 : -1.28, 0.23);
      for (const s of both) {
        box(0.44, 0.43, 0.92, RED, s * 0.64, 0);
        box(0.18, 0.18, 0.97, GOLD, s * 0.64, 0.12);
      }
      if (offset) {
        coach(box);
      } else {
        car.chimney = [0.61, 1.55];
        engine(box);
      }
    });
  }
}
