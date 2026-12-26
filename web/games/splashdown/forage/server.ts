// The server's side of what grows wild: who eats what, which puffballs have gone off, and which robots and animals help
// themselves.
import { isRobot } from '../../../kit/robots.ts';
import { fixed } from '../../../shared/delta.ts';
import type { Player } from '../fight/players.ts';
import { ticks } from '../../../engine/numbers.ts';
import { CLOUD, clouds, type Prop } from '../arms/rules.ts';
import { HULL, REACH as BY, standsOf } from '../parklife/stand.ts';
import { jumper, plainly, type Host, type Part, type Spot } from '../parts.ts';
import type { Season } from '../skies/days.ts';
import { whirling } from '../tempest/whirled.ts';
import type { Herds } from '../wildlife/herds.ts';
import { landOf } from '../wildlife/land.ts';
import { grazing, lures } from './beasts.ts';
import { met } from './ball.ts';
import { grown, sow, type Grown, type Taken } from './place.ts';
import { GLOW, HOT, LUNGS, NAMELESS, ODD, PUFFBALL, plantOf, type Effect, type Id } from './plants.ts';
import { eat } from './step.ts';

export type Told = {
  /**
   * What grows this match, PATCH numbers for each patch (plants.ts), and the plants of it that have been picked or have
   * gone off, by number.
   */
  forage: number[];
  foraged: number[];
  /** Clouds of spores, PUFF numbers each: which puffball it came out of, and the tick it did. */
  puffs: number[];
  /**
   * Who has eaten something that is still at work, ATE numbers each: their id, its effect, the tick it began, and which
   * of PLANTS it was.
   */
  ate: number[];
  /** The same for animals: see beasts.ts GRAZED. */
  grazed: number[];
};
/** The number of the plant that G would have them eat, if there is one, told to nobody else. */
export type Mine = { eats?: number };

/**
 * How near somebody's feet have to come to a puffball for it to go off, and paint or another puffball, in metres, and
 * how many ticks later the next one does.
 */
const TREAD = 0.75;
const SPLAT = 1.25;
const CHAIN = 3.1;
const FUSE = [9, 22] as const;
/** How likely a robot is to eat each, as it goes by. None is one it would only be the worse for. */
const TASTE: Record<Id, number> = {
  pepper: 0.3,
  lantern: 0.3,
  clock: 0.45,
  garlic: 0.6,
  honey: 0.12,
  grape: 0.9,
  puffball: 0,
  bean: 0.25,
  jack: 0.2,
  ice: 0.6,
  frogbit: 0.5,
  goosegrass: 0.6,
  rosehip: 0.25,
  nameless: 0.7,
};
/** How near one has to come to think of it, and how long until it thinks of another, in seconds. */
const PASSES = 2.2;
const MULLS = 7;
/**
 * Seconds between a robot with nothing better to do fancying something and the next time, how far off it would go for
 * it, in metres, and how long it tries.
 */
const FANCY = [45, 160] as const;
const STROLL = 38;
const TRY = 25;
/** Ticks between looks at who has what in reach. */
const LOOKS = 4;
/**
 * Metres kept, as well as a plant's own reach, from a chest and from the middle of a boat or cart, so that one press is
 * never for both.
 */
const CHEST = 1.9;
const FURTHEST = 1.7;

/** `taken` is whatever else has been put about the island for this match. */
export const forage = (
  h: Host,
  season: Season,
  wild: Herds,
  taken: readonly Taken[] = [],
  only?: readonly string[],
): Part & { plants: readonly Grown[]; eats(p: Player, g: Grown): void } => {
  const used = [
    ...taken,
    ...(h.world.posts ?? []).map(({ x, z, r }) => ({ x, z, room: r })),
    ...standsOf(h.world).flatMap(s => (s ? [{ x: s.x, z: s.z, room: BY[s.kind] + FURTHEST }] : [])),
    ...(h.world.marks ?? []).flatMap(m =>
      m.kind === 'chest' || m.kind === 'craft'
        ? [{ x: m.x, z: m.z, room: (m.kind === 'chest' ? CHEST : HULL) + FURTHEST }]
        : [],
    ),
  ];
  const sown = fixed(sow(h.world, season, h.rnd, used, lures(wild), only));
  const plants = grown(landOf(h.world), sown);
  const odd = ODD[Math.floor(h.rnd() * ODD.length)];
  const gone = new Set<number>();
  const ripe = plants.filter(g => g.ripe);
  const balls = ripe.filter(g => g.kind === PUFFBALL);
  const food = ripe.filter(g => g.kind !== PUFFBALL);
  const BIN = 16;
  const hw = h.world.w / 2;
  const hd = h.world.d / 2;
  const bnx = Math.max(1, Math.ceil(h.world.w / BIN));
  const bnz = Math.max(1, Math.ceil(h.world.d / BIN));
  const binList = (list: readonly Grown[]) => {
    const out: (Grown[] | undefined)[] = new Array(bnx * bnz);
    for (const g of list) {
      const cx = Math.max(0, Math.min(bnx - 1, Math.floor((g.x + hw) / BIN)));
      const cz = Math.max(0, Math.min(bnz - 1, Math.floor((g.z + hd) / BIN)));
      const c = cz * bnx + cx;
      const a = out[c];
      if (a) a.push(g);
      else out[c] = [g];
    }
    return out;
  };
  const ballBins = binList(balls);
  const eaters = new Map<number, { k: Effect; at: number; plant: number }>();
  const offered = new Map<number, number>();
  const mulls = new Map<number, number>();
  const plans = new Map<number, { g: Grown | null; till: number }>();
  /**
   * Clouds there are, each with the prop it would be if somebody had thrown it, and puffballs about to go off, with
   * when.
   */
  const puffs: { n: number; at: number; prop: Prop }[] = [];
  const fuses = new Map<number, { g: Grown; at: number }>();
  let foraged: number[] = [];
  let told: number[] = [];
  let hazy: number[] = [];
  let struck: Grown | null = null;
  const tell = () => {
    told = [...eaters].flatMap(([id, e]) => [id, e.k, e.at, e.plant]);
  };
  const pick = (n: number) => {
    if (gone.has(n)) return false;
    gone.add(n);
    foraged = [...foraged, n];
    return true;
  };
  /** Whether they have their hands and mouth free: on their feet, or swimming. */
  const free = (p: Player) => {
    const b = jumper(p);
    return (
      p.alive &&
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
      !whirling(b)
    );
  };
  const touches = (p: Player, g: Grown, more = 0) => {
    const b = p.body;
    const up = g.y - b.y;
    return up > -2.1 && up < 1.5 && Math.hypot(g.x - b.x, g.z - b.z) < plantOf(g.kind).reach + more;
  };
  function nearest(p: Player, more = 0): Grown | null {
    const bx = p.body.x;
    const bz = p.body.z;
    let best: Grown | null = null;
    let near = Infinity;
    for (let i = 0; i < food.length; i++) {
      const g = food[i];
      if (Math.abs(g.x - bx) > 4 || Math.abs(g.z - bz) > 4 || gone.has(g.n) || !touches(p, g, more)) continue;
      const d = plainly(p, g);
      if (d < near) {
        near = d;
        best = g;
      }
    }
    return best;
  }
  const reach = (p: Player) => (free(p) ? nearest(p) : null);
  /** What G is for now, if it is for something to eat, and not more plainly for something else in reach. */
  function meant(p: Player): Grown | null {
    const g = reach(p);
    return g && h.reached(p).some(o => o !== g && plainly(p, o) < plainly(p, g)) ? null : g;
  }
  function eats(p: Player, g: Grown) {
    if (!pick(g.n)) return;
    const k = g.kind === NAMELESS ? odd : plantOf(g.kind).does!;
    const b = jumper(p);
    eat(b, k, g.kind);
    if (k === LUNGS) delete b.breath;
    eaters.set(p.id, { k, at: h.ticks, plant: g.kind });
    tell();
    offered.delete(p.id);
    h.did(p, 'forage', g.kind);
  }
  /** It goes off, and sets off whichever others are near it a moment later. */
  function burst(g: Grown) {
    fuses.delete(g.n);
    if (!pick(g.n)) return;
    puffs.push({
      n: g.n,
      at: h.ticks,
      prop: { id: g.n, kind: 'smoke', by: 0, at: h.ticks, x: g.x, y: g.y - 0.3, z: g.z, yaw: 0, n: 0 },
    });
    mist();
    for (const o of balls) {
      if (!gone.has(o.n) && !fuses.has(o.n) && Math.hypot(o.x - g.x, o.y - g.y, o.z - g.z) < CHAIN)
        fuses.set(o.n, { g: o, at: h.ticks + Math.round(FUSE[0] + h.rnd() * (FUSE[1] - FUSE[0])) });
    }
  }
  const mist = () => {
    hazy = puffs.flatMap(q => [q.n, q.at]);
  };
  const splat = (x: number, y: number, z: number, reach: number) => {
    for (const g of balls) {
      if (!gone.has(g.n) && Math.hypot(g.x - x, g.y + 0.3 - y, g.z - z) < reach) burst(g);
    }
  };
  const beasts = grazing(h, wild, ripe, pick);
  const later = ([from, to]: readonly [number, number]) => h.ticks + ticks(from + h.rnd() * (to - from));
  /** What a robot makes of a plant it could have. */
  function fancies(p: Player, g: Grown): boolean {
    const b = jumper(p);
    const id = plantOf(g.kind).id as Id;
    // It doesn't care to run about on fire up on something, and has no use for a light by day.
    return (
      !b.ate &&
      h.rnd() < TASTE[id] * (plantOf(g.kind).does === GLOW && !b.swim ? 0.7 : 1) &&
      !(plantOf(g.kind).does === HOT && b.y > 14)
    );
  }
  return {
    is: 'plant',
    plants,
    eats,
    reach,
    press(p) {
      const g = meant(p);
      if (g) eats(p, g);
      return !!g;
    },
    tick() {
      const now = h.ticks;
      for (const p of h.players) {
        const b = jumper(p);
        if ((now + p.id) % LOOKS === 0 && !isRobot(p.id)) {
          const g = meant(p);
          if (g) offered.set(p.id, g.n);
          else offered.delete(p.id);
        }
        const e = eaters.get(p.id);
        if (e && (!b.ate || !p.alive)) {
          eaters.delete(p.id);
          tell();
        }
        // Hooves will do it as well as boots.
        const on = p.alive && b.mount;
        const feet = on || b;
        const wide = on ? TREAD + 0.5 : TREAD;
        if ((now + p.id) % 3 || (!on && !free(p))) continue;
        const bx0 = Math.max(0, Math.floor((feet.x - wide + hw) / BIN));
        const bx1 = Math.min(bnx - 1, Math.floor((feet.x + wide + hw) / BIN));
        const bz0 = Math.max(0, Math.floor((feet.z - wide + hd) / BIN));
        const bz1 = Math.min(bnz - 1, Math.floor((feet.z + wide + hd) / BIN));
        for (let cz = bz0; cz <= bz1; cz++) {
          for (let cx = bx0; cx <= bx1; cx++) {
            const bin = ballBins[cz * bnx + cx];
            if (!bin) continue;
            for (let i = 0; i < bin.length; i++) {
              const g = bin[i];
              if (
                !gone.has(g.n) &&
                Math.abs(g.x - feet.x) < wide &&
                Math.abs(g.z - feet.z) < wide &&
                Math.abs(g.y - feet.y) < 0.7
              ) {
                burst(g);
                h.did(p, 'forage', PUFFBALL);
              }
            }
          }
        }
        if (on || !isRobot(p.id) || now < (mulls.get(p.id) ?? 0)) continue;
        const g = nearest(p, PASSES - plantOf(0).reach);
        if (g) {
          mulls.set(p.id, now + ticks(MULLS));
          if (fancies(p, g)) eats(p, g);
        }
      }
      for (const { g, at } of fuses.values()) {
        if (now >= at) burst(g);
      }
      while (puffs.length && now - puffs[0].at > ticks(CLOUD.last)) {
        puffs.shift();
        mist();
      }
      beasts.tick(gone);
    },
    quest(p) {
      const b = jumper(p);
      const plan = plans.get(p.id);
      const rest = () => {
        plans.set(p.id, { g: null, till: later(FANCY) });
        return null;
      };
      if (!free(p) || b.swim) return null;
      if (!plan) return rest();
      if (plan.g) return h.ticks < plan.till && !gone.has(plan.g.n) && !b.ate ? spot(plan.g) : rest();
      if (h.ticks < plan.till) return null;
      let best: Grown | null = null;
      let near = STROLL;
      for (const g of food) {
        const d = Math.hypot(g.x - b.x, g.z - b.z) + 3 * Math.abs(g.y - b.y);
        if (
          d < near &&
          !gone.has(g.n) &&
          plantOf(g.kind).does !== LUNGS &&
          h.inside(g.x, g.z, 40) &&
          h.rnd() < TASTE[plantOf(g.kind).id as Id]
        ) {
          near = d;
          best = g;
        }
      }
      if (!best) return rest();
      plans.set(p.id, { g: best, till: h.ticks + ticks(TRY) });
      mulls.set(p.id, 0);
      return spot(best);
    },
    blocks: (ox, oy, oz, dx, dy, dz) => {
      const m = met(balls, gone, ox, oy, oz, dx, dy, dz);
      struck = m?.g ?? null;
      return m?.f ?? null;
    },
    hit() {
      if (struck) burst(struck);
      struck = null;
    },
    painted: (_, at) => splat(at[0], at[1], at[2], SPLAT),
    boom: (_, at, reach) => splat(at[0], at[1], at[2], reach * 0.8),
    veils: (...way) => puffs.some(q => clouds(q.prop, h.ticks, ...way)),
    out(p) {
      const b = jumper(p);
      delete b.ate;
      plans.delete(p.id);
      offered.delete(p.id);
      if (eaters.delete(p.id)) tell();
    },
    own(id) {
      const n = offered.get(id);
      return n === undefined ? {} : { eats: n };
    },
    view: () => ({ forage: sown, foraged, puffs: hazy, ate: told, grazed: beasts.told }),
  };
};
const spot = ({ x, y, z }: Grown): Spot => ({ x, y, z });
