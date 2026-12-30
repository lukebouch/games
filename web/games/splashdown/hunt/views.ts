// Finds places on the island worth a treasure sketch: somewhere to dig, and somewhere near it to have drawn it from,
// with something in the picture that whoever has it will know when they see it.
// Looking takes a while, so an island is looked over once, a little at a time while people are choosing what to play,
// and matches pick among what was found. It comes out the same every time.
import { angle, round, seeded } from '../../../kit/math.ts';
import type { Placed } from '../../../engine/level.ts';
import { groundAt, segment, type World } from '../../../engine/world.ts';
import { chartOf } from '../chart.ts';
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
import type { Spot } from '../parts.ts';
import { H, SMALL, W, judge } from './judge.ts';
import { knownOn, type Thing } from './known.ts';
import type { Aim } from './pen/eye.ts';
import { plot } from './pen/plot.ts';

/** Someone to walk there: a metre clear all round, and no step they couldn't take without jumping. */
const WALKER: Needs = { wide: 1, tall: 22, step: 0.6, wade: 0.5 };
/** How far off anything in a view matters, in metres. */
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
 * How far beyond the edge of a thing its cross may be, in metres, the least a picture may be worth, and a view good
 * enough to look no further.
 */
const BY = 30;
const LEAST = 0.56;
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
type Place = readonly [x: number, z: number];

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
  if (chartOf(w).home && GROUNDS.some(g => Math.max(Math.abs(g.x - x), Math.abs(g.z - z)) < WIDE / 2 + 3)) return false;
  return (
    chartOf(w).loot.every(q => Math.abs(q[0] - x) > LEFT || Math.abs(q[2] - z) > LEFT) &&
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
function across(w: World, from: Spot, to: Spot, r: number): boolean {
  const l = freshOf(w);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const long = dx * dx + dy * dy + dz * dz || 1;
  for (let i = 0; i < l.length; i += 4) {
    const a = l[i] - from.x;
    const b = l[i + 1] - from.y;
    const c = l[i + 2] - from.z;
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
  across(w, { x, y: y + 0.2, z }, { x, y: y + 1.8, z }, r);
/**
 * Whether a view found on the island as built will still do in a match: its cross can be dug at with whatever has been
 * put up since, and none of that is in the way of whoever draws it, or in front of the cross. Otherwise a place may
 * look as it likes, as the sketch is drawn of it as it is.
 */
export const stands = (w: World, l: Land, v: View): boolean =>
  diggable(w, l, v.cross.x, v.cross.z) &&
  !dressed(w, v.cross.x, v.cross.y, v.cross.z, 1) &&
  !across(w, v, v, 3) &&
  !across(w, v, { x: v.cross.x, y: v.cross.y + 0.3, z: v.cross.z }, 0.7);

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
  const apart = angle(toX - toT);
  const half = Math.atan((wide * W) / H);
  // The thing a little to one side and the cross to the other, both well inside the frame.
  if (Math.abs(apart) + Math.atan2(t.r * 0.8, dl) > half * 1.25) return null;
  return {
    x: round(ex),
    y: round(ey),
    z: round(ez),
    yaw: round(toT + apart * 0.42),
    pitch: round(pitch),
    wide: round(wide),
    cross: { x: round(x), y: round(y), z: round(z) },
    seed: 0,
  };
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
    const all = yield* knownOn(w, pieces);
    const l = landOf(w);
    yield;
    const been = yield* walked(w, l);
    const spots = yield* spotsBy(w, l, all, been);
    // Once round everything for each view that is wanted of it, so that a match that can't wait has some of all sorts.
    for (let n = 0; n < EACH; n++) {
      for (const [i, t] of all.entries()) {
        const best = yield* this.bestOf(w, l, t, spots[i], all, rnd);
        if (best) this.views.push(best);
      }
    }
  }
  /** The best view of one thing among those tried, with its cross on one of `spots`. */
  private *bestOf(
    w: World,
    l: Land,
    t: Thing,
    spots: readonly Place[],
    all: readonly Thing[],
    rnd: () => number,
  ): Generator<void, View | null> {
    let best: View | null = null;
    for (let i = 0, drawn = 0; spots.length && i < TRIES && drawn < DRAWN && (best?.worth ?? 0) < FINE; i++) {
      const [x, z] = spots[Math.floor(rnd() * spots.length)];
      if (i % 12 === 11) yield;
      if (this.views.some(v => Math.hypot(v.cross.x - x, v.cross.z - z) < APART)) continue;
      const aim = framed(l, w, t, x, z, rnd);
      if (!aim || segment(w, aim.x, aim.y, aim.z, x, aim.cross.y + 0.2, z) || !shows(w, aim, t)) continue;
      drawn++;
      const worth = yield* worthOf(w, aim, t, all);
      if (worth > (best?.worth ?? LEAST)) best = { ...aim, of: t.of, worth: round(worth) };
    }
    return best;
  }
}
/** How good a sketch from there is, by drawing it small. */
function* worthOf(w: World, aim: Aim, t: Thing, all: readonly Thing[]): Generator<void, number> {
  const whole = yield* plot(w, aim, W, H, { shaded: false, only: t.list });
  let alone = 0;
  for (const p of whole.page.part) {
    if (p) alone++;
  }
  if (alone < W * H * SMALL) return 0;
  const { page } = yield* plot(w, aim, W, H, { shaded: false, far: FAR });
  return judge(page, alone, aim, t, all);
}
/** Where the cross could be for each thing: near it, somewhere that can be walked to and dug. */
function* spotsBy(w: World, l: Land, all: readonly Thing[], been: Uint8Array): Generator<void, Place[][]> {
  /** What has been asked of each metre so far. */
  const asked = new Map<number, boolean>();
  const halfW = l.w / 2;
  const halfD = l.d / 2;
  const spots: Place[][] = [];
  for (const t of all) {
    const by: Place[] = [];
    const span = t.r + BY;
    const i0 = Math.max(8, Math.floor(t.x - span + halfW));
    const i1 = Math.min(l.w - 9, Math.ceil(t.x + span + halfW));
    const k0 = Math.max(8, Math.floor(t.z - span + halfD));
    const k1 = Math.min(l.d - 9, Math.ceil(t.z + span + halfD));
    for (let k = k0; k <= k1; k++) {
      const z = k + 0.5 - halfD;
      for (let i = i0; i <= i1; i++) {
        const x = i + 0.5 - halfW;
        const c = k * l.w + i;
        if (!been[c] || Math.abs(z - t.z) >= span || Math.abs(x - t.x) >= span) continue;
        let ok = asked.get(c);
        if (ok === undefined) asked.set(c, (ok = diggable(w, l, x, z)));
        if (ok) by.push([x, z]);
      }
    }
    spots.push(by);
    yield;
  }
  return spots;
}
/** Every metre that can be walked to from the clearings and back again, without a jump. */
function* walked(w: World, l: Land): Generator<void, Uint8Array> {
  const seen = new Uint8Array(l.y.length);
  const todo = chartOf(w).clearings.flatMap(([x, y, z]) => {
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
const surveys = new WeakMap<World, Survey>();
/** Gets on with looking an island over, for that many milliseconds. */
export function scoutViews(w: World, pieces: readonly Placed[], ms: number): boolean {
  let s = surveys.get(w);
  if (!s) surveys.set(w, (s = new Survey(w, pieces)));
  return s.work(ms);
}
/** What has been found so far. */
export const viewsOf = (w: World): readonly View[] => surveys.get(w)?.views ?? [];
