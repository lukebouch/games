// Works out where feet can get to, with the real limits of body.ts, in slices.
import { EDGE } from '../numbers.ts';
import type { World } from '../world.ts';
import { drain, gridStart, keepSnug, type Nav } from './graph.ts';
import { drownedCells, Places, type Grid } from './places.ts';
import { Ways } from './ways.ts';

export const buildNav = (world: World, cell = 0.5): Nav => drain(navSteps(world, cell));

/** Stops often, to be carried on with later. */
export function* navSteps(w: World, cell = 0.5): Generator<void, Nav> {
  const nx = Math.floor((w.w - 2 * EDGE) / cell) + 1;
  const nz = Math.floor((w.d - 2 * EDGE) / cell) + 1;
  const grid: Grid = { cell, nx, nz, ox: gridStart(nx, cell), oz: gridStart(nz, cell) };
  const sceneryBox = Uint8Array.from(w.boxes, q => (q.off ? 1 : 0));
  yield;
  const places = new Places(w, grid, sceneryBox, drownedCells(w));
  yield;
  for (let k = 0; k < nz; k++) {
    places.findRow(k);
    yield;
  }

  const ways = new Ways(w, grid, places);
  yield* ways.findLadders();
  yield* ways.findWater();
  yield* ways.findLevelGround();
  yield;
  for (let k = 0; k < nz; k++) {
    ways.findRow(k);
    yield;
  }
  ways.first[places.count] = ways.count;
  yield;

  const nav: Nav = {
    world: w,
    cell,
    nx,
    nz,
    x: places.x.subarray(0, places.count),
    y: places.y.subarray(0, places.count),
    z: places.z.subarray(0, places.count),
    low: places.low.subarray(0, places.count),
    off: places.off.subarray(0, places.count),
    wet: ways.wet,
    column: places.column,
    first: ways.first,
    to: ways.to.subarray(0, ways.count),
    kind: ways.kind.subarray(0, ways.count),
    cost: ways.cost.subarray(0, ways.count),
    via: ways.via.subarray(0, ways.count),
    duck: ways.duck.subarray(0, ways.count),
  };
  keepSnug(nav, ways.snug);
  return nav;
}
