// What a robot is about between fights, where it goes to do it, and the sums a person does by eye: which way a spot
// looks out, and how hard to lob a grenade.
// Who a robot is decides what it likes doing; the moment decides what it does now, so one keeps rushing and another
// keeps to the roofs, but not always.
import * as G from './rules.ts';
import { cast, inZone, lieAt, sees, segment, type World } from '../../engine/world.ts';
import { newBody, type Body } from './physics.ts';
import { nodeAt, type Guide } from '../../engine/nav.ts';
import { placeFor } from './gear.ts';
import { angle as spin, clamp } from '../../kit/math.ts';
import type { Mood, Temper } from './temper.ts';

type Spot = { x: number; y: number; z: number };

/**
 * Ways of playing. push: straight at where the other side should be. flank: there, the long way round. hold: a liked
 * spot, watching. mate: with a teammate. roam: wherever. hill: on it. watch: somewhere that looks onto it. raid: after
 * the other side's flag. guard: near their own.
 */
export type Kind = 'push' | 'flank' | 'hold' | 'mate' | 'roam' | 'hill' | 'watch' | 'raid' | 'guard';
export const KINDS: readonly Kind[] = ['push', 'flank', 'hold', 'mate', 'roam', 'hill', 'watch', 'raid', 'guard'];

export type Moment = {
  teams: boolean;
  hill: boolean;
  flags?: boolean;
  sniper: boolean;
  sentry: boolean;
  /** How ready they are to push, from daring(). */
  dare: number;
  /** A teammate is alive to go with. */
  mate: boolean;
  /** One of those teammates is a person, whom robots rather keep with. */
  person?: boolean;
  /** What they were about when splatted twice in one place lately. */
  burnt: Kind | null;
  /** How many teammates are about each already. */
  taken: Partial<Record<Kind, number>>;
};
/** How much they would like each way of playing just now. */
export function weigh(t: Temper, mood: Mood, n: Moment): Record<Kind, number> {
  const w: Record<Kind, number> = {
    push: (0.15 + 1.8 * t.bold * (1.2 - t.patient)) * (0.5 + n.dare),
    flank: 0.08 + 1.5 * t.sly * t.sly,
    hold: 0.05 + 0.7 * t.patient * (0.2 + Math.max(t.high, t.under)) + (n.sniper ? 1.2 : 0) + (n.sentry ? 1 : 0),
    mate: n.teams && n.mate ? 1.0 * t.company * t.company + (n.person ? 1.2 : 0) : 0,
    roam: 0.25,
    hill: n.hill ? 1.6 + t.bold : 0,
    watch: n.hill ? 0.1 + (1.8 * t.patient * (t.range + t.high)) / 2 + (n.sniper ? 0.8 : 0) : 0,
    raid: n.flags ? 1.8 + 1.4 * t.bold : 0,
    guard: n.flags ? 0.15 + 0.6 * t.patient + (n.sniper ? 0.4 : 0) + (n.sentry ? 1 : 0) : 0,
  };
  if (n.hill) {
    w.push *= 0.4;
    w.flank *= 0.4;
    w.hold = 0;
    w.mate *= 0.5;
    w.roam = 0;
  }
  if (n.flags) {
    w.push *= 0.3;
    w.flank *= 0.5;
    w.hold *= 0.2;
    w.mate *= 0.8;
    w.roam = 0;
  }
  if (n.sniper) {
    w.push *= 0.3;
    w.flank *= 0.5;
    w.mate *= 0.5;
  }
  // On a streak the bold push harder and the careful sit tighter. Just splatted, the bold go back for more and the rest
  // keep their heads down.
  const bold = t.bold > t.patient;
  if (bold) {
    w.push *= 1 + mood.hot + mood.sore;
    w.flank *= 1 + 0.5 * mood.sore;
  } else {
    w.hold *= 1 + mood.hot + mood.sore;
    w.watch *= 1 + mood.hot;
    w.mate *= 1 + mood.sore;
  }
  // Twice splatted doing the same thing in the same place: something else, and if anything the long way round.
  if (n.burnt) {
    w[n.burnt] *= 0.2;
    w.flank *= 1.5;
  }
  // Teammates don't all do one thing.
  // Keeping with a person is the exception: several may, as a person is who the game is for. Guarding is the other way:
  // one or two at the flag is plenty.
  for (const k of KINDS) w[k] /= 1 + (k === 'mate' && n.person ? 0.3 : k === 'guard' ? 1.5 : 0.8) * (n.taken[k] ?? 0);
  return w;
}
/** One of them, the liked ones much more often, so a robot has a way of playing that shows. */
export function choose(w: Record<Kind, number>, rnd: () => number): Kind {
  let sum = 0;
  for (const k of KINDS) sum += w[k] ** 1.5;
  let u = rnd() * sum;
  for (const k of KINDS) {
    if ((u -= w[k] ** 1.5) < 0) return k;
  }
  return 'roam';
}

/**
 * The way a spot looks out best, from an eye there: far open ground, and rather `prefer` that way if given. Takes a
 * dozen looks, so only on arriving.
 */
export function outlook(w: World, x: number, y: number, z: number, prefer: number | null, reach = 30): number {
  let best = prefer ?? 0;
  let top = -Infinity;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const hit = cast(w, x, y, z, -Math.sin(a), 0, -Math.cos(a), reach);
    const far = hit ? hit.dist : reach;
    const s = far + (prefer === null ? 0 : reach * 0.6 * Math.cos(a - prefer));
    if (s > top) {
      top = s;
      best = a;
    }
  }
  return best;
}

/** Grenades leave the hand a little above where one looks. */
const RAISE = 0.15;
/** Where to look to lob a grenade `d` metres off and `dy` up, low or high, or null if it won't reach. */
export function lob(d: number, dy: number, high = false): number | null {
  const v = G.TOSS;
  const a = (G.NADE_GRAVITY * d * d) / (2 * v * v);
  const q = d * d - 4 * a * (a + dy);
  if (d < 0.5 || q < 0) return null;
  const up = Math.atan((d + (high ? 1 : -1) * Math.sqrt(q)) / (2 * a)) - RAISE;
  return up > 1.35 ? null : up;
}
/** Whether a lob that way clears everything until it comes down `d` metres off. */
export function clears(w: World, x: number, y: number, z: number, yaw: number, pitch: number, d: number): boolean {
  const th = pitch + RAISE;
  const h = Math.cos(th) * G.TOSS;
  const vy = Math.sin(th) * G.TOSS;
  const sx = -Math.sin(yaw);
  const sz = -Math.cos(yaw);
  const end = d / h;
  let px = x;
  let py = y;
  let pz = z;
  for (let i = 1; i <= 5; i++) {
    const t = (end * 0.92 * i) / 5;
    const nx = x + sx * h * t;
    const ny = y + vy * t - (G.NADE_GRAVITY * t * t) / 2;
    const nz = z + sz * h * t;
    if (segment(w, px, py, pz, nx, ny, nz)) return false;
    px = nx;
    py = ny;
    pz = nz;
  }
  return true;
}

/** How much of a map is high ground, which suits the Sniper, from 0.3 to 1. */
export const open = (g: Guide) => clamp((3 * g.up.length) / Math.max(1, g.ground.length), 0.3, 1);
/** Roughly where a side comes in. */
export function camp(w: World, side: number): Spot {
  const l = w.spawns.filter(s => s.side === side);
  return l.length
    ? { x: l.reduce((a, s) => a + s.x, 0) / l.length, y: 0, z: l.reduce((a, s) => a + s.z, 0) / l.length }
    : { x: 0, y: 0, z: 0 };
}
/**
 * A spot to hold of the kind they like, up high or down below or on the ground, a fair way off (with the Sniper, the
 * nearest good one, as the walk there is no place for it) and facing where the other side should be, and not near any
 * of `avoid`.
 * Given where each side comes in, on their own side of the middle or not far past it, and nowhere near the other
 * side's. A handful of tries, so no looking.
 */
export function perch(
  g: Guide,
  b: Body,
  front: Spot,
  t: Temper,
  sniper: boolean,
  avoid: Spot[],
  rnd: () => number,
  sides?: { home: Spot; away: Spot },
): number {
  const n = g.nav;
  const lists = [g.up, g.under, g.ground];
  const like = [0.15 + 1.5 * t.high + (sniper ? 2 : 0), sniper ? 0 : 0.1 + 1.5 * t.under, 0.5].map((v, i) =>
    lists[i].length ? v : 0,
  );
  let u = rnd() * like.reduce((a, v) => a + v, 0);
  let k = 2;
  for (let i = 0; i < 3; i++) {
    if ((u -= like[i]) < 0) {
      k = i;
      break;
    }
  }
  const l = lists[k];
  let best = l[0];
  let top = -Infinity;
  for (let i = 0; i < 6; i++) {
    const j = l[Math.floor(rnd() * l.length)];
    const x = n.x[j];
    const z = n.z[j];
    let s =
      -0.3 * Math.abs(Math.hypot(x - b.x, z - b.z) - (sniper ? 8 : 18)) -
      0.5 * Math.abs(Math.hypot(x - front.x, z - front.z) - (sniper ? 28 : 16));
    for (const a of avoid) {
      if (Math.hypot(x - a.x, z - a.z) < 7) s -= 10;
    }
    if (sides) s -= past(sides, x, z) + (Math.hypot(x - sides.away.x, z - sides.away.z) < 30 ? 20 : 0);
    if (s > top) {
      top = s;
      best = j;
    }
  }
  return best;
}
/** How far a place is past a little beyond the middle, towards the other side's way in, tripled. */
export function past({ home, away }: { home: Spot; away: Spot }, x: number, z: number): number {
  const ax = away.x - home.x;
  const az = away.z - home.z;
  const l = Math.hypot(ax, az);
  return l < 1 ? 0 : 3 * Math.max(0, ((x - home.x) * ax + (z - home.z) * az) / l - 0.65 * l);
}
/**
 * Places to stand round the hill, and those of them a sentry could be put down at facing it, worked out the first time
 * they are wanted.
 */
const rings = new WeakMap<Guide, { all: number[]; sentry: { i: number; x: number; z: number }[] | null }>();
/**
 * Somewhere off the hill that looks onto it. With a sentry to put down, where `may` allows one, nearer, maybe at its
 * very edge, and not so far below that it can't tilt up to it. -1 if none turns up.
 */
export function overlook(g: Guide, may: ((x: number, z: number) => boolean) | null, rnd: () => number): number {
  const n = g.nav;
  const w = n.world;
  const z = w.zone;
  const far = (i: number) => Math.hypot(n.x[i] - z.x, n.z[i] - z.z);
  const into = (i: number) => Math.atan2(n.x[i] - z.x, n.z[i] - z.z);
  const looks = (i: number) => sees(w, n.x[i], n.y[i] + 1.5, n.z[i], z.x, z.y + 1, z.z);
  const stand = (i: number) => placeFor(w, { ...newBody(n.x[i], n.y[i], n.z[i]), ground: true }, into(i));
  let r = rings.get(g);
  if (!r)
    rings.set(
      g,
      (r = {
        all: [...g.ground, ...g.up].filter(i => far(i) > 3 && far(i) < 20 && !inZone(z, n.x[i], n.y[i], n.z[i])),
        sentry: null,
      }),
    );
  if (!may) {
    const l = r.all.filter(i => far(i) > 6);
    for (let i = 0; i < 12 && l.length; i++) {
      const k = l[Math.floor(rnd() * l.length)];
      if (looks(k)) return k;
    }
    return -1;
  }
  // Few places on some maps will do for a sentry, so they are all found once.
  r.sentry ??= r.all
    .filter(i => far(i) > 4.5 && far(i) < 13 && Math.abs(n.y[i] - z.y) < 0.5 * far(i) && looks(i))
    .flatMap(i => {
      const at = stand(i);
      return at ? [{ i, x: at.x, z: at.z }] : [];
    });
  const l = r.sentry.filter(s => may(s.x, s.z));
  return l.length ? l[Math.floor(rnd() * l.length)].i : -1;
}
/**
 * A place off to one side of the way from here to there, to go round by. -1 if it's too near to bother or there is
 * nowhere.
 */
export function flank(g: Guide, b: Body, to: Spot, side: number, rnd: () => number): number {
  const dx = to.x - b.x;
  const dz = to.z - b.z;
  const d = Math.hypot(dx, dz);
  const w = g.nav.world;
  if (d < 12) return -1;
  // As wide as chance has it, or if there is nowhere to go there (a lake, a hillside), less wide, or wider.
  for (const s of [side, -side]) {
    for (const f of [1, 0.7, 0.5, 1.3]) {
      const k = (0.35 + rnd() * 0.25) * f * s;
      const x = clamp(b.x + dx / 2 - dz * k, -w.w / 2 + 2, w.w / 2 - 2);
      const z = clamp(b.z + dz / 2 + dx * k, -w.d / 2 + 2, w.d / 2 - 2);
      const i = nodeAt(g.nav, x, b.y - lieAt(w, b.x, b.z) + lieAt(w, x, z), z, 3);
      if (i >= 0 && g.good[i]) return i;
    }
  }
  return -1;
}

/** Where a sentry watches: ahead along the middle of its arc and a little either side, near and far. */
const LOOKS = [5, 9, 13, 17].flatMap(d => [-0.25, 0, 0.25].map(a => ({ d, a })));
/**
 * Where to put a sentry down and which way to face it: somewhere near enough to walk to soon that looks onto where the
 * other side has lately been seen most,
 * or onto `must` (their own flag, say) that the other side has to come to. Only where `may` allows one, and where there
 * is room and floor for it.
 * Each place is weighed by what its arc sees of `busy`, the most likely few ways first, so only a few looks each. Null
 * if nowhere does better than `least`.
 */
export function post(
  g: Guide,
  b: Body,
  busy: (x: number, z: number) => number,
  must: Spot[],
  may: (x: number, z: number) => boolean,
  rnd: () => number,
  least = 1,
): { node: number; yaw: number } | null {
  const n = g.nav;
  const w = n.world;
  const l = [...g.ground, ...g.up];
  const tries: number[] = [];
  // Within a walk of where they are, and about anywhere that has to be watched.
  for (let i = 0; i < 300 && tries.length < 28; i++) {
    const j = l[Math.floor(rnd() * l.length)];
    if (Math.hypot(n.x[j] - b.x, n.z[j] - b.z) < 45) tries.push(j);
  }
  for (const s of must) {
    for (let i = 0; i < 12; i++) {
      const a = rnd() * 6.283;
      const d = 6 + rnd() * 9;
      const j = nodeAt(n, s.x + Math.cos(a) * d, s.y, s.z + Math.sin(a) * d, 2);
      if (j >= 0 && g.good[j]) tries.push(j);
    }
  }
  let best: { node: number; yaw: number } | null = null;
  let top = least;
  for (const j of tries) {
    const x = n.x[j];
    const y = n.y[j];
    const z = n.z[j];
    const eye = y + 0.85;
    // Rough first, by how much has been seen about each way, then only the likeliest looked along.
    const ways = Array.from({ length: 12 }, (_, k) => {
      const yaw = (k * Math.PI) / 6;
      let s = 0;
      for (const o of LOOKS) s += busy(x - Math.sin(yaw + o.a) * o.d, z - Math.cos(yaw + o.a) * o.d);
      for (const m of must) {
        const d = Math.hypot(m.x - x, m.z - z);
        if (d < G.SENTRY_RANGE && Math.abs(spin(Math.atan2(x - m.x, z - m.z) - yaw)) < G.SENTRY_ARC) s += 6;
      }
      return { yaw, s };
    })
      .sort((p, q) => q.s - p.s)
      .slice(0, 3);
    for (const { yaw } of ways) {
      let s = 0;
      for (const o of LOOKS) {
        const px = x - Math.sin(yaw + o.a) * o.d;
        const pz = z - Math.cos(yaw + o.a) * o.d;
        const v = busy(px, pz);
        if (v > 0.05 && sees(w, x, eye, z, px, lieAt(w, px, pz) + 1, pz)) s += v;
      }
      for (const m of must) {
        const d = Math.hypot(m.x - x, m.z - z);
        if (
          d < G.SENTRY_RANGE &&
          Math.abs(spin(Math.atan2(x - m.x, z - m.z) - yaw)) < G.SENTRY_ARC &&
          sees(w, x, eye, z, m.x, m.y + 1, m.z)
        )
          s += 6;
      }
      // A long walk there is time the sentry isn't watching.
      s -= 0.03 * Math.hypot(x - b.x, z - b.z);
      if (s <= top) continue;
      const at = placeFor(w, { ...newBody(x, y, z), ground: true }, yaw);
      if (!at || !may(at.x, at.z)) continue;
      top = s;
      best = { node: j, yaw };
    }
  }
  return best;
}
