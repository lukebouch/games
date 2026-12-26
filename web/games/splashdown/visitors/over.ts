// More on a map for one match, without building the map again or changing it: the same ground and boxes, and some more
// boxes after them.
import type { Box, Flag, Ladder, Lamp, World } from '../../../engine/world.ts';

export type More = { boxes: Box[]; ladders: Ladder[]; flags: Flag[]; lamps: Lamp[] };

/**
 * `w` with more on it, which may be a map that already has more on it than its own. Only the columns something stands
 * in are indexed again, and all the rest is copied as it is, which takes a millisecond or two for the whole island.
 */
export function over(w: World, more: More): World {
  const { w: W, d: D, grid } = w;
  const hw = W / 2;
  const hd = D / 2;
  const had = w.boxes.length;
  const in_ = new Map<number, number[]>();
  let added = 0;
  const b = new Float64Array((had + more.boxes.length) * 6);
  const see = new Uint8Array(had + more.boxes.length);
  b.set(grid.b);
  see.set(grid.see);
  more.boxes.forEach((q, n) => {
    const id = had + n;
    const o = id * 6;
    b[o] = q.x0;
    b[o + 1] = q.y0;
    b[o + 2] = q.z0;
    b[o + 3] = q.x1;
    b[o + 4] = q.y1;
    b[o + 5] = q.z1;
    see[id] = q.see ? 1 : 0;
    if (q.deco) return;
    // The columns indexWorld would put it in.
    const x0 = Math.max(0, Math.floor(q.x0 + hw - 0.01));
    const x1 = Math.min(W - 1, Math.floor(q.x1 + hw + 0.01));
    const z0 = Math.max(0, Math.floor(q.z0 + hd - 0.01));
    const z1 = Math.min(D - 1, Math.floor(q.z1 + hd + 0.01));
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        const c = z * W + x;
        const l = in_.get(c);
        if (l) l.push(id);
        else in_.set(c, [id]);
        added++;
      }
    }
  });
  const start = new Int32Array(grid.start.length);
  const ids = new Int32Array(grid.ids.length + added);
  let col = 0;
  let from = 0;
  let to = 0;
  for (const c of [...in_.keys()].sort((p, q) => p - q)) {
    for (const shift = to - from; col <= c; col++) start[col] = grid.start[col] + shift;
    const end = grid.start[c + 1];
    const more = in_.get(c)!;
    ids.set(grid.ids.subarray(from, end), to);
    to += end - from;
    from = end;
    ids.set(more, to);
    to += more.length;
  }
  for (const shift = to - from; col < start.length; col++) start[col] = grid.start[col] + shift;
  ids.set(grid.ids.subarray(from), to);
  return {
    ...w,
    boxes: w.boxes.concat(more.boxes),
    ladders: w.ladders.concat(more.ladders),
    flags: w.flags.concat(more.flags),
    lamps: w.lamps.concat(more.lamps),
    grid: { start, ids, b, see },
    under: w.under ?? w,
  };
}
