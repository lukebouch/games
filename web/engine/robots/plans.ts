// What a robot is about between fights. Who a robot is decides what it likes doing; the moment decides what it does now,
// so one keeps rushing and another keeps to the roofs, but not always.
import { isRobot } from '../../kit/robots.ts';
import type { Someone } from './someone.ts';
import type { Spot } from './spots.ts';
import type { Mood, Temper } from './temper.ts';

/**
 * Ways of playing that suit any match. push: straight at where the other side should be. flank: there, the long way
 * round. hold: a liked spot, watching. mate: with a teammate. roam: wherever.
 */
export type Way = 'push' | 'flank' | 'hold' | 'mate' | 'roam';
export const WAYS: readonly Way[] = ['push', 'flank', 'hold', 'mate', 'roam'];

/** Places to go in turn, then a spot to hold for `stay` ticks looking `face`, or until `end` for the open-ended ones. */
export type Plan<Kind extends string = string> = {
  kind: Kind;
  legs: number[];
  /** The place to hold, or -1. */
  spot: number;
  stay: number;
  face: number | null;
  end: number;
  /** Who to go with, or 0. */
  mate: number;
  /** Where the other side should be, or whatever else it is all about. */
  to: Spot;
  /** Whether they have thought about putting a sentry down there, and whether they went there to. */
  placed: boolean;
  post?: boolean;
  /** The way round to go by, until they get near it. */
  via?: Spot;
};
export const planOf = <Kind extends string>(kind: Kind, to: Spot, stay: number): Plan<Kind> => ({
  kind,
  legs: [],
  spot: -1,
  stay,
  face: null,
  end: 0,
  mate: 0,
  to,
  placed: false,
});

/** How things are when a plan is made. */
export type Moment<Kind extends string> = {
  teams: boolean;
  scoped: boolean;
  sentry: boolean;
  /** How ready they are to push, from daring(). */
  dare: number;
  /** A teammate is alive to go with, and one of them is a person, whom robots rather keep with. */
  mate: boolean;
  person?: boolean;
  /** What they were about when put out twice in one place lately. */
  burnt: Kind | null;
  /** How many teammates are about each already. */
  taken: Partial<Record<Kind, number>>;
};
/** How much someone like that likes each way of playing. */
export const likes = (t: Temper, now: Moment<string>): Record<Way, number> => ({
  push: (0.15 + 1.8 * t.bold * (1.2 - t.patient)) * (0.5 + now.dare),
  flank: 0.08 + 1.5 * t.sly * t.sly,
  hold: 0.05 + 0.7 * t.patient * (0.2 + Math.max(t.high, t.under)) + (now.scoped ? 1.2 : 0) + (now.sentry ? 1 : 0),
  mate: now.teams && now.mate ? 1.0 * t.company * t.company + (now.person ? 1.2 : 0) : 0,
  roam: 0.25,
});
/** Whether they rather push than sit tight. */
export const isBold = (t: Temper) => t.bold > t.patient;
/** What the gun in hand, how they feel and what just got them put out do to that. */
export function sway<Kind extends string>(w: Record<Way | Kind, number>, t: Temper, mood: Mood, now: Moment<Kind>) {
  if (now.scoped) {
    w.push *= 0.3;
    w.flank *= 0.5;
    w.mate *= 0.5;
  }
  // On a streak the bold push harder and the careful sit tighter. Just put out, the bold go back for more and the rest
  // keep their heads down.
  if (isBold(t)) {
    w.push *= 1 + mood.hot + mood.sore;
    w.flank *= 1 + 0.5 * mood.sore;
  } else {
    w.hold *= 1 + mood.hot + mood.sore;
    w.mate *= 1 + mood.sore;
  }
  // Twice put out doing the same thing in the same place: something else, and if anything the long way round.
  if (now.burnt) {
    w[now.burnt] *= 0.2;
    w.flank *= 1.5;
  }
}
/**
 * How much less they like something for each teammate already about it, as they don't all do one thing. Keeping with a
 * person is the exception: several may, as a person is who the game is for.
 */
export const crowding = (kind: string, { person }: Moment<string>) => (kind === 'mate' && person ? 0.3 : 0.8);
/** One of them, the liked ones much more often, so a robot has a way of playing that shows. */
export function choose<Kind extends string>(kinds: readonly Kind[], w: Record<Kind, number>, rnd: () => number) {
  let sum = 0;
  for (const kind of kinds) sum += w[kind] ** 1.5;
  let u = rnd() * sum;
  for (const kind of kinds) if ((u -= w[kind] ** 1.5) < 0) return kind;
  return 'roam';
}

/** The nearest teammate, and a person well before a robot, or 0. */
export function nearestMate(b: Spot, mates: readonly Someone[]) {
  let best = 0;
  let near = Infinity;
  for (const o of mates) {
    const d = Math.hypot(o.body.x - b.x, o.body.z - b.z) * (isRobot(o.id) ? 1 : 0.2);
    if (d < near) {
      near = d;
      best = o.id;
    }
  }
  return best;
}
