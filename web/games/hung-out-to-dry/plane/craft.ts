// A plane as a mesh: nose along -z, wingtips 9 apart. What is painted on it is in livery.ts.
import { LatheGeometry, TorusGeometry, Vector2 } from 'three';
import * as land from '../land.ts';
import { LAID } from './livery.ts';
import { BRACE, ELEVATOR, LEFT_AILERON, Model, RIGHT_AILERON, RUDDER } from './model.ts';
import { V } from './parts.ts';
import { pilot } from './pilot.ts';
import { wing } from './wing.ts';
import { WOOD } from '../scene/look.ts';
import { clamp } from '../../../kit/math.ts';

const METAL = '#4a3a38';
const STEEL = '#8d8288';
const BRASS = '#c9965a';
/** Nearly the color of ink, as a wire is too thin for both. */
const WIRE = '#3d3040';

/** `color` is whose it is, and `body` what the body is painted. A `rough` one has fewer corners, for far off. */
export function plane(color: number, body: string, rough = false) {
  const p = new Model(rough);
  hull(p);
  engine(p);
  wings(p);
  tailfin(p);
  for (const side of [-1, 1]) {
    struts(p, side);
    wheel(p, side, body);
  }
  p.pole(V(-0.7, -1.25, -1.05), V(0.7, -1.25, -1.05), 0.04, WOOD);
  // Under the tail: a skid, and the hook the line is tied to.
  p.pole(V(0, -0.02, 3.1), V(0, -0.36, 3.5), 0.035, WOOD);
  p.tube([V(0, 0.06, 3.6), V(0, -0.02, 3.82), V(0, -0.12, 3.9), V(0, -0.17, 3.8), V(0, -0.1, 3.72)], 0.03, STEEL, 8, 5);
  cockpit(p, body);
  pilot(p, color);
  return p.build();
}

/** The body, from behind the engine to the tail: how far along, half as wide, half as tall, and how high its middle is. */
const HULL = [
  [-2.05, 0.52, 0.53, 0],
  [-1.3, 0.55, 0.59, 0],
  [-0.4, 0.53, 0.61, 0.01],
  [0.4, 0.49, 0.58, 0.03],
  [1.1, 0.42, 0.51, 0.04],
  [2.1, 0.28, 0.37, 0.07],
  [3, 0.15, 0.24, 0.1],
  [3.7, 0.06, 0.15, 0.13],
  [3.85, 0.01, 0.06, 0.14],
];
function hull(p: Model) {
  p.skin(26, 22, (u, v) => {
    const z = -2.05 + u * 5.9;
    const next = HULL.findIndex(h => h[0] >= z - 1e-6);
    const from = HULL[Math.max(1, next) - 1];
    const to = HULL[Math.max(1, next)];
    const part = land.smooth(from[0], to[0], z) * 0.5 + clamp((z - from[0]) / (to[0] - from[0]), 0, 1) * 0.5;
    const [wide, tall, middle] = [1, 2, 3].map(k => from[k] + (to[k] - from[k]) * part);
    // Flatter on its sides than round.
    const round = v * Math.PI * 2;
    const sin = Math.sin(round);
    const cos = -Math.cos(round);
    const out = (Math.abs(sin) ** 2.5 + Math.abs(cos) ** 2.5) ** (-1 / 2.5);
    return [sin * out * wide, middle + cos * out * tall, z, ...LAID.body(u, v)];
  });
}
/** The ring round the cylinders, as it is cut through: how far out, and how far along. */
const COWL = [
  [0.5, -2],
  [0.66, -2.02],
  [0.7, -2.12],
  [0.69, -2.38],
  [0.63, -2.46],
  [0.57, -2.42],
  [0.58, -2.15],
  [0.5, -2.05],
];
const CYLINDERS = 7;
/** A ring around seven cylinders, a nose cap, and a pipe along each side. */
function engine(p: Model) {
  const round = p.sides(28, 28 * 0.4);
  p.add(
    new LatheGeometry(
      COWL.map(([x, y]) => new Vector2(x, y)),
      round,
    ),
    METAL,
    { rx: Math.PI / 2 },
  );
  p.add(new TorusGeometry(0.635, 0.028, p.sides(5), round), BRASS, { z: -2.45 });
  p.cyl(0.5, 0.5, 0.04, '#2a2024', { z: -2.08, rx: Math.PI / 2 }, 16);
  for (let i = 0; i < CYLINDERS; i++) {
    const turn = (i / CYLINDERS) * Math.PI * 2;
    const sin = Math.sin(turn);
    const cos = Math.cos(turn);
    p.cyl(0.1, 0.11, 0.34, STEEL, { x: sin * 0.38, y: cos * 0.38, z: -2.26, rz: -turn }, 7);
    if (p.rough) continue;
    for (const r of [0.34, 0.44])
      p.cyl(0.135, 0.135, 0.028, '#5b5058', { x: sin * r, y: cos * r, z: -2.26, rz: -turn }, 8);
  }
  p.ball(0.24, '#6a5a58', { z: -2.3, sz: 0.8 });
  p.cyl(0.02, 0.15, 0.3, BRASS, { z: -2.68, rx: -Math.PI / 2 }, 12);
  for (const d of [-1, 1]) {
    p.tube(
      [V(d * 0.42, -0.42, -2), V(d * 0.46, -0.5, -1.7), V(d * 0.42, -0.6, -1), V(d * 0.44, -0.66, -0.55)],
      0.06,
      '#6f5a58',
      8,
      6,
    );
    p.cyl(0.07, 0.064, 0.12, '#3b2a2a', { x: d * 0.44, y: -0.66, z: -0.56, rx: Math.PI / 2 }, 7);
  }
}
/** The upper, the lower and the tailplane. */
function wings(p: Model) {
  const [over, below, under] = LAID.wing;
  const flap = { from: 0.5, to: 0.8, back: 0.74, left: LEFT_AILERON, right: RIGHT_AILERON };
  wing(p, { span: 4.5, y: 0.95, z: -1.45, chord: 1.35, rise: 0.03, thick: 1.15, row: over, under, flap });
  wing(p, { span: 4, y: -0.42, z: -1.1, chord: 1.25, rise: 0.05, thick: 1.05, row: below, under, flap });
  wing(p, {
    span: 1.62,
    y: 0.14,
    z: 2.72,
    chord: 0.98,
    rise: 0.01,
    thick: 0.6,
    row: LAID.tail,
    under: LAID.tail,
    flap: { from: 0.1, to: 0.96, back: 0.56, left: ELEVATOR, right: ELEVATOR },
  });
}
/** How tall the fin is, and how far back the rudder starts. */
const TALL = 1.32;
const RUDDER_AT = 0.72;
/** The fin, and the rudder behind it. */
function tailfin(p: Model) {
  const front = (up: number) => 0.62 * up ** 1.7 + 0.12 * up ** 8;
  const rear = (up: number) => 1.16 + 0.14 * Math.sin(up * 2.6) - 0.5 * up ** 7;
  const sheet = (from: (up: number) => number, to: (up: number) => number) => {
    for (const [i, side] of [1, -1].entries())
      p.skin(8, 6, (u, v) => {
        const h = TALL * Math.sin((u * Math.PI) / 2);
        const a = from(h / TALL);
        const back = a + (to(h / TALL) - a) * v;
        const thick = Math.sqrt(Math.max(0, Math.min(1, (back + 0.02) * 6, (1.25 - back) * 3)));
        return [side * 0.05 * thick * (1 - 0.6 * (h / TALL) ** 4), 0.16 + h, 2.62 + back, ...LAID.fin[i](back, h)];
      });
  };
  sheet(front, up => Math.min(RUDDER_AT, rear(up)));
  p.hinge(0, 0, 3.33, RUDDER);
  sheet(() => RUDDER_AT, rear);
  p.fix();
}
/** What holds the wings of one side together, and to the body. */
function struts(p: Model, side: number) {
  for (const z of [-1.1, -0.3]) {
    p.cyl(0.04, 0.04, 1.38, WOOD, { x: side * 3, y: 0.345, z, rz: side * -0.03 }, 6);
    p.cyl(0.035, 0.035, 0.66, WOOD, { x: side * 0.45, y: 0.66, z: z * 0.75 - 0.2, rz: side * -0.25 }, 6);
  }
  p.hinge(0, 0, 0, BRACE);
  p.pole(V(side * 0.5, -0.4, -0.7), V(side * 3, 1.05, -0.7), 0.02, WIRE, 3);
  p.pole(V(side * 0.5, 0.95, -0.7), V(side * 3, -0.3, -0.7), 0.02, WIRE, 3);
  p.pole(V(side * 0.12, 1.2, 3.1), V(side * 1.2, 0.16, 3.1), 0.017, WIRE, 3);
  p.fix();
}
function wheel(p: Model, side: number, hub: string) {
  p.cyl(0.36, 0.36, 0.16, '#2c2a29', { x: side * 0.75, y: -1.25, z: -1.05, rz: Math.PI / 2 }, 18);
  p.cyl(0.2, 0.22, 0.185, hub, { x: side * 0.755, y: -1.25, z: -1.05, rz: Math.PI / 2 }, 14);
  p.pole(V(side * 0.3, -0.4, -1.4), V(side * 0.66, -1.22, -1.05), 0.045, WOOD);
  p.pole(V(side * 0.3, -0.4, -0.6), V(side * 0.66, -1.22, -1.05), 0.045, WOOD);
}
/** Where the pilot sits: a dark hole with a padded rim, a rest for the head, and a little glass in front. */
function cockpit(p: Model, body: string) {
  p.cyl(0.36, 0.36, 0.1, '#2a1f24', { y: 0.57, z: 0.42, sz: 1.2 }, 18);
  const rim = new TorusGeometry(0.36, 0.055, p.sides(7), p.sides(22, 22 * 0.4));
  p.add(rim, '#8a5436', { y: 0.62, z: 0.42, rx: Math.PI / 2, sy: 1.2 });
  p.ball(0.3, body, { y: 0.5, z: 1.12, sx: 0.62, sy: 0.92, sz: 2 });
  for (const [x, turn, wide] of [
    [0, 0, 0.3],
    [-0.215, 0.75, 0.2],
    [0.215, -0.75, 0.2],
  ]) {
    const back = Math.abs(x) * 0.42;
    p.box(wide, 0.26, 0.012, '#bfe3e4', { x, y: 0.77, z: -0.12 + back, ry: -turn, rx: -0.35 });
    p.box(wide + 0.02, 0.03, 0.03, METAL, { x, y: 0.9, z: -0.075 + back, ry: -turn, rx: -0.35 });
  }
}
