// Works out the ground from the world: once in full, and after that only where something has been added on top.
import { finish } from '../../../kit/steps.ts';
import { watersAt, type Box, type Water, type World } from '../../../engine/world.ts';
import { inTheWay, hasRailway } from '../railway/line.ts';
import { DESERT, EDGE, GRASS, OTHER, ROCK, SAND, SNOW, WIDEST, WOODS, cellAt, type Land } from './ground.ts';

const CAPS: Record<string, number> = {
  '#8fcb57': GRASS,
  '#8dc958': GRASS,
  '#84c050': GRASS,
  '#74b54c': GRASS,
  '#97b565': GRASS,
  '#b9c572': GRASS,
  '#628f48': WOODS,
  '#6fa24c': WOODS,
  '#7d9a4a': WOODS,
  '#8f6b45': WOODS,
  '#8e929c': ROCK,
  '#787d89': ROCK,
  '#9a9ea8': ROCK,
  '#b9b4a8': ROCK,
  '#6c717c': ROCK,
  '#b4b2ae': ROCK,
  '#c6c4be': ROCK,
  '#a8a67c': ROCK,
  '#f4f8fc': SNOW,
  '#dfe9f3': SNOW,
  '#f0d9a0': SAND,
  '#e6cb8e': SAND,
  '#d8c08a': SAND,
  '#e2a86a': DESERT,
  '#efcb98': DESERT,
  '#bd6038': DESERT,
  '#cb7246': DESERT,
  '#cdbd72': DESERT,
  '#b9b56c': DESERT,
  // Bare basalt, black sand and clay on the other shores. The planted colours come from the level itself.
  '#3d3b45': ROCK,
  '#4a4752': ROCK,
  '#96452c': ROCK,
  '#b65a34': ROCK,
  '#4a4851': SAND,
  '#57545e': SAND,
  '#393843': SAND,
  '#c4683c': DESERT,
  '#d07c4c': DESERT,
  '#dba65e': DESERT,
  '#d9cfb4': ROCK,
  '#5f6672': ROCK,
  '#6d7480': ROCK,
};
const grown: Record<string, number> = {
  lush: GRASS,
  meadow: GRASS,
  heath: GRASS,
  dune: GRASS,
  woods: WOODS,
  needles: WOODS,
  dry: DESERT,
  desert: DESERT,
  stones: ROCK,
  sand: SAND,
  snow: SNOW,
};
/** Nothing stands over a floor in here, as far as anyone looks up. */
const OPEN = 255;
/** How far a floor may be raised by what lies on the ground, in metres: a log, a doorstep, a plank. */
const LITTLE = 0.65;
/** The least room overhead of anywhere that isn't in the way, in tenths of a metre. */
const LOW = 22;
/** Between one step and the next: boxes put up for a match, any others or metres, and rows of metres measured. */
const BOXES = 256;
const MANY = 8192;
const ROWS = 32;
/** How high water stands where there is none. */
const DRY = -1000;

/** So many metres of the island, all four counted in. */
type Rect = [x0: number, z0: number, x1: number, z1: number];

const known = new WeakMap<object, Land>();
export const landOf = (w: World): Land => known.get(w.grid) ?? finish(landInSteps(w));
/** The same, a little at a time. */
export function* landInSteps(w: World): Generator<void, Land> {
  // Copies of a world share its grid, and one with visitors on it has another of its own.
  const had = known.get(w.grid);
  if (had) return had;
  const { under } = w;
  const added = under && under.grid !== w.grid && w.boxes.length >= under.boxes.length;
  const l = added ? yield* patch(w, under, yield* landInSteps(under)) : yield* survey(w);
  known.set(w.grid, l);
  return l;
}

function* survey(w: World): Generator<void, Land> {
  const n = w.w * w.d;
  const { cap } = w.terrain;
  const l: Land = {
    w: w.w,
    d: w.d,
    y: new Float32Array(n),
    head: new Uint8Array(n),
    wide: new Uint8Array(n),
    open: new Uint8Array(n),
    water: new Float32Array(n).fill(DRY),
    of: new Uint8Array(n),
    thick: new Uint8Array(n),
  };
  for (const [i, o] of w.boxes.entries()) {
    grow(l, w, o);
    if (i % MANY === 0) yield;
  }
  const kinds = { ...CAPS };
  for (const [colour, cover] of Object.entries(w.undergrowth ?? {})) {
    if (colour) kinds[colour] ??= grown[cover] ?? OTHER;
  }
  for (let c = 0; c < n; c++) {
    stand(l, w, c);
    l.of[c] = kinds[cap[c]] ?? OTHER;
    if (c % MANY === 0) yield;
  }
  for (const q of w.water) {
    flood(l, q);
    yield;
  }
  yield* measure(l, [0, 0, l.w - 1, l.d - 1], hasRailway(w));
  return l;
}

/** The land of a world with more on it than `under`, whose own is `base`: looks again only at what that touches. */
function* patch(w: World, under: World, base: Land): Generator<void, Land> {
  const l: Land = {
    ...base,
    y: base.y.slice(),
    head: base.head.slice(),
    wide: base.wide.slice(),
    open: base.open.slice(),
    water: base.water.slice(),
    thick: base.thick.slice(),
  };
  yield;
  const touched: Rect[] = [];
  for (let i = under.boxes.length; i < w.boxes.length; i++) {
    if (i % BOXES === 0) yield;
    const o = w.boxes[i];
    grow(l, w, o);
    if (o.deco) continue;
    const rect = metresOf(l, o);
    if (!rect) continue;
    touched.push(rect);
    each(l, rect, (c, x, z) => {
      const top = stand(l, w, c);
      l.water[c] = waterOver(l, w, top, x, z);
    });
  }
  if (w.water !== under.water) {
    for (const q of changes(under.water, w.water)) {
      yield;
      const rect = metresUnder(l, q);
      if (!rect) continue;
      touched.push(rect);
      each(l, rect, (c, x, z) => {
        l.water[c] = waterOver(l, w, l.y[c], x, z);
      });
    }
  }
  for (const rect of merged(l, touched)) {
    yield;
    yield* measure(l, rect, hasRailway(w));
  }
  return l;
}
/** What is in only one of the two. */
const changes = (old: readonly Water[], now: readonly Water[]) =>
  now.filter((q, i) => q !== old[i]).concat(old.filter((q, i) => q !== now[i]));

function each(l: Land, [x0, z0, x1, z1]: Rect, look: (c: number, x: number, z: number) => void) {
  for (let z = z0; z <= z1; z++) {
    for (let x = x0; x <= x1; x++) look(z * l.w + x, x, z);
  }
}
/** The metres a box is on or right beside, or null if it is off the island. */
function metresOf(l: Land, o: Box): Rect | null {
  const x0 = Math.max(0, Math.floor(o.x0 + l.w / 2 - 0.01));
  const x1 = Math.min(l.w - 1, Math.floor(o.x1 + l.w / 2 + 0.01));
  const z0 = Math.max(0, Math.floor(o.z0 + l.d / 2 - 0.01));
  const z1 = Math.min(l.d - 1, Math.floor(o.z1 + l.d / 2 + 0.01));
  return x0 > x1 || z0 > z1 ? null : [x0, z0, x1, z1];
}
/** The metres some water is over. */
function metresUnder(l: Land, q: Water): Rect | null {
  const x0 = Math.max(0, Math.floor(q.x0 + l.w / 2));
  const x1 = Math.min(l.w - 1, Math.ceil(q.x1 + l.w / 2) - 1);
  const z0 = Math.max(0, Math.floor(q.z0 + l.d / 2));
  const z1 = Math.min(l.d - 1, Math.ceil(q.z1 + l.d / 2) - 1);
  return x0 > x1 || z0 > z1 ? null : [x0, z0, x1, z1];
}
/**
 * All the metres whose room may have changed, as far as anyone looks from those touched. Those that meet are made one,
 * so that each is measured only once.
 */
function merged(l: Land, touched: readonly Rect[]): Rect[] {
  const pad = WIDEST + 1;
  const out: Rect[] = [];
  for (const [rx0, rz0, rx1, rz1] of touched) {
    let x0 = Math.max(0, rx0 - pad);
    let z0 = Math.max(0, rz0 - pad);
    let x1 = Math.min(l.w - 1, rx1 + pad);
    let z1 = Math.min(l.d - 1, rz1 + pad);
    for (let i = out.length - 1; i >= 0; i--) {
      const m = out[i];
      if (x0 > m[2] + 1 || x1 < m[0] - 1 || z0 > m[3] + 1 || z1 < m[1] - 1) continue;
      x0 = Math.min(x0, m[0]);
      z0 = Math.min(z0, m[1]);
      x1 = Math.max(x1, m[2]);
      z1 = Math.max(z1, m[3]);
      out.splice(i, 1);
    }
    out.push([x0, z0, x1, z1]);
  }
  return out;
}

/** Marks where something tall stands that can be walked through. */
function grow(l: Land, w: World, o: Box) {
  if ((!o.deco && !o.hide) || o.form) return;
  const { h } = w.terrain;
  const x = Math.floor((o.x0 + o.x1 + l.w) / 2);
  const z = Math.floor((o.z0 + o.z1 + l.d) / 2);
  const c = z * l.w + x;
  if (x >= 0 && z >= 0 && x < l.w && z < l.d && o.y0 < h[c] + 1.2 && o.y1 > h[c] + 1.1) l.thick[c] = 1;
}
/** Finds the floor of a metre and what is over it, and gives how high that floor is. */
function stand(l: Land, w: World, c: number): number {
  const { start, ids, b } = w.grid;
  const { h } = w.terrain;
  let top = h[c];
  let over = Infinity;
  // Twice over, as one thing may lie on another.
  for (let go = 0; go < 2; go++) {
    for (let j = start[c]; j < start[c + 1]; j++) {
      const o = ids[j] * 6;
      const y1 = b[o + 4];
      if (b[o + 1] <= top + 0.3 && y1 > top && y1 <= h[c] + LITTLE) top = y1;
    }
  }
  for (let j = start[c]; j < start[c + 1]; j++) {
    const o = ids[j] * 6;
    if (b[o + 4] > top + 0.02 && b[o + 1] < over) over = b[o + 1];
  }
  l.y[c] = top;
  l.head[c] = Math.max(0, Math.min(OPEN, Math.floor((over - top) * 10 + 0.001)));
  return top;
}

/** Whether some water stands over a floor `top` high. What isn't deep has air under it further down. */
const covers = (q: Water, top: number) => top < q.y && (q.deep || top > q.y - 1.5);
function flood(l: Land, q: Water) {
  const { w: W, d: D, y, water } = l;
  for (let z = Math.max(0, Math.floor(q.z0 + D / 2)); z < Math.min(D, q.z1 + D / 2); z++) {
    for (let x = Math.max(0, Math.floor(q.x0 + W / 2)); x < Math.min(W, q.x1 + W / 2); x++) {
      const c = z * W + x;
      if (q.y > water[c] && covers(q, y[c])) water[c] = q.y;
    }
  }
}
/** How high the highest water over one metre stands, its floor being `top` high. */
function waterOver(l: Land, w: World, top: number, x: number, z: number): number {
  const hw = l.w / 2;
  const hd = l.d / 2;
  let high = DRY;
  for (const q of watersAt(w, x + 0.5 - hw, z + 0.5 - hd)) {
    const here = x >= Math.floor(q.x0 + hw) && x < q.x1 + hw && z >= Math.floor(q.z0 + hd) && z < q.z1 + hd;
    if (here && q.y > high && covers(q, top)) high = q.y;
  }
  return high;
}

/** Whether the ground drops or rises too far from one metre to the next. Under water it is only deeper water. */
function edge(l: Land, c: number, o: number): boolean {
  const { y, water } = l;
  return Math.abs(y[o] - y[c]) > EDGE && !(water[c] > y[c] && water[o] > y[o]);
}
const blocked = (l: Land, c: number, x: number, z: number): boolean =>
  x === 0 ||
  z === 0 ||
  x === l.w - 1 ||
  z === l.d - 1 ||
  l.head[c] < LOW ||
  edge(l, c, c - 1) ||
  edge(l, c, c + 1) ||
  edge(l, c, c - l.w) ||
  edge(l, c, c + l.w);
/** Works out how much room there is around each of those metres, with the railway in the way and without. */
function* measure(l: Land, rect: Rect, railway: boolean): Generator<void> {
  const { w: W, d: D, y, wide, open } = l;
  const [x0, z0, x1, z1] = rect;
  for (let z = z0; z <= z1; z++) {
    if (z % ROWS === 0) yield;
    for (let x = x0; x <= x1; x++) {
      const c = z * W + x;
      const shut = blocked(l, c, x, z);
      open[c] = shut ? 0 : WIDEST;
      wide[c] = shut || (railway && inTheWay(x + 0.5 - W / 2, y[c], z + 0.5 - D / 2)) ? 0 : WIDEST;
    }
  }
  const inner: Rect = [Math.max(1, x0), Math.max(1, z0), Math.min(W - 2, x1), Math.min(D - 2, z1)];
  yield* spread(wide, W, inner);
  yield* spread(open, W, inner);
}
/** Down and back up again, each metre one further from the nearest thing than its nearest neighbour. */
function* spread(wide: Uint8Array, W: number, [x0, z0, x1, z1]: Rect): Generator<void> {
  const near = (c: number, o: number) => {
    if (wide[o] + 1 < wide[c]) wide[c] = wide[o] + 1;
  };
  for (let z = z0; z <= z1; z++) {
    if (z % ROWS === 0) yield;
    for (let x = x0; x <= x1; x++) {
      const c = z * W + x;
      near(c, c - 1);
      near(c, c - W);
      near(c, c - W - 1);
      near(c, c - W + 1);
    }
  }
  for (let z = z1; z >= z0; z--) {
    if (z % ROWS === 0) yield;
    for (let x = x1; x >= x0; x--) {
      const c = z * W + x;
      near(c, c + 1);
      near(c, c + W);
      near(c, c + W + 1);
      near(c, c + W - 1);
    }
  }
}

/**
 * The same land with more standing on it, to plan ways round: each at x, z and so many metres to every side. Where the
 * ground is stays the same, so that nobody else need know.
 */
export function around(
  l: Land,
  things: Iterable<readonly [x: number, z: number, r: number, ...rest: number[]]>,
  but: (x: number, z: number) => boolean,
): Land {
  const wide = l.wide.slice();
  const head = l.head.slice();
  for (const [x, z, r] of things) {
    if (but(x, z)) continue;
    for (let k = -WIDEST; k <= WIDEST; k++) {
      for (let i = -WIDEST; i <= WIDEST; i++) {
        const c = cellAt(l, x + i, z + k);
        if (c < 0) continue;
        // From the nearest edge of that metre to the nearest of what stands there.
        const dx = Math.max(0, Math.abs(Math.floor(x + i) + 0.5 - x) - 0.5);
        const dz = Math.max(0, Math.abs(Math.floor(z + k) + 0.5 - z) - 0.5);
        const n = Math.max(0, Math.ceil(Math.sqrt(dx * dx + dz * dz) - r));
        if (n < wide[c]) wide[c] = n;
        if (!n) head[c] = 0;
      }
    }
  }
  return { ...l, wide, head };
}
