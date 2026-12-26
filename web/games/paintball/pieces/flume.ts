// The flume that carries the falls' water along Rattlesnake Gulch to its mill.
import type { Axis, Kit } from '../../../engine/kit.ts';
import { FOAM, WATER, beam } from '../../../engine/pieces/gulch.ts';
import { BOARD, DARK, TIMBER } from '../../../engine/pieces/parts.ts';
import { num } from '../../../engine/pieces/piece.ts';
import type { TrackPoint } from '../../../engine/world.ts';
import { piece } from './piece.ts';

type Trough = { from: number; to: number; floor: number; v: number; ax?: Axis; legs?: number };
/**
 * A plank trough of water along an axis, its near edge at `v` across it and its bottom at `floor`: on brackets from the
 * wall behind it, or on legs.
 */
export function trough(k: Kit, { from: a, to: b, floor, v, ax = 'x', legs = 0 }: Trough) {
  const at = (u: number, y: number, s: number): TrackPoint => (ax === 'x' ? [u, y, v + s] : [v + s, y, u]);
  const put = (l: number, h: number, w: number, c: string, u: number, y: number, s: number) =>
    ax === 'x' ? k.deco(l, h, w, c, u, y, v + s) : k.deco(w, h, l, c, v + s, y, u);
  put(b - a, 0.08, 0.7, BOARD, (a + b) / 2, floor, 0.45);
  for (const s of [0.12, 0.78]) put(b - a, 0.42, 0.08, TIMBER, (a + b) / 2, floor, s);
  put(b - a, 0.05, 0.6, WATER, (a + b) / 2, floor + 0.26, 0.45);
  for (let u = a + 0.7; u < b - 0.2; u += 2.4) {
    put(0.14, 0.14, 0.9, DARK, u, floor - 0.14, 0.45);
    put(0.1, 0.08, 0.86, DARK, u, floor + 0.42, 0.45);
    for (const s of legs ? [0.1, 0.8] : []) put(0.14, legs, 0.14, TIMBER, u, floor - legs, s);
    beam(k, at(u, floor - (legs || 0.8), 0.06), at(u, floor - 0.14, 0.8), 0.12, DARK);
    if (u + 1.25 <= b) put(0.3, 0.04, 0.16, FOAM, u + 1.1, floor + 0.28, 0.35 + (Math.abs(u * 7) % 3) * 0.1);
  }
}

/**
 * Water from the falls to the mill, to run along the gulch's walls 1.5 m under the rim: the wall is along x behind it.
 * `y` is its floor.
 */
piece(
  'Landmarks',
  'ground',
  'Flume',
  { l: num(12, 4, 30) },
  (k, { l }) => {
    trough(k, { from: -l / 2, to: l / 2, floor: 0, v: 0 });
    k.deco(0.06, 0.9, 0.06, WATER, l / 5, -0.9, 0.3, { breeze: 0.7 });
  },
  -1.5,
);
