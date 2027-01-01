// What the island's people would like done just now, and where that is to be done.
import { shuffle } from '../../../kit/math.ts';
import type { Spot } from '../parts.ts';
import { chartOf } from '../chart.ts';
import { fieldOf } from '../toys/toy.ts';
import { CARRY, FAVOURS, FETCH, POINT, POSE, SPLAT, type Favour } from './favours.ts';
import { open, stand, taken } from './ground.ts';
import { ASK, CHAT, RAIN, SNOW, SWAP } from './lines.ts';
import { SWAPS } from './told.ts';
import { apart, type Folk, type Village } from './village.ts';

type Aim = { at: Spot; on: number } | null;

/** Something new, for whoever comes by: a favour if there is one to be done from here, or else a swap. */
export function offers(village: Village, f: Folk, likely = 0.62) {
  const { rnd } = village;
  const kind = village.some(f.person.gives);
  f.offer = null;
  if (rnd() < likely) {
    const theirs = FAVOURS.flatMap((v, i) => (v.who === f.who ? [i] : []));
    for (const favour of shuffle(theirs, rnd)) {
      const aim = AIMS[FAVOURS[favour].sort](village, f, FAVOURS[favour]);
      if (aim) {
        f.offer = { favour, kind, has: 0, ...aim };
        return;
      }
    }
  }
  f.offer = { favour: SWAPS, kind, at: f.home.work, on: -1, has: 0 };
}
/** Something for each of them to begin with, a step for each. Somebody always has something they would like done. */
export function* firstOffers(village: Village): Generator<void> {
  const { all } = village;
  for (const f of all) {
    offers(village, f);
    yield;
  }
  for (const f of all) {
    if (!all.some(o => o.offer && o.offer.favour !== SWAPS)) offers(village, f, 1);
  }
}

/**
 * Whether the ring leaves it alone for long enough. Before play begins the ring has yet to be anywhere, and what time
 * is left is only the countdown's.
 */
const isDry = ({ host }: Village, p: { x: number; z: number }) => !host.played || host.inside(p.x, p.z, 90);

/** What each sort of favour would be about just now, and where that is, or null if there is no doing it. */
const AIMS: Record<Favour['sort'], (village: Village, f: Folk, favour: Favour) => Aim> = {
  [POSE]: (_, f) => ({ at: f.home.work, on: -1 }),
  [FETCH](village, f) {
    const { work } = f.home;
    const { world } = village;
    const isNear = (p: Spot) => {
      const d = apart(p, work);
      return d > 20 && d < 58 && Math.abs(p.y - work.y) < 12;
    };
    const near = chartOf(world)
      .havens.map(([x, y, z]) => ({ x, y, z }))
      .filter(
        p =>
          isNear(p) &&
          isDry(village, p) &&
          !taken(world, p.x, p.y, p.z) &&
          stand(world, p.x, p.z, p.y) !== null &&
          open(world, p, 5, 0.4),
      );
    return near.length ? { at: village.some(near), on: -1 } : null;
  },
  [SPLAT](village, f, { toys }) {
    const { work } = f.home;
    const near = (fieldOf(village.world)?.toys ?? []).filter(
      t => toys!.includes(t.k.name) && apart(t, work) < 75 && Math.abs(t.y - work.y) < 22 && isDry(village, t),
    );
    if (!near.length) return null;
    const toy = village.some(near);
    return { at: { x: toy.x, y: toy.y, z: toy.z }, on: toy.i };
  },
  [CARRY](village, f, { to }) {
    const { work } = f.home;
    const near = village.all.filter(
      o => o !== f && to!.includes(o.who) && !o.going && apart(o.home.work, work) < 190 && isDry(village, o.home.work),
    );
    if (!near.length) return null;
    const friend = village.some(near);
    return { at: friend.home.work, on: friend.i };
  },
  [POINT](village, f) {
    const { work } = f.home;
    const { places } = chartOf(village.world);
    const far = places.flatMap((p, i) => {
      const d = apart(p, work);
      return !p.sea && d > 60 && d < 330 ? [i] : [];
    });
    if (!far.length) return null;
    const on = village.some(far);
    return { at: { x: places[on].x, y: work.y, z: places[on].z }, on };
  },
};

/** Something to pass the time, or about the weather. */
export function chats(village: Village, f: Folk) {
  const { rain, snow } = village.day();
  let cue = CHAT;
  if (village.rnd() < 0.4 && rain > 0.3) cue = RAIN;
  else if (village.rnd() < 0.4 && snow > 0.3) cue = SNOW;
  village.say(f, cue);
}
/** Their offer, in their words. */
export function pitches(village: Village, f: Folk) {
  const { offer } = f;
  if (!offer) chats(village, f);
  else if (offer.favour === SWAPS) village.say(f, SWAP);
  else village.say(f, ASK, offer.favour);
}
