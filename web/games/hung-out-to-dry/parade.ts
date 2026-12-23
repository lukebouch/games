// The lap of honor once a match is over: whoever won flies it, trailing what they delivered, with everyone else behind. Each browser flies it alone, as the server has stopped by then.
import * as G from './rules.ts';
import * as L from './land.ts';
import { ranked } from '../../kit/match/standings.ts';
import { clamp } from '../../kit/math.ts';

/** How fast it goes, how long the last moment of the match flies on before it, and how much room is kept over the land. */
export const PACE = 30, HOLD = 0.9, ROOM = 34;
/** How far to the side of each other those who won fly, and how far behind each other. */
export const ABREAST = 12.5, BEHIND = 9;
/** A loop out over the mouth of the fjord and back in over the bridge. */
const MID = [2, 262], WIDE = 118, DEEP = 218, N = 180;
type Mark = { x: number; y: number; z: number; s: number };
let way: Mark[] | null = null, long = 0;
function track() {
  if (way) return way;
  const at = (i: number) => { const a = -i / N * Math.PI * 2; return { x: MID[0] + Math.cos(a) * WIDE, z: MID[1] + Math.sin(a) * DEEP }; };
  // Over whatever is highest for some way round, and smooth from one height to the next.
  const high = Array.from({ length: N }, (_, i) => { const p = at(i), nx = (p.x - MID[0]) / WIDE, nz = (p.z - MID[1]) / DEEP, l = Math.hypot(nx, nz); let h = 0; for (let o = -60; o <= 60; o += 12) { const x = p.x + nx / l * o, z = p.z + nz / l * o; h = Math.max(h, L.ground(x, z), Math.abs(z - L.BRIDGE.z) < 30 && Math.abs(x - L.BRIDGE.x) < L.BRIDGE.reach + 10 ? L.BRIDGE.top + 2 : 0); } return Math.max(74, h + ROOM); });
  const top = high.map((_, i) => { let h = 0; for (let k = -20; k <= 20; k++) h = Math.max(h, high[(i + k + N) % N]); return h; });
  const y = top.map((_, i) => { let h = 0; for (let k = -20; k <= 20; k++) h += top[(i + k + N) % N]; return h / 41; });
  let s = 0;
  way = y.map((h, i) => { const p = at(i), q = at(i + 1), m = { ...p, y: h, s }; s += Math.hypot(q.x - p.x, q.z - p.z); return m; });
  long = s;
  return way;
}
/** Where the loop is, `s` along it. */
function along(s: number) {
  const w = track(); s = ((s % long) + long) % long;
  let i = Math.min(N - 1, Math.floor(s / long * N)); while (w[i].s > s) i--; while (i < N - 1 && w[i + 1].s <= s) i++;
  const p0 = w[(i + N - 1) % N], a = w[i], b = w[(i + 1) % N], p1 = w[(i + 2) % N], t = (s - a.s) / ((i === N - 1 ? long : b.s) - a.s), f = (k: 'x' | 'y' | 'z') => a[k] + 0.5 * t * (b[k] - p0[k] + t * (2 * p0[k] - 5 * a[k] + 4 * b[k] - p1[k] + t * (3 * (a[k] - b[k]) + p1[k] - p0[k])));
  return { x: f('x'), y: f('y'), z: f('z') };
}

export type Place = { x: number; y: number; z: number; yaw: number; pitch: number; w: number };
type Flier = Pick<G.Plane, 'id' | 'team' | 'score' | 'color'>;
/** Who won: everybody on the side that did, or everybody who tied. Nobody, if nothing was delivered. */
export function champions(all: readonly Flier[], teams: readonly number[]) {
  if (teams.length) { const best = Math.max(...teams); return best ? all.filter(p => teams[p.team] === best) : []; }
  const best = Math.max(0, ...all.map(p => p.score)); return best ? all.filter(p => p.score === best) : [];
}
export class Parade {
  /** Whoever is at the front of it. */
  readonly lead: number;
  /** How many are abreast at the front. */
  readonly front: number;
  private slots = new Map<number, { back: number; side: number; up: number }>(); private lines = new Map<number, string>(); private start: number;
  constructor(all: readonly Flier[], teams: readonly number[], start = 0.045) {
    const won = ranked(champions(all, teams), p => p.score), first = won.length ? won : ranked([...all], p => p.score).slice(0, 1), rest = ranked(all.filter(p => !first.includes(p)), p => p.score);
    this.lead = first[0]?.id ?? 0; this.front = Math.max(1, first.length); track(); this.start = start * long;
    // The first in the middle, then out to either side by turns.
    first.forEach((p, i) => { const k = Math.ceil(i / 2) * (i % 2 ? -1 : 1); this.slots.set(p.id, { back: Math.abs(k) * BEHIND, side: k * ABREAST, up: Math.abs(k) * -1.5 }); if (won.length) this.lines.set(p.id, Array.from({ length: Math.min(G.FULL, p.score) }, (_, i) => (i * 3 + (i >> 1)) % L.KINDS).join('')); });
    const out = Math.ceil((first.length - 1) / 2) * ABREAST;
    rest.forEach((p, i) => { const row = i >> 1, k = i % 2 ? -1 : 1; this.slots.set(p.id, { back: 25 + row * 21 + (i % 2) * 8, side: k * (Math.min(out, 21) + 20 + row * 7), up: 5 + row * 5.5 + (i % 2) * 2.5 }); });
  }
  /** What they trail. */
  line(id: number) { return this.lines.get(id) ?? ''; }
  at(id: number, t: number): Place {
    const o = this.slots.get(id) ?? { back: 40, side: 0, up: 16 }, s = this.start + t * PACE - o.back, put = (s: number, t: number) => {
      const p = along(s), a = along(s - 2), b = along(s + 2), l = Math.hypot(b.x - a.x, b.z - a.z), fx = (b.x - a.x) / l, fz = (b.z - a.z) / l, loose = o.side || o.back ? 1 : 0.35, side = o.side + Math.sin(t * 0.55 + id * 1.9) * 2 * loose;
      return { x: p.x - fz * side, y: p.y + o.up + Math.sin(t * 0.8 + id * 2.6) * 1.1 * loose, z: p.z + fx * side };
    };
    const p = put(s, t), a = put(s - 4, t - 4 / PACE), b = put(s + 4, t + 4 / PACE), yaw = Math.atan2(a.x - b.x, a.z - b.z), y0 = Math.atan2(a.x - p.x, a.z - p.z), y1 = Math.atan2(p.x - b.x, p.z - b.z), d = y1 - y0;
    return { ...p, yaw, pitch: clamp(Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z)), -0.35, 0.35), w: clamp(Math.atan2(Math.sin(d), Math.cos(d)) / (4 / PACE), -1.3, 1.3) };
  }
}
