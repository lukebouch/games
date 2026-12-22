// The server's side of what there is to drive: where each one is, who is in it, getting in and out, and what happens when they meet each other, people and paint.
import { isRobot } from '../../../kit/robots.ts';
import { angle } from '../../../kit/math.ts';
import type { Player } from '../../paintball/match.ts';
import { REWIND } from '../../paintball/match.ts';
import * as K from '../../paintball/protocol.ts';
import * as P from '../../paintball/physics.ts';
import { AFLOAT, cast, segment } from '../../paintball/world.ts';
import { opening } from '../canopy.ts';
import { jumper, type Host, type Part } from '../parts.ts';
import type { Jumper } from '../jumper.ts';
import { SPEC } from './craft.ts';
import { CRAFT, HORN, coast, parked, resting, sit, type Craft, type Drive } from './drive.ts';
import { into, meet, out, room, clear, struck, waterAt, type Pose } from './solid.ts';

/** How many numbers each has in Told.fleet, and the most who ever fit in one. */
export const EACH = 14, SEATS = 4;
export type Told = {
  /**
   * Every one there is, EACH numbers each: its place in CRAFT, x, y, z, yaw, pitch, roll, how fast it goes forward, how its wheel is turned and its motor works (see `helm`),
   * the bits of Drive.on, then who is in each seat, the driver's first, or 0. A still one stays the same, so nothing of it is sent.
   */
  fleet: number[];
};
/** Two numbers from -1 to 1 as one, in eighths, as that is all anyone else needs of them. */
export const helm = (steer: number, gas: number) => (Math.round(steer * 8) + 8) * 17 + Math.round(gas * 8) + 8;
export const unhelm = (n: number) => ({ steer: Math.floor(n / 17) / 8 - 1, gas: n % 17 / 8 - 1 });

/** How far from its side someone can still get in, in metres. */
export const REACH = 1.8;
/** How far off others are told of to whoever drives, and to whoever is on foot, to bump into. */
const FAR = 16, CLOSE = 4;
/** Ticks at rest before one is left alone, and that a horn is heard for at the least. */
const SETTLE = 30, TOOT = 5;
/** How high over the ground a parachute opens for whoever jumps from the balloon. */
const CHUTE = 9;
/** Robots get in with someone of theirs who stops within this many metres of them, for this many ticks, and out again so many after nobody drives. */
const HAIL = 22, WAIT = 25, LEFT = 60;
type One = { at: Drive; /** Whose each seat is, or 0. */ seats: number[]; awake: boolean; still: number; /** Where it was the last few ticks, oldest first, while it moves. */ trail: Pose[]; vx: number; vz: number; toot: number; /** Ticks it has stood with someone at the wheel, and with nobody. */ stood: number; empty: number };

/** How far a point is from the side of one, on the level: 0 inside it. */
export function besideOf(q: Pose & { kind: Craft }, x: number, z: number): number {
  const s = SPEC[q.kind], sn = Math.sin(q.yaw), cs = Math.cos(q.yaw), dx = x - q.x, dz = z - q.z;
  return Math.hypot(Math.max(0, Math.abs(dx * cs - dz * sn) - s.wide), Math.max(0, Math.abs(dx * sn + dz * cs) - s.long));
}
/** Whether feet at `y` are level enough with it to climb in. */
export const levelWith = (q: { kind: Craft; y: number }, y: number) => y > q.y + SPEC[q.kind].low - 2.2 && y < q.y + Math.min(2.4, SPEC[q.kind].high);
/** Whether a point is in it, where only those in it can be, so that what they fire doesn't stop on their own side of it. */
const within = (p: Pose, kind: Craft, x: number, y: number, z: number) => {
  const s = SPEC[kind], a = into(p, x - p.x, y - p.y, z - p.z);
  return Math.abs(a.x) < s.wide + 0.1 && Math.abs(a.z) < s.long + 0.1 && a.y > s.low && a.y < 2.4;
};
/** How far along a ball's way this tick the first of them is, or null. `poses` gives each and its kind, as whoever fired saw it. */
export function stopped(poses: Iterable<readonly [Pose, Craft]>, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): number | null {
  let best: number | null = null;
  for (const [p, kind] of poses) {
    const far = (kind === 'balloon' ? 16 : 4) + Math.abs(dx) + Math.abs(dy) + Math.abs(dz);
    if (Math.abs(p.x - ox) > far || Math.abs(p.z - oz) > far || Math.abs(p.y - oy) > far || within(p, kind, ox, oy, oz)) continue;
    const at = struck(p, SPEC[kind].body, ox, oy, oz, dx, dy, dz, 0.05);
    if (at !== null && (best === null || at < best)) best = at;
  }
  return best;
}

export const fleet = (host: Host): Part => {
  const w = host.world, all: One[] = [];
  for (const m of w.marks ?? []) if (m.kind === 'craft' && (CRAFT as readonly string[]).includes(m.is ?? '')) {
    const kind = m.is as Craft;
    all.push({ at: parked(all.length, kind, m.x, m.y, m.z, m.yaw), seats: SPEC[kind].seats.map(() => 0), awake: true, still: 0, trail: [], vx: 0, vz: 0, toot: 0, stood: 0, empty: 0 });
  }
  const fits = (q: Drive, x: number, z: number) => q.kind === 'sub' || q.kind === 'balloon' ? clear(w, q.kind, x, q.y, z, q.yaw) : room(w, q.kind, x, q.y, z, q.yaw, Math.sin(q.pitch));
  const wake = (c: One) => { c.awake = true; c.still = 0; };
  /** Which one someone is in, and in which of its seats. */
  const seatOf = (p: Player): [One, number] | null => { const b = jumper(p), c = all[b.drive?.id ?? b.seat?.id ?? -1], n = c?.seats.indexOf(p.id) ?? -1; return n < 0 ? null : [c, n]; };

  function take(p: Player, c: One, n: number) {
    const b = jumper(p);
    delete b.swim; delete b.breath; delete b.line; delete b.glide; delete b.near; delete b.drive; delete b.seat;
    c.seats[n] = p.id;
    if (n) b.seat = { id: c.at.id, n }; else { b.drive = c.at; wake(c); }
    sit(b, c.at, n);
  }
  function getIn(p: Player): boolean {
    const b = jumper(p);
    if (b.rail) return false;
    let best: One | null = null, near = REACH;
    for (const c of all) {
      if (!levelWith(c.at, b.y)) continue;
      const d = besideOf(c.at, b.x, b.z);
      if (d < near && (c.seats.includes(0) || c.seats.some(isRobot))) { near = d; best = c; }
    }
    if (!best) return false;
    let n = best.seats.indexOf(0);
    // A robot gives up its seat to a person.
    if (n < 0) { n = best.seats.findIndex(isRobot); const r = host.find(best.seats[n]); if (r) getOut(r); best.seats[n] = 0; }
    take(p, best, n);
    return true;
  }
  /** Somewhere to stand beside one, or to swim: in sight of it, with room, and not in another. `dry` is only on their feet, and about level with it. */
  function besides(c: One, n: number, dry: boolean): { x: number; y: number; z: number; afloat: boolean } | null {
    const q = c.at, s = SPEC[q.kind], [sx, , sz] = s.seats[n], left = sx < 0 ? -1 : 1, W = s.wide + 0.45, L = s.long + 0.45;
    for (const more of [0, 0.7]) for (const [lx, lz] of [[left * W, sz], [-left * W, sz], [left * W, -s.long * 0.6], [-left * W, -s.long * 0.6], [left * W, s.long * 0.7], [-left * W, s.long * 0.7], [0, L], [0, -L]]) {
      const k = 1 + more / W, { x, z } = out({ ...q, pitch: 0, roll: 0 }, lx * k, 0, lz * (Math.abs(lz) > s.long ? k : 1)), sea = waterAt(w, x, z, tide());
      const down = cast(w, x, q.y + 1.3, z, 0, -1, 0, 40), floor = down ? down.y : q.y - 40;
      let y = floor + 0.01, afloat = false;
      if (sea && sea.y - floor > AFLOAT) { afloat = true; y = Math.min(sea.y - AFLOAT - 0.1, Math.max(floor + 0.01, q.y - 0.6)); }
      if (dry && (afloat || Math.abs(y - q.y) > 1.35)) continue;
      if (!P.fits(w, x, y, z) || segment(w, q.x, q.y + 1.25, q.z, x, y + 1.2, z)) continue;
      if (all.some(o => o !== c && y < o.at.y + SPEC[o.at.kind].high && y + 1.8 > o.at.y + SPEC[o.at.kind].low && meet(x, z, 0, 0.3, 0.3, o.at.x, o.at.z, o.at.yaw, SPEC[o.at.kind].wide, SPEC[o.at.kind].long))) continue;
      return { x, y, z, afloat };
    }
    return null;
  }
  function let_go(p: Player) {
    const at = seatOf(p), b = jumper(p);
    if (at) { const [c, n] = at; if (!n && b.drive) c.at = b.drive; c.seats[n] = 0; wake(c); }
    delete b.drive; delete b.seat;
  }
  function getOut(p: Player) {
    const at = seatOf(p), b = jumper(p);
    if (!at) { let_go(p); return; }
    const [c, n] = at;
    if (!n && b.drive) c.at = b.drive;
    const q = c.at, spot = besides(c, n, true) ?? besides(c, n, false), high = q.kind === 'balloon' && (cast(w, q.x, q.y - 0.05, q.z, 0, -1, 0, 60)?.dist ?? 60);
    let_go(p);
    b.ground = false; b.vx = q.vx * 0.6; b.vz = q.vz * 0.6; b.vy = Math.min(0, q.vy);
    if (high && high > 2) {
      // Over the side of the basket, with a parachute if there is height enough for it to open.
      const o = out(q, SPEC.balloon.wide + 0.6, 0, 0);
      if (P.fits(w, o.x, q.y, o.z)) { b.x = o.x; b.z = o.z; }
      b.y = q.y;
      if (high > CHUTE) { b.air = opening(p.yaw); delete b.laid; }
    } else if (spot) { b.x = spot.x; b.y = spot.y; b.z = spot.z; if (!spot.afloat) b.vx = b.vz = 0; }
    else { b.x = q.x; b.y = q.y + SPEC[q.kind].high + 0.05; b.z = q.z; }
    if (!P.fits(w, b.x, b.y, b.z)) P.unstick(w, b);
  }

  /** The great wave is the same for everyone. */
  const tide = () => { for (const p of host.players) { const t = p.alive && jumper(p).tide; if (t) return t; } return undefined; };
  const about: number[] = [];
  function near(x: number, y: number, z: number, far: number, not: One | null): number[] | undefined {
    about.length = 0;
    for (const c of all) {
      const q = c.at;
      if (c === not || Math.abs(q.x - x) > far || Math.abs(q.z - z) > far || Math.abs(q.y - y) > 8 || besideOf(q, x, z) > far) continue;
      about.push(CRAFT.indexOf(q.kind), K.mm(q.x), K.mm(q.y), K.mm(q.z), K.mm(q.yaw), K.mm(q.vx), K.mm(q.vz));
    }
    return about.length ? [...about] : undefined;
  }
  const same = (a: readonly number[] | undefined, b: readonly number[] | undefined) => a === b || !!a && !!b && a.length === b.length && a.every((n, i) => n === b[i]);
  /** Puts how one goes after a meeting back where it is kept, which is with its driver if it has one. */
  function put(c: One, q: Drive) { c.at = q; const p = c.seats[0] ? host.find(c.seats[0]) : undefined; if (p) jumper(p).drive = q; wake(c); }
  const n = { x: 0, z: 0 };
  /** Two that touch share what speed they met with by their weight, and are never left inside each other. */
  function bump(a: One, b: One) {
    const p = a.at, q = b.at, s = SPEC[p.kind], o = SPEC[q.kind];
    if (Math.abs(p.x - q.x) > 8 || Math.abs(p.z - q.z) > 8 || p.y + s.low >= q.y + o.high || p.y + s.high <= q.y + o.low) return;
    const deep = meet(p.x, p.z, p.yaw, s.wide + 0.05, s.long + 0.05, q.x, q.z, q.yaw, o.wide, o.long, n);
    if (!deep) return;
    // As fast as they went before each stopped short of the other.
    const met = (a.vx - b.vx) * n.x + (a.vz - b.vz) * n.z, share = o.mass / (s.mass + o.mass);
    let vax = p.vx, vaz = p.vz, vbx = q.vx, vbz = q.vz;
    if (met < -0.35) { const j = -1.35 * met; vax = a.vx + n.x * j * share; vaz = a.vz + n.z * j * share; vbx = b.vx - n.x * j * (1 - share); vbz = b.vz - n.z * j * (1 - share); }
    else if (deep < 0.06) return;
    const by = Math.max(0, deep - 0.05), moved = (c: Drive, k: number) => { const x = c.x + n.x * by * k, z = c.z + n.z * by * k; return by && fits(c, x, z) ? { x, z } : { x: c.x, z: c.z }; };
    const spin = met < -0.35 ? Math.max(-1.2, Math.min(1.2, met * 0.12 * ((n.x * (q.z - p.z) - n.z * (q.x - p.x)) > 0 ? 1 : -1))) : 0;
    put(a, { ...p, ...moved(p, share), vx: vax, vz: vaz, turn: p.turn + spin * share });
    put(b, { ...q, ...moved(q, share - 1), vx: vbx, vz: vbz, turn: q.turn + spin * (1 - share) });
  }

  return {
    press(p) {
      const at = seatOf(p);
      if (!at) return getIn(p);
      const [c, n] = at;
      // With nobody at the wheel, a passenger takes it first.
      if (n && !c.seats[0]) { c.seats[n] = 0; take(p, c, 0); } else getOut(p);
      return true;
    },
    out: let_go,
    tick() {
      if (!all.length) return;
      const wave = tide();
      for (const p of host.players) {
        const b = jumper(p);
        // Whoever has just taken over from a robot, or has gone, is put right here.
        if ((b.drive || b.seat) && !seatOf(p)) { const c = all[(b.drive ?? b.seat)!.id], k = b.seat?.n ?? 0; if (p.alive && !host.find(c.seats[k])) c.seats[k] = p.id; else { delete b.drive; delete b.seat; } }
      }
      for (const c of all) {
        for (let i = 0; i < c.seats.length; i++) if (c.seats[i]) { const p = host.find(c.seats[i]); if (!p?.alive || !(i ? jumper(p).seat : jumper(p).drive)) { c.seats[i] = 0; wake(c); } }
        const p = c.seats[0] ? host.find(c.seats[0]) : undefined, was = c.at;
        c.vx = was.vx; c.vz = was.vz;
        if (p) { c.at = jumper(p).drive!; c.awake = true; c.still = 0; }
        else if (c.awake || wave) {
          c.at = coast(w, was, wave, near(was.x, was.y, was.z, FAR, c));
          if (!resting(was, c.at)) c.still = 0; else if (++c.still > SETTLE) { c.awake = false; c.at = { ...c.at, vx: 0, vy: 0, vz: 0, turn: 0, steer: 0, gas: 0 }; c.trail.length = 0; }
        }
        if (c.at.on & HORN) c.toot = host.ticks + TOOT;
        const slow = Math.hypot(c.at.vx, c.at.vz) < 1.4;
        c.stood = p && slow ? c.stood + 1 : 0; c.empty = p ? 0 : c.empty + 1;
      }
      for (let i = 0; i < all.length; i++) if (all[i].awake) for (let j = 0; j < all.length; j++) if (j !== i && (j > i || !all[j].awake)) bump(all[i], all[j]);
      for (const c of all) {
        if (c.awake) { c.trail.push(c.at); if (c.trail.length > REWIND + 1) c.trail.shift(); }
        for (let i = 1; i < c.seats.length; i++) if (c.seats[i]) { const p = host.find(c.seats[i])!; sit(jumper(p), c.at, i); if (isRobot(p.id) && c.empty > LEFT && (c.empty > 900 || besides(c, i, true))) getOut(p); }
      }
      for (const p of host.players) if (p.alive) {
        const b = jumper(p), to = b.seat || b.aboard || b.air ? undefined : b.drive ? near(b.drive.x, b.drive.y, b.drive.z, FAR, all[b.drive.id]) : near(b.x, b.y, b.z, CLOSE, null);
        if (same(b.near, to)) continue;
        if (to) b.near = to; else delete b.near;
      }
      if (host.teams && host.ticks % 10 === 0) for (const p of host.players) if (p.alive && isRobot(p.id)) {
        const b = jumper(p), c = !b.seat && !b.rail && !b.aboard && !b.air && hailed(p);
        if (c && besideOf(c.at, b.x, b.z) < REACH + 0.6 && levelWith(c.at, b.y)) take(p, c, c.seats.indexOf(0, 1));
      }
    },
    /** Robots walk over to someone of theirs who waits for them. */
    quest(p) { const c = host.teams && !jumper(p).seat && hailed(p); return c ? { x: c.at.x, y: c.at.y, z: c.at.z } : null; },
    blocks(...way) { return stopped(all.map(c => [c.trail[0] ?? c.at, c.at.kind] as const), ...way); },
    view() {
      const fleet: number[] = [];
      for (const { at: q, seats, toot } of all) {
        fleet.push(CRAFT.indexOf(q.kind), K.mm(q.x), K.mm(q.y), K.mm(q.z), K.mm(angle(q.yaw)), K.mm(q.pitch), K.mm(q.roll), Math.round((-Math.sin(q.yaw) * q.vx - Math.cos(q.yaw) * q.vz) * 10) / 10, helm(q.steer, q.gas), q.on & ~HORN | (toot > host.ticks ? HORN : 0));
        for (let i = 0; i < SEATS; i++) fleet.push(seats[i] ?? 0);
      }
      return { fleet };
    },
  };
  function hailed(p: Player): One | null {
    const b: Jumper = jumper(p);
    for (const c of all) {
      if (c.stood < WAIT || c.at.kind === 'jetski' || c.at.kind === 'balloon' || c.seats.indexOf(0, 1) < 0 || Math.hypot(c.at.x - b.x, c.at.z - b.z) > HAIL || Math.abs(c.at.y - b.y) > 4) continue;
      const d = host.find(c.seats[0]);
      if (d && !isRobot(d.id) && d.team === p.team) return c;
    }
    return null;
  }
};
