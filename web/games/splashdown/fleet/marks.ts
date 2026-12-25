// Water on the fleet, flat against whichever of its sides it hit, until it has dried there as it does on a wall.
import type { Rig } from '../../../kit/three/rig.ts';
import { WET_FOR } from '../../../engine/paintwork.ts';
import { SOAKED } from '../screen/streams.ts';
import type { Spot } from '../parts.ts';
import type { Ship } from './ships.ts';
import { into } from './solid.ts';
import { lies } from './told.ts';

/** Where on it, and which way out of it that side faces. `ball` is which one made it, and `at` when. */
export type Mark = Spot & { ball: number; nx: number; ny: number; nz: number; size: number; at: number };
/** The most kept on one. */
const MOST = 28;
/** Seconds over which one dries. */
const DRIES = 8;

/** A ball has stopped at `at`, `n` being the way back to whoever fired: if that was on one of them, it is wet there. */
export function mark(ships: readonly Ship[], ball: number, at: readonly number[], n: readonly number[], time: number) {
  for (const ship of ships) {
    const on = lies(ship, ship.kind, at, n);
    if (!on || ship.marks.some(m => m.ball === ball)) continue;
    const out = into(ship, n[0], n[1], n[2]);
    ship.marks.push({ ...on, ball, nx: out.x, ny: out.y, nz: out.z, size: 0.26 + (ball % 5) * 0.035, at: time });
    if (ship.marks.length > MOST) ship.marks.shift();
    return;
  }
}
/** Draws those on one, where the rig is. */
export function drawMarks(rig: Rig, { marks, far }: Ship, time: number) {
  while (marks.length && time - marks[0].at > WET_FOR) marks.shift();
  for (const { x, y, z, nx, ny, nz, size, ball, at } of marks) {
    const big = size * Math.min(1, (WET_FOR - time + at) / DRIES);
    rig.push().move(x, y, z);
    if (Math.abs(ny) > Math.abs(nx) && Math.abs(ny) > Math.abs(nz)) rig.rx(Math.PI / 2);
    else if (Math.abs(nx) > Math.abs(nz)) rig.ry(Math.PI / 2);
    rig
      .rz(ball * 1.7)
      .box(big, big * 0.8, 0.05, SOAKED)
      .box(big * 0.55, big * 1.25, 0.056, SOAKED);
    if (far < 1)
      rig
        .box(big * 0.3, big * 0.3, 0.05, SOAKED, big * 0.78, big * 0.4, 0)
        .box(big * 0.22, big * 0.22, 0.05, SOAKED, -big * 0.6, -big * 0.62, 0);
    rig.pop();
  }
}
