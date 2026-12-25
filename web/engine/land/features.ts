// What a level lays out in the country round it, with all that is worth working out only once.
import type { Feature } from '../surroundings.ts';
import { rgb } from '../../kit/three/color.ts';

export type Point = [x: number, z: number];
type Rgb = readonly number[];
/** The stretches of a line of points, five numbers each: where from, how far on, and one over its length squared. */
type Course = Float64Array;

type Bounds = { x0: number; z0: number; x1: number; z1: number };
/** A feature and the rectangle outside which it changes nothing. */
export type Ready = Feature &
  Bounds & {
    x: number;
    z: number;
    turn: number;
    /** The quarter turns back from the way it faces. */
    back: number;
    stretches?: Course;
    roadRgb?: Rgb;
    cropRgb?: readonly [Rgb, Rgb];
  };
/** A feature of a kind. */
export type Kind<K extends Ready['kind']> = Ready & { kind: K };
type Laid = Extract<Feature, { course: unknown }>;
type Stood = Exclude<Feature, Laid>;

/** Each crop's two colours, a row of one and a row of the other. */
export const CROPS: Record<Kind<'crops'>['crop'], [string, string]> = {
  wheat: ['#e3c25a', '#d4af48'],
  lavender: ['#9a7fc4', '#7fae58'],
  greens: ['#5fa347', '#8bbf58'],
  ploughed: ['#a77a4c', '#94693f'],
  sunflowers: ['#f1c232', '#6ea548'],
};

/** How far to each side of itself a road and a river change the land. */
const ROADSIDE = 4;
const RIVERSIDE = 64;

export const ready = (f: Feature): Ready => (f.kind === 'river' || f.kind === 'road' ? laid(f) : stood(f));

/** One that follows a course. */
function laid(f: Laid): Ready {
  const pad = f.w / 2 + (f.kind === 'road' ? ROADSIDE : RIVERSIDE);
  return {
    ...f,
    x: f.course.reduce((sum, p) => sum + p[0], 0) / f.course.length,
    z: f.course.reduce((sum, p) => sum + p[1], 0) / f.course.length,
    turn: 0,
    back: 0,
    stretches: stretchesOf(f.course),
    x0: Math.min(...f.course.map(p => p[0])) - pad,
    z0: Math.min(...f.course.map(p => p[1])) - pad,
    x1: Math.max(...f.course.map(p => p[0])) + pad,
    z1: Math.max(...f.course.map(p => p[1])) + pad,
    ...(f.kind === 'road' ? { roadRgb: rgb(f.c) } : {}),
  };
}
function stretchesOf(course: Point[]): Course {
  const out = new Float64Array((course.length - 1) * 5);
  for (let i = 1; i < course.length; i++) {
    const [ax, az] = course[i - 1];
    const dx = course[i][0] - ax;
    const dz = course[i][1] - az;
    out.set([ax, az, dx, dz, 1 / (dx * dx + dz * dz || 1)], (i - 1) * 5);
  }
  return out;
}

/** One that stands at a place. */
function stood(f: Stood): Ready {
  const turn = f.turn ?? 0;
  const reach = reachOf(f);
  return {
    ...f,
    turn,
    back: (4 - turn) & 3,
    x0: f.x - reach,
    z0: f.z - reach,
    x1: f.x + reach,
    z1: f.z + reach,
    ...(f.kind === 'crops' ? { cropRgb: [rgb(CROPS[f.crop][0]), rgb(CROPS[f.crop][1])] as const } : {}),
  };
}
function reachOf(f: Stood) {
  switch (f.kind) {
    case 'ridge':
      return f.l / 2 + f.w;
    case 'lake':
      return Math.max(f.w, f.d) / 2 + 60;
    case 'hill':
    case 'mountain':
      return f.r * 1.2;
    case 'village':
      return f.r + 12;
    case 'forest':
    case 'crops':
    case 'mesa':
    case 'towers':
      return Math.hypot(f.w, f.d) / 2 + 12;
    case 'bridge':
      return f.l / 2 + 12;
    default:
      return 10;
  }
}

export const outside = (f: Bounds, x: number, z: number) => x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1;

/** Where a place is as the feature sees it, from its own middle and turned its way. */
export function localX(f: Ready, x: number, z: number) {
  const along = f.back & 1 ? z - f.z : x - f.x;
  return f.back === 1 || f.back === 2 ? -along : along;
}
export function localZ(f: Ready, x: number, z: number) {
  const along = f.back & 1 ? x - f.x : z - f.z;
  return f.back === 2 || f.back === 3 ? -along : along;
}
/** Whether a place is on a feature `w` by `d`, or within `more` of it. */
export const within = (f: Kind<'towers' | 'crops'>, x: number, z: number, more: number) =>
  Math.abs(localX(f, x, z)) < f.w / 2 + more && Math.abs(localZ(f, x, z)) < f.d / 2 + more;

/** How far a place is from the middle of a road or a river. */
export function offCourse(f: Ready, x: number, z: number) {
  const s = f.stretches!;
  let best = Infinity;
  for (let o = 0; o < s.length; o += 5) {
    const ax = s[o];
    const az = s[o + 1];
    const dx = s[o + 2];
    const dz = s[o + 3];
    let t = ((x - ax) * dx + (z - az) * dz) * s[o + 4];
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const ex = x - ax - dx * t;
    const ez = z - az - dz * t;
    const q = ex * ex + ez * ez;
    if (q < best) best = q;
  }
  return Math.sqrt(best);
}
/** How far from its middle a road reaches. A little farther once the blocks are bigger, to leave no gaps in it. */
export const roadReach = (f: Kind<'road'>, out: number) => f.w / 2 + (out > 20 ? 0.5 : 0);
/** Which of a field's two crops grows there. */
export const rowAt = (f: Kind<'crops'>, x: number, z: number) => Math.floor(localZ(f, x, z) / 4) & 1;
