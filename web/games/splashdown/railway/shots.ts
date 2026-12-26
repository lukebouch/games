// The train for scripts/splashdown-models.ts: each livery and load, close to and all together.
import type { Boxes } from '../../../kit/three/boxes.ts';
import { COLORS } from '../../../shared/protocol.ts';
import { POSE, fighter } from '../screen/models.ts';
import { CARS, FLOOR, LOADS, ROOF } from './cars.ts';
import { engineLive } from './engine-model.ts';
import { gate } from './gate-model.ts';
import { lodger } from './lodger-model.ts';
import { car, wheels } from './models.ts';
import { LIVERY } from './paint.ts';

type At = [number, number, number];
type Shot = { eye: At; to: At; fov: number; size: number; ground: number; draw: (b: Boxes) => void };
/** Which livery and load, by their numbers. */
type Look = { livery: number; load: number };

/** Moves whatever `draw` puts down along to x, z: the whole of a car starts its rig afresh, so its boxes are moved. */
function moved(b: Boxes, x: number, z: number, draw: () => void) {
  const put = b.add.bind(b);
  b.add = (m, w, h, d, col) => {
    const to = new Float64Array(m);
    to[9] += x;
    to[11] += z;
    put(to, w, h, d, col);
  };
  draw();
  b.rig.reset();
  b.add = put;
}
/** A car by its middle, as it stands on the line, with everything on it that moves. */
function standing(b: Boxes, i: number, x: number, z: number, { livery, load }: Look, near = true) {
  const { kind } = CARS[i];
  moved(b, x, z, () => {
    car(b, i, livery, load, 7 + livery * 11);
    b.rig.reset();
    if (kind === 'engine') engineLive(b, LIVERY[livery], { spin: 0.7, bell: 0.3, fire: 1, flicker: 0.8, near });
    else wheels(b, kind, 0.7, near);
    if (kind === 'wagon') lodger(b, LOADS[load].is, 2, 0, near);
  });
}
/** Someone stood there, in the i-th colour. */
const person = (b: Boxes, [x, y, z]: At, yaw: number, i: number) =>
  fighter(b.rig.reset().move(x, y, z).ry(yaw), { ...POSE, c: COLORS[i % COLORS.length], team: -1 });
function rails(b: Boxes, long: number) {
  const r = b.rig.reset();
  for (const side of [-1, 1]) r.box(0.12, 0.16, long, '#8a909c', side * 0.75, 0.23, 0);
  for (let i = 0; i < long / 0.7; i++) r.box(2.3, 0.14, 0.3, '#7a5138', 0, 0.08, (i + 0.5) * 0.7 - long / 2);
}

type One = Look & { eye: At; to: At; fov?: number; who?: (b: Boxes) => void };
const single = (i: number, { livery, load, eye, to, fov = 42, who }: One): Shot => ({
  eye,
  to,
  fov,
  size: 16,
  ground: 0,
  draw: b => {
    rails(b, 14);
    standing(b, i, 0, 0, { livery, load });
    who?.(b);
  },
});
type Whole = Look & { eye: At; to: At; fov: number; near?: boolean };
const whole = ({ livery, load, eye, to, fov, near }: Whole): Shot => ({
  eye,
  to,
  fov,
  size: 46,
  ground: 0,
  draw: b => {
    rails(b, 60);
    CARS.forEach((c, i) => standing(b, i, 0, -c.ahead, { livery, load }, near));
    person(b, [0.4, ROOF, 8], -0.6, 2);
    person(b, [0.8, FLOOR, 18.3], 2.6, 1);
    person(b, [0.9, 1.25, -18], 0.8, 0);
  },
});
const liveries: Shot = {
  eye: [17, 12, -25],
  to: [0, 0.5, 0],
  fov: 40,
  size: 30,
  ground: 0,
  draw: b =>
    LIVERY.forEach((_, livery) => {
      standing(b, 0, (livery - 2.5) * 4.2, -3, { livery, load: 0 });
      standing(b, 2, (livery - 2.5) * 4.2, 5, { livery, load: 0 });
    }),
};
const gates: Shot = {
  eye: [1.6, 2.4, 8],
  to: [1, 1.4, 0],
  fov: 44,
  size: 10,
  ground: 0,
  draw: b => {
    b.rig.reset().move(-1.6, 0, 0);
    gate(b, 1, 1, 0.3, true);
    b.rig.reset().move(-1.6, 0, -4);
    gate(b, 0.1, 0, 0, true);
    person(b, [1.4, 0, 1.4], 0.3, 2);
  },
};
const loads = LOADS.map(({ is }, load) => [
  `rail-${is}`,
  single(3, { livery: load % LIVERY.length, load, eye: [6.4, 4, -5.6], to: [0, 1.7, 0] }),
]);
export const RAILWAY: Record<string, Shot> = {
  'rail-engine': single(0, {
    livery: 0,
    load: 0,
    eye: [7, 3.4, -8],
    to: [0, 1.7, -0.4],
    who: b => person(b, [0.75, 1.25, 2.7], 0.9, 0),
  }),
  'rail-side': single(0, { livery: 1, load: 0, eye: [9.5, 1.9, -0.6], to: [0, 1.9, -0.4] }),
  'rail-nose': single(0, { livery: 2, load: 0, eye: [-2.6, 1.6, -9], to: [0, 1.9, -1] }),
  'rail-cab': single(0, { livery: 0, load: 0, eye: [0.15, 2.85, 5.4], to: [0, 2.1, 1], fov: 58 }),
  'rail-tender': single(1, { livery: 0, load: 0, eye: [6, 3.6, 4.6], to: [0, 1.4, 0], fov: 38 }),
  'rail-coach': single(2, {
    livery: 0,
    load: 0,
    eye: [8.5, 3.4, -8],
    to: [0, 1.9, 0],
    who: b => person(b, [0.8, FLOOR, -3.9], -0.6, 3),
  }),
  'rail-aisle': single(2, {
    livery: 4,
    load: 0,
    eye: [0, 2.75, 3.9],
    to: [0, 2.2, -2],
    fov: 72,
    who: b => person(b, [0, FLOOR, -2.6], 2.9, 1),
  }),
  'rail-freight': single(4, {
    livery: 1,
    load: 0,
    eye: [7.5, 3.8, -6.5],
    to: [0, 1.9, 0],
    who: b => person(b, [0.5, FLOOR, 0], -1.2, 2),
  }),
  'rail-inside': single(4, { livery: 2, load: 0, eye: [0.7, 2.7, -2.9], to: [-0.3, 1.9, 2.4], fov: 76 }),
  'rail-caboose': single(5, {
    livery: 0,
    load: 0,
    eye: [6.5, 3.8, 8.5],
    to: [0, 2.1, 0],
    who: b => person(b, [-0.3, FLOOR, 2.4], 2.9, 4),
  }),
  'rail-bunk': single(5, { livery: 3, load: 0, eye: [0.15, 2.75, 1.7], to: [-0.2, 2, -2.5], fov: 76 }),
  ...Object.fromEntries(loads),
  'rail-all': whole({ livery: 0, load: 3, eye: [26, 7, -24], to: [0, 1.2, 0.5], fov: 44 }),
  'rail-all-2': whole({ livery: 4, load: 6, eye: [-24, 9, 25], to: [0, 1.2, 1], fov: 44 }),
  'rail-far': whole({ livery: 1, load: 4, eye: [70, 10, -50], to: [0, 1.2, 0], fov: 26, near: false }),
  'rail-liveries': liveries,
  'rail-gate': gates,
};
export const railwayCounts = (b: Boxes) =>
  Object.fromEntries(CARS.map((c, i) => [c.kind, (b.begin(), car(b, i, 0, 0, 7), b.count)]));
