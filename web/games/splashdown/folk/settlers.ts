// Who lives on the island this match, and where each of them has settled.
import { shuffle } from '../../../kit/math.ts';
import { ROOM, standsInSteps } from '../parklife/stand.ts';
import type { Spot } from '../parts.ts';
import { dm } from './act.ts';
import { taken } from './ground.ts';
import { settle, type Busy, type Site } from './homes.ts';
import { chartOf, original, type Place } from '../chart.ts';
import { APART, FOLK, MANY, type Home } from './people.ts';
import { EXITS } from './told.ts';
import type { Village } from './village.ts';

/** `only` is whoever is to be there, if that isn't up to chance. */
export function* settleIn(village: Village, room: readonly Busy[], only?: readonly number[]): Generator<void> {
  const { world, rnd, all } = village;
  const stands = (yield* standsInSteps(world)).flatMap(s => (s ? [{ x: s.x, z: s.z, r: ROOM[s.kind] }] : []));
  const busy: Busy[] = [...room, ...stands, ...(world.marks ?? []).map(m => ({ x: m.x, z: m.z, r: 3.4 }))];
  const many = only?.length ?? MANY[0] + Math.floor(rnd() * (MANY[1] - MANY[0] + 1));
  const anyone = () =>
    shuffle(
      FOLK.map((_, i) => i),
      rnd,
    );
  for (const who of only ?? anyone()) {
    if (all.length >= many) break;
    const home = yield* homeFor(village, who, busy);
    if (!home) continue;
    village.moveIn(who, home);
    busy.push({ x: home.work.x, z: home.work.z, r: 8 });
  }
  village.who = all.flatMap(f => [f.who, ...toldOf(f.home)]);
  yield;
  village.litter();
  yield;
  for (const { home } of all) home.yard = home.yard.filter(q => !taken(world, q.x, q.y, q.z));
}
/** The first of their homes, in no order, that is far enough from everybody else's and has room. */
function* homeFor({ world, rnd, all }: Village, who: number, busy: readonly Busy[]): Generator<void, Site | null> {
  const person = FOLK[who];
  const { ashore, home: here } = chartOf(world);
  // Elsewhere look for the same sort of neighbourhood first, then try another village with room.
  const likes = (p: Place) =>
    Number(
      original.places.some(
        q => q.name === p.like && person.homes.some(([x, z]) => Math.hypot(x - q.x, z - q.z) <= q.r),
      ),
    );
  const visiting = here
    ? shuffle([...person.homes], rnd)
    : shuffle([...ashore], rnd)
        .sort((a, b) => likes(b) - likes(a))
        .map((p): Home => [p.x, p.z, p.r]);
  for (const home of visiting) {
    const [x, z] = home;
    if (all.some(f => (f.home.work.x - x) ** 2 + (f.home.work.z - z) ** 2 < APART ** 2)) continue;
    const site = yield* settle(world, person, home, busy, rnd);
    if (site) return site;
  }
  return null;
}
/** What browsers are told of a home (told.ts). */
function toldOf({ work, crate, bed, how, out }: Site): number[] {
  const place = (p: Spot & { yaw: number }) => [dm(p.x), dm(p.y), dm(p.z), Math.round(p.yaw * 100)];
  return [...place(work), ...place(crate), ...place(bed), EXITS.indexOf(how), ...place(out)];
}
