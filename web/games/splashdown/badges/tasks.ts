// Ranger badges: three small things for each person to do about the island in a match, none of which is splatting your way to the end. What each is, how far they have got with it, and what they are given for it.
import { pick, shuffle } from '../../../kit/math.ts';
import { bagOf } from '../../paintball/physics.ts';
import type { Player } from '../../paintball/match.ts';
import type { World } from '../../paintball/world.ts';
import type { Jumper } from '../jumper.ts';
import type { Deed } from '../parts.ts';
import type { Kind } from '../gear.ts';
import { standsOf } from '../parklife/stand.ts';
import { PLACES } from '../places.ts';

/** One as dealt: which of TASKS it is, up to two of PLACES it is about, and how far they have got. It goes to the browser as it is. */
export type Task = [task: number, a: number, b: number, n: number];
type Sort = {
  /** Drawn on its patch (patches.ts). */ patch: string;
  /** How much of it there is to do, and what is counted, if it's worth saying: `''` is just a number. */ need: number; unit?: string;
  /** How many of PLACES it needs. */ places?: 1 | 2;
  say(a: string, b: string): string;
  /** How far they have got, asked ten times a second while they are down. `n` is how far they had. */
  now?(n: number, b: Jumper, p: Player, at: (place: number) => boolean, t: Task): number;
  /** Splatting someone, `far` metres off. */
  splat?(n: number, far: number, b: Jumper): number;
  /** Each different thing of this sort that they did (parts.ts Deed) is one more. */ deed?: Deed;
  /** Whether the island has what it takes, where it might not. */ can?(w: World): boolean;
};
const has = (kind: string, is?: string) => (w: World) => !!w.marks?.some(m => m.kind === kind && (!is || m.is === is));
const EVERY = 0.1, name = (n: number) => PLACES[n]?.name.replace(/^The /, 'the ') ?? '';
/** In the order that numbers in Task go by, so add to the end. */
export const TASKS: readonly Sort[] = [
  // Two places, whichever comes first: 1 for the one, 2 for the other, and both is 3.
  { patch: 'boot', need: 3, places: 2, say: (a, b) => `See ${a} and ${b}`, now: (n, _b, _p, at, t) => n | (at(t[1]) ? 1 : 0) | (at(t[2]) ? 2 : 0) },
  { patch: 'boot', need: 700, unit: 'm', say: () => 'Go for a long walk' },
  { patch: 'comet', need: 1, say: () => 'Ride the Comet at Boardwalk Park', now: (n, b) => (b.ride ? 1 : n) },
  { patch: 'peak', need: 1, say: () => 'Get up to 40 m, feet on the ground', now: (n, b) => (b.ground && b.y > 40 ? 1 : n) },
  { patch: 'fish', need: 6, unit: 's', say: () => 'Go for a paddle', now: (n, b) => (b.wade || b.swim ? n + EVERY : n) },
  { patch: 'leaf', need: 15, unit: 's', places: 1, say: a => `Lie low at ${a}`, now: (n, b, _p, at, t) => (b.crouch && at(t[1]) ? n + EVERY : n) },
  { patch: 'pack', need: 1, say: () => 'Carry three guns at once', now: (n, _b, p) => (bagOf(p.weapon).length >= 3 ? 1 : n) },
  { patch: 'star', need: 1, say: () => 'Find a golden gun', now: (n, _b, p) => (bagOf(p.weapon).some(h => h.gold) ? 1 : n) },
  { patch: 'eye', need: 1, say: () => 'Soak someone through from 35 m off', splat: (n, far) => (far >= 35 ? 1 : n) },
  { patch: 'leaf', need: 1, say: () => 'Soak someone through while you crouch', splat: (n, _far, b) => (b.crouch ? 1 : n) },
  { patch: 'wing', need: 1, places: 1, say: a => `Land your parachute at ${a}` },
  { patch: 'wheel', need: 20, unit: 's', say: () => 'Go for a drive, on land or water', now: (n, b) => (b.drive ? n + EVERY : n), can: has('craft') },
  { patch: 'line', need: 1, say: () => 'Ride a zip line', now: (n, b) => (b.rail?.on === 'zip' ? 1 : n), can: has('zip') },
  { patch: 'cannon', need: 1, say: () => 'Be fired out of a cannon', now: (n, b) => (b.rail?.on === 'shot' ? 1 : n), can: has('cannon') },
  { patch: 'car', need: 1, say: () => 'Take a cable car', now: (n, b) => (b.rail?.on === 'car' ? 1 : n), can: has('cable') },
  { patch: 'mask', need: 15, unit: 's', say: () => 'Have a look under the sea', now: (n, b) => (b.swim?.under ? n + EVERY : n) },
  { patch: 'chest', need: 1, say: () => 'Open a treasure chest', deed: 'chest', can: has('chest') },
  { patch: 'duck', need: 4, unit: '', say: () => 'Soak four odd things, to see what they do', deed: 'toy' },
  { patch: 'hook', need: 1, say: () => 'Catch a fish', deed: 'fish', can: w => standsOf(w).some(s => s?.kind === 'rod') },
  { patch: 'paw', need: 3, unit: '', say: () => 'Soak three wild animals', deed: 'animal' },
  { patch: 'heart', need: 1, say: () => 'Do somebody who lives here a favour', deed: 'favour' },
  { patch: 'berry', need: 2, unit: '', say: () => 'Eat two things that grow wild', deed: 'forage' },
  { patch: 'shoe', need: 2, unit: '', say: () => 'Ride two kinds of animal', deed: 'ride' },
  { patch: 'balloon', need: 1, say: () => 'Go 40 m up in a balloon', deed: 'balloon' },
  { patch: 'note', need: 2, unit: '', say: () => 'Play a tune on two instruments', deed: 'tune' },
  { patch: 'spade', need: 1, say: () => 'Find a sketch, and dig at its cross', deed: 'dig' },
  { patch: 'train', need: 30, unit: 's', say: () => 'Take the train', now: (n, b) => (b.train?.on ? n + EVERY : n) },
  { patch: 'bone', need: 1, say: () => 'Make friends with a stray animal', deed: 'pal' },
];
export const WALK = 1, LAND = 10;
/** The sorts a set is dealt from: one from each list, so that nobody has only splatting to do, or only walking. */
const SETS: readonly (readonly number[])[] = [[0, 0, 1, 5, 17, 19, 20, 21, 24, 27], [2, 3, 4, LAND, 11, 12, 13, 14, 15, 18, 22, 23, 25, 26], [6, 7, 8, 9, 16]];
/** How far apart two places to see are, at the most, in metres. */
const APART = 240;

export function dealTasks(w: World, rnd: () => number): Task[] {
  return SETS.map((l): Task => {
    const k = pick(l.filter(n => TASKS[n].can?.(w) ?? true), rnd), { places } = TASKS[k], order = shuffle(PLACES.map((_, i) => i).filter(i => !PLACES[i].sea), rnd), a = order[0];
    const b = order.find(i => i !== a && Math.hypot(PLACES[i].x - PLACES[a].x, PLACES[i].z - PLACES[a].z) < APART) ?? order[1];
    return [k, places ? a : -1, places === 2 ? b : -1, 0];
  });
}
export const isDone = ([k, , , n]: Task) => n >= TASKS[k].need;
/** In words, for whoever has it. */
export const words = ([k, a, b]: Task) => TASKS[k].say(name(a), name(b));
/** How far along it is, for whoever has it, or null where it is only done or not. */
export function progress(t: Task): string | null {
  const { need, unit } = TASKS[t[0]];
  if (isDone(t)) return null;
  if (TASKS[t[0]].places === 2) return `${(t[3] & 1) + (t[3] >> 1 & 1)}/2`;
  return unit === undefined ? null : `${Math.floor(t[3])}/${need} ${unit}`.trim();
}
/** What they are given for the first, second and third they do. */
export const rewards = (nth: number, rnd: () => number): Kind[] => nth === 1 ? ['paint', 'smock'] : nth === 2 ? ['grenades', pick(['wings', 'boots', 'radar', 'hook', 'jets'], rnd)] : [pick(['goldRifle', 'goldSniper', 'goldMachine'], rnd), 'smock'];
