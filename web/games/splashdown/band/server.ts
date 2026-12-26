// Things to do with friends that have nothing to do with winning: instruments left about the island for anyone to pick
// up, and somewhere to sit wherever they would want to. The server's side: who is at what, who can hear them, who comes
// to listen, and what robots make of it.
import { mod } from '../../../kit/math.ts';
import { isRobot } from '../../../kit/robots.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Player } from '../fight/players.ts';
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import { fits } from '../../../engine/body.ts';
import { sees, type Post } from '../../../engine/world.ts';
import { AGAINST, jumper, plainly, type Host, type Part, type Spot } from '../parts.ts';
import { whirling } from '../tempest/whirled.ts';
import { strew } from '../toys/toy.ts';
import { ABOUT, KINDS, WAYS, highOf } from './kinds.ts';
import { POSES, type One } from './company.ts';
import { plays, sat } from './perch.ts';
import { deal, make, sits, type Left, type Sit } from './places.ts';
import { lumps } from './solid.ts';

/** How near G reaches an instrument, and somewhere to sit, in metres. */
const REACH = 1.75;
const SEAT = 1.45;
/**
 * How much further off somewhere to sit counts as being than it is, in metres, as whatever else is there is likelier to
 * be what they are after.
 */
const LAST = 0.9;
/**
 * Seconds between one time that somebody playing gives themselves away and the next, and the most of their range that
 * robots hear.
 */
const HEARD = 2.5;
const EARS = 110;
/** Seconds that two sit or play side by side before they are friends, and how near each other that is, in metres. */
const FRIENDS = 5;
const BESIDE = 3.4;
/** Seconds of playing that count as having played a tune, and between one and the next. */
const TUNE = 9;
/**
 * Seconds between a robot having had enough of one thing and fancying another, how far it goes for one, how long it
 * tries, how far off someone puts it off, and how long it stays.
 */
const FANCY = [50, 170] as const;
const STROLL = 80;
const TRY = 45;
const WARY = 40;
const STAYS = [22, 60] as const;
/** How far off robots with nothing better to do hear a tune and think of joining in, in metres. */
const JOIN = 95;

type Playing = {
  /** The tick they began, and when a robot has had enough. */ since: number;
  till: number;
  high: number;
  tuned: number;
};
type Goal = { left: Left | null; sit: Sit | null; till: number };
const ticks = (s: number) => Math.round(s / TICK);
const cm = (v: number) => Math.round(v * 100);

/** `room` is whatever else stands about, and how much room it takes. */
export const band = (
  h: Host,
  room: readonly { x: number; z: number; r: number }[] = [],
): Part & {
  readonly left: readonly Left[];
  readonly sits: readonly Sit[];
  readonly posts: readonly Post[];
  put(p: Player, at: Left | Sit): void;
} => {
  const w = h.world;
  const brought = make(w, h.rnd);
  const left = deal(w, h.rnd, [...room, ...brought.made.map(m => ({ x: m[1], z: m[3], r: m[0] === 1 ? 2.4 : 1 }))]);
  const places = [...sits(w), ...brought.sits];
  const set = left.flatMap(q => [KINDS.indexOf(q.kind), cm(q.x), cm(q.y), cm(q.z), cm(q.yaw), q.look]);
  const made = brought.made.flatMap(([m, x, y, z, yaw]) => [m, cm(x), cm(y), cm(z), cm(yaw)]);
  const posts = lumps(set, made);
  strew(w, posts, 'band');
  const at = new Map<number, Playing>();
  const seated = new Map<number, { s: Sit; yaw: number; since: number; till: number }>();
  const beside = new Map<string, number>();
  const pals = new Set<string>();
  const goals = new Map<number, Goal>();
  const between = ([a, b]: readonly [number, number]) => ticks(a + h.rnd() * (b - a));
  const foe = (p: Player, o: Player) => o !== p && o.alive && !(h.teams && o.team === p.team);
  const onFoot = (p: Player) => {
    const b = jumper(p);
    return (
      p.alive &&
      !b.aboard &&
      !b.air &&
      !b.swim &&
      !b.drive &&
      !b.mount &&
      !b.seat &&
      !b.rail &&
      !b.ride &&
      !b.glide &&
      !b.line &&
      !b.tumble &&
      !b.snow &&
      !whirling(b)
    );
  };
  const used = (i: number) => h.players.some(p => p.alive && jumper(p).perch?.i === i);
  const taken = (s: Sit) =>
    [...seated.values()].some(
      o => o.s === s || ((o.s.x - s.x) ** 2 + (o.s.z - s.z) ** 2 < 0.36 && Math.abs(o.s.y - s.y) < 1),
    );
  /** What G would be for, for them, but for whatever else it may be more plainly for. */
  function handy(p: Player): Left | Sit | null {
    const b = p.body;
    if (!onFoot(p) || !b.ground) return null;
    let best: Left | Sit | null = null;
    let least = Infinity;
    left.forEach((q, i) => {
      if (
        Math.abs(q.x - b.x) < REACH &&
        Math.abs(q.z - b.z) < REACH &&
        Math.abs(q.y - b.y) < 1.2 &&
        Math.hypot(q.x - b.x, q.z - b.z) < REACH &&
        !used(i)
      ) {
        const c = plainly(p, q) - 0.4;
        if (c < least) {
          least = c;
          best = q;
        }
      }
    });
    for (const s of places) {
      if (
        Math.abs(s.x - b.x) < SEAT &&
        Math.abs(s.z - b.z) < SEAT &&
        s.y - b.y < 1.3 &&
        s.y - b.y > -0.6 &&
        Math.hypot(s.x - b.x, s.z - b.z) < SEAT
      ) {
        const c = plainly(p, s);
        if (c < least && !taken(s)) {
          least = c;
          best = s;
        }
      }
    }
    return best;
  }
  /** Where that counts as being, for G to be shared with whatever else is there. */
  function told({ body: b, yaw }: Player, q: Left | Sit): Spot {
    const x = q.x - b.x;
    const z = q.z - b.z;
    const d = Math.sqrt(x * x + z * z);
    const far = Math.max(AGAINST, d) + ('pose' in q ? LAST : 0);
    const k = d > 0.05 ? far / d : 0;
    return k
      ? { x: b.x + x * k, y: b.y, z: b.z + z * k }
      : { x: b.x - Math.sin(yaw) * far, y: b.y, z: b.z - Math.cos(yaw) * far };
  }
  const reach = (p: Player): Spot | null => {
    if (jumper(p).perch) return p.body;
    const q = handy(p);
    return q && told(p, q);
  };
  /** What G is for, for them, unless it is more plainly for something else. */
  function wish(p: Player): Left | Sit | null {
    const q = handy(p);
    const least = q ? plainly(p, told(p, q)) - 1e-6 : 0;
    return q && !h.reached(p).some(o => plainly(p, o) < least) ? q : null;
  }
  function put(p: Player, q: Left | Sit) {
    const b = jumper(p);
    const i = left.indexOf(q as Left);
    delete b.line;
    delete b.jet;
    if (i >= 0) {
      const l = q as Left;
      b.perch = sat(i, l.x, l.y, l.z, l.look < 0);
      at.set(p.id, { since: h.ticks, till: h.ticks + between(STAYS), high: 0, tuned: h.ticks });
      seated.delete(p.id);
    } else {
      const s = q as Sit;
      b.perch = sat(-1, s.fx, s.fy, s.fz, s.y - s.fy < 0.3);
      seated.set(p.id, { s, yaw: s.yaw ?? p.yaw, since: h.ticks, till: h.ticks + between(STAYS) });
      at.delete(p.id);
    }
    b.x = b.perch.x;
    b.y = b.perch.y;
    b.z = b.perch.z;
    b.vx = b.vy = b.vz = 0;
  }
  const up = (p: Player) => {
    delete jumper(p).perch;
    at.delete(p.id);
    seated.delete(p.id);
  };
  const ones = (): One[] =>
    [...at].flatMap(([id, q]) => {
      const p = h.find(id);
      const i = p && jumper(p).perch?.i;
      return p && i !== undefined && i >= 0
        ? [{ id, kind: KINDS.indexOf(left[i].kind), x: left[i].x, z: left[i].z, since: q.since }]
        : [];
    });
  const key = (a: number, b: number) => (a < b ? `${a},${b}` : `${b},${a}`);
  /** Friends are whoever has sat or played side by side for a bit. */
  function company() {
    const all = h.players.filter(p => p.alive && !isRobot(p.id) && jumper(p).perch);
    const now = new Set<string>();
    all.forEach((p, n) => {
      for (const o of all.slice(n + 1)) {
        if (Math.hypot(p.body.x - o.body.x, p.body.z - o.body.z) < BESIDE && Math.abs(p.body.y - o.body.y) < 1.5) {
          const k = key(p.id, o.id);
          const t = (beside.get(k) ?? 0) + 12;
          now.add(k);
          beside.set(k, t);
          if (t > ticks(FRIENDS)) pals.add(k);
        }
      }
    });
    for (const k of beside.keys()) {
      if (!now.has(k)) beside.delete(k);
    }
  }
  // ---- Robots, who like a tune as well as anybody, as long as nobody is about
  /** Two robots who are both at it, or on their way to be, leave each other be. */
  const easy = (p: Player) => isRobot(p.id) && (!!jumper(p).perch || !!goals.get(p.id)?.left);
  const worried = (p: Player, since: number) =>
    [...p.near.values()].some(t => t >= since) ||
    h.players.some(
      o =>
        foe(p, o) &&
        !easy(o) &&
        !jumper(o).aboard &&
        Math.hypot(o.body.x - p.body.x, o.body.z - p.body.z) < WARY &&
        sees(w, p.body.x, P.eyeOf(p.body), p.body.z, o.body.x, P.eyeOf(o.body), o.body.z),
    );
  const rest = (p: Player, soon = false) => {
    goals.set(p.id, { left: null, sit: null, till: h.ticks + (soon ? ticks(3 + h.rnd() * 6) : between(FANCY)) });
  };
  /**
   * What a robot would like to do near there: an instrument by others who are playing, any instrument, or a sit down.
   */
  function fancy(p: Player): Goal | null {
    const b = p.body;
    const playing = ones().filter(o => isRobot(o.id));
    const wanted = (i: number) => used(i) || [...goals.values()].some(g => g.left === left[i]);
    let best: Goal | null = null;
    let least = Infinity;
    left.forEach((q, i) => {
      const d = Math.hypot(q.x - b.x, q.z - b.z) + 3 * Math.abs(q.y - b.y);
      const others = playing.filter(o => Math.hypot(o.x - q.x, o.z - q.z) < 14).length;
      if (d > (others ? JOIN : STROLL) || wanted(i) || !h.inside(q.x, q.z, 45)) return;
      const c = d - others * 60;
      if (c < least) {
        least = c;
        best = { left: q, sit: null, till: h.ticks + ticks(TRY) };
      }
    });
    if (!best || (h.rnd() < 0.35 && least > 0)) {
      for (const s of places) {
        const d = Math.hypot(s.x - b.x, s.z - b.z) + 3 * Math.abs(s.y - b.y);
        if (d < Math.min(38, least) && s.pose !== POSES.indexOf('edge') && !taken(s) && h.inside(s.x, s.z, 45)) {
          least = d;
          best = { left: null, sit: s, till: h.ticks + ticks(TRY) };
        }
      }
    }
    return best;
  }
  return {
    is: 'band',
    left,
    sits: places,
    posts,
    put,
    reach,
    press(p) {
      const b = jumper(p);
      if (b.perch) {
        up(p);
        return true;
      }
      const q = wish(p);
      if (!q) return false;
      put(p, q);
      return true;
    },
    tick() {
      for (const p of h.players) {
        const b = jumper(p);
        const q = b.perch;
        const a = at.get(p.id);
        const s = seated.get(p.id);
        if (!q || !p.alive || !onFoot(p)) {
          if (q || a || s) up(p);
          continue;
        }
        if (!a) {
          if (!s) up(p);
          continue;
        }
        a.high = highOf(p.pitch, a.high);
        // Whoever plays is easily found. That is what it costs.
        if (h.played && (h.ticks - a.since) % ticks(HEARD) === ticks(1))
          h.loud(p, Math.min(EARS, ABOUT[left[q.i].kind].far * 0.6));
        if (h.ticks - a.tuned > ticks(TUNE)) {
          a.tuned = h.ticks;
          h.did(p, 'tune', KINDS.indexOf(left[q.i].kind));
        }
      }
      if (h.ticks % 12 === 0) company();
    },
    hides: (o, p) => easy(p) && easy(o),
    quest(p) {
      if (!onFoot(p) || jumper(p).perch) return null;
      const g = goals.get(p.id);
      const to = g?.left ?? g?.sit;
      if (!g) {
        rest(p);
        return null;
      }
      if (to) {
        const free = g.left ? !used(left.indexOf(g.left)) : !taken(g.sit!);
        if (h.ticks < g.till && free)
          return 'fx' in to ? { x: to.fx, y: to.fy, z: to.fz } : { x: to.x, y: to.y, z: to.z };
        rest(p);
        return null;
      }
      if (h.ticks < g.till) {
        // Somebody has struck up near by.
        if (
          (h.ticks + p.id * 7) % 120 ||
          g.till - h.ticks < ticks(12) ||
          h.rnd() > 0.5 ||
          !ones().some(o => isRobot(o.id) && Math.hypot(o.x - p.body.x, o.z - p.body.z) < JOIN)
        )
          return null;
      }
      const next = fancy(p);
      if (next) goals.set(p.id, next);
      else rest(p);
      return null;
    },
    steps(p) {
      const b = jumper(p);
      const q = b.perch;
      const g = goals.get(p.id);
      const hold = K.holding(p.weapon.gun);
      const to = g?.left ?? g?.sit;
      if (!q) {
        if (!to || !b.ground || !onFoot(p)) return null;
        const x = 'fx' in to ? to.fx : to.x;
        const z = 'fx' in to ? to.fz : to.z;
        const y = 'fx' in to ? to.fy : to.y;
        if (Math.hypot(x - b.x, z - b.z) > 1.4 || Math.abs(y - b.y) > 1.3) return null;
        rest(p);
        if (
          worried(p, h.ticks - 300) ||
          (g!.left ? used(left.indexOf(g!.left)) : taken(g!.sit!)) ||
          !fits(w, x, y + 0.03, z)
        )
          return null;
        put(p, to);
        return [{ seq: 1, k: K.tidy({ ...K.IDLE, yaw: to.yaw ?? p.yaw, b: hold }) }];
      }
      const a = at.get(p.id) ?? seated.get(p.id);
      const t = a ? h.ticks - a.since : 0;
      if (!a || h.ticks > a.till || ((h.ticks + p.id) % 12 === 0 && worried(p, a.since)) || !h.inside(b.x, b.z, 20)) {
        up(p);
        rest(p);
        return null;
      }
      // It gets into its stride, and thinks again now and then.
      const yaw = q.i >= 0 ? left[q.i].yaw : seated.get(p.id)!.yaw;
      const n = Math.floor(t / 300) + p.id;
      const more = q.i >= 0 && t % 300 === 150 ? mod(n * 7, 3) - 1 || (q.busy < WAYS - 1 ? 1 : -1) : 0;
      const show = q.i >= 0 && t % 390 === 260 ? K.FIRE : 0;
      return [
        {
          seq: 1,
          k: K.tidy({
            ...K.IDLE,
            yaw: yaw + (q.i < 0 ? Math.sin(t * 0.01) * 0.5 : 0),
            pitch: q.i >= 0 ? [0, 0.3, 0, -0.3][mod(n, 4)] : 0,
            side: more,
            b: hold | show,
          }),
        },
      ];
    },
    // A soaking ends the tune, or the sit down, and leaves them on their feet to do something about it.
    doused(p) {
      if (jumper(p).perch) {
        up(p);
        if (isRobot(p.id)) rest(p);
      }
    },
    out(p) {
      up(p);
      goals.delete(p.id);
    },
    view: () => ({
      band: {
        set,
        made,
        plays: [...at].flatMap(([id, a]) => {
          const p = h.find(id);
          const q = p && jumper(p).perch;
          return q && plays(jumper(p)) ? [id, q.i, a.high, q.busy, q.more, a.since] : [];
        }),
        sits: [...seated].flatMap(([id, { s, yaw, since }]) => [
          id,
          s.pose,
          cm(s.x),
          cm(s.y),
          cm(s.z),
          cm(yaw),
          since,
          s.of,
        ]),
        pals: [...pals].flatMap(k => k.split(',').map(Number)),
      },
    }),
    own(id) {
      const p = h.find(id);
      const b = p && jumper(p);
      // Only for whoever has slowed down by it, so that nobody running past is told a thing.
      if (!p || isRobot(id) || !b || b.perch || b.vx * b.vx + b.vz * b.vz > 9) return {};
      const q = wish(p);
      return !q ? {} : { perch: 'pose' in q ? -1 - q.pose : 1 + left.indexOf(q) };
    },
  };
};
