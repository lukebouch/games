// The lap of honor once a match is over: whoever won flies it, trailing what they delivered, with everyone else behind.
// Each browser flies it alone, as the server has stopped by then.
import * as rules from '../rules.ts';
import * as land from '../land.ts';
import { leaders, ranked } from '../../../kit/match/standings.ts';
import { clamp } from '../../../kit/math.ts';

/**
 * How fast it goes, how long the last moment of the match flies on before it, and how much room is kept over the land.
 */
export const PACE = 30;
export const HOLD = 0.9;
const ROOM = 34;
/** How far to the side of each other those who won fly, and how far behind each other. */
export const ABREAST = 12.5;
export const BEHIND = 9;
/** A loop out over the mouth of the fjord and back in over the bridge. */
const MID = [2, 262];
const WIDE = 118;
const DEEP = 218;
/** How many places it is worked out at. */
const N = 180;
/** A place on the loop, and how far along it that is. */
type Mark = { x: number; y: number; z: number; s: number };
/** Before it goes round again. */
type Loop = { marks: Mark[]; long: number };
let loop: Loop | null = null;
const around = (i: number) => {
  const turn = (-i / N) * Math.PI * 2;
  return { x: MID[0] + Math.cos(turn) * WIDE, z: MID[1] + Math.sin(turn) * DEEP };
};
/** How high to be over whatever is highest for some way to either side. */
function clearance(i: number) {
  const { x, z } = around(i);
  const { BRIDGE } = land;
  const nx = (x - MID[0]) / WIDE;
  const nz = (z - MID[1]) / DEEP;
  const far = Math.hypot(nx, nz);
  let highest = 0;
  for (let out = -60; out <= 60; out += 12) {
    const px = x + (nx / far) * out;
    const pz = z + (nz / far) * out;
    const bridge = Math.abs(pz - BRIDGE.z) < 30 && Math.abs(px - BRIDGE.x) < BRIDGE.reach + 10;
    highest = Math.max(highest, land.ground(px, pz), bridge ? BRIDGE.top + 2 : 0);
  }
  return Math.max(74, highest + ROOM);
}
/** The same for each place and so many to either side of it. */
const NEARBY = 20;
const nearby = (all: number[], i: number) =>
  Array.from({ length: NEARBY * 2 + 1 }, (_, k) => all[(i + k - NEARBY + N) % N]);
/** Smooth from one height to the next. Worked out once. */
function track(): Loop {
  if (loop) return loop;
  const high = Array.from({ length: N }, (_, i) => clearance(i));
  const top = high.map((_, i) => Math.max(0, ...nearby(high, i)));
  let s = 0;
  const marks = top.map((_, i) => {
    const y = nearby(top, i).reduce((sum, h) => sum + h, 0) / (NEARBY * 2 + 1);
    const here = around(i);
    const next = around(i + 1);
    const mark = { ...here, y, s };
    s += Math.hypot(next.x - here.x, next.z - here.z);
    return mark;
  });
  return (loop = { marks, long: s });
}
/** Where the loop is, `s` along it. */
function along(s: number) {
  const { marks, long } = track();
  s = ((s % long) + long) % long;
  let i = Math.min(N - 1, Math.floor((s / long) * N));
  while (marks[i].s > s) i--;
  while (i < N - 1 && marks[i + 1].s <= s) i++;
  const before = marks[(i + N - 1) % N];
  const a = marks[i];
  const b = marks[(i + 1) % N];
  const after = marks[(i + 2) % N];
  const t = (s - a.s) / ((i === N - 1 ? long : b.s) - a.s);
  const smooth = (k: 'x' | 'y' | 'z') =>
    a[k] +
    0.5 *
      t *
      (b[k] -
        before[k] +
        t * (2 * before[k] - 5 * a[k] + 4 * b[k] - after[k] + t * (3 * (a[k] - b[k]) + after[k] - before[k])));
  return { x: smooth('x'), y: smooth('y'), z: smooth('z') };
}

type Place = { x: number; y: number; z: number; yaw: number; pitch: number; w: number };
type Flier = Pick<rules.Plane, 'id' | 'team' | 'score' | 'color' | 'rally'>;
/** Who won: everybody on the side that did, or everybody who tied. Nobody, if nothing was delivered. */
export function champions(all: readonly Flier[], teams: readonly number[]) {
  if (teams.length) {
    const best = Math.max(...teams);
    return best ? all.filter(p => teams[p.team] === best) : [];
  }
  const best = Math.max(0, ...all.map(p => p.score));
  return best ? leaders(all, p => p.score, rules.earlier) : [];
}
/** How far behind the front somebody flies, how far to its right and how much higher. */
type Slot = { back: number; side: number; up: number };
/** Someone who isn't in it at all still has to be somewhere. */
const NOWHERE: Slot = { back: 40, side: 0, up: 16 };
export class Parade {
  /** Whoever is at the front of it. */
  readonly lead: number;
  /** How many are abreast at the front. */
  readonly front: number;
  private slots = new Map<number, Slot>();
  private lines = new Map<number, string>();
  private start: number;
  constructor(all: readonly Flier[], teams: readonly number[], start = 0.045) {
    const won = ranked(champions(all, teams), p => p.score);
    const first = won.length ? won : ranked([...all], p => p.score).slice(0, 1);
    const rest = ranked(
      all.filter(p => !first.includes(p)),
      p => p.score,
      rules.earlier,
    );
    this.lead = first[0]?.id ?? 0;
    this.front = Math.max(1, first.length);
    this.start = start * track().long;
    // The first in the middle, then out to either side by turns.
    first.forEach(({ id }, i) => {
      const out = Math.ceil(i / 2) * (i % 2 ? -1 : 1);
      this.slots.set(id, { back: Math.abs(out) * BEHIND, side: out * ABREAST, up: Math.abs(out) * -1.5 });
    });
    for (const { id, score, rally } of won) if (!rally) this.lines.set(id, washing(score));
    const wide = Math.ceil((first.length - 1) / 2) * ABREAST;
    rest.forEach(({ id }, i) => {
      const row = i >> 1;
      this.slots.set(id, {
        back: 25 + row * 21 + (i % 2) * 8,
        side: (i % 2 ? -1 : 1) * (Math.min(wide, 21) + 20 + row * 7),
        up: 5 + row * 5.5 + (i % 2) * 2.5,
      });
    });
  }
  /** What they trail. */
  line(id: number) {
    return this.lines.get(id) ?? '';
  }
  at(id: number, t: number): Place {
    const slot = this.slots.get(id) ?? NOWHERE;
    const s = this.start + t * PACE - slot.back;
    const here = sway(slot, id, s, t);
    const behind = sway(slot, id, s - 4, t - 4 / PACE);
    const ahead = sway(slot, id, s + 4, t + 4 / PACE);
    const turned = Math.atan2(here.x - ahead.x, here.z - ahead.z) - Math.atan2(behind.x - here.x, behind.z - here.z);
    const climb = Math.atan2(ahead.y - behind.y, Math.hypot(ahead.x - behind.x, ahead.z - behind.z));
    return {
      ...here,
      yaw: Math.atan2(behind.x - ahead.x, behind.z - ahead.z),
      pitch: clamp(climb, -0.35, 0.35),
      w: clamp(Math.atan2(Math.sin(turned), Math.cos(turned)) / (4 / PACE), -1.3, 1.3),
    };
  }
}
/** As much as a line holds of what they delivered, of every kind. */
const washing = (score: number) =>
  Array.from({ length: Math.min(rules.FULL, score) }, (_, i) => (i * 3 + (i >> 1)) % land.KINDS).join('');
/** Where somebody is, `s` along the loop, as they rise and fall and drift a little about their place. */
function sway({ back, side, up }: Slot, id: number, s: number, t: number) {
  const middle = along(s);
  const a = along(s - 2);
  const b = along(s + 2);
  const far = Math.hypot(b.x - a.x, b.z - a.z);
  const fx = (b.x - a.x) / far;
  const fz = (b.z - a.z) / far;
  // The leader hardly does.
  const loose = side || back ? 1 : 0.35;
  const out = side + Math.sin(t * 0.55 + id * 1.9) * 2 * loose;
  return {
    x: middle.x - fz * out,
    y: middle.y + up + Math.sin(t * 0.8 + id * 2.6) * 1.1 * loose,
    z: middle.z + fx * out,
  };
}
