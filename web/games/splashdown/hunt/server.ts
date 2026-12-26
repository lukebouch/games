// The server's side of treasure hunts: where clues are to be come by, who holds which, who digs where, and what comes
// up.
import { seeded, shuffle } from '../../../kit/math.ts';
import { isRobot } from '../../../kit/robots.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Placed } from '../../../engine/level.ts';
import type { Player } from '../fight/players.ts';
import * as K from '../fight/messages.ts';
import { cast, groundAt, waterAt, type World } from '../../../engine/world.ts';
import { spotsFor } from '../chests/hoard.ts';
import { GONE, OFF } from '../folk/act.ts';
import { WHO, type Told as Folk } from '../folk/told.ts';
import { KINDS, type Kind } from '../gear.ts';
import level from '../levels/island.json' with { type: 'json' };
import { standsOf } from '../parklife/stand.ts';
import { jumper, plainly, type Host, type Part, type Spot } from '../parts.ts';
import { whirling } from '../tempest/whirled.ts';
import { SAND, cellAt, depthAt, landOf } from '../wildlife/land.ts';
import { AGAIN, FINDS, dealFinds, numberOf } from './finds.ts';
import { adrift, beach, choose, pinned, seaOf, type Lie } from './lie.ts';
import {
  BITE,
  BOTTLE,
  CRAB,
  DIGS,
  EMPTIED,
  KEPT,
  LOOKS,
  LOOSE,
  PINNED,
  REACH,
  RUNS,
  STROKE,
  TOUCH,
  met,
  type Mine,
  type Told,
} from './told.ts';
import { scoutViews, stands, viewsOf, type View } from './views.ts';

const { pieces } = level as { pieces: Placed[] };
const ticks = (seconds: number) => Math.round(seconds / TICK);
const r2 = (n: number) => Math.round(n * 100) / 100;
/** Gets on with finding places worth a sketch on an island, for that many milliseconds, so that a match needn't. */
export const scoutHunt = (w: World, ms: number) => scoutViews(w, pieces, ms);

/**
 * Where there is something to dig up. `leg` is 1 where a second sketch leads, `dug` how many spadefuls are out, `at`
 * the tick of the last, `what` its place in FINDS once it is up, and `yaw` the way from it to whoever dug last.
 */
type Cache = { id: number; view: View; leg: 0 | 1; dug: number; at: number; what: number; yaw: number };
type Clue = Lie & {
  id: number;
  how: number;
  /** What it is a sketch of, once somebody has had it in their hands. */ to: Cache | null;
  leg: 0 | 1;
  /** For a crab: where it lives, where it runs to, and until when it runs, or rests. */ crab?: {
    home: Spot;
    to: { x: number; z: number } | null;
    till: number;
  };
};
/** `aim` is it as told to whoever has it. */
type Held = { to: Cache | null; leg: 0 | 1; aim: readonly number[]; at: number };
type Stroke = { to: Cache; at: number; more: boolean; bit: boolean };
/**
 * Clues in a match, and how many are only ever robots' to have, how long people have to themselves first, how far off
 * one will go for a clue, and how far off anybody else has to be from it, in seconds and metres.
 */
const MANY = [2, 4] as const;
const ROBOTS = 0.6;
const FIRST = 55;
const STROLL = 95;
const SHY = 34;
const TRY = 100;
/**
 * A crab: how near is too near, how fast it goes, how far from home, and how long it runs and then gets its breath
 * back, in metres and seconds.
 */
const WARY = 6.5;
const SCUTTLES = 3.9;
const ROAMS = 13;
const RUN = 1.5;
const PUFFED = 1.1;
/**
 * How long after its last bite a spade is put away, how far from a cross is too far to go on digging, and how long a
 * sketch that nothing can be made out on is held, in seconds and metres.
 */
const DOWN = 0.9;
const STRAY = 2.4;
const BLANK = 4;
/**
 * A mole or a main: seconds until it goes off, how hard it throws people, in metres a second, and how wide a main is.
 */
const SURPRISE = 0.75;
const SHOVE = 5.5;
const SPOUT = 13;
const WIDE = 1.15;
/**
 * Views to have before anybody is sent to one, unless there are no more to come, how near somebody is to a clue that
 * they need finding for, in metres, and milliseconds of a tick to look for them in while there aren't.
 */
const ENOUGH = 14;
const SOON = 60;
const HURRY = 2;

/**
 * `about` is whatever else has been put about for this match and how much room it takes. `real` is the island as it was
 * built, or null anywhere that isn't it, where there are no hunts. `only` is for a test that wants clues of these
 * sorts.
 */
export function hunt(
  h: Host,
  real: World | null,
  about: readonly { x: number; z: number; room: number }[] = [],
  locals: { view(): Folk } | null = null,
  only?: readonly number[],
): Part & { readonly clues: readonly Clue[]; readonly caches: readonly Cache[] } {
  // Dice of its own, from where the toys have come to stand, so that whatever else the match's are for comes out as it
  // would without this.
  const rnd = seeded(
    about.reduce((a, b) => (a * 31 + Math.round(b.x * 10) * 7 + Math.round(b.z * 10)) % 2147483647, 11) + 2147483647,
  );
  const l = real && landOf(h.world);
  const clues: Clue[] = [];
  const caches: Cache[] = [];
  const held = new Map<number, Held>();
  const digging = new Map<number, Stroke>();
  const mothers = new Set<number>();
  const thrown = new Map<number, number>();
  const plans = new Map<number, { to: Spot; clue: number; till: number }>();
  const due: { at: number; act(): void }[] = [];
  const finds = dealFinds(rnd);
  const took = new Set<number>();
  let heaved: { at: number; from: Cache; kinds: Kind[]; to: Spot[] }[] = [];
  let ids = 0;
  let robots = 0;
  let soaked = -1;
  let wet: Spot[] = [];
  let struck = -1;
  let told: Pick<Told, 'clues' | 'holes' | 'heaved'> = { clues: [], holes: [], heaved: [] };
  /** What is underfoot there, from about that high. */
  const floor = (x: number, y: number, z: number) =>
    cast(h.world, x, y + 0.4, z, 0, -1, 0, 6)?.y ?? groundAt(h.world, x, z);
  const later = (seconds: number, act: () => void) => {
    due.push({ at: h.ticks + ticks(seconds), act });
  };
  /** Lists are new whenever anything in them is, so that one already sent never changes. */
  const tell = () => {
    told = {
      clues: clues.flatMap(c => [
        c.id,
        c.how,
        r2(c.x),
        r2(c.y),
        r2(c.z),
        c.how === CRAB ? (c.crab!.to ? 1 : 0) : c.how === KEPT ? c.yaw : Math.round(c.yaw * 100),
      ]),
      holes: caches.flatMap(c =>
        c.dug
          ? [c.id, c.view.cross.x, c.view.cross.y, c.view.cross.z, c.dug, c.at, c.what + 1, Math.round(c.yaw * 100)]
          : [],
      ),
      heaved: heaved.flatMap(o =>
        o.kinds.flatMap((k, i) => [o.from.id, 1 + KINDS.indexOf(k), r2(o.to[i].x), r2(o.to[i].y), r2(o.to[i].z)]),
      ),
    };
  };
  const put = (how: number, at: Lie, to: Cache | null = null, leg: 0 | 1 = 0): Clue => {
    const c: Clue = {
      ...at,
      id: ++ids,
      how,
      to,
      leg,
      ...(how === CRAB ? { crab: { home: { x: at.x, y: at.y, z: at.z }, to: null, till: 0 } } : {}),
    };
    clues.push(c);
    return c;
  };
  const lose = (c: Clue) => {
    clues.splice(clues.indexOf(c), 1);
  };

  // ---- Where they are this match
  const homes = () => {
    const who = locals?.view().folk?.who ?? [];
    const out: Lie[] = [];
    for (let i = 0; i < who.length; i += WHO)
      out.push({ x: who[i + 5] / 10, y: who[i + 6] / 10, z: who[i + 7] / 10, yaw: who[i] });
    return out;
  };
  if (l) {
    const sorts =
      only ??
      shuffle([BOTTLE, PINNED, CRAB, KEPT], rnd).slice(0, MANY[0] + Math.floor(rnd() * (MANY[1] - MANY[0] + 1)));
    for (const how of sorts) {
      const at =
        how === BOTTLE
          ? adrift(h.world, l, rnd, clues)
          : how === PINNED
            ? pinned(h.world, l, pieces, rnd, clues)
            : how === CRAB
              ? beach(h.world, l, rnd, clues)
              : (shuffle(homes(), rnd).find(o => clues.every(c => Math.hypot(c.x - o.x, c.z - o.z) > 30)) ?? null);
      if (at) put(how, at);
    }
    robots = rnd() < ROBOTS ? 1 : 0;
    tell();
  }

  // ---- What they are sketches of
  const kept = [
    ...about,
    ...(h.world.posts ?? []).map(({ x, z, r }) => ({ x, z, room: r })),
    ...standsOf(h.world).flatMap(s => (s ? [{ x: s.x, z: s.z, room: 2 }] : [])),
  ];
  /** Which of the views will do with what has been put up on the island for this match, as far as anyone has asked. */
  const good = new Map<View, boolean>();
  const will = (v: View) => {
    let ok = good.get(v);
    if (ok === undefined) good.set(v, (ok = stands(h.world, l!, v)));
    return ok;
  };
  /**
   * Asks that of one more of them a tick, so that whoever finds the first clue doesn't have every one of them asked at
   * once.
   */
  let asked = 0;
  const ask = () => {
    const all = viewsOf(real!);
    if (asked < all.length) will(all[asked++]);
  };
  /** Whether nobody can dig there in this match, or one like it has been drawn already. */
  const spoken = (v: View) =>
    caches.some(c => c.view.of === v.of || Math.hypot(c.view.cross.x - v.cross.x, c.view.cross.z - v.cross.z) < 12) ||
    kept.some(o => Math.hypot(o.x - v.cross.x, o.z - v.cross.z) < o.room + 2.2) ||
    !will(v);
  const drawnOf = (v: View, leg: 0 | 1): Cache => {
    const c: Cache = { id: ++ids, view: v, leg, dug: 0, at: 0, what: -1, yaw: 0 };
    caches.push(c);
    return c;
  };
  const open = (c: Cache | null) => !!c && c.dug < DIGS && h.inside(c.view.cross.x, c.view.cross.z, 30);
  /** Whether there are places enough to choose from. */
  const ready = () => {
    const n = viewsOf(real!).length;
    return n >= ENOUGH || scoutHunt(real!, 0);
  };
  function sketchFor(at: { x: number; z: number }, leg: 0 | 1, robot: boolean): Cache | null {
    const v = choose(viewsOf(real!), at, h.inside, rnd, spoken, robot);
    return v && drawnOf(v, leg);
  }
  const aimOf = ({ view: v, id }: Cache) => [
    v.x,
    v.y,
    v.z,
    v.yaw,
    v.pitch,
    v.wide,
    v.cross.x,
    v.cross.y,
    v.cross.z,
    (id * 17) % 97,
  ];

  // ---- Having one
  /** Whether they have their hands free: on their feet, or swimming. */
  const free = (p: Player) => {
    const b = jumper(p);
    return (
      p.alive &&
      !p.away &&
      !b.aboard &&
      !b.air &&
      !b.drive &&
      !b.seat &&
      !b.rail &&
      !b.ride &&
      !b.mount &&
      !b.glide &&
      !b.tumble &&
      !b.snow &&
      !b.perch &&
      !whirling(b)
    );
  };
  /** What they hold is left lying at their feet, or in the water there. */
  function drop(p: Player) {
    const had = held.get(p.id);
    const b = p.body;
    if (!had) return;
    held.delete(p.id);
    if (!had.to) return;
    const top = waterAt(h.world, b.x, b.y + 0.1, b.z);
    const a = p.yaw + Math.PI;
    const x = b.x + Math.sin(a) * 0.3;
    const z = b.z + Math.cos(a) * 0.3;
    put(LOOSE, { x, y: top ?? floor(x, b.y, z), z, yaw: a }, had.to, had.leg);
    tell();
  }
  function give(p: Player, c: Cache | null, leg: 0 | 1) {
    drop(p);
    held.set(p.id, { to: c, leg, aim: c ? aimOf(c) : [], at: h.ticks });
  }
  /** It is theirs, and says where to go from here, unless it did already. */
  function take(p: Player, c: Clue): boolean {
    const old = open(c.to) ? c.to : null;
    if (!old && !ready()) return false;
    lose(c);
    give(p, old ?? sketchFor(p.body, c.leg, isRobot(p.id)), c.leg);
    tell();
    return true;
  }
  const by = (p: Player, c: Clue, reach: number) =>
    Math.hypot(c.x - p.body.x, c.z - p.body.z) < reach && Math.abs(c.y - p.body.y - (c.how === PINNED ? 1.4 : 0)) < 1.5;
  const had = (c: Clue) => c.how !== KEPT;
  /** Knocked off a sign, or out of a crab's claws or a bottle: it lies there. */
  function loosen(c: Clue) {
    if (c.how === KEPT || c.how === LOOSE) return;
    const x = c.x + (c.how === PINNED ? Math.sin(c.yaw) * 0.5 : 0);
    const z = c.z + (c.how === PINNED ? Math.cos(c.yaw) * 0.5 : 0);
    lose(c);
    put(LOOSE, { x, y: waterAt(h.world, x, c.y - 0.1, z) ?? floor(x, c.y, z), z, yaw: c.yaw }, c.to, c.leg);
    tell();
  }

  // ---- Crabs
  function scuttle(c: Clue) {
    const q = c.crab!;
    let near = WARY;
    let who: Player | null = null;
    for (const p of h.players) {
      const d = Math.hypot(p.body.x - c.x, p.body.z - c.z);
      if (d < near && p.alive && Math.abs(p.body.y - c.y) < 3 && !jumper(p).air) {
        near = d;
        who = p;
      }
    }
    if (!q.to) {
      if (!who || h.ticks < q.till) return;
      // Away from them, or as near to that as there is sand for, and never far from home.
      const away = Math.atan2(c.x - who.body.x, c.z - who.body.z);
      let best: { x: number; z: number } | null = null;
      let most = 0.8;
      for (const turn of [0.35, -0.35, 0.9, -0.9, 1.5, -1.5, 2.2, -2.2]) {
        const a = away + turn * (0.7 + 0.6 * rnd());
        let far = 0;
        for (let d = 0.6; d <= SCUTTLES * RUN; d += 0.6) {
          const x = c.x + Math.sin(a) * d;
          const z = c.z + Math.cos(a) * d;
          const n = cellAt(l!, x, z);
          if (
            n < 0 ||
            l!.of[n] !== SAND ||
            depthAt(l!, n) > 0.1 ||
            l!.wide[n] < 1 ||
            Math.abs(l!.y[n] - c.y) > 1.2 ||
            Math.hypot(x - q.home.x, z - q.home.z) > ROAMS
          )
            break;
          far = d;
        }
        const score = far * (1.2 + Math.cos(turn));
        if (score > most) {
          most = score;
          best = { x: c.x + Math.sin(a) * far, z: c.z + Math.cos(a) * far };
        }
      }
      if (best) q.to = best;
      q.till = h.ticks + ticks(best ? RUN : 0.3);
      if (best) tell();
      return;
    }
    const dx = q.to.x - c.x;
    const dz = q.to.z - c.z;
    const d = Math.hypot(dx, dz);
    const step = SCUTTLES * TICK * 2;
    if (d <= step || h.ticks >= q.till) {
      q.to = null;
      q.till = h.ticks + ticks(PUFFED * (0.8 + 0.5 * rnd()));
    } else {
      c.x += (dx / d) * step;
      c.z += (dz / d) * step;
      c.y = l!.y[cellAt(l!, c.x, c.z)];
    }
    tell();
  }

  // ---- Digging
  const under = (p: Player, reach = REACH) => {
    const b = p.body;
    let best: Cache | null = null;
    let near = reach;
    for (const c of caches) {
      const o = c.view.cross;
      const d = Math.hypot(o.x - b.x, o.z - b.z);
      if (c.dug < DIGS && d < near && Math.abs(o.y - b.y) < 1.1) {
        near = d;
        best = c;
      }
    }
    return best;
  };
  function dig(p: Player, c: Cache) {
    const s = digging.get(p.id);
    if (s && s.to === c && h.ticks - s.at < STROKE) s.more = true;
    else digging.set(p.id, { to: c, at: h.ticks, more: false, bit: false });
  }
  function bite(p: Player, c: Cache) {
    c.dug++;
    c.at = h.ticks;
    c.yaw = Math.atan2(p.body.x - c.view.cross.x, p.body.z - c.view.cross.z);
    if (c.dug === DIGS) up(p, c);
    tell();
  }
  const fling = (p: Player, dx: number, dz: number, out: number, high: number) => {
    const b = p.body;
    b.vx = dx * out;
    b.vz = dz * out;
    b.vy = high;
    b.ground = b.climb = false;
    delete jumper(p).glide;
    thrown.set(p.id, h.ticks + ticks(1.4));
  };
  /** Here it comes. A main throws up whoever is in it, and fills what they carry. */
  function up(p: Player, c: Cache) {
    const { x, y, z } = c.view.cross;
    const next =
      c.leg || rnd() > AGAIN || !ready()
        ? null
        : choose(viewsOf(real!), c.view.cross, h.inside, rnd, spoken, isRobot(p.id));
    c.what = c.leg ? numberOf('hoard') : next ? numberOf('tube') : (finds.shift() ?? 0);
    const kinds = FINDS[c.what].gives(rnd);
    const to = spotsFor(h.world, { x, y: y - 0.3, z, yaw: p.yaw + Math.PI, kind: 'dug' }, kinds.length, {
      x: p.body.x,
      y: p.body.y,
      z: p.body.z,
    });
    heaved = [...heaved, { at: h.ticks + ticks(EMPTIED), from: c, kinds, to }];
    // It is no use to anybody else now.
    for (const [id, s] of held) {
      if (s.to === c) held.delete(id);
    }
    plans.delete(p.id);
    h.did(p, 'dig', c.what);
    const { id } = FINDS[c.what];
    if (next) {
      const to = drawnOf(next, 1);
      later(EMPTIED - 0.5, () => {
        if (free(p) && Math.hypot(p.body.x - x, p.body.z - z) < 9) {
          give(p, to, 1);
        } else {
          put(LOOSE, { x: x + 0.7, y: floor(x + 0.7, y, z), z, yaw: 0 }, to, 1);
          tell();
        }
      });
    }
    if (id === 'mole')
      later(SURPRISE, () => {
        for (const o of h.players) {
          const dx = o.body.x - x;
          const dz = o.body.z - z;
          const d = Math.hypot(dx, dz) || 1;
          if (free(o) && d < 2 && Math.abs(o.body.y - y) < 1.5) fling(o, dx / d, dz / d, SHOVE, 4);
        }
      });
    if (id === 'main') {
      for (let t = SURPRISE; t < RUNS; t += 0.15)
        later(t, () => {
          for (const o of h.players) {
            const dx = o.body.x - x;
            const dz = o.body.z - z;
            const d = Math.hypot(dx, dz) || 1;
            if (
              free(o) &&
              !jumper(o).swim &&
              d < (t > SURPRISE ? WIDE : REACH) &&
              o.body.y > y - 1 &&
              o.body.y < y + 2.5 &&
              (thrown.get(o.id) ?? 0) < h.ticks
            ) {
              fling(o, dx / d, dz / d, 1.6, SPOUT);
              if (!o.weapon.reload) o.weapon.ammo = o.weapon.hopper;
            }
          }
        });
    }
    if (id === 'egg')
      later(EMPTIED, () => {
        if (p.alive) mothers.add(p.id);
      });
  }

  /**
   * What G is for, for them, if it is for any of this: digging where they are, or having another clue instead of the
   * one they hold.
   */
  function meant(p: Player): { dig: Cache } | { clue: Clue } | null {
    if (!l || !free(p)) return null;
    const c = jumper(p).swim ? null : under(p);
    const o = clues.find(q => had(q) && by(p, q, TOUCH + 0.35) && (held.has(p.id) || q.how === PINNED));
    return c && (!o || plainly(p, c.view.cross) <= plainly(p, o)) ? { dig: c } : o ? { clue: o } : null;
  }
  const spotOf = (p: Player): Spot | null => {
    const s = digging.get(p.id);
    if (s) return p.body;
    const m = meant(p);
    return m && ('dig' in m ? m.dig.view.cross : m.clue);
  };
  const rest = (p: Player, seconds: number) => {
    plans.set(p.id, { to: p.body, clue: 0, till: h.ticks + ticks(seconds) });
  };

  return {
    is: 'hunt',
    clues,
    caches,
    press(p) {
      const s = digging.get(p.id);
      if (s && s.to.dug < DIGS) {
        dig(p, s.to);
        return true;
      }
      const m = meant(p);
      const at = m && ('dig' in m ? m.dig.view.cross : m.clue);
      if (!m || !at || h.reached(p).some(o => o !== at && plainly(p, o) < plainly(p, at))) return false;
      if ('dig' in m) {
        dig(p, m.dig);
        return true;
      }
      return take(p, m.clue);
    },
    reach: spotOf,
    /**
     * Getting wet stops nobody: they go on, or drop the spade by firing or by walking off. Once it is all dug, any step
     * will do.
     */
    moved(p, k) {
      const s = digging.get(p.id);
      if (s && (k.b & K.FIRE || (s.to.dug === DIGS && (k.fwd || k.side)))) digging.delete(p.id);
    },
    did(p, what, which) {
      if (what !== 'favour' && what !== 'swap') return;
      const c = clues.find(c => c.how === KEPT && c.yaw === which);
      if (c)
        later(0.9, () => {
          if (!clues.includes(c)) return;
          if (free(p)) {
            take(p, c);
          } else {
            c.how = LOOSE;
            tell();
          }
        });
    },
    tick() {
      if (!l) return;
      const now = h.ticks;
      ask();
      for (let i = due.length - 1; i >= 0; i--) {
        if (due[i].at <= now) due.splice(i, 1)[0].act();
      }
      if (heaved.length && heaved[0].at <= now) {
        for (const o of heaved) {
          if (o.at <= now) o.kinds.forEach((k, i) => h.lay(k, [o.to[i].x, o.to[i].y, o.to[i].z]));
        }
        heaved = heaved.filter(o => o.at > now);
        tell();
      }
      for (const [id, s] of digging) {
        const p = h.find(id);
        const o = s.to.view.cross;
        const t = now - s.at;
        if (!p || !free(p) || Math.hypot(p.body.x - o.x, p.body.z - o.z) > STRAY) {
          digging.delete(id);
          continue;
        }
        if (t >= BITE && !s.bit) {
          s.bit = true;
          if (s.to.dug < DIGS) bite(p, s.to);
        }
        if (t >= STROKE && s.more && s.to.dug < DIGS) digging.set(id, { to: s.to, at: now, more: false, bit: false });
        else if (t > (s.bit && s.to.dug === DIGS ? BITE + ticks(LOOKS) : STROKE + ticks(DOWN))) digging.delete(id);
      }
      for (const [id, s] of held) {
        if (!s.to && now - s.at > ticks(BLANK)) held.delete(id);
      }
      if (now % 2 === 0) {
        for (const c of clues) {
          if (c.crab) scuttle(c);
        }
      }
      // On a server that has only just started, there may be nowhere to send anybody yet. Everybody being in the plane
      // is a good time to look.
      if (
        viewsOf(real!).length < ENOUGH &&
        h.players.some(
          p =>
            !isRobot(p.id) &&
            p.alive &&
            (jumper(p).aboard || clues.some(c => !c.to && Math.hypot(c.x - p.body.x, c.z - p.body.z) < SOON)),
        )
      )
        scoutHunt(real!, HURRY);
      if (soaked >= 0 && now - soaked > ticks(14)) {
        soaked = -1;
        const at = wet.find(o => h.inside(o.x, o.z, 90));
        wet = [];
        if (at) {
          put(BOTTLE, { ...at, yaw: r2(rnd() * 6.28) });
          tell();
        }
      }
      if (now % 60 === 0) {
        for (const c of clues) {
          if (c.how === KEPT) {
            const f = locals?.view().folk;
            const i = f ? f.who.findIndex((n, j) => j % WHO === 0 && n === c.yaw) / WHO : -1;
            if (i < 0 || [OFF, GONE].includes(f!.acts[i][0])) {
              c.how = LOOSE;
              tell();
              break;
            }
          }
        }
      }
      if (now % 6) return;
      for (const p of h.players) {
        if (!p.alive || !free(p)) continue;
        const robot = isRobot(p.id);
        const plan = plans.get(p.id);
        // Looking for places to send people is only worth it once somebody may be about to need one.
        if (
          !robot &&
          viewsOf(real!).length < 60 &&
          clues.some(c => !c.to && Math.hypot(c.x - p.body.x, c.z - p.body.z) < SOON)
        )
          scoutHunt(real!, 3);
        if (held.has(p.id)) continue;
        const c = clues.find(c => had(c) && by(p, c, TOUCH) && (!robot || plan?.clue === c.id));
        if (!c || !take(p, c) || !robot) continue;
        const to = held.get(p.id)?.to?.view.cross;
        if (to)
          plans.set(p.id, { to, clue: 0, till: now + ticks(30 + Math.hypot(to.x - p.body.x, to.z - p.body.z) / 2.5) });
      }
    },
    /** Now and then a robot with nothing better to do goes after one, if there is nobody by it. */
    quest(p) {
      if (!l || !free(p) || jumper(p).swim) return null;
      const plan = plans.get(p.id);
      const s = held.get(p.id);
      if (s?.to) {
        if (plan && h.ticks < plan.till && s.to.dug < DIGS) return plan.to;
        drop(p);
        rest(p, 120);
        return null;
      }
      if (plan?.clue) {
        const c = clues.find(c => c.id === plan.clue);
        if (c && h.ticks < plan.till) return plan.to;
        rest(p, 60);
        return null;
      }
      if (plan && h.ticks < plan.till) return null;
      rest(p, 4);
      if (h.played < FIRST || took.size >= robots || took.has(p.id)) return null;
      const c = clues.filter(
        c =>
          c.how !== CRAB &&
          had(c) &&
          Math.hypot(c.x - p.body.x, c.z - p.body.z) < STROLL &&
          h.inside(c.x, c.z, 90) &&
          !h.players.some(o => !isRobot(o.id) && o.alive && Math.hypot(o.body.x - c.x, o.body.z - c.z) < SHY),
      )[0];
      if (!c) return null;
      took.add(p.id);
      const a = c.how === PINNED ? c.yaw : 0;
      const to = {
        x: c.x + Math.sin(a) * 0.9,
        y: floor(c.x + Math.sin(a) * 0.9, c.y, c.z + Math.cos(a) * 0.9),
        z: c.z + Math.cos(a) * 0.9,
      };
      if (c.how !== PINNED) {
        to.x = c.x;
        to.z = c.z;
      }
      plans.set(p.id, { to, clue: c.id, till: h.ticks + ticks(TRY) });
      return to;
    },
    steps(p) {
      const s = held.get(p.id);
      const to = s?.to;
      const at = digging.get(p.id);
      if (!to && !at) return null;
      const c = at?.to ?? to!;
      const o = c.view.cross;
      if (
        c.dug >= DIGS ||
        !free(p) ||
        !p.body.ground ||
        Math.hypot(o.x - p.body.x, o.z - p.body.z) > 1.1 ||
        Math.abs(o.y - p.body.y) > 1.1
      )
        return null;
      // It would rather not be found at it.
      if (h.ticks % 15 === 0 && [...p.near.values()].some(t => t > h.ticks - 90)) {
        digging.delete(p.id);
        return null;
      }
      if (!at || h.ticks - at.at > STROKE + 8) dig(p, c);
      return [
        {
          seq: 1,
          k: K.tidy({
            ...K.IDLE,
            yaw: Math.atan2(p.body.x - o.x, p.body.z - o.z),
            pitch: -0.5,
            b: K.holding(p.weapon.gun),
          }),
        },
      ];
    },
    blocks(...way) {
      const m = l && met(told.clues, ...way);
      struck = m ? m.id : -1;
      return m && m.f;
    },
    hit() {
      const c = clues.find(c => c.id === struck);
      struck = -1;
      if (c) loosen(c);
    },
    boom(_, at, reach) {
      for (const c of [...clues]) {
        if (Math.hypot(c.x - at[0], c.y - at[1], c.z - at[2]) < reach * 0.7) loosen(c);
      }
    },
    /** The great wave leaves a bottle somewhere it has been. */
    soaked(rough) {
      if (!l || clues.length >= MANY[1]) return;
      soaked = h.ticks;
      for (let i = 0; i < 24 && wet.length < 12; i++) {
        const n = Math.floor(rnd() * l.y.length);
        const x = (n % l.w) + 0.5 - l.w / 2;
        const z = Math.floor(n / l.w) + 0.5 - l.d / 2;
        const y = l.y[n];
        if (
          l.wide[n] >= 2 &&
          l.head[n] === 255 &&
          depthAt(l, n) === 0 &&
          y > seaOf(h.world) + 0.5 &&
          rough(x, y, z) &&
          !kept.some(o => Math.hypot(o.x - x, o.z - z) < o.room + 1)
        )
          wet.push({ x, y, z });
      }
    },
    out(p) {
      drop(p);
      for (const all of [digging, plans, mothers, thrown]) all.delete(p.id);
    },
    view: () => ({
      ...told,
      spades: [...digging].flatMap(([id, s]) => [id, s.at, s.to.view.cross.x, s.to.view.cross.z]),
      sketched: [...held].flatMap(([id, s]) => (s.to ? [id] : [])),
      mothers: [...mothers],
    }),
    own(id): Mine {
      const s = held.get(id);
      const p = h.find(id);
      let patch: Mine['patch'];
      if (p?.alive && !isRobot(id)) {
        for (const c of caches) {
          const o = c.view.cross;
          if (!c.dug && Math.abs(o.x - p.body.x) < 24 && Math.abs(o.z - p.body.z) < 24) patch = [o.x, o.y, o.z];
        }
      }
      return { ...(s ? { sketch: s.aim } : {}), ...(patch ? { patch } : {}) };
    },
  };
}
