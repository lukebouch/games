// npm run daylight [map names...]. Diffuse path tracing for the static daytime field.
// Direct sunlight stays in the shadow map. Bake only the sky, bounced light and stationary lamps.
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { bake, rgb } from '../engine/bake.ts';
import { type Daylight, DENSITY, fieldParts, layout } from '../engine/daylight.ts';
import { groundColour } from '../engine/land.ts';
import { FILES } from '../games/paintball/maps/files.ts';
import { defenseAt, defenseField } from '../games/paintball/maps/defense.ts';
import { worldOf } from '../games/paintball/maps/index.ts';
import { byDay } from '../engine/lamps.ts';
import type { World } from '../engine/world.ts';
import type { TraceJob } from './paintball-light-worker.ts';

const WORKER_URL = new URL('./paintball-light-worker.ts', import.meta.url);
const MAX_SUN_DIST = 60;

class WorkerPool {
  private readonly workers: Worker[];

  constructor(count: number) {
    this.workers = Array.from({ length: count }, () => new Worker(WORKER_URL));
  }

  run(job: TraceJob): Promise<void> {
    return new Promise((resolve, reject) => {
      let remaining = this.workers.length;
      const onDone = () => {
        if (--remaining === 0) {
          cleanup();
          resolve();
        }
      };
      const onError = (err: Error) => {
        cleanup();
        reject(err);
      };
      const cleanup = () => {
        for (const w of this.workers) {
          w.off('message', onDone);
          w.off('error', onError);
        }
      };
      for (const w of this.workers) {
        w.on('message', onDone);
        w.on('error', onError);
        w.postMessage(job);
      }
    });
  }

  async close() {
    await Promise.all(this.workers.map(w => w.terminate()));
  }
}

/** Builds a SharedArrayBuffer-backed, Y-sorted grid for parallel path tracing. */
function buildSharedGrid(w: World) {
  const { start: ws, ids: wi, b: wb, see } = w.grid;
  const W = w.w;
  const D = w.d;
  const cells = W * D;

  const hBuf = new SharedArrayBuffer(cells * 8);
  const h = new Float64Array(hBuf);
  h.set(w.terrain.h);

  const startBuf = new SharedArrayBuffer((cells + 1) * 4);
  const start = new Int32Array(startBuf);
  const cellMinYBuf = new SharedArrayBuffer(cells * 8);
  const cellMinY = new Float64Array(cellMinYBuf);
  const cellTopBuf = new SharedArrayBuffer(cells * 4);
  const cellTop = new Float32Array(cellTopBuf);
  const cellTopExact = new Float64Array(cells);

  let worldMaxY = -1e9;
  for (let c = 0; c < cells; c++) {
    const hc = h[c];
    if (hc > worldMaxY) worldMaxY = hc;
    let cnt = 0;
    for (let j = ws[c], e = ws[c + 1]; j < e; j++) {
      if (!see[wi[j]]) cnt++;
    }
    start[c + 1] = start[c] + cnt;
  }

  const total = start[cells];
  const cboxBuf = new SharedArrayBuffer(total * 6 * 8);
  const cbox = new Float64Array(cboxBuf);
  const cidBuf = new SharedArrayBuffer(total * 4);
  const cid = new Int32Array(cidBuf);

  const bw8 = (W + 7) >> 3;
  const bd8 = (D + 7) >> 3;
  const block8Y = new Float64Array(bw8 * bd8).fill(-1e9);

  let tmpIds = new Int32Array(64);
  for (let k = 0; k < D; k++) {
    const bk8 = (k >> 3) * bw8;
    const row = k * W;
    for (let i = 0; i < W; i++) {
      const c = row + i;
      let n = 0;
      for (let j = ws[c], e = ws[c + 1]; j < e; j++) {
        const id = wi[j];
        if (see[id]) continue;
        if (n >= tmpIds.length) {
          const next = new Int32Array(tmpIds.length * 2);
          next.set(tmpIds);
          tmpIds = next;
        }
        tmpIds[n++] = id;
      }
      // Sort cell boxes ascending by y0 so traversal can break early once yHi <= by0.
      for (let a = 1; a < n; a++) {
        const id = tmpIds[a];
        const y0 = wb[id * 6 + 1];
        let b = a - 1;
        while (b >= 0 && wb[tmpIds[b] * 6 + 1] > y0) {
          tmpIds[b + 1] = tmpIds[b];
          b--;
        }
        tmpIds[b + 1] = id;
      }
      let dst = start[c];
      let mx = -1e9;
      let mn = 1e9;
      for (let a = 0; a < n; a++) {
        const id = tmpIds[a];
        const o = id * 6;
        const d6 = dst * 6;
        const y0 = wb[o + 1];
        const y1 = wb[o + 4];
        // Pack [y0, y1, x0, x1, z0, z1] so each axis's lo/hi bounds are adjacent in cache.
        cbox[d6] = y0;
        cbox[d6 + 1] = y1;
        cbox[d6 + 2] = wb[o];
        cbox[d6 + 3] = wb[o + 3];
        cbox[d6 + 4] = wb[o + 2];
        cbox[d6 + 5] = wb[o + 5];
        cid[dst++] = id;
        if (y1 > mx) mx = y1;
        if (y0 < mn) mn = y0;
      }
      cellMinY[c] = mn;
      if (mx > worldMaxY) worldMaxY = mx;
      const top = h[c] > mx ? h[c] : mx;
      cellTopExact[c] = top;
      cellTop[c] = Math.fround(top) + 1e-4;
      const bi8 = bk8 + (i >> 3);
      if (top > block8Y[bi8]) block8Y[bi8] = top;
    }
  }

  // Dilate 8 m blocks by ±4 blocks (9×9 window covers all points reachable within 32 m).
  const dilated32YBuf = new SharedArrayBuffer(bw8 * bd8 * 8);
  const dilated32Y = new Float64Array(dilated32YBuf);
  const tmpRow = new Float64Array(bw8 * bd8);
  for (let bk = 0; bk < bd8; bk++) {
    const row = bk * bw8;
    for (let bi = 0; bi < bw8; bi++) {
      let mx = -1e9;
      const i0 = bi > 4 ? bi - 4 : 0;
      const i1 = bi + 4 < bw8 ? bi + 4 : bw8 - 1;
      for (let i = i0; i <= i1; i++) {
        const v = block8Y[row + i];
        if (v > mx) mx = v;
      }
      tmpRow[row + bi] = mx;
    }
  }
  for (let bk = 0; bk < bd8; bk++) {
    const k0 = bk > 4 ? bk - 4 : 0;
    const k1 = bk + 4 < bd8 ? bk + 4 : bd8 - 1;
    const row = bk * bw8;
    for (let bi = 0; bi < bw8; bi++) {
      let mx = -1e9;
      for (let k = k0; k <= k1; k++) {
        const v = tmpRow[k * bw8 + bi];
        if (v > mx) mx = v;
      }
      dilated32Y[row + bi] = mx + 1e-5;
    }
  }

  // Exact conservative per-cell sun-clearance height: if py > sunShadowH[c], direct sun is guaranteed unoccluded.
  const sunShadowHBuf = new SharedArrayBuffer(cells * 4);
  const sunShadowH = new Float32Array(sunShadowHBuf);
  const [sx, sy, sz] = w.sun;
  if (sy <= 0) {
    sunShadowH.fill(Infinity);
  } else {
    const diMin = sx < 0 ? Math.floor(MAX_SUN_DIST * sx - 1) : -1;
    const diMax = sx > 0 ? Math.ceil(MAX_SUN_DIST * sx + 1) : 1;
    const dkMin = sz < 0 ? Math.floor(MAX_SUN_DIST * sz - 1) : -1;
    const dkMax = sz > 0 ? Math.ceil(MAX_SUN_DIST * sz + 1) : 1;
    const offsets: { di: number; dk: number; drop: number }[] = [];
    for (let di = diMin; di <= diMax; di++) {
      let tx0 = -Infinity;
      let tx1 = Infinity;
      if (sx > 0) {
        tx0 = (di - 1) / sx;
        tx1 = (di + 1) / sx;
      } else if (sx < 0) {
        tx0 = (di + 1) / sx;
        tx1 = (di - 1) / sx;
      } else if (di !== 0) continue;
      if (tx1 < 0 || tx0 > MAX_SUN_DIST) continue;
      for (let dk = dkMin; dk <= dkMax; dk++) {
        let tz0 = -Infinity;
        let tz1 = Infinity;
        if (sz > 0) {
          tz0 = (dk - 1) / sz;
          tz1 = (dk + 1) / sz;
        } else if (sz < 0) {
          tz0 = (dk + 1) / sz;
          tz1 = (dk - 1) / sz;
        } else if (dk !== 0) continue;
        const tLo = Math.max(0, tx0, tz0);
        const tHi = Math.min(MAX_SUN_DIST, tx1, tz1);
        if (tLo <= tHi) offsets.push({ di, dk, drop: sy * tLo });
      }
    }
    offsets.sort((a, b) => a.drop - b.drop);
    const nOff = offsets.length;
    const offDi = new Int32Array(nOff);
    const offDk = new Int32Array(nOff);
    const offDrop = new Float64Array(nOff);
    for (let m = 0; m < nOff; m++) {
      offDi[m] = offsets[m].di;
      offDk[m] = offsets[m].dk;
      offDrop[m] = offsets[m].drop;
    }
    for (let k = 0; k < D; k++) {
      const row = k * W;
      for (let i = 0; i < W; i++) {
        const c = row + i;
        let sh = cellTopExact[c] > 0 ? cellTopExact[c] : 0;
        for (let m = 0; m < nOff; m++) {
          const drop = offDrop[m];
          if (worldMaxY - drop <= sh) break;
          const ii = i + offDi[m];
          const kk = k + offDk[m];
          if (ii < 0 || ii >= W || kk < 0 || kk >= D) continue;
          const v = cellTopExact[kk * W + ii] - drop;
          if (v > sh) sh = v;
        }
        sunShadowH[c] = Math.fround(sh) + 1e-4;
      }
    }
  }

  // Linear RGB colours for boxes and terrain cap cells.
  const boxes = w.boxes;
  const boxColBuf = new SharedArrayBuffer(boxes.length * 3 * 8);
  const boxCol = new Float64Array(boxColBuf);
  const rgbCache = new Map<string, readonly [number, number, number]>();
  for (let i = 0; i < boxes.length; i++) {
    const key = boxes[i].c;
    let c = rgbCache.get(key);
    if (!c) {
      c = rgb(key);
      rgbCache.set(key, c);
    }
    const o = i * 3;
    boxCol[o] = c[0];
    boxCol[o + 1] = c[1];
    boxCol[o + 2] = c[2];
  }

  const cap = w.terrain.cap;
  const soilColBuf = new SharedArrayBuffer(cells * 3 * 8);
  const soilCol = new Float64Array(soilColBuf);
  const soilCache = new Map<string, readonly [number, number, number]>();
  for (let i = 0; i < cells; i++) {
    const key = cap[i];
    let c = soilCache.get(key);
    if (!c) {
      c = groundColour(key, w.backdrop.ground);
      soilCache.set(key, c);
    }
    const o = i * 3;
    soilCol[o] = c[0];
    soilCol[o + 1] = c[1];
    soilCol[o + 2] = c[2];
  }

  return {
    worldMaxY,
    bw8,
    hBuf,
    startBuf,
    cboxBuf,
    cidBuf,
    cellMinYBuf,
    cellTopBuf,
    dilated32YBuf,
    sunShadowHBuf,
    boxColBuf,
    soilColBuf,
  };
}

async function trace(w: World, pool: WorkerPool): Promise<Daylight> {
  const it = bake(w, true);
  let r = it.next();
  while (!r.done) r = it.next();
  const { solid, near, mid } = fieldParts(w, r.value);
  const parts = [...solid, ...near, ...mid];

  let vertCount = 0;
  let allQuadAligned = true;
  for (const g of parts) {
    const count = g.getAttribute('position').count;
    if ((count & 3) !== 0) allQuadAligned = false;
    vertCount += count;
  }

  const posBuf = new SharedArrayBuffer(vertCount * 3 * 4);
  const norBuf = new SharedArrayBuffer(vertCount * 4);
  const colBuf = new SharedArrayBuffer(vertCount * 4 * 2);
  const lampBuf = new SharedArrayBuffer(vertCount * 4);
  const oppBuf = allQuadAligned ? null : new SharedArrayBuffer(vertCount * 4);

  const pos = new Float32Array(posBuf);
  const nor = new Int8Array(norBuf);
  const col = new Uint16Array(colBuf);
  const lamp = new Uint8Array(lampBuf);
  const opp = oppBuf ? new Int32Array(oppBuf) : null;

  let base = 0;
  for (const g of parts) {
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    const c = g.getAttribute('color');
    const l = g.getAttribute('light');
    const count = p.count;
    pos.set(p.array as Float32Array, base * 3);
    nor.set(n.array as Int8Array, base * 4);
    col.set(c.array as Uint16Array, base * 4);
    lamp.set(l.array as Uint8Array, base * 4);
    if (opp) {
      for (let i = 0; i < count; i++) opp[base + i] = base + (i ^ 2);
    }
    base += count;
  }

  const grid = buildSharedGrid(w);
  const surfacesBuf = new SharedArrayBuffer(vertCount * 3);
  const groundBuf = new SharedArrayBuffer(w.w * w.d * DENSITY ** 2 * 4);
  const counterBuf = new SharedArrayBuffer(8);

  const job: TraceJob = {
    w: w.w,
    d: w.d,
    ...grid,
    sky: rgb(w.palette.hemiSky),
    sun: rgb(w.palette.sun),
    sunDir: w.sun,
    groundRgb: rgb(w.palette.ground),
    density: DENSITY,
    vertCount,
    posBuf,
    norBuf,
    colBuf,
    lampBuf,
    oppBuf,
    surfacesBuf,
    groundBuf,
    counterBuf,
  };

  await pool.run(job);

  return {
    layout: layout(parts),
    surfaces: Buffer.from(surfacesBuf).toString('base64'),
    ground: Buffer.from(groundBuf).toString('base64'),
  };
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
    const fields = [w];
    if (defenseAt(w.name)?.point) fields.push(defenseField(w));
    for (const field of fields) {
      const file = field === w ? name : name + '-defense';
      console.time(file);
      const data = await trace(byDay(field), pool);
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
