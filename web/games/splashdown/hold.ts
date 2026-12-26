// The inside of the plane as a little world of its own, so that people walk, jump and crouch in it just as they do on
// the ground, while it carries them along. x is across it and z along it, with the way it goes along -z.
import type { Box, World, WorldData } from '../../engine/world.ts';
import { cast, indexWorld, overlaps } from '../../engine/world.ts';
import type { Solid } from '../../kit/three/camera.ts';
import { BENCH, FREIGHT, HOLD_H, HOLD_L, HOLD_W, LIP, RAMP, planeAt, rampAt, type Flight } from './flight.ts';

const SIZE = 64;
const X = HOLD_W / 2;
const Z = HOLD_L / 2;
function build(shut: boolean): World {
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({
    x0,
    y0,
    z0,
    x1,
    y1,
    z1,
    c: '#000000',
  });
  const boxes = [
    box(-X, -0.4, -Z - 1, X, 0, LIP),
    box(-X - 1, HOLD_H, -Z - 1, X + 1, HOLD_H + 1, LIP),
    // Its sides go halfway along the ramp.
    box(-X - 1, -0.4, -Z - 1, -X, HOLD_H, Z + RAMP / 2),
    box(X, -0.4, -Z - 1, X + 1, HOLD_H, Z + RAMP / 2),
    box(-X, 0, -Z - 1, X, HOLD_H, -Z),
    box(-X, 0, BENCH.z0, -X + BENCH.w, BENCH.h, BENCH.z1),
    box(X - BENCH.w, 0, BENCH.z0, X, BENCH.h, BENCH.z1),
    ...FREIGHT.map(([x, z, w, h, d]) => box(x - w / 2, 0, z - d / 2, x + w / 2, h, z + d / 2)),
    ...(shut ? [box(-X, 0, Z, X, HOLD_H, LIP)] : []),
  ];
  const data: Partial<WorldData> = {
    name: '',
    w: SIZE,
    d: SIZE,
    terrain: { w: SIZE, d: SIZE, h: new Float64Array(SIZE * SIZE).fill(-20), cap: [], soil: [] },
    boxes,
    ladders: [],
    water: [],
    lamps: [],
    flags: [],
    bases: [],
    ceiling: 40,
    palette: { azimuth: 0, elevation: 45 } as WorldData['palette'],
  };
  return indexWorld(data as WorldData);
}
const SHUT = build(true);
const OPEN = build(false);
/** The hold `t` seconds after the plane set off. */
export const holdAt = (t: number) => (rampAt(t) < 1 ? SHUT : OPEN);

/** The hold as a camera on the field meets it, `t` seconds after the plane set off. */
export function around(f: Flight, t: number): Solid {
  const w = holdAt(t);
  const p = planeAt(f, t);
  const s = Math.sin(p.yaw);
  const c = Math.cos(p.yaw);
  const inX = (x: number, z: number) => x * c - z * s;
  const inZ = (x: number, z: number) => x * s + z * c;
  return {
    cast: (x, y, z, dx, dy, dz, max) =>
      cast(w, inX(x - p.x, z - p.z), y - p.y, inZ(x - p.x, z - p.z), inX(dx, dz), dy, inZ(dx, dz), max),
    overlaps(x0, y0, z0, x1, y1, z1) {
      const x = (x0 + x1) / 2 - p.x;
      const z = (z0 + z1) / 2 - p.z;
      const i = inX(x, z);
      const k = inZ(x, z);
      const r = (x1 - x0) / 2;
      return overlaps(w, i - r, y0 - p.y, k - r, i + r, y1 - p.y, k + r);
    },
  };
}
