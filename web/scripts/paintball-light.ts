// npm run daylight [map names...]. Diffuse path tracing for the static daytime field.
// Direct sunlight stays in the shadow map. Bake only the sky, bounced light and stationary lamps.
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import type { BufferGeometry } from 'three';
import { bake, rgb } from '../engine/bake.ts';
import { type Daylight, DENSITY, fieldParts, layout } from '../engine/daylight.ts';
import { byDay } from '../engine/lamps.ts';
import type { World } from '../engine/world.ts';
import { defenseAt, defenseField } from '../games/paintball/maps/defense.ts';
import { FILES } from '../games/paintball/maps/files.ts';
import { worldOf } from '../games/paintball/maps/index.ts';
import { lightGrid } from './paintball-light/grid.ts';
import { shared, type Surfaces } from './paintball-light/job.ts';
import { WorkerPool } from './paintball-light/pool.ts';

/** All the geometry that is lit, one part after another. */
function partsOf(w: World): BufferGeometry[] {
  const baking = bake(w, true);
  let step = baking.next();
  while (!step.done) step = baking.next();
  const { solid, near, mid } = fieldParts(w, step.value);
  return [...solid, ...near, ...mid];
}

function surfacesOf(parts: BufferGeometry[]): Surfaces {
  const counts = parts.map(part => part.getAttribute('position').count);
  const count = counts.reduce((sum, n) => sum + n, 0);
  // Faces have four corners each, so the one across is two on or two back, as long as every part begins with a face.
  const wholeFaces = counts.every(n => n % 4 === 0);
  const surfaces: Surfaces = {
    count,
    position: shared(Float32Array, count * 3),
    normal: shared(Int8Array, count * 4),
    colour: shared(Uint16Array, count * 4),
    lamp: shared(Uint8Array, count * 4),
    opposite: wholeFaces ? null : shared(Int32Array, count),
  };
  let base = 0;
  for (const [n, part] of parts.entries()) {
    const read = (name: string) => part.getAttribute(name).array;
    surfaces.position.set(read('position'), base * 3);
    surfaces.normal.set(read('normal'), base * 4);
    surfaces.colour.set(read('color'), base * 4);
    surfaces.lamp.set(read('light'), base * 4);
    if (surfaces.opposite) for (let i = 0; i < counts[n]; i++) surfaces.opposite[base + i] = base + (i ^ 2);
    base += counts[n];
  }
  return surfaces;
}

const base64 = ({ buffer }: Uint8Array) => Buffer.from(buffer).toString('base64');

async function traceWorld(w: World, pool: WorkerPool): Promise<Daylight> {
  const parts = partsOf(w);
  const surfaces = surfacesOf(parts);
  const surfaceLight = shared(Uint8Array, surfaces.count * 3);
  const groundLight = shared(Uint8Array, w.w * w.d * DENSITY ** 2 * 4);
  await pool.run({
    grid: lightGrid(w),
    surfaces,
    sky: rgb(w.palette.hemiSky),
    sun: rgb(w.palette.sun),
    sunDir: w.sun,
    groundRgb: rgb(w.palette.ground),
    density: DENSITY,
    surfaceLight,
    groundLight,
    next: shared(Int32Array, 2),
  });
  return { layout: layout(parts), surfaces: base64(surfaceLight), ground: base64(groundLight) };
}

const only = process.argv.slice(2);
const targets = only.length ? only : FILES;
for (const name of targets) {
  if (!FILES.includes(name)) throw new Error('Unknown Ultra map ' + name);
}

const pool = new WorkerPool(Math.max(1, availableParallelism()));
try {
  for (const name of targets) {
    const w = worldOf(FILES.indexOf(name));
    const fields = { [name]: w };
    if (defenseAt(w.name)?.point) fields[name + '-defense'] = defenseField(w);
    for (const [file, field] of Object.entries(fields)) {
      console.time(file);
      const data = await traceWorld(byDay(field), pool);
      writeFileSync(
        new URL(`../games/paintball/maps/light/daylight-${file}.json`, import.meta.url),
        JSON.stringify(data) + '\n',
      );
      console.timeEnd(file);
    }
  }
} finally {
  await pool.close();
}
