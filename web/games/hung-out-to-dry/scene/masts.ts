// The poles washing is hung between, and the rafts they stand on at sea. The lines themselves are in line/hanging.ts.
import { CylinderGeometry, type Vector3 } from 'three';
import * as land from '../land.ts';
import { V, type Parts } from '../plane/parts.ts';
import * as look from './look.ts';

const WOOD = '#8a5a3c';
const ROPED = '#c9a878';
const RED = look.HOUSES[0];
/** From its top down, how long each part of a pole is that isn't bare wood, and what it is painted. */
const PAINTED: readonly (readonly [long: number, color: string])[] = [
  [0.8, RED],
  [0.55, look.ROPE],
  [0.55, ROPED],
  [0.55, look.ROPE],
  [1.1, RED],
  [0.7, look.ROPE],
];
/** Where each pole is: how high its foot is, or no more than 0 at sea, and where its line is tied. */
type Pole = { foot: number; tied: Vector3 };
/** One hung between the bridge's towers has no poles of its own. */
const standsAlone = ({ a, foot }: land.Strung) => a[1] - foot[0] > 14.5 || foot[0] < a[1] - 20;
const poles = (): Pole[] =>
  land
    .strung()
    .filter(standsAlone)
    .flatMap(s => [
      { tied: V(...s.a), foot: s.foot[0] },
      { tied: V(...s.b), foot: s.foot[1] },
    ]);

/** Held up by barrels. */
export function rafts(p: Parts) {
  for (const { foot, tied } of poles()) {
    if (foot > 0) continue;
    p.box(4.6, 0.3, 4.6, '#a77d55', { x: tied.x, y: 0.75, z: tied.z });
    for (const [x, color] of [
      [-1.7, look.HOUSES[2]],
      [1.7, RED],
    ] as const)
      p.cyl(0.55, 0.55, 5, color, { x: tied.x + x, y: 0.25, z: tied.z, rx: Math.PI / 2 }, 10);
  }
}
export function masts(p: Parts) {
  for (const { foot, tied } of poles()) {
    mast(p, tied, foot);
    if (foot > 0) continue;
    for (const side of [-1, 1]) p.pole(V(tied.x + side * 1.9, 0.9, tied.z), V(tied.x, 6, tied.z), 0.12, WOOD, 4, true);
  }
}
/** Thinner toward its top, which is painted in rings, with the line lashed round it. */
function mast(p: Parts, { x, y, z }: Vector3, foot: number) {
  const radius = (at: number) => 0.4 - (0.17 * (at - foot)) / (y - foot);
  const ring = (low: number, high: number, color: string, out = 0) =>
    p.add(new CylinderGeometry(radius(high) + out, radius(low) + out, high - low, 7, 1, true), color, {
      x,
      y: (low + high) / 2,
      z,
    });
  const top = y + 1.3;
  let at = top;
  for (const [long, color] of PAINTED) {
    ring(at - long, at, color, color === ROPED ? 0.09 : 0.012);
    at -= long;
  }
  ring(foot - 1, at, WOOD);
  // Two old lashings, where it has been mended.
  for (const f of [0.3, 0.62]) {
    const low = foot + (at - foot) * f;
    ring(low, low + 0.45, ROPED, 0.05);
  }
  p.ball(0.42, RED, { x, y: top + 0.3, z }, 1);
}
