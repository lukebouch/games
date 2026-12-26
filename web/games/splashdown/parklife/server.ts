// The server's side of things to do in the park: who is at which, what bites, who has been spotted, and what good it
// does them.
import { shuffle } from '../../../kit/math.ts';
import { isRobot } from '../../../kit/robots.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Player } from '../fight/players.ts';
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import { sees } from '../../../engine/world.ts';
import { jumper, type Host, type Part, type Spot } from '../parts.ts';
import { DOWNWIND } from '../skies/today.ts';
import { CATCHES, bite } from './fish.ts';
import { afloat } from './ground.ts';
import * as S from './stand.ts';
import type { Doing, Kind, Stand } from './stand.ts';

export type Told = {
  /** Which of standsOf are set out this match. */
  park: number[];
  /**
   * Who is at one, USE numbers each: their id, which of standsOf, what they are doing, the tick they began, and which
   * of CATCHES it is, if any.
   */
  using: number[];
  /** Fires that are lit, FIRE numbers each: which, and the tick it caught. */
  lit: number[];
  /** Jugs that have been drunk from, JUG numbers each: which, and how many cups are left. */
  jugs: number[];
  /** Whose next hit will slide off them, after a soak, and who has had lemonade. */
  clean: number[];
  zippy: number[];
};
export type ToldOne = {
  /** Who their side has spotted from afar, by id. Left out while there is nobody. */
  spotted?: number[];
  /** Seconds left of steady hands, of paint sliding off, and of lemonade. Each is left out when there is none. */
  steady?: number;
  clean?: number;
  zip?: number;
  /** Which rods brought them up a bottle with a map in it. */
  charts?: number[];
};
type Use = {
  n: number;
  what: Doing;
  at: number;
  fish: number;
  /** Where they stood. */ x: number;
  z: number;
  /** The next thing happens then. */ till: number;
  /** What was in the fish has dropped out. */ given?: true;
  /** Bites at this rod so far, which make the next slower. */ goes: number;
};
/** Seconds between bites, from the least to the most, and how much longer each catch makes the next. */
const SOON = 3;
const LATE = 8;
const SLOWER = 1.2;
/**
 * Seconds between a robot doing one thing and fancying another, how far off it goes to one, in metres, how far off
 * someone has to be for it to carry on regardless, and how long it tries to get there.
 */
const FANCY = [35, 130] as const;
const STROLL = 65;
const WARY = 42;
const TRY = 40;
/** Ticks between looks through a viewfinder or down from a kite. */
const LOOKS = 8;

/** `there` is whatever else has been put about the island for this match, and how much room it takes. */
export const parklife = (h: Host, there: readonly { x: number; z: number; room: number }[] = []): Part => {
  const stands = S.standsOf(h.world);
  const using = new Map<number, Use>();
  const lit = new Map<number, number>();
  const jugs = new Map<number, number>();
  const steady = new Map<number, number>();
  const clean = new Map<number, number>();
  const zip = new Map<number, number>();
  const charts = new Map<number, number[]>();
  /** Whoever each side has spotted, and until when. A side is a team, or whoever is on their own. */
  const spied = new Map<number, Map<number, number>>();
  /** Where each robot is off to, or when it next fancies something. */
  const plans = new Map<number, { n: number; till: number }>();
  const kinds = [...new Set(stands.flatMap(s => s?.kind ?? []))];
  const out = new Set<number>();
  for (const kind of kinds) {
    const all = stands.flatMap((s, i) =>
      s?.kind === kind && there.every(o => Math.hypot(o.x - s.x, o.z - s.z) > o.room + S.ROOM[kind]) ? [i] : [],
    );
    for (const i of shuffle(all, h.rnd).slice(0, Math.ceil(all.length * S.SHARE[kind]))) out.add(i);
  }
  const park = [...out].sort((a, b) => a - b);
  const ticks = (seconds: number) => Math.round(seconds / TICK);
  const later = (from: number, to: number) => ticks(from + h.rnd() * (to - from));
  const side = (p: Player) => (h.teams ? p.team : 1000 + p.id);
  const foe = (p: Player, o: Player) => o !== p && o.alive && !(h.teams && o.team === p.team);
  const onFoot = (p: Player) => {
    const b = jumper(p);
    return (
      p.alive &&
      !b.aboard &&
      !b.air &&
      !b.swim &&
      !b.drive &&
      !b.seat &&
      !b.mount &&
      !b.rail &&
      !b.ride &&
      !b.glide &&
      !b.line
    );
  };
  const taken = (n: number, by: number) =>
    S.ALONE.includes(stands[n]!.kind) && [...using].some(([id, u]) => id !== by && u.n === n);
  const near = (p: Player, s: Stand) =>
    Math.abs(p.body.y - s.y) < 1.3 && Math.hypot(p.body.x - s.x, p.body.z - s.z) < S.REACH[s.kind];
  /** Whether the sea has gone out from under its float. */
  const dry = (n: number) => {
    const f = stands[n]!.float;
    return !!f && afloat(h.world, f) === undefined;
  };
  /** Whether there is anything to do at one now. */
  const works = (p: Player, n: number) =>
    !taken(n, p.id) &&
    !dry(n) &&
    (stands[n]!.kind !== 'stall' || ((jugs.get(n) ?? S.CUPS) > 0 && !zip.has(p.id))) &&
    (stands[n]!.kind !== 'spring' || !clean.has(p.id));
  /**
   * Where they go to do it, if there is room: right up to it, onto a log by the fire, or in round the edge of the pool.
   */
  function settle(p: Player, n: number, what: Doing) {
    const s = stands[n]!;
    const b = p.body;
    const sin = Math.sin(s.yaw);
    const cos = Math.cos(s.yaw);
    const spots: [number, number][] = [];
    if (what === S.TOAST) {
      for (const x of [-1.38, 1.38]) {
        for (const z of [-0.3, 0.1, 0.5]) spots.push([s.x + x * cos + z * sin, s.z - x * sin + z * cos]);
      }
    } else if (what === S.SOAK) {
      for (let i = 0; i < 6; i++)
        spots.push([s.x + Math.cos((i * Math.PI) / 3) * 1.1, s.z + Math.sin((i * Math.PI) / 3) * 1.1]);
    } else if (what === S.LIGHT) {
      const d = Math.hypot(b.x - s.x, b.z - s.z) || 1;
      spots.push([s.x + (b.x - s.x) / d, s.z + (b.z - s.z) / d]);
    } else {
      spots.push([s.x, s.z]);
    }
    const free = spots.filter(
      ([x, z]) =>
        P.fits(h.world, x, s.y + 0.02, z) &&
        h.players.every(o => o === p || !o.alive || Math.hypot(o.body.x - x, o.body.z - z) > 0.38),
    );
    if (!free.length) return;
    [b.x, b.z] = free.reduce((a, q) =>
      Math.hypot(q[0] - b.x, q[1] - b.z) < Math.hypot(a[0] - b.x, a[1] - b.z) ? q : a,
    );
    b.y = s.y;
    b.vx = b.vy = b.vz = 0;
  }
  const set = (p: Player, n: number, what: Doing, till: number, more: Partial<Use> = {}) => {
    if (using.get(p.id)?.n !== n) settle(p, n, what);
    using.set(p.id, {
      n,
      what,
      at: h.ticks,
      till: h.ticks + till,
      fish: -1,
      x: p.body.x,
      z: p.body.z,
      goes: 0,
      ...more,
    });
  };
  /** How long until something bites. */
  const wait = (goes: number) => S.THROW + later(SOON, LATE) + ticks(goes * SLOWER);
  const start: Record<Kind, (p: Player, n: number) => void> = {
    rod: (p, n) => set(p, n, S.WAIT, wait(0)),
    viewer: (p, n) => set(p, n, S.LOOK, S.LOOKING),
    kite: (p, n) => set(p, n, S.FLY, Infinity),
    fire: (p, n) => (lit.has(n) ? set(p, n, S.TOAST, S.TOASTING) : set(p, n, S.LIGHT, S.LIGHTING)),
    spring: (p, n) => set(p, n, S.SOAK, S.SOAKING),
    stall: (p, n) => set(p, n, S.DRINK, S.DRINKING),
  };
  function gift(p: Player, u: Use) {
    const c = CATCHES[u.fish];
    const b = p.body;
    u.given = true;
    h.did(p, 'fish', h.ticks);
    if (c.id === 'bottle') charts.set(p.id, [...(charts.get(p.id) ?? []), u.n]);
    else h.lay(c.gift[Math.floor(h.rnd() * c.gift.length)], [b.x, b.y, b.z]);
  }
  function stop(id: number) {
    const u = using.get(id);
    const p = h.find(id);
    using.delete(id);
    if (u?.what === S.HOLD && !u.given && p?.alive) gift(p, u);
  }
  /** What comes next, once `till` is up. */
  function next(p: Player, u: Use) {
    const go = (what: Doing, till: number) => {
      u.what = what;
      u.at = h.ticks;
      u.till = h.ticks + till;
    };
    if (u.what === S.WAIT) go(S.BITE, S.DIP);
    // It got away. The float is still out there.
    else if (u.what === S.BITE) {
      go(S.WAIT, later(SOON, LATE));
      u.at -= S.THROW;
    } else if (u.what === S.REEL) {
      go(S.HOLD, S.HOLDING);
      u.goes++;
    } else if (u.what === S.HOLD) {
      if (isRobot(p.id) || !near(p, stands[u.n]!)) stop(p.id);
      else go(S.WAIT, wait(u.goes));
      u.fish = -1;
      delete u.given;
    } else if (u.what === S.LIGHT) {
      lit.set(u.n, h.ticks);
      go(S.TOAST, S.TOASTING);
      settle(p, u.n, S.TOAST);
      u.x = p.body.x;
      u.z = p.body.z;
    } else {
      stop(p.id);
      if (u.what === S.TOAST) steady.set(p.id, h.ticks + ticks(S.STEADY));
      if (u.what === S.SOAK) clean.set(p.id, h.ticks + ticks(S.CLEAN));
      if (u.what === S.DRINK) {
        zip.set(p.id, h.ticks + ticks(S.ZIP));
        jugs.set(u.n, Math.max(0, (jugs.get(u.n) ?? S.CUPS) - 1));
      }
    }
  }
  function mark(p: Player, o: Player) {
    const s = side(p);
    const all = spied.get(s) ?? new Map<number, number>();
    all.set(o.id, h.ticks + ticks(S.MARKED));
    spied.set(s, all);
  }
  /** Whoever of the other side is near the middle of what they look at. */
  function look(p: Player) {
    const b = p.body;
    const y = P.eyeOf(b);
    const c = Math.cos(p.pitch);
    const dx = -Math.sin(p.yaw) * c;
    const dy = Math.sin(p.pitch);
    const dz = -Math.cos(p.yaw) * c;
    for (const o of h.players) {
      if (!foe(p, o) || jumper(o).aboard) continue;
      const x = o.body.x - b.x;
      const u = o.body.y + 1.1 - y;
      const z = o.body.z - b.z;
      const l = Math.hypot(x, u, z);
      if (
        l > 4 &&
        l < S.FAR * h.sight &&
        (x * dx + u * dy + z * dz) / l > Math.cos(S.SPOTTED) &&
        sees(h.world, b.x, y, b.z, o.body.x, o.body.y + 1.1, o.body.z) &&
        !h.hid(p, { x: b.x, y, z: b.z }, o)
      )
        mark(p, o);
    }
  }
  /** Whoever is about under a kite, and can be seen from it. */
  function watch(p: Player) {
    const b = p.body;
    const x = b.x + DOWNWIND[0] * S.KITE.back;
    const z = b.z + DOWNWIND[1] * S.KITE.back;
    for (const o of h.players) {
      if (
        foe(p, o) &&
        !jumper(o).aboard &&
        Math.hypot(o.body.x - b.x, o.body.z - b.z) < S.KITE.sees &&
        sees(h.world, x, b.y + S.KITE.up, z, o.body.x, o.body.y + 1.6, o.body.z) &&
        !h.hid(p, { x, y: b.y + S.KITE.up, z }, o)
      )
        mark(p, o);
    }
  }
  /** Whatever is nearest to do from there, or -1. */
  function handy(p: Player): number {
    let best = -1;
    let close = Infinity;
    if (onFoot(p) && p.body.ground) {
      for (const n of park) {
        const s = stands[n]!;
        const d = Math.hypot(s.x - p.body.x, s.z - p.body.z);
        if (d < close && near(p, s) && works(p, n)) {
          best = n;
          close = d;
        }
      }
    }
    return best;
  }
  const press = (p: Player): boolean => {
    const u = using.get(p.id);
    if (u) {
      if (u.what === S.BITE) {
        u.fish = bite(stands[u.n]!.float!.water, h.rnd);
        u.what = S.REEL;
        u.at = h.ticks;
        u.till = h.ticks + S.REELING;
      }
      // Holding it up, they throw again.
      else if (u.what === S.HOLD) {
        if (!u.given) gift(p, u);
        set(p, u.n, S.WAIT, wait(u.goes), { goes: u.goes });
      } else if (u.what !== S.REEL) stop(p.id);
      return true;
    }
    const best = handy(p);
    if (best < 0) return false;
    start[stands[best]!.kind](p, best);
    return true;
  };
  /** Someone near enough to worry about, or paint that has gone close by since they began. */
  const worried = (p: Player, since: number) =>
    [...p.near.values()].some(t => t >= since) ||
    h.players.some(
      o =>
        foe(p, o) &&
        !jumper(o).aboard &&
        Math.hypot(o.body.x - p.body.x, o.body.z - p.body.z) < WARY &&
        sees(h.world, p.body.x, P.eyeOf(p.body), p.body.z, o.body.x, P.eyeOf(o.body), o.body.z),
    );
  const rest = (p: Player) => {
    plans.set(p.id, { n: -1, till: h.ticks + later(...FANCY) });
  };
  return {
    is: 'camp',
    press,
    reach: p => (using.has(p.id) ? p.body : (stands[handy(p)] ?? null)),
    moved(p, k) {
      const u = using.get(p.id);
      if (u && (k.b & (K.FIRE | K.USE | K.JUMP) || (u.what !== S.HOLD && k.b & K.GADGET))) stop(p.id);
      const b = p.body;
      if (steady.has(p.id)) b.calm = true;
      else delete b.calm;
    },
    tick() {
      for (const [id, u] of using) {
        const p = h.find(id);
        if (
          !p ||
          !onFoot(p) ||
          Math.hypot(p.body.x - u.x, p.body.z - u.z) > S.STRAY ||
          (u.what === S.TOAST && !lit.has(u.n))
        ) {
          stop(id);
          continue;
        }
        if (h.ticks >= u.till) next(p, u);
        else if (u.what === S.HOLD && !u.given && h.ticks >= u.at + S.GIFT) gift(p, u);
        if ((h.ticks + id) % LOOKS) continue;
        if (u.what < S.REEL && dry(u.n)) {
          stop(id);
          continue;
        }
        if (u.what === S.LOOK && h.ticks - u.at > 30) look(p);
        if (u.what === S.FLY && h.ticks - u.at > ticks(S.KITE.rise)) watch(p);
      }
      for (const [n, at] of lit) {
        if (h.ticks - at > ticks(S.BURNS)) lit.delete(n);
      }
      for (const all of [steady, clean, zip]) {
        for (const [id, till] of all) {
          if (h.ticks >= till) all.delete(id);
        }
      }
      for (const all of spied.values()) {
        for (const [id, till] of all) {
          if (h.ticks >= till || !h.find(id)?.alive) all.delete(id);
        }
      }
      // match.ts has just worked out what they carry.
      for (const id of zip.keys()) {
        const p = h.find(id);
        if (p) jumper(p).pack = (jumper(p).pack ?? 0) - S.QUICKER;
      }
    },
    spared: p => clean.delete(p.id),
    /** Every so often a robot with nothing better to do fancies whatever is near. */
    quest(p) {
      if (!onFoot(p) || using.has(p.id)) return null;
      const plan = plans.get(p.id);
      const b = p.body;
      if (!plan) {
        rest(p);
        return null;
      }
      if (plan.n >= 0) {
        if (h.ticks < plan.till && works(p, plan.n)) {
          const { x, y, z } = stands[plan.n]!;
          return { x, y, z };
        }
        rest(p);
        return null;
      }
      if (h.ticks < plan.till) return null;
      let best = -1;
      let close = STROLL;
      for (const n of park) {
        const s = stands[n]!;
        const d = Math.hypot(s.x - b.x, s.z - b.z) + 3 * Math.abs(s.y - b.y);
        if (d < close && works(p, n) && h.inside(s.x, s.z, 45) && ![...plans.values()].some(o => o.n === n)) {
          close = d;
          best = n;
        }
      }
      if (best < 0) {
        rest(p);
        return null;
      }
      plans.set(p.id, { n: best, till: h.ticks + ticks(TRY) });
      const { x, y, z } = stands[best]!;
      return { x, y, z } satisfies Spot;
    },
    steps(p) {
      const u = using.get(p.id);
      const plan = plans.get(p.id);
      const hold = K.holding(p.weapon.gun);
      if (!u) {
        if (!plan || plan.n < 0) return null;
        const s = stands[plan.n]!;
        if (!near(p, s) || !p.body.ground || !onFoot(p)) return null;
        rest(p);
        if (worried(p, h.ticks - 300) || !works(p, plan.n)) return null;
        start[s.kind](p, plan.n);
        return [{ seq: 1, k: K.tidy({ ...K.IDLE, yaw: s.yaw, b: hold }) }];
      }
      if ((h.ticks + p.id) % 12 === 0 && worried(p, u.at)) {
        stop(p.id);
        return null;
      }
      const s = stands[u.n]!;
      const t = (h.ticks - u.at) * TICK;
      // They are never quicker than a person, and now and then too late.
      if (u.what === S.BITE && t > 0.35 && h.rnd() < 0.05) press(p);
      if ((u.what === S.LOOK && t > 9) || (u.what === S.FLY && t > 16)) {
        stop(p.id);
        return null;
      }
      const to = s.kind === 'fire' || s.kind === 'spring' ? Math.atan2(p.body.x - s.x, p.body.z - s.z) : s.yaw;
      return [
        {
          seq: 1,
          k: K.tidy({
            ...K.IDLE,
            yaw: to + (u.what === S.LOOK ? Math.sin(t * 0.7) * 0.9 : 0),
            pitch: u.what === S.LOOK ? -0.08 : 0,
            b: hold,
          }),
        },
      ];
    },
    out(p) {
      using.delete(p.id);
      for (const all of [steady, clean, zip, charts, plans]) all.delete(p.id);
      delete p.body.calm;
    },
    view() {
      const all: number[] = [];
      for (const [id, u] of using) all.push(id, u.n, u.what, u.at, u.fish);
      return {
        park,
        using: all,
        lit: [...lit].flat(),
        jugs: [...jugs].flat(),
        clean: [...clean.keys()],
        zippy: [...zip.keys()],
      };
    },
    own(id) {
      const p = h.find(id);
      const left = (all: Map<number, number>) => {
        const till = all.get(id);
        return till === undefined ? undefined : Math.ceil((till - h.ticks) * TICK);
      };
      if (!p) return {};
      const o: ToldOne = {};
      const seen = spied.get(side(p));
      const a = left(steady);
      const b = left(clean);
      const c = left(zip);
      const d = charts.get(id);
      if (seen?.size) o.spotted = [...seen.keys()];
      if (a !== undefined) o.steady = a;
      if (b !== undefined) o.clean = b;
      if (c !== undefined) o.zip = c;
      if (d) o.charts = d;
      return o;
    },
  };
};
