// The server's side of the day's surprise, where something goes on by itself.
import { lerp, pick } from '../../../kit/math.ts';
import { mm } from '../../../engine/control.ts';
import { aheadOf, circleOf } from '../fight/ring.ts';
import type { Player } from '../fight/players.ts';
import { CLEARINGS } from '../places.ts';
import { isClear, landing, layout } from '../drops/supply.ts';
import type { Kind } from '../gear.ts';
import { jumper, type Host, type Part, type Spot } from '../parts.ts';
import { DAYS } from './days.ts';
import { BALLOONS, COMING, FLOAT, TOUGH, balloonAt, meets, routeOver, type Prize, type Star } from './sky.ts';

export type Told = {
  /** Which of DAYS it is. */ day: number;
  /** On Most Wanted, who is, or 0 for nobody yet. */ wanted?: number;
  /** On Falling Stars, those down and those on their way. */ stars?: Star[];
  /** On Runaway Parade, how many more hits each of BALLOONS takes, and what those that burst let go of. */ parade?: number[];
  prizes?: Prize[];
};
const GOLD: readonly Kind[] = ['goldRifle', 'goldSniper', 'goldMachine', 'goldPistol'];
/** How far off a robot goes from to see what came down, in metres. */
const DRAWN = 130;
/** The nearest of some places to a robot that goes looking: every other one does. */
const nearest = (h: Host, p: Player, spots: Iterable<readonly [number, number, number]>): Spot | null => {
  if (!(p.id & 1)) return null;
  let best: Spot | null = null;
  let near = DRAWN;
  for (const [x, y, z] of spots) {
    const d = Math.hypot(x - p.body.x, z - p.body.z);
    if (d < near && h.inside(x, z, 20)) {
      near = d;
      best = { x, y, z };
    }
  }
  return best;
};

/** How many splats it takes to be wanted at all. */
const NOTORIOUS = 2;
const wanted = (h: Host): Partial<Part> => {
  let who = 0;
  return {
    tick() {
      if (h.ticks % 30) return;
      const best = h.players
        .filter(p => p.alive && p.splats >= NOTORIOUS)
        .reduce<Player | null>(
          (a, p) => (!a || p.splats > a.splats || (p.splats === a.splats && p.id === who) ? p : a),
          null,
        );
      if (!best || best.id === who) return;
      who = best.id;
      // Something to help them last.
      h.lay('smock', [best.body.x, best.body.y, best.body.z]);
    },
    out(p) {
      if (p.id !== who) return;
      who = 0;
      h.lay(pick(GOLD, h.rnd), [p.body.x, p.body.y, p.body.z]);
    },
    quest(p) {
      const w = h.find(who);
      return w && w !== p && !(h.teams && w.team === p.team) ? nearest(h, p, [[w.body.x, w.body.y, w.body.z]]) : null;
    },
    view: () => ({ wanted: who }),
  };
};

/**
 * Seconds of play before the first star is seen, how long after that each of the others is, how many there are, and how
 * long before the end they stop.
 */
const FIRST = 45;
const BETWEEN = [16, 30] as const;
const STARS = 12;
const LAST = 50;
/** How near one has to land to throw someone, in metres, and how hard: outward and up. */
const NEAR = 7;
const OUTWARD = 9;
const UPWARD = 9;
const stars = (h: Host): Partial<Part> => {
  let stars: Star[] = [];
  let next = FIRST;
  const brought = new Map<number, number[]>();
  function land(s: Star) {
    const [x, y, z] = s.p;
    const spots = layout(s.p);
    brought.set(
      s.id,
      (
        [
          pick(GOLD, h.rnd),
          pick(['jets', 'hook', 'wings', 'boots', 'radar', 'smock', 'key'], h.rnd),
          pick(['paint', 'grenades'], h.rnd),
        ] as Kind[]
      ).map((k, i) => h.lay(k, spots[i])),
    );
    for (const p of h.players) {
      const b = jumper(p);
      const dx = b.x - x;
      const dz = b.z - z;
      const d = Math.hypot(dx, dz);
      if (!p.alive || d > NEAR || Math.abs(b.y - y) > 5 || b.aboard || b.air || b.ride || b.rail || b.drive || b.seat)
        continue;
      const k = 1 - (0.6 * d) / NEAR;
      b.vx += (dx / (d || 1)) * OUTWARD * k;
      b.vz += (dz / (d || 1)) * OUTWARD * k;
      b.vy = UPWARD * k;
      b.ground = false;
    }
  }
  return {
    tick() {
      if (h.played >= next && stars.length < STARS && h.left > LAST) {
        next = h.played + lerp(BETWEEN[0], BETWEEN[1], h.rnd());
        const p = landing(h.world, aheadOf(h.ring, h.left) ?? circleOf(h.ring, h.left), stars.slice(-5), h.rnd);
        if (p) stars = [...stars, { id: stars.length + 1, p, at: h.ticks + COMING }];
      }
      for (const s of stars) {
        if (s.at === h.ticks) land(s);
      }
    },
    quest: p =>
      nearest(
        h,
        p,
        stars
          .filter(s => s.at < h.ticks && h.lying.some(f => brought.get(s.id)?.includes(f.id) && h.wants(p, f)))
          .map(s => s.p),
      ),
    view: () => ({ stars }),
  };
};

const parade = (h: Host): Partial<Part> => {
  const route = routeOver(h.world);
  const left = BALLOONS.map(() => TOUGH);
  let prizes: Prize[] = [];
  const at = (n: number) => balloonAt(route, n, h.ticks);
  function burst(n: number) {
    const b = at(n);
    const free = CLEARINGS.filter(([x, y, z]) => isClear(h.world, [x, y, z]));
    const off = (c: readonly number[]) => Math.hypot(c[0] - b.x, c[2] - b.z);
    if (free.length)
      prizes = [
        ...prizes,
        {
          id: n + 1,
          from: [mm(b.x), mm(b.y - 4), mm(b.z)],
          p: [...free.reduce((a, c) => (off(c) < off(a) ? c : a))],
          at: h.ticks,
        },
      ];
  }
  return {
    tick() {
      for (const q of prizes) {
        if (h.ticks === q.at + FLOAT) {
          const spots = layout(q.p);
          (
            [
              pick(GOLD, h.rnd),
              'smock',
              'paint',
              pick(['wings', 'boots', 'radar', 'sentry', 'jets', 'hook'], h.rnd),
            ] as Kind[]
          ).forEach((k, i) => h.lay(k, spots[i]));
        }
      }
    },
    blocks(...way) {
      let near: number | null = null;
      for (let n = 0; n < left.length; n++) {
        const t = left[n] ? meets(at(n), ...way) : null;
        if (t !== null && (near === null || t < near)) near = t;
      }
      return near;
    },
    hit(_by, p) {
      const off = (n: number) => {
        const b = at(n);
        return Math.hypot(p[0] - b.x, p[1] - b.y, p[2] - b.z);
      };
      const n = left.reduce((a, l, i) => (l && (a < 0 || off(i) < off(a)) ? i : a), -1);
      if (n >= 0 && !--left[n]) burst(n);
    },
    quest: p =>
      nearest(
        h,
        p,
        prizes.filter(q => h.ticks < q.at + FLOAT + 300).map(q => q.p),
      ),
    view: () => ({ parade: [...left], prizes }),
  };
};

/** `day` is one of DAYS. */
export function twist(h: Host, day: number): Part {
  const { goes } = DAYS[day];
  const it = goes === 'wanted' ? wanted(h) : goes === 'stars' ? stars(h) : goes === 'parade' ? parade(h) : {};
  return { ...it, view: () => ({ day, ...it.view?.() }) };
}
