// The cable cars: what a line of them is, and where its cars are at any tick. Where it goes over the island is worked
// out in cable-way.ts. The server and browsers both do it and must agree to the last digit, so there is nothing here
// but + - * / and square roots.
import type { Mark } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { limit } from '../exact.ts';
import { gone as stoodStill } from '../tempest/halts.ts';

export type Point = { x: number; y: number; z: number };

/** How far either side of the middle of a station its two cars stop. */
export const BAY = 2.1;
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
export const WAITS = Math.round(WAIT / TICK);
/** How far apart a track's samples are, in metres. */
export const EACH = 0.5;
/**
 * One car's way from the first stop to the last, sampled every EACH metres: where its floor is and which way along that
 * is.
 */
export type Track = {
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
export const newCar = (): Car => ({ x: 0, y: 0, z: 0, dx: 0, dz: 1, v: 0, at: -1, open: false, left: 0 });

/** Seconds to go `metres` from standing to standing. */
export const taken = (metres: number) =>
  metres * PUSH < PACE * PACE ? 2 * Math.sqrt(metres / PUSH) : metres / PACE + PACE / PUSH;
/** How far that has got after `t` seconds. */
function gone(metres: number, t: number) {
  const all = taken(metres);
  const top = Math.min(PACE, (PUSH * all) / 2);
  const speedingUp = top / PUSH;
  if (t <= 0) return 0;
  if (t >= all) return metres;
  if (t < speedingUp) return (PUSH * t * t) / 2;
  if (t > all - speedingUp) return metres - (PUSH * (all - t) * (all - t)) / 2;
  return (top * speedingUp) / 2 + top * (t - speedingUp);
}
/**
 * Where one of its two cars is at a tick, which may be a fraction, into `out`. The second is as far from the last stop
 * as the first is from the first.
 */
export function carAt(c: Cable, side: 0 | 1, tick: number, out: Car): Car {
  const track = c.tracks[side];
  const round = 2 * c.half;
  let into = (tick - stoodStill(c, tick) + (side ? c.half : 0)) % round;
  if (into < 0) into += round;
  const along = whereAlong(c, track, into, out);
  lieOn(track, along, out);
  out.open = out.at >= 0 && out.left > SHUT && out.left < WAIT - 0.4;
  return out;
}
/** How far along its track a car is `into` ticks into going there and back, with its speed and its stop into `out`. */
function whereAlong(c: Cable, track: Track, into: number, out: Car): number {
  const last = track.stops.length - 1;
  // On the way back it is the same over again from the other end.
  const back = into >= c.half;
  const way = back ? -1 : 1;
  let p = back ? into - c.half : into;
  out.v = 0;
  out.at = -1;
  out.left = 0;
  for (let i = 0; i < last; i++) {
    const a = back ? last - i : i;
    const b = back ? a - 1 : a + 1;
    const run = c.runs[back ? b : a];
    if (p < WAITS) {
      out.at = a;
      out.left = (WAITS - p) * TICK;
      return track.stops[a];
    }
    if (p < WAITS + run) {
      const metres = Math.abs(track.stops[b] - track.stops[a]);
      const seconds = (p - WAITS) * TICK;
      const d = gone(metres, seconds);
      out.v = ((gone(metres, seconds + TICK) - d) / TICK) * way;
      return track.stops[a] + way * d;
    }
    p -= WAITS + run;
  }
  return 0;
}
/** Puts a car `along` metres down a track, between two of its samples. */
function lieOn(t: Track, along: number, out: Car) {
  const u = limit(along / EACH, 0, t.x.length - 1);
  const j = Math.min(t.x.length - 2, Math.floor(u));
  const k = j + 1;
  const f = u - j;
  out.x = t.x[j] + (t.x[k] - t.x[j]) * f;
  out.y = t.y[j] + (t.y[k] - t.y[j]) * f;
  out.z = t.z[j] + (t.z[k] - t.z[j]) * f;
  const dx = t.dx[j] + (t.dx[k] - t.dx[j]) * f;
  const dz = t.dz[j] + (t.dz[k] - t.dz[j]) * f;
  const l = Math.sqrt(dx * dx + dz * dz) || 1;
  out.dx = dx / l;
  out.dz = dz / l;
}
