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

/**
 * From every door to the nearest one already reached, which leaves each side of the fjord joined up with no way round
 * twice.
 */
function paths(): Pts[] {
  const all: Pts[] = [];
  for (const side of [-1, 1]) {
    const left = [
      ...land.houses(),
      ...land.quays().map(q => ({ x: q.x - Math.sin(q.yaw) * 4, z: q.z - Math.cos(q.yaw) * 4 })),
      ...[land.CHURCH, land.LIGHT].map(p => ({ x: p.x, z: p.z })),
    ]
      .filter(p => (p.x - land.fjord(p.z)) * side > 0)
      .map(p => ({ x: p.x, z: p.z, d: Infinity, to: null as { x: number; z: number } | null }));
    let at = left.shift();
    while (at) {
      let best = -1;
      left.forEach((p, i) => {
        const d =
          Math.hypot(p.x - at!.x, p.z - at!.z) + 2 * Math.abs(land.ground(p.x, p.z) - land.ground(at!.x, at!.z));
        if (d < p.d) {
          p.d = d;
          p.to = at!;
        }
        if (best < 0 || p.d < left[best].d) best = i;
      });
      const next = best < 0 ? undefined : left.splice(best, 1)[0];
      if (next?.to && next.d < 95) {
        const a = next.to;
        const n = Math.ceil(Math.hypot(next.x - a.x, next.z - a.z) / 4);
        const pts: Pts = [];
        for (let i = 0; i <= n; i++) {
          const f = i / n;
          const k = Math.sin(f * Math.PI) * 7;
          const x = a.x + (next.x - a.x) * f;
          const z = a.z + (next.z - a.z) * f;
          pts.push([
            x + (land.lumps(x * 0.05, z * 0.05) - 0.48) * k * 2,
            z + (land.lumps(z * 0.05 + 9, x * 0.05) - 0.48) * k * 2,
          ]);
        }
        all.push(pts);
      }
      at = next;
    }
  }
  return all;
}

const ACROSS = 640;
const REACH = 8;
/**
 * How near each place is to a path (red) and to a stream (green), from 0 at REACH metres off to 1 on it, and which
 * field it is in (blue) and how far across that (alpha).
 */
export class Marks {
  readonly tex: DataTexture;
  private d = new Uint8Array(ACROSS * ACROSS * 4);
  constructor() {
    const { d } = this;
    const unit = land.SIZE / ACROSS;
    const cells = (x0: number, x1: number, z0: number, z1: number, f: (x: number, z: number, o: number) => void) => {
      const i0 = clamp(Math.floor((x0 + land.HALF) / unit), 0, ACROSS - 1);
      const i1 = clamp(Math.ceil((x1 + land.HALF) / unit), 0, ACROSS - 1);
      const j0 = clamp(Math.floor((z0 + land.HALF) / unit), 0, ACROSS - 1);
      const j1 = clamp(Math.ceil((z1 + land.HALF) / unit), 0, ACROSS - 1);
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++)
          f((i + 0.5) * unit - land.HALF, (j + 0.5) * unit - land.HALF, (j * ACROSS + i) * 4);
      }
    };
    const line = (pts: Pts, chan: number, most: (k: number) => number) => {
      for (let k = 1; k < pts.length; k++) {
        const [ax, az] = pts[k - 1];
        const [bx, bz] = pts[k];
        const ux = bx - ax;
        const uz = bz - az;
        const l = ux * ux + uz * uz || 1;
        const far = REACH * most(k / pts.length);
        cells(
          Math.min(ax, bx) - far,
          Math.max(ax, bx) + far,
          Math.min(az, bz) - far,
          Math.max(az, bz) + far,
          (x, z, o) => {
            const f = clamp(((x - ax) * ux + (z - az) * uz) / l, 0, 1);
            const n = 255 * (1 - Math.hypot(x - ax - ux * f, z - az - uz * f) / far);
            if (n > d[o + chan]) d[o + chan] = n;
          },
        );
      }
    };
    for (const p of paths()) line(p, 0, () => 1);
    for (const s of streams()) line(s.pts, 1, f => Math.max(0.5, s.wide * (0.4 + 1.2 * Math.sqrt(f))));
    FIELDS.forEach((f, n) => {
      const c = Math.cos(f.yaw);
      const s = Math.sin(f.yaw);
      const r = Math.hypot(f.long, f.wide);
      cells(f.x - r, f.x + r, f.z - r, f.z + r, (x, z, o) => {
        const u = (x - f.x) * c - (z - f.z) * s;
        const v = (x - f.x) * s + (z - f.z) * c;
        if (Math.abs(u) < f.long && Math.abs(v) < f.wide) {
          d[o + 2] = 60 * (n + 1);
          d[o + 3] = 255;
        }
      });
    });
    const tex = (this.tex = new DataTexture(d, ACROSS, ACROSS, RGBAFormat));
    tex.minFilter = tex.magFilter = LinearFilter;
    tex.needsUpdate = true;
  }
  /** Whether nothing should grow there. */
  bare(x: number, z: number) {
    const o =
      (clamp(Math.floor(((z + land.HALF) / land.SIZE) * ACROSS), 0, ACROSS - 1) * ACROSS +
        clamp(Math.floor(((x + land.HALF) / land.SIZE) * ACROSS), 0, ACROSS - 1)) *
      4;
    const { d } = this;
    // Nor within reach of a fence.
    return (
      d[o] > 175 ||
      d[o + 1] > 40 ||
      FIELDS.some(f => {
        const c = Math.cos(f.yaw);
        const s = Math.sin(f.yaw);
        const a = x - f.x;
        const b = z - f.z;
        return Math.abs(a * c - b * s) < f.long + 3 && Math.abs(a * s + b * c) < f.wide + 3;
      })
    );
  }
}
