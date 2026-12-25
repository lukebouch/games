// Which water is the sea, and which ground lies hidden under the rest.
import type { Water, World } from '../world.ts';

/** The height of the deep water, if there is any. */
export const seaLevel = (w: World) => w.water.find(q => q.deep)?.y;
/** Whether a strip is part of the sea: the streams that run out into it are, once they are down at its level. */
export const isSea = (level: number | undefined, q: Pick<Water, 'y'>) =>
  level !== undefined && Math.abs(q.y - level) < 0.001;

/** What `coveredTo` says of ground with no water over it. */
export const DRY = -1e9;

/**
 * How high water stands over each cell of ground. It is opaque, so ground and cliffs wholly beneath it are never seen.
 * Not so the sea, which anyone can dive in.
 */
export function coveredTo(w: World): Float32Array {
  const { w: W, d: D } = w;
  const { h } = w.terrain;
  const hw = W / 2;
  const hd = D / 2;
  const covered = new Float32Array(W * D).fill(DRY);
  const sea = seaLevel(w);
  for (const q of w.water) {
    if (isSea(sea, q)) continue;
    const i1 = Math.min(W, Math.floor(q.x1 + hw));
    const k1 = Math.min(D, Math.floor(q.z1 + hd));
    for (let k = Math.max(0, Math.ceil(q.z0 + hd)); k < k1; k++) {
      for (let i = Math.max(0, Math.ceil(q.x0 + hw)); i < i1; i++) {
        if (q.y > covered[k * W + i]) covered[k * W + i] = q.y;
      }
    }
  }
  for (let c = 0; c < W * D; c++) if (covered[c] > h[c] && showsUnder(w, c, covered[c])) covered[c] = DRY;
  return covered;
}

/** Whether something hangs over a cell with its underside below the water, well clear of the ground. */
function showsUnder(w: World, cell: number, water: number) {
  const { start, ids, b, see } = w.grid;
  const x = (cell % w.w) - w.w / 2;
  const z = Math.floor(cell / w.w) - w.d / 2;
  for (let j = start[cell]; j < start[cell + 1]; j++) {
    const id = ids[j];
    const o = id * 6;
    const underside = b[o + 1];
    if (see[id] || w.boxes[id].hide || underside <= w.terrain.h[cell] + 1 || underside >= water) continue;
    if (b[o] < x + 1 - 0.01 && b[o + 3] > x + 0.01 && b[o + 2] < z + 1 - 0.01 && b[o + 5] > z + 0.01) return true;
  }
  return false;
}
