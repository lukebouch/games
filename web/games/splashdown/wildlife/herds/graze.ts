// How a herd passes its days over a stretch of ground: grazing, wandering, looking up at whoever comes, and off when
// they come too near.
import { clamp } from '../../../../kit/math.ts';
import { beside, brink, gap, pasture, type Place } from '../haunts.ts';
import type { Kind } from '../kinds.ts';
import { route, walks } from '../land.ts';
import { BALL, BOLT, CALM, DRINK, GO, HIDE, LOOK, SLEEP, ticks } from '../way.ts';
import { burst } from './air.ts';
import { THINK, balled, bolting, busy, watches, type Animal, type Herd, type Wild } from './wild.ts';

/** Ticks a herd puts up with being watched before it goes somewhere else. */
const WATCHED = 420;

/** They stop and look at whoever it is, one after another, and after a while they would rather be somewhere else. */
export function stare(w: Wild, h: Herd, now: number, to: Place) {
  h.watched += THINK;
  if (h.watched > WATCHED && now >= h.calm && h.k.life !== 'perch') {
    h.watched = 0;
    scatter(w, h, to, GO, { far: 12 });
    return;
  }
  h.all.forEach((a, i) => {
    if (w.away(a) || busy(a) || a.act[0] === HIDE || (a.k.rolls && balled(a)) || bolting(a)) return;
    if (a.k.life === 'perch' || watches(a, to, 0.24)) a.until = Math.max(a.until, now + 90);
    else w.face(a, LOOK, to, w.span(2, 4), (i % 5) * 6 + w.rnd() * 8);
  });
}

/** Off, away from a place, together: `lead` is whichever of them is nearest to it, and `far` how far, if it matters. */
export function scatter(
  w: Wild,
  h: Herd,
  from: Place,
  act: number,
  { lead, far }: { lead?: Animal; far?: number } = {},
) {
  const { k } = h;
  h.calm = w.host.ticks + 80;
  h.watched = 0;
  if (k.life === 'flock' || k.life === 'perch') return burst(w, h, from);
  if (k.rolls) {
    for (const a of h.all) {
      if (!balled(a) && !bolting(a)) w.face(a, BALL, from, w.span(4, 7), w.rnd() * 12);
    }
    return;
  }
  const going = h.all.filter(a => !w.away(a) && !a.mad && !bolting(a, 0.8));
  if (!going.length) return;
  const middle = middleOf(going);
  const by = wayOut(w, h, {
    middle,
    lead: (lead ?? going[0]).at,
    away: Math.atan2(middle.x - from.x, middle.z - from.z),
    want: far ?? clamp((act === BOLT ? k.pace.run : k.pace.trot) * 3, 9, 34),
  });
  h.x = middle.x + by.x;
  h.z = middle.z + by.z;
  h.move = w.host.ticks + ticks(w.span(20, 45));
  going.sort((a, b) => gap(a.at, from) - gap(b.at, from));
  going.forEach((a, i) => run(w, a, act, by, i));
}
function middleOf(all: readonly Animal[]): Place {
  let x = 0;
  let z = 0;
  for (const { at } of all) {
    x += at.x / all.length;
    z += at.z / all.length;
  }
  return { x, z };
}
/** Which way and how far they go: whichever is most open of those that lead away, or toward home if that is far off. */
function wayOut(
  w: Wild,
  { k, home }: Herd,
  { middle, lead, away, want }: { middle: Place; lead: Place; away: number; want: number },
): Place {
  const [hx, hz, wide] = home;
  let best = -Infinity;
  let by: Place = { x: 0, z: 0 };
  for (const turn of [0, 0.35, -0.35, 0.75, -0.75, 1.2, -1.2, 1.7, -1.7]) {
    const a = away + turn + (w.rnd() - 0.5) * 0.25;
    const x = Math.sin(a) * want;
    const z = Math.cos(a) * want;
    const open = walks(w.land, k.needs, lead.x, lead.z, lead.x + x, lead.z + z);
    const strayed = Math.max(0, Math.hypot(middle.x + x - hx, middle.z + z - hz) - wide * 1.6);
    const score = open * want - Math.abs(turn) * 4 - strayed * 0.5;
    if (score > best) {
      best = score;
      by = { x: x * open, z: z * open };
    }
  }
  return by;
}
/** One of them on its way, `nth` of the herd: each keeps its place in it, more or less. */
function run(w: Wild, a: Animal, act: number, by: Place, nth: number) {
  const { rnd } = w;
  const x = a.at.x + by.x + (rnd() - 0.5) * 3;
  const z = a.at.z + by.z + (rnd() - 0.5) * 3;
  const late = nth * (act === BOLT ? 3 : 14) + rnd() * 6;
  if (w.dash(a, act, { x, z }, { stays: w.span(2, 5), late })) return;
  const p = beside(w.land, a.k.needs, a.at, 8, rnd, 3);
  if (p) w.dash(a, act, p, { stays: w.span(1, 3), late });
}

/** Nobody is about: they graze, wander, drink, lie down, and after a while go on to other ground together. */
export function pass(w: Wild, h: Herd, now: number) {
  if (h.k.life === 'perch') return;
  if (now > h.move && moveOn(w, h, now)) return;
  for (const a of h.all) {
    if (now >= a.until && !w.away(a) && !a.mad) potter(w, a, now);
  }
}
/** Room for one of them near a place the rest are going to. */
const roomBy = (w: Wild, { k, all }: Herd, to: Place) =>
  beside(w.land, k.needs, to, 1.5 + Math.sqrt(all.length) * k.size[0], w.rnd, k.size[0] * 0.8);
/** Where one of them is to stand, the first of them getting the place itself. */
export const among = (w: Wild, h: Herd, to: Place, i: number): Place => (i ? (roomBy(w, h, to) ?? to) : to);
/** On to other ground, or to the water. False if there is nowhere to go. */
function moveOn(w: Wild, h: Herd, now: number): boolean {
  const { k } = h;
  const { land: l, rnd } = w;
  h.move = now + ticks(w.span(26, 60));
  const water = k.drinks && rnd() < 0.4 ? brink(l, k.needs, h, 26, rnd) : null;
  const to = water?.from ?? pasture(l, k, h.home, h.all.length, rnd, 8);
  if (!to || !route(l, k.needs, h.x, h.z, to.x, to.z)) return false;
  h.x = to.x;
  h.z = to.z;
  h.all.forEach((a, i) => {
    if (w.away(a) || a.mad || balled(a)) return;
    const p = among(w, h, to, i);
    const act = water ? DRINK : strolls(k, rnd) ? CALM : GO;
    // The one at the front first, and the rest falling in behind.
    w.send(a, act, p, water ? w.span(6, 14) : w.span(4, 12), i * 26 + rnd() * 20);
  });
  return true;
}
const strolls = (k: Kind, rnd: () => number) => k.pace.walk < 1 || rnd() < 0.8;
/** One of them that has had enough of what it was doing finds something else. */
function potter(w: Wild, a: Animal, now: number) {
  const { h, k } = a;
  const { land: l, rnd } = w;
  const u = rnd();
  const r = 1.5 + Math.sqrt(h.all.length) * k.size[0] * 1.2;
  if (gap(a.at, h) > r * 2) {
    const p = beside(l, k.needs, h, r, rnd);
    if (p && w.send(a, GO, p, w.span(3, 8))) return;
  }
  if (k.lies && u < 0.16 && a.act[0] !== SLEEP) {
    const p = beside(l, k.needs, a.at, 3, rnd, 1);
    if (p) w.dash(a, SLEEP, p, { stays: w.span(20, 50) });
  } else if (u < 0.72) graze(w, a, r);
  if (a.until <= now) a.until = now + ticks(w.span(3, 8));
}
/** A few steps on to fresh grass, within `r` of the middle of the herd. */
function graze(w: Wild, a: Animal, r: number) {
  const { h, k, at } = a;
  const p = beside(w.land, k.needs, { x: h.x, z: h.z }, r, w.rnd);
  if (!p || walks(w.land, k.needs, at.x, at.z, p.x, p.z) !== 1) return;
  const f = Math.min(1, (k.size[0] * 2.4) / gap(p, at));
  const act = k.pace.trot > 6 && w.rnd() < 0.5 ? GO : CALM;
  w.dash(a, act, { x: at.x + (p.x - at.x) * f, z: at.z + (p.z - at.z) * f }, { stays: w.span(4, 13) });
}

/** How far off they hear somebody playing, how near they come, and how near is as near as they need, in metres. */
const LISTEN = 60;
const EARSHOT = 9;
const THERE = 13;
const DEAF: readonly string[] = ['soar', 'cave', 'crag', 'shore', 'perch'];
/**
 * Somebody is playing (band/): those within earshot who have nothing to run from come and stand about to listen, not
 * too near. Nobody minds whoever plays.
 */
export function lure(w: Wild, h: Herd, at: Place, now: number) {
  const { k } = h;
  if (DEAF.includes(k.life) || k.needs.float !== undefined || h.heed || h.low) return;
  if (now < h.calm || gap(h, at) > LISTEN) return;
  h.all.forEach((a, i) => {
    if (w.away(a) || busy(a) || a.under || [BOLT, HIDE, BALL].includes(a.act[0])) return;
    if (gap(a.at, at) < THERE) {
      w.face(a, LOOK, at, w.span(8, 11), (i % 5) * 5);
      return;
    }
    const way = Math.atan2(a.at.x - at.x, a.at.z - at.z) + (w.rnd() - 0.5) * 1.2;
    const by = { x: at.x + Math.sin(way) * EARSHOT, z: at.z + Math.cos(way) * EARSHOT };
    const p = beside(w.land, k.needs, by, 3, w.rnd, 0);
    if (p) w.send(a, CALM, p, w.span(6, 10), i * 14 + w.rnd() * 10);
  });
  h.x = at.x + (h.x - at.x) * 0.4;
  h.z = at.z + (h.z - at.z) * 0.4;
  h.move = now + ticks(30);
}
