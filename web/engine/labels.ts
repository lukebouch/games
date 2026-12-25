// Where the names on the map go, so that none is written over another however small the map is.

export type Box = { x: number; y: number; w: number; h: number };
/**
 * A name to write with its middle at `x`, `y` if it can, how big it is, and how big the note under it is, which is 0 by
 * 0 if there is none.
 */
export type Label = Box & { nw: number; nh: number };
/** Where a name's middle went, and whether there was room for its note. */
export type Put = { x: number; y: number; note: boolean };

/**
 * How far a name may be moved, in heights of it, in steps of how many of them, and how many times all of them are gone
 * over.
 */
const FAR = 3;
const STEP = 0.25;
const ROUNDS = 4;
/**
 * What a note is worth, and how much worse it is to be on top of something than away from its place, both in heights of
 * its name.
 */
const NOTE = 3;
const OVER = 40;
/** How bad it is for a box to be written from `x0`, `y0` to `x1`, `y1`, for a name `h` high. */
function clash(b: Box, x0: number, y0: number, x1: number, y1: number, h: number) {
  const wide = Math.max(0, Math.min(b.x + b.w / 2, x1) - Math.max(b.x - b.w / 2, x0));
  const tall = Math.max(0, Math.min(b.y + b.h / 2, y1) - Math.max(b.y - b.h / 2, y0));
  const over = wide * tall;
  return over > 0 ? OVER * (0.1 + over / (h * h)) : 0;
}

/**
 * Puts each label as near its place as it can go without touching another, or whatever is in `fixed`, all by their
 * middles, inside `w` by `h`. A note that there is no room for is left out.
 */
export function spread(labels: readonly Label[], fixed: readonly Box[], w: number, h: number): Put[] {
  const put = labels.map(l => ({ x: l.x, y: l.y, note: l.nh > 0 }));
  // Those with a note first, as they need the most room and the rest can go round them.
  const order = [...labels.keys()].sort((a, b) => +(labels[b].nh > 0) - +(labels[a].nh > 0));
  /** What each takes up with its note, once it has been put somewhere. */
  const taken: (Box | undefined)[] = labels.map(() => undefined);
  for (let round = 0; round < ROUNDS; round++) {
    for (const i of order) {
      taken[i] = undefined;
      put[i] = bestPlace(labels[i], fixed, taken, w, h);
      taken[i] = whole(labels[i], put[i]);
    }
  }
  return put;
}
/** A name and its note, if it has room for one, as one box. */
function whole(l: Label, { x, y, note }: Put): Box {
  const tall = l.h + (note ? l.nh : 0);
  return { x, y: y + (tall - l.h) / 2, w: Math.max(l.w, note ? l.nw : 0), h: tall };
}

function bestPlace(l: Label, fixed: readonly Box[], taken: readonly (Box | undefined)[], w: number, h: number): Put {
  const best: Put = { x: l.x, y: l.y, note: false };
  let least = Infinity;
  for (const note of l.nh > 0 ? [true, false] : [false]) {
    const half = Math.max(l.w, note ? l.nw : 0) / 2;
    const down = l.h / 2 + (note ? l.nh : 0);
    for (let a = -FAR; a <= FAR; a += STEP) {
      for (let c = -FAR; c <= FAR; c += STEP) {
        const x = Math.max(half, Math.min(w - half, l.x + a * l.h));
        const y = Math.max(l.h / 2, Math.min(h - down, l.y + c * l.h));
        // A little to one side reads better than a little up or down, as names are long, and several moved a little
        // better than one moved far.
        const off = Math.hypot((x - l.x) * 0.8, y - l.y) / l.h;
        let cost = off * off + (l.nh > 0 && !note ? NOTE : 0);
        if (cost >= least) continue;
        for (const b of fixed) cost += clash(b, x - half, y - l.h / 2, x + half, y + down, l.h);
        for (const b of taken) {
          if (b) cost += clash(b, x - half, y - l.h / 2, x + half, y + down, l.h);
        }
        if (cost >= least) continue;
        least = cost;
        best.x = x;
        best.y = y;
        best.note = note;
      }
    }
  }
  return best;
}
