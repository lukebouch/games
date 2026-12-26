// What marks the ground itself: paths from door to door, streams off the mountains, and fields. All drawn, and hit by
// nothing, so only browsers need to know.
import { DataTexture, LinearFilter, RGBAFormat } from 'three';
import * as land from '../land.ts';
import { clamp } from '../../../kit/math.ts';

/** `yaw` is which way its rows run. Half as long and as wide as it is. */
export type Field = {
  x: number;
  z: number;
  yaw: number;
  long: number;
  wide: number;
  crop: 'rye' | 'greens' | 'hay' | 'sheep';
};
export const FIELDS: readonly Field[] = [
  { x: 122, z: 354, yaw: 2, long: 16, wide: 11, crop: 'greens' },
  { x: 158, z: 348, yaw: 0, long: 17, wide: 12, crop: 'rye' },
  { x: 194, z: 342, yaw: 0, long: 17, wide: 12, crop: 'hay' },
  { x: 176, z: 210, yaw: 1.5, long: 18, wide: 13, crop: 'sheep' },
];
/** A place in a field, `u` along its rows and `v` across, each from -1 to 1. */
export const inField = (f: Field, u: number, v: number): [x: number, z: number] => {
  const c = Math.cos(f.yaw);
  const s = Math.sin(f.yaw);
  return [f.x + c * u * f.long + s * v * f.wide, f.z - s * u * f.long + c * v * f.wide];
};

type Pts = [x: number, z: number][];
/** Downhill from a spring to the sea, the way water would go, though it doesn't turn at once. */
function stream(x: number, z: number): Pts {
  const pts: Pts = [[x, z]];
  for (let i = 0, dx = 0, dz = 0; i < 200 && land.ground(x, z) > -0.5; i++) {
    const gx = land.ground(x + 3, z) - land.ground(x - 3, z);
    const gz = land.ground(x, z + 3) - land.ground(x, z - 3);
    const l = Math.hypot(gx, gz) || 1;
    dx = dx * 0.55 - (gx / l) * 0.45;
    dz = dz * 0.55 - (gz / l) * 0.45;
    const k = Math.hypot(dx, dz) || 1;
    pts.push([(x += (dx / k) * 2.5), (z += (dz / k) * 2.5)]);
  }
  return pts;
}
let water: { pts: Pts; wide: number }[] | null = null;
/**
 * The great fall off the eastern wall, one at the head of the fjord, and a stream through the western houses. Highest
 * first.
 */
export const streams = () =>
  (water ??= [
    { pts: stream(134, -120), wide: 1.3 },
    { pts: stream(140, -30), wide: 1 },
    { pts: stream(-20, -168), wide: 0.8 },
    { pts: stream(-204, 256), wide: 0.45 },
  ]);

type Door = { x: number; z: number };
/** Further than this from every other, a door has no path. */
const FURTHEST = 95;
/** Every door on one side of the fjord, and the end of every quay. */
const doors = (side: number): Door[] =>
  [
    ...land.houses(),
    ...land.quays().map(q => ({ x: q.x - Math.sin(q.yaw) * 4, z: q.z - Math.cos(q.yaw) * 4 })),
    land.CHURCH,
    land.LIGHT,
  ].filter(p => (p.x - land.fjord(p.z)) * side > 0);
/** From one to the other, wandering a little on the way. */
function path(a: Door, b: Door): Pts {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 4);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const f = i / steps;
    const loose = Math.sin(f * Math.PI) * 7;
    const x = a.x + (b.x - a.x) * f;
    const z = a.z + (b.z - a.z) * f;
    return [
      x + (land.lumps(x * 0.05, z * 0.05) - 0.48) * loose * 2,
      z + (land.lumps(z * 0.05 + 9, x * 0.05) - 0.48) * loose * 2,
    ];
  });
}
/**
 * From every door to the nearest one already reached, which leaves each side of the fjord joined up with no way round
 * twice.
 */
function paths(): Pts[] {
  const all: Pts[] = [];
  for (const side of [-1, 1]) {
    const [first, ...rest] = doors(side);
    const left = rest.map(({ x, z }) => ({ x, z, far: Infinity, from: first }));
    let last = first;
    while (left.length) {
      let next = left[0];
      for (const door of left) {
        const climb = Math.abs(land.ground(door.x, door.z) - land.ground(last.x, last.z));
        const far = Math.hypot(door.x - last.x, door.z - last.z) + 2 * climb;
        if (far < door.far) Object.assign(door, { far, from: last });
        if (door.far < next.far) next = door;
      }
      left.splice(left.indexOf(next), 1);
      if (next.far < FURTHEST) all.push(path(next.from, next));
      last = next;
    }
  }
  return all;
}

const ACROSS = 640;
const UNIT = land.SIZE / ACROSS;
const REACH = 8;
/** What each of the four numbers of a pixel says: how near a path, how near a stream, which field, and if any. */
const [PATH, STREAM, FIELD, ANY_FIELD] = [0, 1, 2, 3];
const cell = (at: number) => clamp(Math.floor(at), 0, ACROSS - 1);
/** Where a place is in a field, from its middle: along its rows and across them. */
function within({ x, z, yaw }: Field, px: number, pz: number) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { along: (px - x) * c - (pz - z) * s, across: (px - x) * s + (pz - z) * c };
}
/**
 * How near each place is to a path (red) and to a stream (green), from 0 at REACH metres off to 1 on it, and which
 * field it is in (blue) and whether it is in any (alpha).
 */
export class Marks {
  readonly tex: DataTexture;
  private pixels = new Uint8Array(ACROSS * ACROSS * 4);
  constructor() {
    for (const p of paths()) this.line(p, PATH, () => 1);
    for (const { pts, wide } of streams())
      this.line(pts, STREAM, f => Math.max(0.5, wide * (0.4 + 1.2 * Math.sqrt(f))));
    FIELDS.forEach((field, i) => this.field(field, i));
    this.tex = new DataTexture(this.pixels, ACROSS, ACROSS, RGBAFormat);
    this.tex.minFilter = this.tex.magFilter = LinearFilter;
    this.tex.needsUpdate = true;
  }
  /** Every pixel between two corners, with where the middle of it is and where its numbers are. */
  private each(x0: number, x1: number, z0: number, z1: number, mark: (x: number, z: number, o: number) => void) {
    const left = cell((x0 + land.HALF) / UNIT);
    const right = clamp(Math.ceil((x1 + land.HALF) / UNIT), 0, ACROSS - 1);
    const top = cell((z0 + land.HALF) / UNIT);
    const bottom = clamp(Math.ceil((z1 + land.HALF) / UNIT), 0, ACROSS - 1);
    for (let j = top; j <= bottom; j++) {
      for (let i = left; i <= right; i++)
        mark((i + 0.5) * UNIT - land.HALF, (j + 0.5) * UNIT - land.HALF, (j * ACROSS + i) * 4);
    }
  }
  /** `wide` is how wide it is so far along, from 0 to 1. */
  private line(pts: Pts, channel: number, wide: (f: number) => number) {
    const { pixels } = this;
    for (let k = 1; k < pts.length; k++) {
      const [ax, az] = pts[k - 1];
      const [bx, bz] = pts[k];
      const dx = bx - ax;
      const dz = bz - az;
      const long = dx * dx + dz * dz || 1;
      const reach = REACH * wide(k / pts.length);
      this.each(
        Math.min(ax, bx) - reach,
        Math.max(ax, bx) + reach,
        Math.min(az, bz) - reach,
        Math.max(az, bz) + reach,
        (x, z, o) => {
          const f = clamp(((x - ax) * dx + (z - az) * dz) / long, 0, 1);
          const near = 255 * (1 - Math.hypot(x - ax - dx * f, z - az - dz * f) / reach);
          if (near > pixels[o + channel]) pixels[o + channel] = near;
        },
      );
    }
  }
  private field(field: Field, i: number) {
    const { x: fx, z: fz, long, wide } = field;
    const reach = Math.hypot(long, wide);
    this.each(fx - reach, fx + reach, fz - reach, fz + reach, (x, z, o) => {
      const { along, across } = within(field, x, z);
      if (Math.abs(along) >= long || Math.abs(across) >= wide) return;
      this.pixels[o + FIELD] = 60 * (i + 1);
      this.pixels[o + ANY_FIELD] = 255;
    });
  }
  /** Whether nothing should grow there: on a path, in a stream, or within reach of a fence. */
  bare(x: number, z: number) {
    const o =
      (cell(((z + land.HALF) / land.SIZE) * ACROSS) * ACROSS + cell(((x + land.HALF) / land.SIZE) * ACROSS)) * 4;
    if (this.pixels[o + PATH] > 175 || this.pixels[o + STREAM] > 40) return true;
    return FIELDS.some(field => {
      const { along, across } = within(field, x, z);
      return Math.abs(along) < field.long + 3 && Math.abs(across) < field.wide + 3;
    });
  }
}
