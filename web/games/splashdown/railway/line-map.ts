// The railway on the map: the whole line, and the train on it.
import type { Pin } from '../screen/minimap.ts';
import { CARS, type Frame } from './cars.ts';
import { LENGTH, newOn, on } from './line.ts';
import type { Livery } from './paint.ts';

/** Metres between the points the line is drawn through. */
const APART = 4;
const line: Pin = { x: 0, z: 0, c: '#fbf0d8', kind: 'line', wide: 2.2, dash: [3.4, 2.6] };
function wholeLine(): Path2D {
  const path = new Path2D();
  const spot = newOn();
  for (let s = 0; s < LENGTH; s += APART) {
    on(s, spot);
    if (s) path.lineTo(spot.x, spot.z);
    else path.moveTo(spot.x, spot.z);
  }
  path.closePath();
  return path;
}
/** The cars from one to before another. */
function carsPath(frames: readonly Frame[], from: number, to: number) {
  const path = new Path2D();
  for (let i = from; i < to; i++) {
    const f = frames[i];
    const { half } = CARS[i];
    path.moveTo(f.x + f.fx * half, f.z + f.fz * half);
    path.lineTo(f.x - f.fx * half, f.z - f.fz * half);
  }
  return path;
}
export function railwayPins(frames: readonly Frame[], paint: Livery): Pin[] {
  line.path ??= wholeLine();
  return [
    line,
    { x: 0, z: 0, c: paint.coach, kind: 'line', wide: 6, path: carsPath(frames, 1, CARS.length) },
    { x: 0, z: 0, c: paint.line, kind: 'line', wide: 7, path: carsPath(frames, 0, 1) },
  ];
}
