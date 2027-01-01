// Makes a map's data into a world: its boxes sorted by the ground they are over, so that questions about it are quick.
import { finish } from '../../kit/steps.ts';
import type { Box, Car, ByColumn, World, WorldData } from '../world.ts';

/** How far over a metre's edge a box may be before it is in the next metre too. */
const TOUCH = 0.01;
/** Boxes gone through between one step and the next. */
const BOXES = 8192;

/** The metres of the ground from one place to another, on a map with its middle at 0. */
type Span = { x0: number; x1: number; z0: number; z1: number };
const spanOf = (q: Box, w: number, d: number, pad: number): Span => ({
  x0: Math.max(0, Math.floor(q.x0 + w / 2 - pad)),
  x1: Math.min(w - 1, Math.floor(q.x1 + w / 2 + pad)),
  z0: Math.max(0, Math.floor(q.z0 + d / 2 - pad)),
  z1: Math.min(d - 1, Math.floor(q.z1 + d / 2 + pad)),
});

/** Those of the boxes that count, by every metre of ground they are over, each metre's in the boxes' own order. */
function* byColumn(
  boxes: Box[],
  w: number,
  d: number,
  pad: number,
  counts: (q: Box) => boolean,
): Generator<void, ByColumn> {
  const start = new Int32Array(w * d + 1);
  const spans: [id: number, at: Span][] = [];
  for (const [id, q] of boxes.entries()) {
    if (counts(q)) spans.push([id, spanOf(q, w, d, pad)]);
    if (id % BOXES === BOXES - 1) yield;
  }
  for (const [, s] of spans) {
    for (let z = s.z0; z <= s.z1; z++) {
      for (let x = s.x0; x <= s.x1; x++) start[z * w + x + 1]++;
    }
  }
  yield;
  for (let c = 0; c < w * d; c++) start[c + 1] += start[c];
  yield;
  const ids = new Int32Array(start[w * d]);
  const next = start.slice();
  for (const [id, s] of spans) {
    for (let z = s.z0; z <= s.z1; z++) {
      for (let x = s.x0; x <= s.x1; x++) ids[next[z * w + x]++] = id;
    }
  }
  return { start, ids };
}

export function indexWorld(data: WorldData): World {
  const { w, d, boxes } = data;
  const b = new Float64Array(boxes.length * 6);
  const see = new Uint8Array(boxes.length);
  for (const [i, q] of boxes.entries()) {
    b.set([q.x0, q.y0, q.z0, q.x1, q.y1, q.z1], i * 6);
    see[i] = q.see ? 1 : 0;
  }
  const { start, ids } = finish(byColumn(boxes, w, d, TOUCH, q => !q.deco));
  const cars = new Set<Car>();
  for (const { axle } of boxes) {
    if (axle?.kind === 'train' && axle.track.coaster) cars.add(axle);
  }
  const veils = finish(veilsOf(boxes, w, d));
  const deeps = data.water.filter(q => q.deep);
  // Toward the sun. Azimuth runs clockwise from north, elevation up from the horizon.
  const azimuth = (data.palette.azimuth * Math.PI) / 180;
  const elevation = (data.palette.elevation * Math.PI) / 180;
  return {
    ...data,
    ...(deeps.length ? { deeps } : {}),
    ...(cars.size ? { coaster: [...cars] } : {}),
    ...(veils ? { veils } : {}),
    grid: { start, ids, b, see },
    sun: [Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), -Math.cos(azimuth) * Math.cos(elevation)],
  };
}

/** Every box to hide in, by where it is, worked out a little at a time. */
export function* veilsOf(boxes: Box[], w: number, d: number): Generator<void, ByColumn | undefined> {
  const veils = yield* byColumn(boxes, w, d, 0, q => !!q.veil);
  return veils.ids.length ? veils : undefined;
}

/** Height of the bare ground, ignoring boxes. Flat at 0 outside. */
export function groundAt(w: World, x: number, z: number): number {
  const i = Math.floor(x + w.w / 2);
  const k = Math.floor(z + w.d / 2);
  return i < 0 || k < 0 || i >= w.w || k >= w.d ? 0 : (w.high ?? w.terrain.h)[k * w.w + i];
}

/** How the land lies there, whatever is dug in it. What is upstairs or underground is so by this. */
export function lieAt(w: World, x: number, z: number): number {
  const { lie } = w.terrain;
  const i = Math.floor(x + w.w / 2);
  const k = Math.floor(z + w.d / 2);
  return !lie || i < 0 || k < 0 || i >= w.w || k >= w.d ? 0 : lie[k * w.w + i];
}

/** A map for large teams, with far to go. */
export const isLarge = (w: { w: number; d: number }) => w.w * w.d > 40_000;
