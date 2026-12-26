// One of paintball-light.ts's workers: takes on corners and rows of ground until nobody has any left. Imports nothing
// big, such as three.js or the maps, so that a dozen of them start in no time.
import { parentPort } from 'node:worker_threads';
import { UP } from '../../engine/bake/sides.ts';
import type { Surfaces, TraceJob } from './job.ts';
import { facing, light, trace, traceThrough } from './trace.ts';

const CORNERS_AT_ONCE = 256;
/** How far off a surface its light is traced, and how far in from its corners, in metres. */
const OFF = 0.008;
const INSET = 0.045;

/** The next numbers nobody has taken yet, up to `count` of them, until there are none. */
function* takeTurns(job: TraceJob, which: number, atOnce: number, count: number) {
  for (;;) {
    const from = Atomics.add(job.next, which, atOnce);
    if (from >= count) return;
    yield [from, Math.min(from + atOnce, count)];
  }
}

const unit = (byte: number) => (byte <= -127 ? -1 : byte / 127);
/** Which side of a box a normal is, or -1 if it leans. */
function sideOf(nx: number, ny: number, nz: number) {
  if (ny === 0 && nz === 0 && Math.abs(nx) === 1) return nx > 0 ? 0 : 1;
  if (nx === 0 && nz === 0 && Math.abs(ny) === 1) return ny > 0 ? 2 : 3;
  if (nx === 0 && ny === 0 && Math.abs(nz) === 1) return nz > 0 ? 4 : 5;
  return -1;
}
/** A little way from a corner towards the one across, as light at the very edge would be from behind what it touches. */
const insideOf = (corner: number, across: number, normal: number) => {
  const d = across - corner;
  return corner + Math.sign(d) * Math.min(INSET, Math.abs(d) * 0.2) + normal * OFF;
};
/** Light as a byte, darker shades getting more of them. */
const asByte = (value: number) => Math.min(255, Math.round(Math.sqrt(value * 0.5) * 255));

function traceCorner(s: Surfaces, i: number, out: Uint8Array) {
  const at = i * 3;
  const across = (s.opposite ? s.opposite[i] : i ^ 2) * 3;
  const nx = unit(s.normal[i * 4]);
  const ny = unit(s.normal[i * 4 + 1]);
  const nz = unit(s.normal[i * 4 + 2]);
  const side = sideOf(nx, ny, nz);
  trace(
    insideOf(s.position[at], s.position[across], nx),
    insideOf(s.position[at + 1], s.position[across + 1], ny),
    insideOf(s.position[at + 2], s.position[across + 2], nz),
    side,
    side < 0 ? facing(nx, ny, nz) : null,
  );
  const lit = (n: number, traced: number) =>
    asByte((s.colour[i * 4 + n] / 65535) * (traced + 2 * (s.lamp[i * 4 + n] / 255)));
  out[at] = lit(0, light.r);
  out[at + 1] = lit(1, light.g);
  out[at + 2] = lit(2, light.b);
}

function traceGround({ grid, density, groundLight }: TraceJob, row: number) {
  const { w, d, h } = grid;
  const across = w * density;
  const z = (row + 0.5) * (1 / density) - d * 0.5;
  const cells = Math.floor(z + d * 0.5) * w;
  for (let i = 0; i < across; i++) {
    const x = (i + 0.5) * (1 / density) - w * 0.5;
    trace(x, h[cells + Math.floor(x + w * 0.5)] + OFF, z, UP, null);
    const at = (row * across + i) * 4;
    groundLight[at] = asByte(light.r);
    groundLight[at + 1] = asByte(light.g);
    groundLight[at + 2] = asByte(light.b);
    groundLight[at + 3] = 255;
  }
}

function run(job: TraceJob) {
  traceThrough(job);
  for (const [from, to] of takeTurns(job, 0, CORNERS_AT_ONCE, job.surfaces.count)) {
    for (let i = from; i < to; i++) traceCorner(job.surfaces, i, job.surfaceLight);
  }
  for (const [row] of takeTurns(job, 1, 1, job.grid.d * job.density)) traceGround(job, row);
}

const port = parentPort!;
port.on('message', (job: TraceJob) => {
  run(job);
  port.postMessage(0);
});
