// What of a cable car stops paint: its floor, its roof and the sides up to someone's waist. People go by step.ts
// instead, as it never meets the ground.
import { CAR, MAST, carAt, newCar, type Car, type Rides } from './lines.ts';

/** The car from outside: half its length and width. */
export const LONG = CAR.l + 0.36;
export const WIDE = CAR.w + 0.36;
/** Half the width of its gates. */
export const GATE = 0.95;
/** From the middle of its floor: across to the right, up, and ahead, low corner then high. */
const SOLID = [
  [-WIDE, -0.4, -LONG, WIDE, 0, LONG],
  [-WIDE - 0.15, CAR.roof, -LONG - 0.15, WIDE + 0.15, CAR.roof + 0.4, LONG + 0.15],
  [-WIDE, 0, LONG - 0.1, WIDE, CAR.side, LONG],
  [-WIDE, 0, -LONG, WIDE, CAR.side, -LONG + 0.1],
  ...[-1, 1].flatMap(s =>
    [
      [0, GATE],
      [GATE, LONG],
      [-LONG, -GATE],
    ].map(([a, b], i) => [s > 0 ? WIDE - 0.1 : -WIDE, 0, i ? a : -GATE, s > 0 ? WIDE : -WIDE + 0.1, CAR.side, b]),
  ),
];
/** Which of those are its gates. */
const isGate = (i: number) => i === 4 || i === 7;
const at: Car = newCar();
/** How far along a ball's way this tick, 0 to 1, it meets one of the cars, or null. */
export function hitCar(
  all: Rides,
  tick: number,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
): number | null {
  let best: number | null = null;
  for (const line of all.cables) {
    if (ox < line.x0 || ox > line.x1 || oz < line.z0 || oz > line.z1) continue;
    for (const p of line.pylons) {
      const x = p.x - ox;
      const z = p.z - oz;
      const l = dx * dx + dz * dz;
      const u = l && (x * dx + z * dz) / l;
      const nx = x - dx * u;
      const nz = z - dz * u;
      if (
        u >= 0 &&
        u <= 1 &&
        nx * nx + nz * nz < MAST * MAST &&
        oy + dy * u < p.y + CAR.rope &&
        (best === null || u < best)
      )
        best = u;
    }
    for (const c of [0, 1] as const) {
      carAt(line, c, tick, at);
      const x = ox - at.x;
      const y = oy - at.y;
      const z = oz - at.z;
      const long = Math.abs(dx) + Math.abs(dy) + Math.abs(dz) + 3.4;
      if (x * x + y * y + z * z > long * long) continue;
      const g = z * at.dx - x * at.dz;
      const f = x * at.dx + z * at.dz;
      const dg = dz * at.dx - dx * at.dz;
      const df = dx * at.dx + dz * at.dz;
      for (let i = 0; i < SOLID.length; i++) {
        if (at.open && isGate(i)) continue;
        const q = SOLID[i];
        let a = 0;
        let e = 1;
        for (let n = 0; n < 3 && a <= e; n++) {
          const o = n === 0 ? g : n === 1 ? y : f;
          const d = n === 0 ? dg : n === 1 ? dy : df;
          if (d < 1e-9 && d > -1e-9) {
            if (o < q[n] || o > q[n + 3]) e = -1;
            continue;
          }
          const p = (q[n] - o) / d;
          const r = (q[n + 3] - o) / d;
          a = Math.max(a, Math.min(p, r));
          e = Math.min(e, Math.max(p, r));
        }
        if (a <= e && (best === null || a < best)) best = a;
      }
    }
  }
  return best;
}
