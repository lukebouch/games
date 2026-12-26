// The train that waits at both platforms of Lantern Express: two coaches to fight through.
import type { Axis, Kit } from '../../../engine/kit.ts';
import { Q, both, glow, link } from '../../../engine/pieces/express.ts';
import { num } from '../../../engine/pieces/piece.ts';
import {
  bag,
  chochin,
  cream,
  disc,
  gold,
  hung,
  ink,
  inkDark,
  jade,
  lacquer,
  star,
  timber,
  timberDark,
  verm,
  vermDark,
} from './express-parts.ts';
import { piece } from './piece.ts';

/** A coach's length, and its floor and ceiling. */
const LENGTH = 17;
const FLOOR = 0.5;
const CEILING = 3.1;
/** How far up a wall jade gives way to cream. */
const WAIST = 1.2;
/** How far along its doors are, on the south (1) and the north (-1): staggered so nobody sees straight through. */
const DOORS: Record<number, number[]> = { 1: [3, 10.5], [-1]: [6.8, 14] };
const STEEL = '#3f4048';
const RUST = '#3a3036';
const SEAT = '#2f6f58';
const LAMP = '#fff3c8';
const TAIL_LAMP = '#ff3b2a';

type Range = [from: number, to: number];
/** Middle along a wall, width, and bottom and top above the floor. */
type Hole = [at: number, w: number, bottom: number, top: number];
type Finish = { off?: boolean; deco?: boolean; glow?: boolean };

/** A wall along an axis at `at` across it, from a to b along it and from floor to ceiling: jade below, cream above. */
function wall(k: Kit, ax: Axis, at: number, a: number, b: number, holes: Hole[]) {
  const height = CEILING - FLOOR;
  const half = 0.2 / 2;
  const levels = [...new Set([0, height, WAIST, ...holes.flatMap(h => [h[2], h[3]])])]
    .filter(v => v >= 0 && v <= height)
    .sort((p, q) => p - q);
  for (let n = 1; n < levels.length; n++) {
    const low = levels[n - 1];
    const high = levels[n];
    const c = low < WAIST ? jade : cream;
    const cuts = holes
      .filter(h => h[2] < high - 1e-6 && h[3] > low + 1e-6)
      .map(h => [h[0] - h[1] / 2, h[0] + h[1] / 2])
      .sort((p, q) => p[0] - q[0]);
    let u = a;
    for (const [p, q] of [...cuts, [b, b]]) {
      if (p - u > 0.01) {
        const [y0, y1] = [FLOOR + low, FLOOR + high];
        if (ax === 'x') k.span(u, y0, at - half, p, y1, at + half, c, { off: true });
        else k.span(at - half, y0, u, at + half, y1, p, c, { off: true });
      }
      u = Math.max(u, q);
    }
  }
}

/** A coach from x = 2 to 19 on a side of the middle, measured by `u` from its inner end out to its cab. */
class Coach {
  readonly k: Kit;
  readonly s: number;
  constructor(k: Kit, s: number) {
    this.k = k;
    this.s = s;
  }
  x(u: number) {
    return this.s * (2 + u);
  }
  box([u0, u1]: Range, [y0, y1]: Range, [z0, z1]: Range, c: string, f: Finish = { deco: true }) {
    const a = this.x(u0);
    const b = this.x(u1);
    this.k.span(Math.min(a, b), y0, Math.min(z0, z1), Math.max(a, b), y1, Math.max(z0, z1), c, f);
  }
}

/** How far along the windows of a side are: evenly spaced, but not by its doors. */
function windowsOf(doors: number[]) {
  const windows: number[] = [];
  for (let u = 1.1; u < 16.4; u += 1.45) {
    if (doors.every(d => Math.abs(u - d) > 1.25)) windows.push(u);
  }
  return windows;
}

/** One long side with its windows, and doors with steps up to them. Gold lines run between the doors. */
function longSide(coach: Coach, side: number) {
  const { k } = coach;
  const doors = DOORS[side];
  const windows = windowsOf(doors);
  const west = Math.min(coach.x(0), coach.x(LENGTH));
  const east = Math.max(coach.x(0), coach.x(LENGTH));
  wall(k, 'x', side * 2.2, west, east, [
    ...doors.map((d): Hole => [coach.x(d), 1.3, 0, 2.15]),
    ...windows.map((u): Hole => [coach.x(u), 1, 1.25, 2.25]),
  ]);
  const gaps = doors.map(d => [coach.x(d) - 0.8, coach.x(d) + 0.8]).sort((p, q) => p[0] - q[0]);
  let a = west;
  for (const [p, q] of [...gaps, [east, 0]]) {
    if (p > a) {
      k.deco(p - a, 0.06, 0.04, gold, (a + p) / 2, FLOOR + 1.13, side * 2.32);
      k.deco(p - a, 0.05, 0.04, gold, (a + p) / 2, CEILING - 0.16, side * 2.32);
    }
    a = q;
  }
  const box = coach.box.bind(coach);
  const face = side * 2.3;
  for (const u of windows) {
    box([u - 0.58, u + 0.58], [FLOOR + 1.18, FLOOR + 1.25], [face - 0.06, face + 0.06], timberDark);
    box([u - 0.58, u + 0.58], [FLOOR + 2.25, FLOOR + 2.3], [face - 0.05, face + 0.05], gold);
  }
  for (const d of doors) {
    for (const e of both)
      box([d + e * 0.7 - 0.05, d + e * 0.7 + 0.05], [FLOOR, FLOOR + 2.25], [face - 0.05, face + 0.05], gold);
    box([d - 0.75, d + 0.75], [0, 0.25], [face, side * 2.72], timberDark, {});
    box([d - 0.75, d + 0.75], [0.22, 0.26], [side * 2.68 - 0.04, side * 2.68 + 0.04], gold);
  }
}

/** Benches along a wall, broken at the doors and before the cab. */
function benches(coach: Coach, side: number) {
  const [z0, z1] = side > 0 ? [1.55, 2.1] : [-2.1, -1.55];
  const box = coach.box.bind(coach);
  const back = side * 2.02;
  let u = 0.5;
  for (const [p, q] of [...DOORS[side].map(d => [d - 0.85, d + 0.85]), [15, 15]].sort((m, n) => m[0] - n[0])) {
    if (p - u > 0.8) {
      box([u, p], [FLOOR, FLOOR + 0.35], [z0, z1], timberDark, {});
      box([u, p], [FLOOR + 0.35, FLOOR + 0.48], [z0, z1], SEAT, {});
      box([u, p], [FLOOR + 0.48, FLOOR + 1.15], [back - 0.05, back + 0.05], SEAT);
      box([u, p], [FLOOR + 1.15, FLOOR + 1.2], [back - 0.06, back + 0.06], gold);
    }
    u = Math.max(u, q);
  }
}

/** Ceiling brackets carry the luggage racks and the strap rail along one side. */
function racksAndStraps(coach: Coach, side: number) {
  const box = coach.box.bind(coach);
  const rail = side * 1.05;
  for (const v of [0.5, 5.5, 10.5, 15.5]) {
    box([v - 0.03, v + 0.03], [CEILING - 0.25, CEILING - 0.2], [side, side * 2.1], gold);
    box([v - 0.03, v + 0.03], [CEILING - 0.2, CEILING - 0.04], [side * 1.02, side * 1.08], gold);
  }
  for (const v of [1.7, 2.0]) box([0.4, 15.6], [FLOOR + 2.32, FLOOR + 2.36], [side * v - 0.02, side * v + 0.02], gold);
  box([0.4, 15.6], [CEILING - 0.28, CEILING - 0.25], [rail - 0.02, rail + 0.02], gold);
  for (let v = 1.2; v < 15.4; v += 0.7) {
    box([v - 0.015, v + 0.015], [CEILING - 0.52, CEILING - 0.26], [rail - 0.015, rail + 0.015], cream);
    box([v - 0.06, v + 0.06], [CEILING - 0.64, CEILING - 0.52], [rail - 0.012, rail + 0.012], cream);
  }
}

function bogies(coach: Coach, side: number) {
  const { k } = coach;
  const box = coach.box.bind(coach);
  for (const b of [2.6, 14.4]) {
    box([b - 1.3, b + 1.3], [0.1, 0.42], [side * 2.3, side * 2.36], RUST);
    for (const e of both) disc(k, 'z', coach.x(b + e * 0.8), 0.34, side * 2.38, 0.3, 0.05, '#6b2a24', {}, 4);
    for (const e of both) box([b + e * 0.8 - 0.06, b + e * 0.8 + 0.06], [0.28, 0.4], [side * 2.4, side * 2.42], gold);
  }
}

/** The line's crest, and lanterns hung under the eaves for the festival, clear of the doors. */
function sideDressing(coach: Coach, side: number) {
  const { k } = coach;
  const crest = coach.x(8.5);
  disc(k, 'z', crest, FLOOR + 0.65, side * 2.32, 0.34, 0.04, gold, {}, 5);
  disc(k, 'z', crest, FLOOR + 0.65, side * 2.34, 0.24, 0.04, verm, {}, 4);
  star(k, 'z', crest, FLOOR + 0.81, side * 2.36, 0.2, 0.02, cream);
  for (const v of [1.8, 5.2, 8.6, 12, 15.4]) {
    if (DOORS[side].some(d => Math.abs(v - d) < 0.5)) continue;
    coach.box([v - 0.04, v + 0.04], [CEILING + 0.02, CEILING + 0.08], [side * 2.4, side * 2.55], lacquer);
    const light = v === 5.2 || v === 12;
    hung(k, coach.x(v), CEILING + 0.02, side * 2.5, 0.23, 0.14, { mon: 0, light });
  }
}

/** The roof, arched in steps, the ceiling under it and its lamps. */
function coachRoof(coach: Coach) {
  const { k } = coach;
  const box = coach.box.bind(coach);
  for (const [w, y0, y1] of [
    [4.84, CEILING, CEILING + 0.18],
    [4.2, CEILING + 0.18, CEILING + 0.36],
    [3.2, CEILING + 0.36, CEILING + 0.5],
    [1.8, CEILING + 0.5, CEILING + 0.6],
  ])
    box([-0.1, 17.1], [y0, y1], [-w / 2, w / 2], ink, { off: true });
  for (const z of both) box([-0.1, 17.1], [CEILING - 0.05, CEILING + 0.02], [z * 2.42 - 0.03, z * 2.42 + 0.03], gold);
  for (const v of [3, 7, 11, 15]) box([v - 0.35, v + 0.35], [CEILING + 0.6, CEILING + 0.8], [-0.3, 0.3], inkDark);
  box([0.2, 16.8], [CEILING - 0.04, CEILING], [-2.1, 2.1], cream);
  for (const v of [4, 12]) {
    box([v - 0.6, v + 0.6], [CEILING - 0.1, CEILING - 0.04], [-0.2, 0.2], LAMP, { deco: true, glow: true });
    k.lamp(coach.x(v), CEILING - 0.15, 0, 7);
  }
  for (const v of [2.2, 8, 13.8]) hung(k, coach.x(v), CEILING - 0.04, 0, 0.17, 0.13, { mon: 2, light: false });
}

/** The inner end has a door onto the gap, framed by its bellows. */
function innerEnd(coach: Coach) {
  const { k } = coach;
  const box = coach.box.bind(coach);
  wall(k, 'z', coach.x(0.1), -2.1, 2.1, [
    [0, 1.2, 0, 2.15],
    [-1.45, 0.8, 1.25, 2.15],
    [1.45, 0.8, 1.25, 2.15],
  ]);
  for (const z of both) box([-0.3, 0], [FLOOR, FLOOR + 2.5], [z * 0.75 - 0.12, z * 0.75 + 0.12], '#2b2b31');
  box([-0.3, 0], [FLOOR + 2.3, FLOOR + 2.5], [-0.75, 0.75], '#2b2b31');
  box([-0.4, 0], [0.3, 0.55], [-0.15, 0.15], RUST);
  for (const z of both) k.deco(0.06, 0.14, 0.14, TAIL_LAMP, coach.x(-0.02), 0.85, z * 1.7, glow);
}

/** The outside of the cab: three windows, a round headboard, a headlamp and buffers. */
function cabFront(coach: Coach) {
  const { k } = coach;
  const X = (u: number) => coach.x(u);
  const box = coach.box.bind(coach);
  wall(k, 'z', X(16.9), -2.1, 2.1, [
    [-1.4, 1, 1.15, 2.15],
    [0, 1.15, 1.15, 2.2],
    [1.4, 1, 1.15, 2.15],
  ]);
  for (const z of both) {
    k.deco(0.42, 1.2, 0.42, jade, X(16.88), FLOOR, z * 2.12, { ry: Q });
    k.deco(0.42, CEILING - FLOOR - 1.2, 0.42, cream, X(16.88), FLOOR + 1.2, z * 2.12, { ry: Q });
    k.deco(0.08, 0.14, 0.14, TAIL_LAMP, X(17.04), 0.85, z * 1.6, glow);
    k.deco(0.08, 0.14, 0.14, LAMP, X(17.04), 1.1, z * 1.6, glow);
  }
  k.deco(0.06, 0.05, 4.2, gold, X(17.02), FLOOR + 1.13, 0);
  k.deco(0.06, 0.05, 4.2, gold, X(17.02), CEILING - 0.16, 0);
  disc(k, 'x', X(17.03), FLOOR + 0.62, 0, 0.46, 0.06, gold, {}, 6);
  disc(k, 'x', X(17.06), FLOOR + 0.62, 0, 0.36, 0.05, verm, {}, 5);
  chochin(k, X(17.12), FLOOR + 0.6, 0, 0.12, { mon: 0, light: false });
  for (const z of both) k.deco(0.04, 0.12, 0.1, verm, X(17.1), FLOOR + 0.84, z * 0.12, { rx: z * 0.35 });
  k.deco(0.06, 0.24, 1.5, lacquer, X(17.02), CEILING - 0.4, 0);
  k.deco(0.07, 0.15, 1.3, LAMP, X(17.03), CEILING - 0.36, 0, glow);
  disc(k, 'x', X(17.04), CEILING + 0.3, 0, 0.22, 0.1, gold, {}, 4);
  disc(k, 'x', X(17.09), CEILING + 0.3, 0, 0.15, 0.06, '#fffbe8', glow, 3);
  k.lamps.push({ x: X(17.3), y: CEILING + 0.3, z: 0, i: 6, night: true });
  box([17, 17.35], [0.12, 0.5], [-2.2, 2.2], lacquer);
  for (const z of both) box([17.35, 17.55], [0.22, 0.42], [z * 1.5 - 0.12, z * 1.5 + 0.12], STEEL);
  box([17.35, 17.6], [0.2, 0.36], [-0.15, 0.15], STEEL);
  for (const z of both) {
    box([16.98, 17.09], [FLOOR + 2.05, FLOOR + 2.13], [z * 0.83, z * 0.92], lacquer);
    link(k, [X(17.05), FLOOR + 2.1, z * 0.9], [X(17.07), FLOOR + 1.6, z * 0.75], 0.03, 0.03, lacquer);
  }
}

function driversDesk(coach: Coach) {
  const { k } = coach;
  const X = (u: number) => coach.x(u);
  const box = coach.box.bind(coach);
  box([16.05, 16.78], [FLOOR, FLOOR + 0.95], [-2.1, -0.9], timberDark, { off: true });
  box([16.05, 16.78], [FLOOR + 0.95, FLOOR + 1], [-2.1, -0.9], gold);
  for (const v of [-1.8, -1.45, -1.1]) k.deco(0.12, 0.08, 0.12, LAMP, X(16.6), FLOOR + 1, v, glow);
  link(k, [X(16.4), FLOOR + 1, -1.3], [X(16.4), FLOOR + 1.25, -1.3], 0.05, 0.05, gold);
  box([16.37, 16.43], [FLOOR + 1, FLOOR + 1.18], [-1.73, -1.67], lacquer);
  disc(k, 'x', X(16.4), FLOOR + 1.3, -1.7, 0.16, 0.04, gold, {}, 3);
}

/** A coach on a side, with its driver's cab at the outer end. */
function coach(k: Kit, s: number) {
  const it = new Coach(k, s);
  it.box([0, LENGTH], [0, FLOOR], [-2.3, 2.3], '#2c2a30', {});
  it.box([0.2, 16.8], [FLOOR, FLOOR + 0.02], [-2.1, 2.1], '#8a5a3a');
  for (const side of both) {
    longSide(it, side);
    benches(it, side);
    racksAndStraps(it, side);
    bogies(it, side);
    sideDressing(it, side);
  }
  coachRoof(it);
  innerEnd(it);
  cabFront(it);
  driversDesk(it);
}

/** Ballast, sleepers and steel rails right across the map, under everything. */
function track(k: Kit, l: number) {
  k.deco(l, 0.04, 3.6, '#7f7668', 0, 0, 0);
  k.deco(l, 0.08, 3.0, '#958b7c', 0, 0, 0);
  for (let x = -l / 2 + 0.5; x < l / 2; x++)
    k.deco(0.3, 0.1, 2.5, Math.floor(x) % 2 ? '#5a3d2b' : '#63442f', x, 0.06, 0);
  for (const z of both) {
    k.deco(l, 0.05, 0.18, STEEL, 0, 0.16, z * 0.72);
    k.deco(l, 0.1, 0.07, '#5d5f68', 0, 0.21, z * 0.72);
    k.deco(l, 0.05, 0.11, '#d5d9e0', 0, 0.31, z * 0.72);
    for (let x = -Math.floor(l / 24) * 12; x < l / 2; x += 12) k.deco(0.5, 0.1, 0.16, STEEL, x, 0.19, z * 0.72);
  }
}

/** The last luggage, which porters have left on a low trolley outside a coach. */
function trolley(k: Kit, x: number, s: number) {
  k.off(3.6, 0.57, 2, inkDark, x, 0, 0);
  k.deco(3.8, 0.16, 2.15, verm, x, 0.41, 0);
  for (const end of both) {
    for (const side of both) {
      disc(k, 'z', x + end * 1.2, 0.37, side * 1.03, 0.31, 0.13, lacquer);
      k.deco(0.16, 0.16, 0.16, gold, x + end * 1.2, 0.29, side * 1.04);
    }
  }
  for (const end of both) bag(k, x + s * end * 0.85, 0.57, 0, 1.65, 0.8, 1.7, end > 0 ? timber : jade, gold);
  bag(k, x, 1.37, 0, 2.4, 0.74, 1.5, vermDark, gold);
}

piece('Landmarks', 'ground', 'Lantern train', { l: num(124, 40, 320, 2) }, (k, { l }) => {
  track(k, l);
  for (const s of both) {
    coach(k, s);
    for (let x = 48; x < l / 2 - 4; x += 36) trolley(k, s * x, s);
  }
});
