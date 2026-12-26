// What planes fly at, drawn flat: washing on its lines, the hoop, and clothespins.
import * as land from '../land.ts';
import { ROPE } from '../scene/look.ts';
import { wash } from './laundry.ts';
import { LONG, inLight, type Pen, type V } from './pen.ts';

/** A washing line and what is still on it. */
export function strung(pen: Pen, { a, b, foot, pegs }: land.Strung, left: (i: number) => boolean) {
  for (const [end, y] of [
    [a, foot[0]],
    [b, foot[1]],
  ] as const) {
    const low = pen.at(end[0], y, end[2]);
    const high = pen.at(end[0], end[1] + 1, end[2]);
    const wide = (LONG / high[2]) * 0.8;
    pen.inked([low, high], inLight('#8a5a3c', 0.6), wide, wide + 0.5);
  }
  const rope = Array.from({ length: 13 }, (_, i) => {
    const k = i / 6 - 1;
    const along = (axis: 0 | 2) => (a[axis] + b[axis]) / 2 + ((b[axis] - a[axis]) / 2) * k;
    return pen.at(along(0), a[1] - 1.4 * (1 - k * k), along(2));
  });
  pen.path(rope, ROPE, 0.45);
  for (const [i, { kind, id, x, y, z }] of pegs.entries()) {
    if (left(i)) wash(pen, { kind, way: id, size: 2.7 }, x, y, z);
  }
}
type Flying = { x: number; y: number; z: number; yaw: number; pitch: number };
/** What someone trails, as `Trail.hang` gives it. */
export function trail(pen: Pen, plane: Flying, hang: readonly number[], kinds: readonly number[], t: number) {
  if (!kinds.length) return;
  const { x, y, z, yaw, pitch } = plane;
  const spots = kinds.map((_, i): V => [hang[3 + i * 3], hang[4 + i * 3], hang[5 + i * 3]]);
  const tail = pen.at(x + Math.sin(yaw) * 3.5, y - Math.sin(pitch) * 3.5, z + Math.cos(yaw) * 3.5);
  pen.inked([tail, ...spots.map(at => pen.at(...at))], ROPE, 0.4, 0.8);
  kinds.forEach((kind, i) => {
    const way = kinds.indexOf(kind) === i ? 0 : 1;
    wash(pen, { kind, way, size: 1.5, lean: Math.sin(t * 5 - i) * 0.12 }, ...spots[i]);
  });
}
export function hoop(pen: Pen, { x, y, z, yaw }: land.Spot) {
  const r = land.HOOP - 1.5;
  const sides = 40;
  const wide = 2.3 * (LONG / pen.at(x, y, z)[2]);
  const rim = Array.from({ length: sides + 1 }, (_, i) => {
    const a = (i / sides) * Math.PI * 2;
    const out = Math.cos(a) * r;
    return pen.at(x + out * Math.cos(yaw), y + Math.sin(a) * r, z - out * Math.sin(yaw));
  });
  pen.inked(rim, inLight('#d9a04e', 0.95), wide, wide + 0.7);
  for (let i = 0; i < sides; i += 2) pen.path([rim[i], rim[i + 1]], i % 10 ? '#b97a34' : '#e2533f', wide * 0.75);
}
export function pin(pen: Pen, x: number, y: number, z: number) {
  const [px, py, far] = pen.at(x, y, z);
  const size = LONG / far;
  pen.poly(
    [
      [px - 1.1 * size, py - 0.4 * size],
      [px + 1.1 * size, py - 0.4 * size],
      [px + 1.1 * size, py + 0.4 * size],
      [px - 1.1 * size, py + 0.4 * size],
    ],
    '#d9a45c',
    0.4,
  );
}
