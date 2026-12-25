// Places that suit what a robot is about, and which way a spot looks out, judged as a person would by eye.
import { angle as spin, clamp } from '../../kit/math.ts';
import { newBody, type Body } from '../body.ts';
import { nodeAt, type Guide } from '../nav.ts';
import { placeFor, SENTRY_EYE, type SentrySpec } from '../thrown.ts';
import { cast, lieAt, sees, type World } from '../world.ts';
import type { Dice } from './dice.ts';
import { apart, type Spot } from './spots.ts';
import type { Temper } from './temper.ts';

/**
 * The way a spot looks out best, from an eye there: far open ground, and rather `prefer` that way. Takes a dozen looks,
 * so only on arriving.
 */
export function outlook(w: World, x: number, y: number, z: number, prefer: number, reach: number): number {
  let best = prefer;
  let top = -Infinity;
  for (let i = 0; i < 12; i++) {
    const yaw = (i * Math.PI) / 6;
    const hit = cast(w, x, y, z, -Math.sin(yaw), 0, -Math.cos(yaw), reach);
    const score = (hit ? hit.dist : reach) + reach * 0.6 * Math.cos(yaw - prefer);
    if (score > top) {
      top = score;
      best = yaw;
    }
  }
  return best;
}

/** What to go by in choosing a spot to hold. */
export type Perch = {
  /** Where the other side should be. */
  front: Spot;
  temper: Temper;
  /** With a gun for far off they like it higher, and take the nearest good one, as the walk there is no place for it. */
  scoped: boolean;
  avoid: readonly Spot[];
  /** How much worse a place is for where on the field it is. */
  worse?: (x: number, z: number) => number;
};
/**
 * A spot to hold of the kind they like, up high or down below or on the ground, a fair way off and facing where the
 * other side should be, and not near any of `avoid`. A handful of tries, so no looking.
 */
export function perch(g: Guide, b: Body, { front, temper: t, scoped, avoid, worse }: Perch, rnd: () => number) {
  const { nav } = g;
  const spots = perchList(g, t, scoped, rnd);
  let best = spots[0];
  let top = -Infinity;
  for (let i = 0; i < 6; i++) {
    const node = spots[Math.floor(rnd() * spots.length)];
    const x = nav.x[node];
    const z = nav.z[node];
    let score =
      -0.3 * Math.abs(Math.hypot(x - b.x, z - b.z) - (scoped ? 8 : 18)) -
      0.5 * Math.abs(Math.hypot(x - front.x, z - front.z) - (scoped ? 28 : 16));
    for (const s of avoid) if (Math.hypot(x - s.x, z - s.z) < 7) score -= 10;
    if (worse) score -= worse(x, z);
    if (score > top) {
      top = score;
      best = node;
    }
  }
  return best;
}
/** Places up high, down below, or on the ground, whichever they are drawn to this time. */
function perchList(g: Guide, t: Temper, scoped: boolean, rnd: () => number) {
  const lists = [g.up, g.under, g.ground];
  const drawn = [0.15 + 1.5 * t.high + (scoped ? 2 : 0), scoped ? 0 : 0.1 + 1.5 * t.under, 0.5];
  const like = drawn.map((v, i) => (lists[i].length ? v : 0));
  let u = rnd() * like.reduce((sum, v) => sum + v, 0);
  for (let i = 0; i < 3; i++) if ((u -= like[i]) < 0) return lists[i];
  return g.ground;
}

/** A place off to one side of the way from here to there, to go round by. -1 if it's too near to bother or there is nowhere. */
export function flank(g: Guide, b: Body, to: Spot, side: number, rnd: () => number): number {
  const dx = to.x - b.x;
  const dz = to.z - b.z;
  if (Math.hypot(dx, dz) < 12) return -1;
  const w = g.nav.world;
  // As wide as chance has it, or if there is nowhere to go there (a lake, a hillside), less wide, or wider.
  for (const s of [side, -side]) {
    for (const f of [1, 0.7, 0.5, 1.3]) {
      const k = (0.35 + rnd() * 0.25) * f * s;
      const x = clamp(b.x + dx / 2 - dz * k, -w.w / 2 + 2, w.w / 2 - 2);
      const z = clamp(b.z + dz / 2 + dx * k, -w.d / 2 + 2, w.d / 2 - 2);
      const node = nodeAt(g.nav, x, b.y - lieAt(w, b.x, b.z) + lieAt(w, x, z), z, 3);
      if (node >= 0 && g.good[node]) return node;
    }
  }
  return -1;
}

/** Where a sentry watches: ahead along the middle of its arc and a little either side, near and far. */
const LOOKS = [5, 9, 13, 17].flatMap(d => [-0.25, 0, 0.25].map(aside => ({ d, aside })));
/** What a sentry seeing something it has to watch is worth. */
const WATCHES = 6;
/** What to go by in choosing where a sentry goes. */
export type Post = {
  /** How much of the other side has lately been seen about there. */
  busy: (x: number, z: number) => number;
  /** Things the other side has to come to. */
  must: readonly Spot[];
  /** Whether one may be put down there. */
  may: (x: number, z: number) => boolean;
  sentry: SentrySpec;
};
/**
 * Where to put a sentry down and which way to face it: somewhere near enough to walk to soon that looks onto where the
 * other side has lately been seen most, or onto one of `must`, and where there is room and floor for it. Each place is
 * weighed by what its arc sees of `busy`, the most likely few ways first, so only a few looks each. Null if nowhere is
 * worth it.
 */
export function post(g: Guide, b: Body, want: Post, dice: Dice): { node: number; yaw: number } | null {
  const { nav } = g;
  let best: { node: number; yaw: number } | null = null;
  let top = 1;
  for (const node of postsToTry(g, b, want.must, dice)) {
    const at = { x: nav.x[node], y: nav.y[node], z: nav.z[node] };
    for (const yaw of likelyWays(at, want)) {
      // A long walk there is time the sentry isn't watching.
      const score = seenFrom(nav.world, at, yaw, want) - 0.03 * apart(at, b);
      if (score <= top) continue;
      const stands = placeFor(nav.world, { ...newBody(at.x, at.y, at.z), ground: true }, yaw);
      if (!stands || !want.may(stands.x, stands.z)) continue;
      top = score;
      best = { node, yaw };
    }
  }
  return best;
}
/** Places within a walk of where they are, and about anything that has to be watched. */
function postsToTry(g: Guide, b: Body, must: readonly Spot[], { rnd }: Dice) {
  const { nav } = g;
  const all = [...g.ground, ...g.up];
  const tries: number[] = [];
  for (let i = 0; i < 300 && tries.length < 28; i++) {
    const node = all[Math.floor(rnd() * all.length)];
    if (Math.hypot(nav.x[node] - b.x, nav.z[node] - b.z) < 45) tries.push(node);
  }
  for (const s of must) {
    for (let i = 0; i < 12; i++) {
      const a = rnd() * 6.283;
      const d = 6 + rnd() * 9;
      const node = nodeAt(nav, s.x + Math.cos(a) * d, s.y, s.z + Math.sin(a) * d, 2);
      if (node >= 0 && g.good[node]) tries.push(node);
    }
  }
  return tries;
}
const inReach = (at: Spot, yaw: number, s: Spot, { range, arc }: SentrySpec) =>
  Math.hypot(s.x - at.x, s.z - at.z) < range && Math.abs(spin(Math.atan2(at.x - s.x, at.z - s.z) - yaw)) < arc;
/** The three ways that most has been seen about, without looking along any. */
function likelyWays(at: Spot, { busy, must, sentry }: Post) {
  const ways = Array.from({ length: 12 }, (_, i) => {
    const yaw = (i * Math.PI) / 6;
    let score = 0;
    for (const { d, aside } of LOOKS) score += busy(at.x - Math.sin(yaw + aside) * d, at.z - Math.cos(yaw + aside) * d);
    for (const s of must) if (inReach(at, yaw, s, sentry)) score += WATCHES;
    return { yaw, score };
  });
  ways.sort((a, b) => b.score - a.score);
  return ways.slice(0, 3).map(way => way.yaw);
}
/** What a sentry there would see of it all. */
function seenFrom(w: World, at: Spot, yaw: number, { busy, must, sentry }: Post) {
  const eye = at.y + SENTRY_EYE;
  let score = 0;
  for (const { d, aside } of LOOKS) {
    const x = at.x - Math.sin(yaw + aside) * d;
    const z = at.z - Math.cos(yaw + aside) * d;
    const much = busy(x, z);
    if (much > 0.05 && sees(w, at.x, eye, at.z, x, lieAt(w, x, z) + 1, z)) score += much;
  }
  for (const s of must)
    if (inReach(at, yaw, s, sentry) && sees(w, at.x, eye, at.z, s.x, s.y + 1, s.z)) score += WATCHES;
  return score;
}
