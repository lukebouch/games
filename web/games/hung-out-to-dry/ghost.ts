// The route of one best lap on this device, in the server's clock. No names or controls.
import { lerp, round, turn } from '../../kit/math.ts';
import { preference } from '../../kit/input/store.ts';
import { lean } from './physics.ts';
import { IS_OUT, LEFT, type Plane } from './rules.ts';

type Sample = [ms: number, x: number, y: number, z: number, yaw: number, pitch: number, bank: number, life: number];
export type FlightPath = Sample[];
type Trace = { ms: number; path: FlightPath };
type Store = { get(): Trace | null; set(trace: Trace): void };
export type Pose = { x: number; y: number; z: number; yaw: number; pitch: number; bank: number };
const STEP = 100;
const LIMIT = 300_000;
export function readFlight(raw: unknown): Trace | undefined {
  const f = raw as Trace | null;
  if (
    !f ||
    !Number.isSafeInteger(f.ms) ||
    f.ms <= 0 ||
    f.ms > LIMIT ||
    !Array.isArray(f.path) ||
    f.path.length < 2 ||
    f.path.length > 1 + LIMIT / STEP
  )
    return;
  let last = -1;
  for (const p of f.path) {
    if (!Array.isArray(p) || p.length !== 8 || !Number.isSafeInteger(p[0]) || p[0] <= last || p[0] > f.ms) return;
    if (!p.slice(1).every(v => Number.isFinite(v) && Math.abs(v) < 10_000)) return;
    last = p[0];
  }
  return { ms: f.ms, path: f.path };
}
const local = preference<Trace | null>('hd:fjord:ghost:1', null, readFlight);

/** Find the pair either side of this time. Disappear through a crash, a retry or a long pause in the data. */
export function at(path: FlightPath, ms: number): Pose | null {
  if (path.length < 2 || ms < path[0][0] || ms > path.at(-1)![0]) return null;
  let lo = 0,
    hi = path.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (path[mid][0] <= ms) lo = mid;
    else hi = mid;
  }
  const a = path[lo],
    b = path[hi];
  const span = b[0] - a[0];
  if (a[7] !== b[7] || span > 320) return null;
  const t = (ms - a[0]) / span;
  return {
    x: lerp(a[1], b[1], t),
    y: lerp(a[2], b[2], t),
    z: lerp(a[3], b[3], t),
    yaw: a[4] + turn(b[4] - a[4]) * t,
    pitch: lerp(a[5], b[5], t),
    bank: a[6] + turn(b[6] - a[6]) * t,
  };
}

export class Ghost {
  private kept: Store;
  private previous: FlightPath = [];
  private current: FlightPath = [];
  private since = 0;
  constructor(kept: Store = local) {
    this.kept = kept;
  }
  record(time: number, p: Plane, improved: boolean, best: number | undefined) {
    if (!p.rally) return;
    const { since } = p.rally;
    if (since !== this.since) {
      if (improved && best) {
        this.previous = this.current;
        if (this.previous.length >= 2) this.kept.set({ ms: best, path: this.previous });
      } else {
        // Check once per lap in case another tab set the record. Older best times can lack a recording.
        const saved = this.kept.get();
        this.previous = saved && saved.ms === best ? saved.path : [];
      }
      this.since = since;
      this.current = [];
    }
    const ms = Math.round((time - since) * 1000);
    if (p.f & IS_OUT || ms < 0 || ms > LIMIT || ms < (this.current.at(-1)?.[0] ?? -STEP) + STEP) return;
    const [x, y, z, yaw, pitch, w, roll] = p.p;
    const bank = lean({ w, roll, side: p.f & LEFT ? -1 : 1 });
    this.current.push([ms, round(x, 10), round(y, 10), round(z, 10), round(yaw), round(pitch), round(bank), p.life]);
  }
  at(time: number) {
    return at(this.previous, (time - this.since) * 1000);
  }
}
