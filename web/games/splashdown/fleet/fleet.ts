// The server's side of what there is to drive: where each one is, who is in it, getting in and out, and what happens
// when they meet each other, people and paint.
import { isRobot } from '../../../kit/robots.ts';
import { angle } from '../../../kit/math.ts';
import { fixed } from '../../../shared/delta.ts';
import type { Player } from '../fight/players.ts';
import { REWIND } from '../fight/players.ts';
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import { block } from '../../../engine/nav.ts';
import { AFLOAT, cast, segment, type World } from '../../../engine/world.ts';
import { AGAINST, jumper, type Host, type Part } from '../parts.ts';
import { shunted } from '../railway/shunt.ts';
import type { Jumper } from '../jumper.ts';
import { SPEC } from './craft.ts';
import { CRAFT, HORN, coast, parked, resting, sit, type Craft, type Drive } from './drive.ts';
import { chauffeur } from './chauffeur.ts';
import { EACH_NEAR, meet, out, room, clear, waterAt, type Pose } from './solid.ts';
import { nowOf, stirs, sway, torn } from '../tempest/sway.ts';
import { stirred } from '../wave/tide.ts';
import { REACH, SEATS, besideOf, helm, levelWith, stopped, type Told } from './told.ts';

export type { Told };

/** How far off others are told of to whoever drives, and to whoever is on foot, to bump into. */
const FAR = 16;
const CLOSE = 4;
/** Ticks at rest before one is left alone, and that a horn is heard for at the least. */
const SETTLE = 30;
const TOOT = 5;
/**
 * Robots get in with someone of theirs who stops within this many metres of them, for this many ticks, and out again so
 * many after nobody drives.
 */
const HAIL = 22;
const WAIT = 25;
const LEFT = 60;
/**
 * How near the middle of a robot may come to the side of one that stands there, in metres: a little over half its own
 * width.
 */
const ROUND = 0.36;
type One = {
  at: Drive;
  /** Where it keeps robots from walking, while it stands there. */ kept?: {
    x: number;
    z: number;
    yaw: number;
    free(): void;
  };
  /** Whose each seat is, or 0. */ seats: number[];
  awake: boolean;
  still: number;
  /** Where it was the last few ticks, oldest first, while it moves. */ trail: Pose[];
  vx: number;
  vz: number;
  toot: number;
  /** Ticks it has stood with someone at the wheel, and with nobody. */ stood: number;
  empty: number;
  /** Held at a berth under the sea until somebody takes it, or it would come up. */ moored: boolean;
  /** Spatial bin index for fast proximity queries. */ bin: number;
};

/**
 * Every craft of the match being played in a world, and a way to push one along, for whatever else goes about in it.
 */
export const craftOf = new WeakMap<
  World,
  { all(): readonly Drive[]; push(id: number, vx: number, vz: number): void }
>();
/** Whatever else stands or goes about in a world that people and craft bump into, told as Jumper.near has it. */
export const bulky = new WeakMap<World, () => readonly number[]>();
export const fleet = (host: Host): Part => {
  const w = host.world;
  const all: One[] = [];
  const BIN = 32;
  const hw = w.w / 2;
  const hd = w.d / 2;
  const bnx = Math.max(1, Math.ceil(w.w / BIN));
  const bnz = Math.max(1, Math.ceil(w.d / BIN));
  const bins: (One[] | undefined)[] = new Array(bnx * bnz);
  const binOf = (x: number, z: number) =>
    Math.max(0, Math.min(bnz - 1, Math.floor((z + hd) / BIN))) * bnx +
    Math.max(0, Math.min(bnx - 1, Math.floor((x + hw) / BIN)));
  const placeBin = (c: One) => {
    const b = binOf(c.at.x, c.at.z);
    if (b === c.bin) return;
    if (c.bin >= 0) {
      const old = bins[c.bin];
      if (old) {
        const i = old.indexOf(c);
        if (i >= 0) old.splice(i, 1);
      }
    }
    c.bin = b;
    const list = bins[b];
    if (list) list.push(c);
    else bins[b] = [c];
  };
  let viewDirty = true;
  let fleetView: number[] = [];
  for (const m of w.marks ?? []) {
    if (m.kind === 'craft' && (CRAFT as readonly string[]).includes(m.is ?? '')) {
      const kind = m.is as Craft;
      const moored = kind === 'sub' && (waterAt(w, m.x, m.z)?.y ?? m.y) - m.y > 2;
      const one: One = {
        at: parked(all.length, kind, m.x, m.y, m.z, m.yaw),
        seats: SPEC[kind].seats.map(() => 0),
        awake: !moored,
        still: 0,
        trail: [],
        vx: 0,
        vz: 0,
        toot: 0,
        stood: 0,
        empty: 0,
        moored,
        bin: -1,
      };
      all.push(one);
      placeBin(one);
    }
  }
  const fits = (q: Drive, x: number, z: number) =>
    q.kind === 'sub' ? clear(w, q.kind, x, q.y, z, q.yaw) : room(w, q.kind, x, q.y, z, q.yaw, Math.sin(q.pitch));
  let shunting: Drive;
  const fitsShunt = (x: number, z: number) => fits(shunting, x, z);
  const wake = (c: One) => {
    c.awake = true;
    c.still = 0;
    c.moored = false;
    viewDirty = true;
  };
  /** Which one someone is in, and in which of its seats. */
  const seatOf = (p: Player): [One, number] | null => {
    const b = jumper(p);
    const c = all[b.drive?.id ?? b.seat?.id ?? -1];
    const n = c?.seats.indexOf(p.id) ?? -1;
    return n < 0 ? null : [c, n];
  };

  function take(p: Player, c: One, n: number) {
    const b = jumper(p);
    delete b.swim;
    delete b.breath;
    delete b.line;
    delete b.glide;
    delete b.near;
    delete b.drive;
    delete b.seat;
    c.seats[n] = p.id;
    viewDirty = true;
    if (n) {
      b.seat = { id: c.at.id, n };
    } else {
      b.drive = c.at;
      wake(c);
    }
    sit(b, c.at, n);
  }
  /** The nearest they could get into from there. */
  function handy(p: Player): One | null {
    const b = jumper(p);
    if (b.rail || b.mount) return null;
    let best: One | null = null;
    let near = REACH;
    for (const c of all) {
      if (!levelWith(c.at, b.y)) continue;
      const d = besideOf(c.at, b.x, b.z);
      if (d < near && (c.seats.includes(0) || c.seats.some(isRobot))) {
        near = d;
        best = c;
      }
    }
    return best;
  }
  function getIn(p: Player): boolean {
    const best = handy(p);
    if (!best) return false;
    let n = best.seats.indexOf(0);
    // A robot gives up its seat to a person.
    if (n < 0) {
      n = best.seats.findIndex(isRobot);
      const r = host.find(best.seats[n]);
      if (r) getOut(r);
      best.seats[n] = 0;
    }
    take(p, best, n);
    return true;
  }
  /**
   * Somewhere to stand beside one, or to swim: in sight of it, with room, and not in another. `dry` is only on their
   * feet, and about level with it.
   */
  function besides(c: One, n: number, dry: boolean): { x: number; y: number; z: number; afloat: boolean } | null {
    const q = c.at;
    const s = SPEC[q.kind];
    const [sx, , sz] = s.seats[n];
    const left = sx < 0 ? -1 : 1;
    const W = s.wide + 0.45;
    const L = s.long + 0.45;
    for (const more of [0, 0.7]) {
      for (const [lx, lz] of [
        [left * W, sz],
        [-left * W, sz],
        [left * W, -s.long * 0.6],
        [-left * W, -s.long * 0.6],
        [left * W, s.long * 0.7],
        [-left * W, s.long * 0.7],
        [0, L],
        [0, -L],
      ]) {
        const k = 1 + more / W;
        const { x, z } = out({ ...q, pitch: 0, roll: 0 }, lx * k, 0, lz * (Math.abs(lz) > s.long ? k : 1));
        const sea = waterAt(w, x, z, tide());
        const down = cast(w, x, q.y + 1.3, z, 0, -1, 0, 40);
        const floor = down ? down.y : q.y - 40;
        let y = floor + 0.01;
        let afloat = false;
        if (sea && sea.y - floor > AFLOAT) {
          afloat = true;
          y = Math.min(sea.y - AFLOAT - 0.1, Math.max(floor + 0.01, q.y - 0.6));
        }
        if (dry && (afloat || Math.abs(y - q.y) > 1.35)) continue;
        if (!P.fits(w, x, y, z) || segment(w, q.x, q.y + 1.25, q.z, x, y + 1.2, z)) continue;
        if (
          all.some(
            o =>
              o !== c &&
              y < o.at.y + SPEC[o.at.kind].high &&
              y + 1.8 > o.at.y + SPEC[o.at.kind].low &&
              meet(x, z, 0, 0.3, 0.3, o.at.x, o.at.z, o.at.yaw, SPEC[o.at.kind].wide, SPEC[o.at.kind].long),
          )
        )
          continue;
        return { x, y, z, afloat };
      }
    }
    return null;
  }
  function let_go(p: Player) {
    const at = seatOf(p);
    const b = jumper(p);
    if (at) {
      const [c, n] = at;
      if (!n && b.drive) c.at = b.drive;
      c.seats[n] = 0;
      wake(c);
    }
    delete b.drive;
    delete b.seat;
  }
  function getOut(p: Player) {
    const at = seatOf(p);
    const b = jumper(p);
    if (!at) {
      let_go(p);
      return;
    }
    const [c, n] = at;
    if (!n && b.drive) c.at = b.drive;
    const q = c.at;
    const spot = besides(c, n, true) ?? besides(c, n, false);
    let_go(p);
    b.ground = false;
    b.vx = q.vx * 0.6;
    b.vz = q.vz * 0.6;
    b.vy = Math.min(0, q.vy);
    if (spot) {
      b.x = spot.x;
      b.y = spot.y;
      b.z = spot.z;
      if (!spot.afloat) b.vx = b.vz = 0;
    } else {
      b.x = q.x;
      b.y = q.y + SPEC[q.kind].high + 0.05;
      b.z = q.z;
    }
    if (!P.fits(w, b.x, b.y, b.z)) P.unstick(w, b);
  }

  /** The great wave is the same for everyone. */
  const tide = () => {
    for (const p of host.players) {
      const t = p.alive && jumper(p).tide;
      if (t) return t;
    }
    return undefined;
  };
  const about: number[] = [];
  function fillNear(
    x: number,
    y: number,
    z: number,
    far: number,
    not: One | null,
    more: readonly number[],
  ): number[] | undefined {
    about.length = 0;
    const span = far + 4;
    const i0 = Math.max(0, Math.floor((x - span + hw) / BIN));
    const i1 = Math.min(bnx - 1, Math.floor((x + span + hw) / BIN));
    const k0 = Math.max(0, Math.floor((z - span + hd) / BIN));
    const k1 = Math.min(bnz - 1, Math.floor((z + span + hd) / BIN));
    for (let bk = k0; bk <= k1; bk++) {
      const row = bk * bnx;
      for (let bi = i0; bi <= i1; bi++) {
        const list = bins[row + bi];
        if (!list) continue;
        for (let j = 0; j < list.length; j++) {
          const c = list[j];
          const q = c.at;
          if (
            c === not ||
            Math.abs(q.x - x) > far ||
            Math.abs(q.z - z) > far ||
            Math.abs(q.y - y) > 8 ||
            besideOf(q, x, z) > far
          )
            continue;
          about.push(CRAFT.indexOf(q.kind), K.mm(q.x), K.mm(q.y), K.mm(q.z), K.mm(q.yaw), K.mm(q.vx), K.mm(q.vz));
        }
      }
    }
    for (let i = 0; i < more.length; i += EACH_NEAR) {
      if (Math.abs(more[i + 1] - x) < far && Math.abs(more[i + 3] - z) < far && Math.abs(more[i + 2] - y) < 8) {
        for (let k = 0; k < EACH_NEAR; k++) about.push(more[i + k]);
      }
    }
    return about.length ? about : undefined;
  }
  const same = (a: readonly number[] | undefined, b: readonly number[] | undefined) => {
    if (a === b) return true;
    if (!a || !b || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) return false;
    }
    return true;
  };
  /** Puts how one goes after a meeting back where it is kept, which is with its driver if it has one. */
  function put(c: One, q: Drive) {
    c.at = q;
    const p = c.seats[0] ? host.find(c.seats[0]) : undefined;
    if (p) jumper(p).drive = q;
    wake(c);
  }
  /** Has robots walk round one once it stands somewhere, and lets them through again when it has gone. */
  function keep(c: One) {
    const k = c.kept;
    if (!c.awake && k) return;
    const { x, y, z, yaw, kind } = c.at;
    const s = SPEC[kind];
    const far = Math.hypot(s.wide, s.long) + ROUND;
    if (k && (c.awake || Math.abs(k.x - x) + Math.abs(k.z - z) > 0.2 || Math.abs(angle(k.yaw - yaw)) > 0.1)) {
      k.free();
      delete c.kept;
    }
    if (!c.awake && !c.kept && host.guide)
      c.kept = {
        x,
        z,
        yaw,
        free: block(
          host.guide,
          x - far,
          z - far,
          x + far,
          z + far,
          (px, py, pz) =>
            py < y + s.high && py + 1.8 > y + s.low && meet(px, pz, 0, ROUND, ROUND, x, z, yaw, s.wide, s.long) > 0,
        ),
      };
  }
  const n = { x: 0, z: 0 };
  /** Two that touch share what speed they met with by their weight, and are never left inside each other. */
  function bump(a: One, b: One) {
    const p = a.at;
    const q = b.at;
    const s = SPEC[p.kind];
    const o = SPEC[q.kind];
    if (
      Math.abs(p.x - q.x) > 8 ||
      Math.abs(p.z - q.z) > 8 ||
      p.y + s.low >= q.y + o.high ||
      p.y + s.high <= q.y + o.low
    )
      return;
    const deep = meet(p.x, p.z, p.yaw, s.wide + 0.05, s.long + 0.05, q.x, q.z, q.yaw, o.wide, o.long, n);
    if (!deep) return;
    // As fast as they went before each stopped short of the other.
    const met = (a.vx - b.vx) * n.x + (a.vz - b.vz) * n.z;
    const share = o.mass / (s.mass + o.mass);
    let vax = p.vx;
    let vaz = p.vz;
    let vbx = q.vx;
    let vbz = q.vz;
    if (met < -0.35) {
      const j = -1.35 * met;
      vax = a.vx + n.x * j * share;
      vaz = a.vz + n.z * j * share;
      vbx = b.vx - n.x * j * (1 - share);
      vbz = b.vz - n.z * j * (1 - share);
    } else if (deep < 0.06) return;
    const by = Math.max(0, deep - 0.05);
    const moved = (c: Drive, k: number) => {
      const x = c.x + n.x * by * k;
      const z = c.z + n.z * by * k;
      return by && fits(c, x, z) ? { x, z } : { x: c.x, z: c.z };
    };
    const spin =
      met < -0.35
        ? Math.max(-1.2, Math.min(1.2, met * 0.12 * (n.x * (q.z - p.z) - n.z * (q.x - p.x) > 0 ? 1 : -1)))
        : 0;
    put(a, { ...p, ...moved(p, share), vx: vax, vz: vaz, turn: p.turn + spin * share });
    put(b, { ...q, ...moved(q, share - 1), vx: vbx, vz: vbz, turn: q.turn + spin * (1 - share) });
  }

  const drives = chauffeur(
    host,
    () => all.length,
    id => {
      const at = besides(all[id], 0, true);
      return at && { x: at.x, y: at.y, z: at.z };
    },
    id => {
      const c = all[id];
      return c && !c.seats.some(Boolean) && Math.hypot(c.at.vx, c.at.vz) < 0.5 ? c.at : null;
    },
    getOut,
  );

  craftOf.set(w, {
    all: () => all.map(c => c.at),
    push(id, vx, vz) {
      const c = all[id];
      if (SPEC[c.at.kind].seats.length && !c.moored) put(c, { ...c.at, vx, vz });
    },
  });
  return {
    is: 'craft',
    press(p) {
      const at = seatOf(p);
      if (!at) return getIn(p);
      const [c, n] = at;
      // With nobody at the wheel, a passenger takes it first.
      if (n && !c.seats[0]) {
        c.seats[n] = 0;
        take(p, c, 0);
      } else {
        getOut(p);
      }
      return true;
    },
    reach(p) {
      const { x, y, z } = p.body;
      const c = seatOf(p) ? null : handy(p)?.at;
      if (!c) return seatOf(p) ? p.body : null;
      // The nearest side of it, more or less, as some of them are long. Right up against it is still a little way off,
      // so that where they look counts.
      const k = Math.max(AGAINST, besideOf(c, x, z)) / (Math.hypot(c.x - x, c.z - z) || 1);
      return { x: x + (c.x - x) * k, y, z: z + (c.z - z) * k };
    },
    out(p) {
      drives.out(p);
      let_go(p);
    },
    heed: drives.heed,
    steps: drives.steps,
    tick() {
      if (!all.length) return;
      const wave = tide();
      const nature = nowOf(w);
      const more = bulky.get(w)?.() ?? [];
      for (const p of host.players) {
        const b = jumper(p);
        // Whoever has just taken over from a robot, or has gone, is put right here.
        if ((b.drive || b.seat) && !seatOf(p)) {
          const c = all[(b.drive ?? b.seat)!.id];
          const k = b.seat?.n ?? 0;
          if (p.alive && !host.find(c.seats[k])) {
            c.seats[k] = p.id;
            viewDirty = true;
          } else {
            delete b.drive;
            delete b.seat;
          }
        }
      }
      for (const c of all) {
        for (let i = 0; i < c.seats.length; i++) {
          if (c.seats[i]) {
            const p = host.find(c.seats[i]);
            if (!p?.alive || !(i ? jumper(p).seat : jumper(p).drive)) {
              c.seats[i] = 0;
              wake(c);
            }
          }
        }
        if (c.seats.some(Boolean) && torn(w, c.at)) {
          for (const id of [...c.seats]) {
            const p = id && host.find(id);
            if (p) getOut(p);
          }
        }
        const p = c.seats[0] ? host.find(c.seats[0]) : undefined;
        const was = c.at;
        c.vx = was.vx;
        c.vz = was.vz;
        if (p) {
          c.at = jumper(p).drive!;
          c.awake = true;
          c.still = 0;
          viewDirty = true;
        } else if (!c.moored && (c.awake || (wave && stirred(w, wave, was.x, was.z)) || (nature && stirs(w, was)))) {
          c.awake = true;
          viewDirty = true;
          c.at = sway(w, coast(w, was, wave, fillNear(was.x, was.y, was.z, FAR, c, more)), nature?.gale, nature?.slip);
          if (!resting(was, c.at)) c.still = 0;
          else if (++c.still > SETTLE) {
            c.awake = false;
            c.at = { ...c.at, vx: 0, vy: 0, vz: 0, turn: 0, steer: 0, gas: 0 };
            c.trail.length = 0;
          }
        }
        if (c.at.on & HORN) {
          c.toot = host.ticks + TOOT;
          viewDirty = true;
        } else if (c.toot >= host.ticks) viewDirty = true;
        const slow = Math.hypot(c.at.vx, c.at.vz) < 1.4;
        c.stood = p && slow ? c.stood + 1 : 0;
        c.empty = p ? 0 : c.empty + 1;
      }
      for (let i = 0; i < all.length; i++) {
        if (all[i].awake) {
          for (let j = 0; j < all.length; j++) {
            if (j !== i && (j > i || !all[j].awake)) bump(all[i], all[j]);
          }
        }
      }
      for (const c of all) {
        shunting = c.at;
        const to = shunted(w, host.ticks, c.at, SPEC[c.at.kind], fitsShunt);
        if (to) put(c, to);
      }
      for (const c of all) {
        keep(c);
        if (c.awake) {
          placeBin(c);
          c.trail.push(c.at);
          if (c.trail.length > REWIND + 1) c.trail.shift();
        }
        for (let i = 1; i < c.seats.length; i++) {
          if (c.seats[i]) {
            const p = host.find(c.seats[i])!;
            sit(jumper(p), c.at, i);
            if (isRobot(p.id) && c.empty > LEFT && (c.empty > 900 || besides(c, i, true))) getOut(p);
          }
        }
      }
      for (const p of host.players) {
        if (p.alive) {
          const b = jumper(p);
          const to =
            b.seat || b.aboard || b.air || b.rail
              ? undefined
              : b.drive
                ? fillNear(b.drive.x, b.drive.y, b.drive.z, FAR, all[b.drive.id], more)
                : fillNear(b.x, b.y, b.z, CLOSE, null, more);
          if (same(b.near, to)) continue;
          if (to) b.near = [...to];
          else delete b.near;
        }
      }
      if (host.ticks % 10 === 0) {
        for (const p of host.players) {
          if (p.alive && isRobot(p.id)) {
            const b = jumper(p);
            if (b.drive || b.seat || b.rail || b.aboard || b.air) continue;
            const mine = all[drives.wants(p)];
            if (mine && !mine.seats.some(Boolean) && besideOf(mine.at, b.x, b.z) < REACH && levelWith(mine.at, b.y)) {
              take(p, mine, 0);
              drives.set(p);
              continue;
            }
            const c = host.teams && hailed(p);
            if (c && besideOf(c.at, b.x, b.z) < REACH + 0.6 && levelWith(c.at, b.y)) take(p, c, c.seats.indexOf(0, 1));
          }
        }
      }
    },
    /** Robots walk over to someone of theirs who waits for them. */
    quest(p) {
      const c = host.teams && !jumper(p).seat && hailed(p);
      return c ? { x: c.at.x, y: c.at.y, z: c.at.z } : null;
    },
    blocks(...way) {
      return stopped(
        all.map(c => [c.trail[0] ?? c.at, c.at.kind] as const),
        ...way,
      );
    },
    view() {
      if (!viewDirty) return { fleet: fleetView };
      viewDirty = false;
      const fleet: number[] = [];
      for (const { at: q, seats, toot } of all) {
        fleet.push(
          CRAFT.indexOf(q.kind),
          K.mm(q.x),
          K.mm(q.y),
          K.mm(q.z),
          K.mm(angle(q.yaw)),
          K.mm(q.pitch),
          K.mm(q.roll),
          Math.round((-Math.sin(q.yaw) * q.vx - Math.cos(q.yaw) * q.vz) * 10) / 10,
          helm(q.steer, q.gas),
          (q.on & ~HORN) | (toot > host.ticks ? HORN : 0),
        );
        for (let i = 0; i < SEATS; i++) fleet.push(seats[i] ?? 0);
      }
      return { fleet: (fleetView = fixed(fleet)) };
    },
  };
  function hailed(p: Player): One | null {
    const b: Jumper = jumper(p);
    for (const c of all) {
      if (
        c.stood < WAIT ||
        c.at.kind === 'jetski' ||
        c.seats.indexOf(0, 1) < 0 ||
        Math.hypot(c.at.x - b.x, c.at.z - b.z) > HAIL ||
        Math.abs(c.at.y - b.y) > 4
      )
        continue;
      const d = host.find(c.seats[0]);
      if (d && !isRobot(d.id) && d.team === p.team) return c;
    }
    return null;
  }
};
