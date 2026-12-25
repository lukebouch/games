// Whatever has a place on the map, by the 16 metre square it is in or within a metre of, for maps with much of it.
import type { World } from '../world.ts';

const SIDE = 16;
const NEAR = 1;
/** With fewer than this, all of them are gone through instead. */
const FEW = 12;

type Placed = { x0: number; z0: number; x1: number; z1: number };
type Bins<T> = { nx: number; nz: number; cells: (T[] | undefined)[] };

function binsOf<T extends Placed>(list: readonly T[], w: number, d: number): Bins<T> {
  const nx = Math.ceil(w / SIDE);
  const nz = Math.ceil(d / SIDE);
  const cells: (T[] | undefined)[] = new Array(nx * nz);
  for (const q of list) {
    const i0 = Math.max(0, Math.floor((q.x0 + w / 2 - NEAR) / SIDE));
    const i1 = Math.min(nx - 1, Math.floor((q.x1 + w / 2 + NEAR) / SIDE));
    const k0 = Math.max(0, Math.floor((q.z0 + d / 2 - NEAR) / SIDE));
    const k1 = Math.min(nz - 1, Math.floor((q.z1 + d / 2 + NEAR) / SIDE));
    for (let k = k0; k <= k1; k++) {
      for (let i = i0; i <= i1; i++) (cells[k * nx + i] ??= []).push(q);
    }
  }
  return { nx, nz, cells };
}

const made = new WeakMap<readonly Placed[], Bins<Placed>>();
const NONE: readonly never[] = [];
/** Those of a list of the map's that could be within a metre of a place. All of them off the map. */
export function near<T extends Placed>(w: World, list: readonly T[], x: number, z: number): readonly T[] {
  if (list.length < FEW) return list;
  let bins = made.get(list) as Bins<T> | undefined;
  if (!bins) made.set(list, (bins = binsOf(list, w.w, w.d)));
  const i = Math.floor((x + w.w / 2) / SIDE);
  const k = Math.floor((z + w.d / 2) / SIDE);
  if (i < 0 || k < 0 || i >= bins.nx || k >= bins.nz) return list;
  return bins.cells[k * bins.nx + i] ?? NONE;
}
