// Works out where feet can get to, with the real limits of body.ts, in slices.
import { EDGE } from '../numbers.ts';
import type { World } from '../world.ts';
import { drain, gridStart, keepSnug, Nav } from './graph.ts';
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
  const kept = yield* ways.sets.done();
  const { count } = places;
  const xi = places.xi.slice(0, count);
  const zi = places.zi.slice(0, count);
  yield;
  const nav = new Nav({
    world: w,
    grid,
    count,
    xi,
    zi,
    yi: places.yi.slice(0, count),
    heights: places.heights.slice(0, places.heightCount),
    low: places.low.slice(0, count),
    off: places.off.slice(0, count),
    wet: ways.wet,
    column: places.column,
    ways: kept,
    climbs: ways.climbs,
  });
  keepSnug(nav, ways.snug);
  return nav;
}
