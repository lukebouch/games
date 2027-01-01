// More on a map for one match, without building the map again or changing it: the same ground and boxes, and some more
// boxes after them.
import { finish } from '../../../kit/steps.ts';
import type { Box, Flag, Ladder, Lamp, World } from '../../../engine/world.ts';

export type More = { boxes: Box[]; ladders: Ladder[]; flags: Flag[]; lamps: Lamp[] };

type Grid = World['grid'];
/** The boxes put in each column, by its number, and how many entries that is in all. */
type Put = { columns: Map<number, number[]>; added: number };

/** Puts boxes in the columns indexWorld would put them in, numbered from `had` on. */
function sorted({ w, d }: World, boxes: readonly Box[], had: number): Put {
  const hw = w / 2;
  const hd = d / 2;
  const columns = new Map<number, number[]>();
  let added = 0;
  boxes.forEach((q, n) => {
    if (q.deco) return;
    const id = had + n;
    const x0 = Math.max(0, Math.floor(q.x0 + hw - 0.01));
    const x1 = Math.min(w - 1, Math.floor(q.x1 + hw + 0.01));
    const z0 = Math.max(0, Math.floor(q.z0 + hd - 0.01));
    const z1 = Math.min(d - 1, Math.floor(q.z1 + hd + 0.01));
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        const c = z * w + x;
        const l = columns.get(c);
        if (l) l.push(id);
        else columns.set(c, [id]);
        added++;
      }
    }
  });
  return { columns, added };
}
/** The grid's bounds of every box and whether each can be seen past, with those of `boxes` after what it has. */
function bounds(grid: Grid, boxes: readonly Box[], had: number): Pick<Grid, 'b' | 'see'> {
  const b = new Float64Array((had + boxes.length) * 6);
  const see = new Uint8Array(had + boxes.length);
  b.set(grid.b);
  see.set(grid.see);
  boxes.forEach((q, n) => {
    const id = had + n;
    const o = id * 6;
    b[o] = q.x0;
    b[o + 1] = q.y0;
    b[o + 2] = q.z0;
    b[o + 3] = q.x1;
    b[o + 4] = q.y1;
    b[o + 5] = q.z1;
    see[id] = q.see ? 1 : 0;
  });
  return { b, see };
}
/** The grid's columns with what was put in each after what it has. */
function spliced(grid: Grid, { columns, added }: Put): Pick<Grid, 'start' | 'ids'> {
  const start = new Int32Array(grid.start.length);
  const ids = new Int32Array(grid.ids.length + added);
  let col = 0;
  let from = 0;
  let to = 0;
  for (const c of [...columns.keys()].sort((p, q) => p - q)) {
    for (const shift = to - from; col <= c; col++) start[col] = grid.start[col] + shift;
    const end = grid.start[c + 1];
    const put = columns.get(c)!;
    ids.set(grid.ids.subarray(from, end), to);
    to += end - from;
    from = end;
    ids.set(put, to);
    to += put.length;
  }
  for (const shift = to - from; col < start.length; col++) start[col] = grid.start[col] + shift;
  ids.set(grid.ids.subarray(from), to);
  return { start, ids };
}

/**
 * `w` with more on it, which may be a map that already has more on it than its own. Only the columns something stands
 * in are indexed again, and all the rest is copied as it is, which takes a millisecond or two for the whole island.
 */
export const over = (w: World, more: More): World => finish(overInSteps(w, more));
/** The same, a little at a time. */
export function* overInSteps(w: World, more: More): Generator<void, World> {
  const had = w.boxes.length;
  const columns = spliced(w.grid, sorted(w, more.boxes, had));
  yield;
  const around = bounds(w.grid, more.boxes, had);
  yield;
  const boxes = w.boxes.concat(more.boxes);
  yield;
  return {
    ...w,
    boxes,
    ladders: w.ladders.concat(more.ladders),
    flags: w.flags.concat(more.flags),
    lamps: w.lamps.concat(more.lamps),
    grid: { ...columns, ...around },
    under: w.under ?? w,
  };
}
