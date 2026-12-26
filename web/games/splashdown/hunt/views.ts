// Finds places on the island worth a treasure sketch: somewhere to dig, and somewhere near it to have drawn it from,
// with something in the picture that whoever has it will know when they see it.
// Looking takes a while, so an island is looked over once, a little at a time while people are choosing what to play,
// and matches pick among what was found. It comes out the same every time.
import { seeded } from '../../../kit/math.ts';
import type { Placed } from '../../../engine/level.ts';
import { groundAt, segment, type World } from '../../../engine/world.ts';
import { CLEARINGS, LOOT } from '../places.ts';
import { GROUNDS, WIDE } from '../visitors/grounds.ts';
import {
  DESERT,
  GRASS,
  SAND,
  SNOW,
  WOODS,
  can,
  cellAt,
  depthAt,
  landOf,
  type Land,
  type Needs,
} from '../wildlife/land.ts';
import { LAND, LEAF, SKY, isLeaf, plot, type Aim, type Raster } from './pen.ts';

/**
 * What there is on the island that people know, by its piece: how far from its middle all of it is, in metres, and how
 * surely anyone who has been about a little would know which one it is, 0 to 1.
 */
const KNOWN: Record<string, readonly [r: number, sure: number]> = {
  lighthouse: [6, 1],
  'ferris-wheel': [16, 1],
  windmill: [7, 1],
  'lost-temple': [16, 1],
  'sea-fort': [17, 1],
  'flying-saucer': [8, 1],
  'crashed-plane': [11, 1],
  'steamer-wreck': [13, 1],
  observatory: [9, 1],
  'great-lodge': [13, 0.9],
  'giant-slide': [6, 1],
  carousel: [7, 1],
  'haunted-mansion': [10, 1],
  'swing-ride': [7, 0.9],
  'boardwalk-gate': [7, 0.95],
  'water-tower': [4, 1],
  'mine-headframe': [4, 0.9],
  'standing-stones': [9, 1],
  'gas-station': [8, 0.9],
  'whale-bones': [11, 1],
  sawmill: [10, 0.9],
  chapel: [8, 1],
  'gun-battery': [10, 0.8],
  'skull-rock': [9, 1],
  'pirate-wreck': [11, 1],
  submarine: [8, 1],
  treehouse: [6, 0.9],
  'red-barn': [9, 1],
  silo: [3, 0.7],
  saloon: [9, 0.85],
  'cliff-houses': [12, 0.85],
  'radio-mast': [3, 0.9],
  scoreboard: [6, 0.9],
  grandstand: [9, 0.85],
  'school-bus': [5, 0.75],
  'balloon-wreck': [6, 0.8],
  igloo: [5, 0.9],
  'park-lookout': [5, 0.9],
  'park-covered-bridge': [10, 0.95],
  'fish-auction': [8, 0.8],
  'wayside-chapel': [5, 0.85],
  'castaway-camp': [7, 0.85],
  'totem-pole': [2.5, 0.55],
  'windmill-pump': [3, 0.65],
  'sea-arch': [8, 0.55],
  'rock-arch': [8, 0.45],
  'turf-hut': [5, 0.6],
  'bone-dig': [8, 0.85],
  'hay-barn': [9, 0.7],
  'mine-mouth': [7, 0.8],
  'pleasure-pier': [12, 0.65],
  'beach-huts': [7, 0.8],
  'cable-station': [7, 0.65],
  'crystal-outcrop': [4, 0.85],
  'summit-cross': [3, 0.9],
  'frontier-office': [6, 0.75],
  'canyon-trestle': [14, 0.85],
  'hidden-shrine': [5, 0.8],
  cottage: [6, 0.6],
  'giant-mushrooms': [5, 0.8],
  snowman: [2, 0.6],
  'phone-box': [2, 0.5],
};
/** What is only itself from the front, the way it was built to face. */
const FACED = new Set(['skull-rock', 'scoreboard', 'frontier-office']);
/** Someone to walk there: a metre clear all round, and no step they couldn't take without jumping. */
const WALKER: Needs = { wide: 1, tall: 22, step: 0.6, wade: 0.5 };
/** How big the picture is that a view is judged by, in dots, and how far off anything in it matters. */
const W = 96;
const H = 70;
const FAR = 170;
/**
 * Views to find of each thing, how many are tried for each, how many of those are drawn, and how far apart two crosses
 * are, in metres.
 */
const EACH = 3;
const TRIES = 400;
const DRAWN = 9;
const APART = 11;
/**
 * How far beyond the edge of a thing its cross may be, in metres, how much of the picture the thing fills at the least,
 * and a view good enough to look no further.
 */
const BY = 30;
const SMALL = 0.035;
const FINE = 0.85;
/** Metres kept from whatever has a use of its own, and from anything to pick up. */
const USED = 5.5;
const LEFT = 2.2;
const DIGS = new Set([GRASS, WOODS, SAND, SNOW, DESERT]);

/**
 * A sketch there could be: where it is drawn from and where its cross is (pen.ts), what is in it, by piece, and how
 * good it is, 1 being as good as any.
 */
export type View = Aim & { of: string; worth: number };
type Thing = {
  of: string;
  /** Which way its front faces, if that is the side to know it by. */ front: number | null;
  x: number;
  z: number;
  r: number;
  sure: number;
  low: number;
  top: number;
  boxes: Set<number>;
  list: number[];
};

/** All that is known on this island, with how high each stands. */
function* things(w: World, pieces: readonly Placed[]): Generator<void, Thing[]> {
  const all: Thing[] = pieces.flatMap(p => {
    const k = KNOWN[p.piece];
    return k
      ? [
          {
            of: p.piece,
            front: FACED.has(p.piece) ? (-(p.turn ?? 0) * Math.PI) / 2 : null,
            x: p.x,
            z: p.z,
            r: k[0],
            sure: k[1],
            low: groundAt(w, p.x, p.z),
            top: -Infinity,
            boxes: new Set<number>(),
            list: [],
          },
        ]
      : [];
  });
  const cell = 16;
  const hw = w.w / 2;
  const hd = w.d / 2;
  const nx = Math.ceil(w.w / cell);
  const nz = Math.ceil(w.d / cell);
  const bins: (Thing[] | undefined)[] = new Array(nx * nz);
  for (const t of all) {
    const i0 = Math.max(0, Math.floor((t.x - t.r + hw) / cell));
    const i1 = Math.min(nx - 1, Math.floor((t.x + t.r + hw) / cell));
    const k0 = Math.max(0, Math.floor((t.z - t.r + hd) / cell));
    const k1 = Math.min(nz - 1, Math.floor((t.z + t.r + hd) / cell));
    for (let k = k0; k <= k1; k++) {
      for (let i = i0; i <= i1; i++) {
        const c = k * nx + i;
        const a = bins[c];
        if (a) a.push(t);
        else bins[c] = [t];
      }
    }
  }
  for (let i = 0; i < w.boxes.length; i++) {
    const b = w.boxes[i];
    if (!b.hide && !b.veil && !(b.breeze && isLeaf(b.c))) {
      const mx = (b.x0 + b.x1) / 2;
      const mz = (b.z0 + b.z1) / 2;
      const cx = Math.floor((mx + hw) / cell);
      const cz = Math.floor((mz + hd) / cell);
      const near = cx >= 0 && cz >= 0 && cx < nx && cz < nz ? bins[cz * nx + cx] : undefined;
      if (near) {
        for (let j = 0; j < near.length; j++) {
          const t = near[j];
          const x = mx - t.x;
          const z = mz - t.z;
          if (x * x + z * z < t.r * t.r && b.y1 > t.low - 1.5) {
            t.boxes.add(i);
            if (b.y1 > t.top) t.top = b.y1;
          }
        }
      }
    }
    if (i % 12000 === 11999) yield;
  }
  for (const t of all) t.list = [...t.boxes];
  return all.filter(t => t.list.length);
}

/**
 * Whether somebody could dig there: soft, level, dry ground under open sky, with room about it, and nothing else that
 * is there for a reason.
 */
export function diggable(w: World, l: Land, x: number, z: number): boolean {
  const c = cellAt(l, x, z);
  if (
    c < 0 ||
    !DIGS.has(l.of[c]) ||
    l.head[c] !== 255 ||
    l.wide[c] < 2 ||
    depthAt(l, c) > 0 ||
    Math.abs(l.y[c] - w.terrain.h[c]) > 0.01
  )
    return false;
  if (GROUNDS.some(g => Math.max(Math.abs(g.x - x), Math.abs(g.z - z)) < WIDE / 2 + 3)) return false;
  return (
    LOOT.every(q => Math.abs(q[0] - x) > LEFT || Math.abs(q[2] - z) > LEFT) &&
    !w.marks?.some(m => Math.abs(m.x - x) < USED && Math.abs(m.z - z) < USED && Math.abs(m.y - l.y[c]) < 12)
  );
}

/**
 * What can be seen of whatever was put up for one match, four numbers a box: its middle, and how far from there its
 * corners are.
 */
const news = new WeakMap<World['boxes'], Float32Array>();
function freshOf(w: World): Float32Array {
  let l = news.get(w.boxes);
  if (!l)
    news.set(
      w.boxes,
      (l = Float32Array.from(
        w.boxes
          .slice(w.under?.boxes.length ?? w.boxes.length)
          .filter(b => !b.hide)
          .flatMap(b => [
            (b.x0 + b.x1) / 2,
            (b.y0 + b.y1) / 2,
            (b.z0 + b.z1) / 2,
            Math.hypot(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0) / 2,
          ]),
      )),
    );
  return l;
}
/**
 * Whether something that isn't there on the island as built comes within `r` metres of anywhere from one place straight
 * to another, even if it is only to be looked at.
 */
function across(w: World, x: number, y: number, z: number, X: number, Y: number, Z: number, r: number): boolean {
  const l = freshOf(w);
  const dx = X - x;
  const dy = Y - y;
  const dz = Z - z;
  const long = dx * dx + dy * dy + dz * dz || 1;
  for (let i = 0; i < l.length; i += 4) {
    const a = l[i] - x;
    const b = l[i + 1] - y;
    const c = l[i + 2] - z;
    const t = Math.max(0, Math.min(1, (a * dx + b * dy + c * dz) / long));
    const p = a - dx * t;
    const q = b - dy * t;
    const s = c - dz * t;
    const near = l[i + 3] + r;
    if (p * p + q * q + s * s < near * near) return true;
  }
  return false;
}
/**
 * Whether something put up for this match stands within `r` metres of a place on the ground, or over it as high as
 * somebody is.
 */
export const dressed = (w: World, x: number, y: number, z: number, r: number) =>
  across(w, x, y + 0.2, z, x, y + 1.8, z, r);
/**
 * Whether a view found on the island as built will still do in a match: its cross can be dug at with whatever has been
 * put up since, and none of that is in the way of whoever draws it, or in front of the cross. Otherwise a place may
 * look as it likes, as the sketch is drawn of it as it is.
 */
export const stands = (w: World, l: Land, { x, y, z, cross: c }: View): boolean =>
  diggable(w, l, c.x, c.z) &&
  !dressed(w, c.x, c.y, c.z, 1) &&
  !across(w, x, y, z, x, y, z, 3) &&
  !across(w, x, y, z, c.x, c.y + 0.3, c.z, 0.7);

/**
 * Where to stand to draw something with the cross in front of it, or null if it couldn't be got into one picture from
 * there.
 */
function framed(l: Land, w: World, t: Thing, x: number, z: number, rnd: () => number): Aim | null {
  const y = groundAt(w, x, z);
  const back = Math.atan2(x - t.x, z - t.z) + (rnd() - 0.5) * 1.7;
  const off = 8.5 + rnd() * 8;
  const ex = x + Math.sin(back) * off;
  const ez = z + Math.cos(back) * off;
  const c = cellAt(l, ex, ez);
  if (c < 0 || l.head[c] < 60 || l.wide[c] < 1) return null;
  const ey = Math.max(l.y[c], l.water[c]) + 2 + rnd() * 1.6;
  const down = ey - y;
  const dl = Math.hypot(t.x - ex, t.z - ez);
  if (
    down < 1.3 ||
    down > 6.5 ||
    dl < t.r + 5 ||
    (t.front !== null && Math.cos(Math.atan2(ex - t.x, ez - t.z) - t.front) < 0.7)
  )
    return null;
  // From the foot of the cross to the top of the thing, with some air round both.
  const low = Math.atan2(-down, off);
  const high = Math.atan2(t.top - ey, Math.max(2, dl - t.r * 0.4));
  const span = Math.max(0.72, (high - low) / 0.7);
  const wide = Math.tan(span / 2);
  if (wide > 0.82) return null;
  const pitch = low + span * 0.3;
  const toX = Math.atan2(-(x - ex), -(z - ez));
  const toT = Math.atan2(-(t.x - ex), -(t.z - ez));
  const apart = Math.atan2(Math.sin(toX - toT), Math.cos(toX - toT));
  const half = Math.atan((wide * W) / H);
  // The thing a little to one side and the cross to the other, both well inside the frame.
  if (Math.abs(apart) + Math.atan2(t.r * 0.8, dl) > half * 1.25) return null;
  const r = (n: number) => Math.round(n * 1000) / 1000;
  return {
    x: r(ex),
    y: r(ey),
    z: r(ez),
    yaw: r(toT + apart * 0.42),
    pitch: r(pitch),
    wide: r(wide),
    cross: { x: r(x), y: r(y), z: r(z) },
    seed: 0,
  };
}

/** Where a place comes out in a picture, in dots, and how far off it is. */
export function onto(
  { x, y, z, yaw, pitch, wide }: Aim,
  to: { x: number; y: number; z: number },
  w: number,
  h: number,
): readonly [number, number, number] {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const a = to.x - x;
  const b = to.y - y;
  const c = to.z - z;
  const zoom = h / 2 / wide;
  const far = -a * sy * cp + b * sp - c * cy * cp;
  return [w / 2 + ((a * cy - c * sy) / far) * zoom, h / 2 - ((a * sy * sp + b * cp + c * cy * sp) / far) * zoom, far];
}

/**
 * How good a picture it makes, 0 for one that nobody could find anything by. `more` is what else there is to know in
 * it.
 */
function judge(page: Raster, alone: number, a: Aim, t: Thing, all: readonly Thing[]): number {
  const n = W * H;
  const [cx, cy, far] = onto(a, a.cross, W, H);
  // All of the cross is on open ground in plain sight.
  for (const [i, k] of [
    [0, 0],
    [-4, 0],
    [4, 0],
    [0, -2],
    [0, 2],
    [-3, -1.5],
    [3, 1.5],
    [-3, 1.5],
    [3, -1.5],
  ]) {
    const x = Math.round(cx + i);
    const y = Math.round(cy + k);
    if (x < 6 || y < 4 || x >= W - 6 || y >= H - 5) return 0;
    const o = y * W + x;
    if (page.kind[o] !== LAND || Math.abs(1 / page.near[o] - far) > 2.6 + Math.abs(k) * 1.5) return 0;
  }
  let mine = 0;
  let close = 0;
  let sky = 0;
  let leaf = 0;
  let x0 = W;
  let x1 = 0;
  let y0 = H;
  const others = new Map<Thing, number>();
  for (let o = 0; o < n; o++) {
    const k = page.kind[o];
    const id = page.part[o] - 1;
    if (k === SKY) {
      sky++;
      continue;
    }
    if (k === LEAF) leaf++;
    if (k !== LAND && (page.near[o] > 1 / 5 || page.near[o] > 1.6 / far) && !t.boxes.has(id)) close++;
    if (id < 0) continue;
    if (t.boxes.has(id)) {
      mine++;
      const x = o % W;
      const y = (o / W) | 0;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
    } else if (k !== LEAF && o % 3 === 0) {
      for (const q of all) {
        if (q !== t && q.of !== t.of && q.boxes.has(id)) {
          others.set(q, (others.get(q) ?? 0) + 3);
          break;
        }
      }
    }
  }
  const share = mine / n;
  const clear = mine / Math.max(1, alone);
  if (share < SMALL || clear < 0.55 || close / n > 0.13 || leaf / n > 0.42 || sky / n < 0.06 || y0 < 1) return 0;
  // Best when it fills a good part of the picture without being cut off.
  const size = Math.min(1, share / 0.11) * (share > 0.42 ? 0.7 : 1);
  const cut = (x0 <= 0 ? 0.8 : 1) * (x1 >= W - 1 ? 0.8 : 1);
  let more = 0;
  for (const [q, m] of others) {
    if (m > n * 0.006) more += q.sure * Math.min(1, m / (n * 0.03));
  }
  return Math.min(
    1,
    (0.3 + 0.7 * t.sure) * size * cut * (0.55 + 0.45 * clear) * (1 - (leaf / n) * 0.5) + Math.min(0.25, more * 0.16),
  );
}

/** Everything worth drawing, found once for an island. */
class Survey {
  readonly views: View[] = [];
  private readonly steps: Generator<void>;
  private done = false;
  constructor(w: World, pieces: readonly Placed[]) {
    this.steps = this.look(w, pieces);
  }
  /** Looks for that many milliseconds at the most, and says whether it has finished. */
  work(ms: number) {
    for (const t = performance.now(); !this.done && performance.now() - t < ms;) this.done = !!this.steps.next().done;
    return this.done;
  }

  private *look(w: World, pieces: readonly Placed[]): Generator<void> {
    const rnd = seeded(20262);
    const all = yield* things(w, pieces);
    const l = landOf(w);
    yield;
    const been = yield* walked(l);
    const spots: (readonly [x: number, z: number])[][] = all.map(() => []);
    const dig = new Uint8Array(l.w * l.d);
    const hw = l.w / 2;
    const hd = l.d / 2;
    for (let n = 0; n < all.length; n++) {
      const t = all[n];
      const span = t.r + BY;
      const i0 = Math.max(8, Math.floor(t.x - span + hw));
      const i1 = Math.min(l.w - 9, Math.ceil(t.x + span + hw));
      const k0 = Math.max(8, Math.floor(t.z - span + hd));
      const k1 = Math.min(l.d - 9, Math.ceil(t.z + span + hd));
      for (let k = k0; k <= k1; k++) {
        const z = k + 0.5 - hd;
        if (Math.abs(z - t.z) >= span) continue;
        const row = k * l.w;
        for (let i = i0; i <= i1; i++) {
          const c = row + i;
          if (!been[c]) continue;
          const x = i + 0.5 - hw;
          if (Math.abs(x - t.x) >= span) continue;
          let ok = dig[c];
          if (!ok) dig[c] = ok = diggable(w, l, x, z) ? 2 : 1;
          if (ok === 2) spots[n].push([x, z]);
        }
      }
      yield;
    }
    // Once round everything for each view that is wanted of it, so that a match that can't wait has some of all sorts.
    for (let n = 0; n < EACH; n++) {
      for (const [q, t] of all.entries()) {
        let best: View | null = null;
        for (let i = 0, drawn = 0; spots[q].length && i < TRIES && drawn < DRAWN && (best?.worth ?? 0) < FINE; i++) {
          const [x, z] = spots[q][Math.floor(rnd() * spots[q].length)];
          if (i % 12 === 11) yield;
          if (this.views.some(v => Math.hypot(v.cross.x - x, v.cross.z - z) < APART)) continue;
          const aim = framed(l, w, t, x, z, rnd);
          if (!aim || segment(w, aim.x, aim.y, aim.z, x, aim.cross.y + 0.2, z) || !shows(w, aim, t)) continue;
          drawn++;
          const whole = yield* plot(w, aim, W, H, { shaded: false, only: t.list });
          let alone = 0;
          for (const p of whole.page.part) {
            if (p) alone++;
          }
          if (alone < W * H * SMALL) continue;
          const { page } = yield* plot(w, aim, W, H, { shaded: false, far: FAR });
          const worth = judge(page, alone, aim, t, all);
          if (worth > (best?.worth ?? LEAST)) best = { ...aim, of: t.of, worth: Math.round(worth * 1000) / 1000 };
        }
        if (best) this.views.push(best);
      }
    }
  }
}
/** Every metre that can be walked to from the clearings and back again, without a jump. */
function* walked(l: Land): Generator<void, Uint8Array> {
  const seen = new Uint8Array(l.y.length);
  const todo = CLEARINGS.flatMap(([x, y, z]) => {
    const c = cellAt(l, x, z);
    return c >= 0 && Math.abs(l.y[c] - y) < 0.3 ? [c] : [];
  });
  for (const c of todo) seen[c] = 1;
  for (let n = 1; todo.length; n++) {
    const c = todo.pop()!;
    for (const o of [c - 1, c + 1, c - l.w, c + l.w]) {
      if (!seen[o] && can(l, WALKER, o) && Math.abs(l.y[o] - l.y[c]) <= WALKER.step) {
        seen[o] = 1;
        todo.push(o);
      }
    }
    if (n % 9000 === 0) yield;
  }
  return seen;
}
/**
 * Whether enough of a thing is in plain sight from there for it to be worth drawing to find out, by a few lines to it.
 */
function shows(w: World, a: Aim, t: Thing): boolean {
  let clear = 0;
  for (const [side, up] of [
    [0, 0.9],
    [0, 0.55],
    [-0.5, 0.6],
    [0.5, 0.6],
    [0, 0.25],
  ]) {
    const dx = t.x - a.x;
    const dz = t.z - a.z;
    const d = Math.hypot(dx, dz);
    const hit = segment(
      w,
      a.x,
      a.y,
      a.z,
      t.x - (dz / d) * t.r * side,
      t.low + (t.top - t.low) * up,
      t.z + (dx / d) * t.r * side,
    );
    if (!hit || t.boxes.has(hit.box) || hit.dist > d - t.r - 1) clear++;
  }
  return clear >= 3;
}
/** The least a picture may be worth. */
const LEAST = 0.56;
const surveys = new WeakMap<World, Survey>();
/** Gets on with looking an island over, for that many milliseconds. */
export function scoutViews(w: World, pieces: readonly Placed[], ms: number): boolean {
  let s = surveys.get(w);
  if (!s) surveys.set(w, (s = new Survey(w, pieces)));
  return s.work(ms);
}
/** What has been found so far. */
export const viewsOf = (w: World): readonly View[] => surveys.get(w)?.views ?? [];
