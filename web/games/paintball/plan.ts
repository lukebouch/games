// What a robot is about between fights in each kind of match, how much it likes that, and the places that go with it.
// The ways of playing that suit any match are the engine's (engine/robots/plans.ts).
import { clamp } from '../../kit/math.ts';
import { newBody } from '../../engine/body.ts';
import type { Guide } from '../../engine/nav.ts';
import { crowding, isBold, likes, sway, type Moment, type Way } from '../../engine/robots/plans.ts';
import type { Mood, Temper } from '../../engine/robots/temper.ts';
import { placeFor } from '../../engine/thrown.ts';
import { inZone, sees, type World } from '../../engine/world.ts';

type Spot = { x: number; y: number; z: number };

/**
 * hill: on it. watch: somewhere that looks onto it. raid: after the other side's flag. guard: near their own. For the
 * rest see the engine's.
 */
export type Kind = Way | 'hill' | 'watch' | 'raid' | 'guard';
export const KINDS: readonly Kind[] = ['push', 'flank', 'hold', 'mate', 'roam', 'hill', 'watch', 'raid', 'guard'];

/** Whether there is a hill to hold, and flags to fetch. */
type Goals = { hill: boolean; flags: boolean };
/** How much they would like each way of playing just now. */
export function weigh(t: Temper, mood: Mood, now: Moment<Kind> & Goals): Record<Kind, number> {
  const { scoped, sentry } = now;
  const w: Record<Kind, number> = {
    ...likes(t, now),
    hill: now.hill ? 1.6 + t.bold : 0,
    watch: now.hill ? 0.1 + (1.8 * t.patient * (t.range + t.high)) / 2 + (scoped ? 0.8 : 0) : 0,
    raid: now.flags ? 1.8 + 1.4 * t.bold : 0,
    guard: now.flags ? 0.15 + 0.6 * t.patient + (scoped ? 0.4 : 0) + (sentry ? 1 : 0) : 0,
  };
  if (now.hill) {
    w.push *= 0.4;
    w.flank *= 0.4;
    w.mate *= 0.5;
    w.hold = w.roam = 0;
  }
  if (now.flags) {
    w.push *= 0.3;
    w.flank *= 0.5;
    w.hold *= 0.2;
    w.mate *= 0.8;
    w.roam = 0;
  }
  if (!isBold(t)) w.watch *= 1 + mood.hot;
  sway(w, t, mood, now);
  // One or two guarding the flag is plenty.
  for (const kind of KINDS) w[kind] /= 1 + (kind === 'guard' ? 1.5 : crowding(kind, now)) * (now.taken[kind] ?? 0);
  return w;
}

/** How much of a map is high ground, which suits the Sniper, from 0.3 to 1. */
export const open = (g: Guide) => clamp((3 * g.up.length) / Math.max(1, g.ground.length), 0.3, 1);
/** Roughly where a side comes in. */
export function camp(w: World, side: number): Spot {
  const ins = w.spawns.filter(s => s.side === side);
  if (!ins.length) return { x: 0, y: 0, z: 0 };
  return {
    x: ins.reduce((sum, s) => sum + s.x, 0) / ins.length,
    y: 0,
    z: ins.reduce((sum, s) => sum + s.z, 0) / ins.length,
  };
}
/** Where each side comes in. */
export type Sides = { home: Spot; away: Spot };
/** How far a place is past a little beyond the middle, towards the other side's way in, tripled. */
export function past({ home, away }: Sides, x: number, z: number): number {
  const ax = away.x - home.x;
  const az = away.z - home.z;
  const l = Math.hypot(ax, az);
  return l < 1 ? 0 : 3 * Math.max(0, ((x - home.x) * ax + (z - home.z) * az) / l - 0.65 * l);
}
/**
 * How much worse a place is to hold for whose it is: best on their own side of the middle or not far past it, and
 * nowhere near where the other side comes in.
 */
export const trespass = (sides: Sides) => (x: number, z: number) =>
  past(sides, x, z) + (Math.hypot(x - sides.away.x, z - sides.away.z) < 30 ? 20 : 0);

/** Places to stand round the hill, and those of them a sentry could be put down at facing it, and where it would be. */
type Round = { all: number[]; sentry: { node: number; x: number; z: number }[] | null };
/** Worked out the first time they are wanted. */
const rounds = new WeakMap<Guide, Round>();
/**
 * Somewhere off the hill that looks onto it. With a sentry to put down, where `may` allows one, nearer, maybe at its
 * very edge, and not so far below that it can't tilt up to it. -1 if none turns up.
 */
export function overlook(g: Guide, may: ((x: number, z: number) => boolean) | null, rnd: () => number): number {
  const { nav } = g;
  const w = nav.world;
  const { zone } = w;
  const far = (node: number) => Math.hypot(nav.x[node] - zone.x, nav.z[node] - zone.z);
  const looks = (node: number) => sees(w, nav.x[node], nav.y[node] + 1.5, nav.z[node], zone.x, zone.y + 1, zone.z);
  let round = rounds.get(g);
  if (!round) {
    const isRound = (node: number) =>
      far(node) > 3 && far(node) < 20 && !inZone(zone, nav.x[node], nav.y[node], nav.z[node]);
    round = { all: [...g.ground, ...g.up].filter(isRound), sentry: null };
    rounds.set(g, round);
  }
  if (!may) {
    const list = round.all.filter(node => far(node) > 6);
    for (let i = 0; i < 12 && list.length; i++) {
      const node = list[Math.floor(rnd() * list.length)];
      if (looks(node)) return node;
    }
    return -1;
  }
  // Few places on some maps will do for a sentry, so they are all found once.
  round.sentry ??= round.all.flatMap(node => {
    const isNear = far(node) > 4.5 && far(node) < 13 && Math.abs(nav.y[node] - zone.y) < 0.5 * far(node);
    if (!isNear || !looks(node)) return [];
    const b = { ...newBody(nav.x[node], nav.y[node], nav.z[node]), ground: true };
    const at = placeFor(w, b, Math.atan2(b.x - zone.x, b.z - zone.z));
    return at ? [{ node, x: at.x, z: at.z }] : [];
  });
  const list = round.sentry.filter(s => may(s.x, s.z));
  return list.length ? list[Math.floor(rnd() * list.length)].node : -1;
}
