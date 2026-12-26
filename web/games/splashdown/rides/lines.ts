// Where the island's rides go and when, worked out once from the marks in its world. The server and browsers both do it
// and must agree to the last digit, so there is nothing here but + - * / and square roots.
import { cast, waterAt, type Mark, type Post, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { gone as lost } from '../tempest/halts.ts';

export type Point = { x: number; y: number; z: number };
const sq = Math.sqrt;
const lim = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
/** From 0 to 1, starting and stopping gently. */
export const ease = (u: number) => {
  const v = lim(u, 0, 1);
  return v * v * (3 - 2 * v);
};
/** The way the front of a piece looks: south until it is turned, by quarters. */
const frontOf = (m: Mark) => ({ x: Math.round(Math.sin(m.yaw)) + 0, z: Math.round(Math.cos(m.yaw)) + 0 });

// ---- Zip lines

/**
 * How far under the cable the feet of whoever hangs from it are, and how high the cable's ends are over the floors
 * there.
 */
export const HANG = 2.15;
export const ENDS = 2.6;
/**
 * How far to the right of the cable they hang, holding on with their left hand, and how far behind that hand, which is
 * so ahead of their eyes and up to the left.
 */
const ASIDE = 0.27;
const BEHIND = 0.6;
/** How far it sags for each metre it goes, unless that would have it climb again before the end. */
const SAG = 0.032;
/**
 * From the cable's upper end to its lower. `n` is its mark, `l` how far it goes along the ground, that way, and `sag`
 * how far it hangs below a straight line in the middle.
 */
export type Zip = {
  n: number;
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
  l: number;
  dx: number;
  dz: number;
  sag: number;
};
function zipOf(m: Mark, n: number): Zip | null {
  if (!m.to) return null;
  const a = [m.x, m.y + ENDS, m.z];
  const b = [m.to[0], m.to[1] + ENDS, m.to[2]];
  const [[x0, y0, z0], [x1, y1, z1]] = a[1] >= b[1] ? [a, b] : [b, a];
  const l = sq((x1 - x0) * (x1 - x0) + (z1 - z0) * (z1 - z0));
  return l < 4
    ? null
    : { n, x0, y0, z0, x1, y1, z1, l, dx: (x1 - x0) / l, dz: (z1 - z0) / l, sag: Math.min(SAG * l, (y0 - y1) * 0.22) };
}
/** How high its cable is, `u` of the way along, and how much it climbs there for each whole way along. */
export const cableAt = (q: Zip, u: number) => q.y0 + (q.y1 - q.y0) * u - 4 * q.sag * u * (1 - u);
export const climbAt = (q: Zip, u: number) => q.y1 - q.y0 - 4 * q.sag * (1 - 2 * u);
/** Metres of cable for each whole way along. */
export const stretchAt = (q: Zip, u: number) => {
  const c = climbAt(q, u);
  return sq(q.l * q.l + c * c);
};

/**
 * Where the feet are of whoever hangs `u` of the way along it. At both ends they are right under it, where the handle
 * is taken and let go.
 */
export function hangAt(q: Zip, u: number, out: Point): Point {
  const k = Math.min(1, (u * q.l) / 3, ((1 - u) * q.l) / 3);
  const a = ASIDE * k;
  const b = BEHIND * k;
  out.x = q.x0 + (q.x1 - q.x0) * u - q.dz * a - q.dx * b;
  out.y = cableAt(q, u) - HANG;
  out.z = q.z0 + (q.z1 - q.z0) * u + q.dx * a - q.dz * b;
  return out;
}

// ---- The cable car

/** How far either side of the middle of a station its two cars stop, and how high their floors are over its own. */
export const BAY = 2.1;
export const SILL = 0.25;
/** Half the length and width of the room inside, for the middle of whoever stands there, and how high its sides are. */
export const CAR = { l: 1.35, w: 0.8, side: 0.95, roof: 2.45, rope: 3.7 } as const;
/**
 * Metres a second, how hard it speeds up and slows, seconds it waits at each stop, and how long before it goes its
 * gates shut.
 */
const PACE = 9;
const PUSH = 1.5;
const WAIT = 9;
const SHUT = 1;
const WAITS = Math.round(WAIT / TICK);
/**
 * How far straight out of a station it goes before it turns to the next, and how much room it is given over whatever is
 * below.
 */
const OUT = 7.5;
const CLEAR = 2.6;
/** How much of that is level, whatever comes after it. */
const LEVEL = 5.5;
const EACH = 0.5;
/**
 * One car's way from the first stop to the last, sampled every EACH metres: where its floor is and which way along that
 * is.
 */
export type Track = {
  side: 1 | -1;
  x: Float64Array;
  y: Float64Array;
  z: Float64Array;
  dx: Float64Array;
  dz: Float64Array;
  /** How far along each stop is. */ stops: number[];
};
/** Half how thick a pylon is. */
export const MAST = 0.4;
export type Pylon = {
  x: number;
  z: number;
  /** The ground there, how high its arms are, and the way the line goes over it. */ foot: number;
  y: number;
  dx: number;
  dz: number;
};
export type Cable = {
  stops: Mark[];
  tracks: [Track, Track];
  pylons: Pylon[];
  /** Ticks from each stop to the next, and from one end to the other with every wait. */ runs: number[];
  half: number;
  /** All it goes over, with room round it. */ x0: number;
  z0: number;
  x1: number;
  z1: number;
};
/**
 * Where a car is: the middle of its floor, the way it points, how fast it goes, and which stop it stands at. `open` is
 * whether its gates are.
 */
export type Car = Point & {
  dx: number;
  dz: number;
  v: number;
  at: number;
  open: boolean;
  /** Seconds until it goes, while it stands. */ left: number;
};

/**
 * Stops that lead to one another, in lines. A stop leads to whichever is nearest where its mark says, if any is near,
 * so the last may say anything.
 */
function linesOf(stops: Mark[]): Mark[][] {
  const next = stops.map(m => {
    let best = -1;
    let near = 14 * 14;
    stops.forEach((o, i) => {
      if (!m.to || o === m) return;
      const x = o.x - m.to[0];
      const z = o.z - m.to[2];
      const d = x * x + z * z;
      if (d < near) {
        near = d;
        best = i;
      }
    });
    return best;
  });
  const beside = stops.map((_, i) => stops.flatMap((_, j) => (next[i] === j || next[j] === i ? [j] : [])));
  const seen = new Set<number>();
  const out: Mark[][] = [];
  const walk = (i: number) => {
    const l: Mark[] = [];
    for (let at: number | undefined = i; at !== undefined; at = beside[at].find(j => !seen.has(j))) {
      seen.add(at);
      l.push(stops[at]);
    }
    if (l.length > 1) out.push(l);
  };
  stops.forEach((_, i) => {
    if (beside[i].length === 1 && !seen.has(i)) walk(i);
  });
  stops.forEach((_, i) => {
    if (!seen.has(i)) walk(i);
  });
  return out;
}
/** The highest thing under a car there. */
function topAt(w: World, x: number, z: number, from: number) {
  let top = -1e9;
  for (const [i, j] of [
    [0, 0],
    [1.6, 0],
    [-1.6, 0],
    [0, 1.6],
    [0, -1.6],
  ])
    top = Math.max(top, cast(w, x + i, from, z + j, 0, -1, 0, from + 40)?.y ?? -1e9);
  return Math.max(top, waterAt(w, x, top, z) ?? top);
}
function cableOf(w: World, stops: Mark[]): Cable {
  const pylons: Pylon[] = [];
  const tracks = ([1, -1] as const).map(side => {
    // Round each corner on the way from bay to bay, in x and z only.
    const pts: { x: number; z: number; stop?: number }[] = [];
    stops.forEach((m, i) => {
      const f = frontOf(m);
      const prev = stops[i - 1];
      const next = stops[i + 1];
      const toward = (o: Mark) => ((o.x - m.x) * f.x + (o.z - m.z) * f.z >= 0 ? 1 : -1);
      const inn = prev ? toward(prev) : 0;
      const out = next ? toward(next) : 0;
      const on = next ?? m;
      const from = next ? m : prev;
      // To the right of the way the line goes.
      const px = -f.z;
      const pz = f.x;
      const s = (px * -(on.z - from.z) + pz * (on.x - from.x) >= 0 ? 1 : -1) * side * BAY;
      const x = m.x + px * s;
      const z = m.z + pz * s;
      if (prev) pts.push({ x: x + f.x * inn * OUT, z: z + f.z * inn * OUT });
      pts.push({ x, z, stop: i });
      if (next) pts.push({ x: x + f.x * out * OUT, z: z + f.z * out * OUT });
    });
    const way: { x: number; z: number; stop?: number }[] = [];
    pts.forEach((p, i) => {
      const a = pts[i - 1];
      const b = pts[i + 1];
      if (p.stop !== undefined || !a || !b) {
        way.push(p);
        return;
      }
      const la = sq((a.x - p.x) ** 2 + (a.z - p.z) ** 2);
      const lb = sq((b.x - p.x) ** 2 + (b.z - p.z) ** 2);
      const ka = Math.min(5, la * 0.45) / la;
      const kb = Math.min(5, lb * 0.45) / lb;
      const ax = p.x + (a.x - p.x) * ka;
      const az = p.z + (a.z - p.z) * ka;
      const bx = p.x + (b.x - p.x) * kb;
      const bz = p.z + (b.z - p.z) * kb;
      for (let j = 0; j <= 10; j++) {
        const u = j / 10;
        const v = 1 - u;
        way.push({ x: v * v * ax + 2 * u * v * p.x + u * u * bx, z: v * v * az + 2 * u * v * p.z + u * u * bz });
      }
    });
    // Then at even steps along it, with every stop on one.
    const X: number[] = [];
    const Z: number[] = [];
    const at: number[] = [];
    let leg: { x: number; z: number }[] = [];
    for (const p of way) {
      leg.push(p);
      if (p.stop === undefined) continue;
      if (leg.length > 1) {
        const far = [0];
        for (let i = 1; i < leg.length; i++)
          far.push(far[i - 1] + sq((leg[i].x - leg[i - 1].x) ** 2 + (leg[i].z - leg[i - 1].z) ** 2));
        const all = far[far.length - 1];
        const n = Math.max(2, Math.round(all / EACH));
        for (let i = 1, j = 1; i <= n; i++) {
          const d = (all * i) / n;
          while (j < far.length - 1 && far[j] < d) j++;
          const u = lim((d - far[j - 1]) / (far[j] - far[j - 1] || 1), 0, 1);
          X.push(leg[j - 1].x + (leg[j].x - leg[j - 1].x) * u);
          Z.push(leg[j - 1].z + (leg[j].z - leg[j - 1].z) * u);
        }
      } else {
        X.push(p.x);
        Z.push(p.z);
      }
      at.push(X.length - 1);
      leg = [p];
    }
    return { side, X, Z, at };
  });
  // Both tracks rise together, so that one pylon carries both: at each step, clear of whatever is under either.
  const [one, two] = tracks;
  const ys = new Map<number, Float64Array>();
  for (const t of tracks) ys.set(t.side, new Float64Array(t.X.length));
  for (let i = 1; i < stops.length; i++) {
    const a = one.at[i - 1];
    const b = one.at[i];
    const n = b - a;
    const c = two.at[i - 1];
    const d = two.at[i];
    const y0 = stops[i - 1].y + SILL;
    const y1 = stops[i].y + SILL;
    const from = Math.max(y0, y1) + 160;
    const still = Math.round(OUT / EACH);
    const flat = Math.round(LEVEL / EACH);
    const other = (j: number) => c + Math.round(((j - a) * (d - c)) / n);
    const need = new Float64Array(n + 1);
    const y = new Float64Array(n + 1);
    for (let j = still; j <= n - still; j++)
      need[j] =
        Math.max(topAt(w, one.X[a + j], one.Z[a + j], from), topAt(w, two.X[other(a + j)], two.Z[other(a + j)], from)) +
        CLEAR;
    const span = (p: number, q: number, yp: number, yq: number, deep: number) => {
      const l = (q - p) * EACH;
      const sag = Math.min(l * 0.02, 3);
      let worst = -1;
      let by = 0;
      for (let j = p; j <= q; j++) {
        const u = (j - p) / (q - p || 1);
        y[j] = yp + (yq - yp) * u - 4 * sag * u * (1 - u);
        if (j > still && j < n - still && need[j] - y[j] > by) {
          by = need[j] - y[j];
          worst = j;
        }
      }
      if (worst < 0 || deep > 7) return;
      const j = Math.round(lim(worst, still + 2, n - still - 2));
      const h = need[worst] + 0.8;
      const m = a + j;
      const o = other(m);
      const x = (one.X[m] + two.X[o]) / 2;
      const z = (one.Z[m] + two.Z[o]) / 2;
      const k = Math.min(b, m + 1);
      const lx = one.X[k] - one.X[m - 1];
      const lz = one.Z[k] - one.Z[m - 1];
      const l2 = sq(lx * lx + lz * lz) || 1;
      if (j <= p + 1 || j >= q - 1) return;
      pylons.push({ x, z, foot: cast(w, x, from, z, 0, -1, 0, from + 40)?.y ?? 0, y: h, dx: lx / l2, dz: lz / l2 });
      span(p, j, yp, h, deep + 1);
      span(j, q, h, yq, deep + 1);
    };
    y.fill(y0, 0, still + 1);
    y.fill(y1, n - still);
    span(still, n - still, y0, y1, 0);
    // The rope runs over the wheels of a pylon in a curve, and bends more gently still outside a station, from where a
    // car is clear of its deck.
    for (let pass = 0; pass < 3; pass++) {
      const was = y.slice();
      for (let j = flat + 1; j < n - flat; j++) {
        const end = Math.min(j, n - j) - flat;
        const h = Math.min(end, end < 24 ? 9 : 5);
        let s = 0;
        for (let e = -h; e <= h; e++) s += was[j + e];
        y[j] = s / (2 * h + 1);
      }
    }
    for (const t of tracks) {
      const Y = ys.get(t.side)!;
      const p = t.at[i - 1];
      const q = t.at[i];
      for (let j = p; j <= q; j++) Y[j] = y[Math.round(((j - p) * n) / (q - p))];
    }
  }
  const built = tracks.map(({ side, X, Z, at }): Track => {
    const n = X.length;
    const dx = new Float64Array(n);
    const dz = new Float64Array(n);
    // Level in its bay, and it leans round a corner no quicker than its own length.
    for (let i = 0; i < n; i++) {
      const p = Math.max(0, i - 3);
      const q = Math.min(n - 1, i + 3);
      const x = X[q] - X[p];
      const z = Z[q] - Z[p];
      const l = sq(x * x + z * z) || 1;
      dx[i] = x / l;
      dz[i] = z / l;
    }
    return {
      side,
      x: Float64Array.from(X),
      y: ys.get(side)!,
      z: Float64Array.from(Z),
      dx,
      dz,
      stops: at.map(i => i * EACH),
    };
  });
  const xs = built.flatMap(t => [...t.x]);
  const zs = built.flatMap(t => [...t.z]);
  // The way round the outside of a bend is longer, but both take as long over it.
  const runs = stops
    .slice(1)
    .map((_, i) => Math.ceil(taken(Math.max(...built.map(t => t.stops[i + 1] - t.stops[i]))) / TICK));
  return {
    stops,
    tracks: built as [Track, Track],
    pylons,
    runs,
    half: runs.reduce((a, r) => a + r + WAITS, 0),
    x0: Math.min(...xs) - 5,
    z0: Math.min(...zs) - 5,
    x1: Math.max(...xs) + 5,
    z1: Math.max(...zs) + 5,
  };
}
/** Seconds to go `l` metres from standing to standing, and how far that has got after `t`. */
const taken = (l: number) => (l * PUSH < PACE * PACE ? 2 * sq(l / PUSH) : l / PACE + PACE / PUSH);
function gone(l: number, t: number) {
  const all = taken(l);
  const top = Math.min(PACE, (PUSH * all) / 2);
  const up = top / PUSH;
  return t <= 0
    ? 0
    : t >= all
      ? l
      : t < up
        ? (PUSH * t * t) / 2
        : t > all - up
          ? l - (PUSH * (all - t) * (all - t)) / 2
          : (top * up) / 2 + top * (t - up);
}
/**
 * Where one of its two cars is at a tick, which may be a fraction, into `out`. The second is as far from the last stop
 * as the first is from the first.
 */
export function carAt(c: Cable, side: 0 | 1, tick: number, out: Car): Car {
  const t = c.tracks[side];
  const last = t.stops.length - 1;
  let p = (tick - lost(c, tick) + (side ? c.half : 0)) % (2 * c.half);
  let s = 0;
  let v = 0;
  let at = -1;
  let left = 0;
  if (p < 0) p += 2 * c.half;
  // On the way back it is the same over again from the other end.
  const back = p >= c.half;
  if (back) p -= c.half;
  for (let i = 0; i < last; i++) {
    const a = back ? last - i : i;
    const b = back ? a - 1 : a + 1;
    const l = Math.abs(t.stops[b] - t.stops[a]);
    const way = back ? -1 : 1;
    const run = c.runs[back ? b : a];
    if (p < WAITS) {
      s = t.stops[a];
      at = a;
      left = (WAITS - p) * TICK;
      break;
    }
    if (p < WAITS + run) {
      const e = (p - WAITS) * TICK;
      const d = gone(l, e);
      s = t.stops[a] + way * d;
      v = ((gone(l, e + TICK) - d) / TICK) * way;
      break;
    }
    p -= WAITS + run;
  }
  const u = lim(s / EACH, 0, t.x.length - 1);
  const j = Math.min(t.x.length - 2, Math.floor(u));
  const f = u - j;
  const k = j + 1;
  out.x = t.x[j] + (t.x[k] - t.x[j]) * f;
  out.y = t.y[j] + (t.y[k] - t.y[j]) * f;
  out.z = t.z[j] + (t.z[k] - t.z[j]) * f;
  const dx = t.dx[j] + (t.dx[k] - t.dx[j]) * f;
  const dz = t.dz[j] + (t.dz[k] - t.dz[j]) * f;
  const l = sq(dx * dx + dz * dz) || 1;
  out.dx = dx / l;
  out.dz = dz / l;
  out.v = v;
  out.at = at;
  out.left = left;
  out.open = at >= 0 && left > SHUT && left < WAIT - 0.4;
  return out;
}
export const newCar = (): Car => ({ x: 0, y: 0, z: 0, dx: 0, dz: 1, v: 0, at: -1, open: false, left: 0 });

// ---- The cannon

/**
 * How hard a shot is pulled down, and the ticks from getting in to the bang: in at the back, up the barrel as it is
 * wound to where it aims, and a drum roll.
 */
export const PULL = 14;
export const LOADED = 40;
export const AIMED = 112;
export const BANG = 192;
/**
 * How far the pivot of the barrel is ahead of and over where they get in, and how far along the barrel from there their
 * eyes are once they are up it.
 */
export const PIVOT = { ahead: 1.95, up: 0.75 };
export const SNOUT = 2.75;
/** From an eye at the end of a barrel down to the feet that belong to it, standing. */
const EYE = 1.65;
/**
 * `f` is the way the cannon faces, `pivot` what its barrel turns on, `d` the way it points when it fires, `from` the
 * feet of whoever is shot, `v` how fast they go, and `ticks` how long until they are there.
 */
export type Cannon = {
  n: number;
  at: Point;
  f: { x: number; z: number };
  pivot: Point;
  d: Point;
  from: Point;
  v: Point;
  to: Point;
  ticks: number;
};
function cannonOf(m: Mark, n: number): Cannon | null {
  if (!m.to) return null;
  const f = frontOf(m);
  const pivot = { x: m.x + f.x * PIVOT.ahead, y: m.y + PIVOT.up, z: m.z + f.z * PIVOT.ahead };
  const to = { x: m.to[0], y: m.to[1], z: m.to[2] };
  let d: Point = { x: f.x * 0.6, y: 0.8, z: f.z * 0.6 };
  let from = pivot;
  let v = d;
  let ticks = 1;
  // Where the shot starts depends on which way it goes, which settles in a few goes.
  for (let i = 0; i < 8; i++) {
    from = { x: pivot.x + d.x * SNOUT, y: pivot.y + d.y * SNOUT - EYE, z: pivot.z + d.z * SNOUT };
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const l = sq(dx * dx + dz * dz);
    const top = Math.max(from.y, to.y) + 24 + 0.2 * l;
    const up = sq((2 * (top - from.y)) / PULL);
    const down = sq((2 * (top - to.y)) / PULL);
    ticks = Math.round((up + down) / TICK);
    const t = ticks * TICK;
    v = { x: dx / t, y: (to.y - from.y + (PULL * TICK * TICK * ticks * (ticks + 1)) / 2) / t, z: dz / t };
    const s = sq(v.x * v.x + v.y * v.y + v.z * v.z);
    d = { x: v.x / s, y: v.y / s, z: v.z / s };
  }
  return { n, at: m, f, pivot, d, from, v, to, ticks };
}
/**
 * The way a barrel points `s` ticks after someone got in: low, to be got into, then wound up and round to where it
 * aims.
 */
export function barrelAt(c: Cannon, s: number, out: Point): Point {
  const e = ease((s - LOADED * 0.6) / (AIMED - LOADED * 0.6));
  const x = c.f.x * 0.94 * (1 - e) + c.d.x * e;
  const y = 0.34 * (1 - e) + c.d.y * e;
  const z = c.f.z * 0.94 * (1 - e) + c.d.z * e;
  const l = sq(x * x + y * y + z * z);
  out.x = x / l;
  out.y = y / l;
  out.z = z / l;
  return out;
}

// ---- What throws people up

/** How far from its middle a mushroom or a geyser's column reaches. */
export const CAP = 2.35;
export const SPOUT = 1.9;
export type Bounce = { n: number; x: number; y: number; z: number; up: number };
/**
 * Goes off every `every` ticks, `late` of them after the match's first. The column stands `h` high and throws at `v`
 * metres a second whoever is in it.
 */
export type Geyser = {
  n: number;
  x: number;
  y: number;
  z: number;
  up: number;
  h: number;
  v: number;
  every: number;
  late: number;
};
/** Ticks that it rumbles for first, and that it spouts for. */
export const RUMBLE = 270;
export const GUSH = 290;
const geyserOf = (m: Mark, n: number): Geyser => {
  const up = m.n ?? 50;
  const v = 10 + 0.2 * up;
  const every = 60 * (25 + (n % 4) * 2);
  return { n, x: m.x, y: m.y, z: m.z, up, h: Math.max(2, up - (v * v) / 40), v, every, late: (n * 977) % every };
};
/** How far into rumbling it is, 0 to 1, and how much of its column stands. */
export function gushAt(
  g: Geyser,
  tick: number,
  out: { warn: number; up: number; /** Ticks since it went off, or until it does if below 0. */ since: number },
) {
  let p = (tick + g.late) % g.every;
  if (p < 0) p += g.every;
  const since = p - (g.every - GUSH);
  out.since = since;
  out.warn = since < -RUMBLE ? 0 : since < 0 ? 1 + since / RUMBLE : 0;
  out.up =
    since < 0
      ? 0
      : since < 40
        ? 1 - (1 - since / 40) * (1 - since / 40)
        : since > GUSH - 70
          ? ease((GUSH - since) / 70)
          : 1;
  return out;
}

/** How fast a geyser throws up whatever is right there at a tick, in metres a second, or 0. */
export function spouting(w: World, x: number, y: number, z: number, tick: number): number {
  for (const g of ridesOf(w).geysers) {
    if (Math.hypot(x - g.x, z - g.z) < SPOUT && y > g.y - 1 && y < g.y + 2 && gushAt(g, tick, spouts).up > 0)
      return g.v;
  }
  return 0;
}
const spouts = { warn: 0, up: 0, since: 0 };

export type Rides = {
  zips: Zip[];
  cables: Cable[];
  cannons: Cannon[];
  bounces: Bounce[];
  geysers: Geyser[];
  none: boolean;
};
const known = new WeakMap<World, Rides>();
/** Every ride there is on it. */
export function ridesOf(w: World): Rides {
  let r = known.get(w);
  if (!r) {
    const all = (w.marks ?? []).map((m, n) => ({ m, n }));
    const of = (kind: string) => all.filter(q => q.m.kind === kind);
    const sure = <T>(l: (T | null)[]) => l.filter((q): q is T => q !== null);
    r = {
      zips: sure(of('zip').map(q => zipOf(q.m, q.n))),
      cables: linesOf(of('cable').map(q => q.m)).map(l => cableOf(w, l)),
      cannons: sure(of('cannon').map(q => cannonOf(q.m, q.n))),
      bounces: of('bounce').map(({ m, n }) => ({ n, x: m.x, y: m.y, z: m.z, up: m.n ?? 9 })),
      geysers: of('geyser').map(q => geyserOf(q.m, q.n)),
      none: false,
    };
    r.none = !(r.zips.length + r.cables.length + r.cannons.length + r.bounces.length + r.geysers.length);
    known.set(w, r);
  }
  return r;
}
/** The cable cars' pylons, for robots to go round, from a little way into the ground up. */
export const pylonsOf = (w: World): Post[] =>
  ridesOf(w).cables.flatMap(c => c.pylons.map(p => ({ x: p.x, z: p.z, r: MAST, y0: p.foot - 1, y1: p.y + CAR.rope })));
/**
 * The highest cable within `r` metres of a spot, for whatever flies to keep over, as none of them is in the world:
 * -Infinity if there is none.
 */
export function strungOver(w: World, x: number, z: number, r: number): number {
  const all = ridesOf(w);
  let top = -Infinity;
  for (const q of all.zips) {
    const d = (x - q.x0) * q.dx + (z - q.z0) * q.dz;
    const off = (x - q.x0) * q.dz - (z - q.z0) * q.dx;
    if (off > -r && off < r && d > -r && d < q.l + r) top = Math.max(top, cableAt(q, lim((d - r) / q.l, 0, 1)));
  }
  for (const c of all.cables) {
    if (x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r) {
      for (const t of c.tracks) {
        for (let i = 0; i < t.x.length; i += 4) {
          if ((t.x[i] - x) * (t.x[i] - x) + (t.z[i] - z) * (t.z[i] - z) < r * r) top = Math.max(top, t.y[i] + CAR.rope);
        }
      }
    }
  }
  return top;
}
