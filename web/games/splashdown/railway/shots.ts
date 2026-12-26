// The train for scripts/splashdown-models.ts: each livery and load, close to and all together.
import type { Boxes } from '../../../kit/three/boxes.ts';
import { COLORS } from '../../../shared/protocol.ts';
import { POSE, fighter } from '../screen/models.ts';
import { CARS, FLOOR, LOADS, ROOF } from './cars.ts';
import { LIVERY, car, engineLive, gate, lodger, wheels } from './models.ts';

type At = [number, number, number];
/** A car by its middle, as it stands on the line, with everything on it that moves. */
function one(b: Boxes, i: number, x: number, z: number, yaw: number, livery: number, load: number, near = true) {
  const put = b.add.bind(b);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const { kind } = CARS[i];
  // The whole of a car starts its rig afresh, so it is moved as it is put down.
  b.add = (m, w, h, d, col) => {
    const t = new Float64Array(12);
    for (let k = 0; k < 4; k++) {
      const a = m[k * 3];
      const q = m[k * 3 + 2];
      t[k * 3] = a * c + q * s + (k === 3 ? x : 0);
      t[k * 3 + 1] = m[k * 3 + 1];
      t[k * 3 + 2] = q * c - a * s + (k === 3 ? z : 0);
    }
    put(t, w, h, d, col);
  };
  car(b, i, livery, load, 7 + livery * 11);
  b.rig.reset();
  if (kind === 'engine') engineLive(b, LIVERY[livery], 0.7, 0.3, 1, 0.8, near);
  else wheels(b, kind, 0.7, near);
  if (kind === 'wagon') lodger(b, LOADS[load].is, 2, 0, near);
  b.rig.reset();
  b.add = put;
}
const on = (b: Boxes, x: number, y: number, z: number, yaw: number, i: number, more = {}) =>
  fighter(b.rig.reset().move(x, y, z).ry(yaw), { ...POSE, c: COLORS[i % COLORS.length], team: -1, ...more });
const rails = (b: Boxes, l: number) => {
  const r = b.rig.reset();
  for (const s of [-1, 1]) r.box(0.12, 0.16, l, '#8a909c', s * 0.75, 0.23, 0);
  for (let i = 0; i < l / 0.7; i++) r.box(2.3, 0.14, 0.3, '#7a5138', 0, 0.08, (i + 0.5) * 0.7 - l / 2);
};
const single = (
  i: number,
  livery: number,
  load: number,
  eye: At,
  to: At,
  more: (b: Boxes) => void = () => {},
  fov = 42,
) => ({
  eye,
  to,
  fov,
  size: 16,
  ground: 0,
  draw: (b: Boxes) => {
    rails(b, 14);
    one(b, i, 0, 0, 0, livery, load);
    more(b);
  },
});
const whole = (livery: number, load: number, eye: At, to: At, fov: number, near = true) => ({
  eye,
  to,
  fov,
  size: 46,
  ground: 0,
  draw: (b: Boxes) => {
    rails(b, 60);
    CARS.forEach((c, i) => one(b, i, 0, -c.ahead, 0, livery, load, near));
    on(b, 0.4, ROOF, 8, -0.6, 2);
    on(b, 0.8, FLOOR, 18.3, 2.6, 1);
    on(b, 0.9, 1.25, -18, 0.8, 0);
  },
});
export const RAILWAY = {
  'rail-engine': single(0, 0, 0, [7, 3.4, -8], [0, 1.7, -0.4], b => on(b, 0.75, 1.25, 2.7, 0.9, 0)),
  'rail-side': single(0, 1, 0, [9.5, 1.9, -0.6], [0, 1.9, -0.4]),
  'rail-nose': single(0, 2, 0, [-2.6, 1.6, -9], [0, 1.9, -1]),
  'rail-cab': single(0, 0, 0, [0.15, 2.85, 5.4], [0, 2.1, 1], () => {}, 58),
  'rail-tender': single(1, 0, 0, [6, 3.6, 4.6], [0, 1.4, 0], () => {}, 38),
  'rail-coach': single(2, 0, 0, [8.5, 3.4, -8], [0, 1.9, 0], b => on(b, 0.8, FLOOR, -3.9, -0.6, 3)),
  'rail-aisle': single(2, 4, 0, [0, 2.75, 3.9], [0, 2.2, -2], b => on(b, 0, FLOOR, -2.6, 2.9, 1), 72),
  'rail-freight': single(4, 1, 0, [7.5, 3.8, -6.5], [0, 1.9, 0], b => on(b, 0.5, FLOOR, 0, -1.2, 2)),
  'rail-inside': single(4, 2, 0, [0.7, 2.7, -2.9], [-0.3, 1.9, 2.4], () => {}, 76),
  'rail-caboose': single(5, 0, 0, [6.5, 3.8, 8.5], [0, 2.1, 0], b => on(b, -0.3, FLOOR, 2.4, 2.9, 4)),
  'rail-bunk': single(5, 3, 0, [0.15, 2.75, 1.7], [-0.2, 2, -2.5], () => {}, 76),
  ...Object.fromEntries(
    LOADS.map((l, i) => [`rail-${l.is}`, single(3, i % LIVERY.length, i, [6.4, 4, -5.6], [0, 1.7, 0])]),
  ),
  'rail-all': whole(0, 3, [26, 7, -24], [0, 1.2, 0.5], 44),
  'rail-all-2': whole(4, 6, [-24, 9, 25], [0, 1.2, 1], 44),
  'rail-far': whole(1, 4, [70, 10, -50], [0, 1.2, 0], 26, false),
  'rail-liveries': {
    eye: [17, 12, -25] as At,
    to: [0, 0.5, 0] as At,
    fov: 40,
    size: 30,
    ground: 0,
    draw: (b: Boxes) =>
      LIVERY.forEach((_, i) => {
        one(b, 0, (i - 2.5) * 4.2, -3, 0, i, 0);
        one(b, 2, (i - 2.5) * 4.2, 5, 0, i, 0);
      }),
  },
  'rail-gate': {
    eye: [1.6, 2.4, 8] as At,
    to: [1, 1.4, 0] as At,
    fov: 44,
    size: 10,
    ground: 0,
    draw: (b: Boxes) => {
      b.rig.reset().move(-1.6, 0, 0);
      gate(b, 1, 1, 0.3, true);
      b.rig.reset().move(-1.6, 0, -4);
      gate(b, 0.1, 0, 0, true);
      on(b, 1.4, 0, 1.4, 0.3, 2);
    },
  },
};
export const railwayCounts = (b: Boxes) =>
  Object.fromEntries(CARS.map((c, i) => [c.kind, (b.begin(), car(b, i, 0, 0, 7), b.count)]));
