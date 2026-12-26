// Those that go into the ground when somebody comes, and up again once it has been quiet a while.
import { beside, gap, type Place } from '../haunts.ts';
import { tenths } from '../land.ts';
import { CALM, HIDE, ticks } from '../way.ts';
import { bolting, hidden, type Animal, type Herd, type Threat, type Wild } from './wild.ts';

/** True if that is all there is to do for now. */
export function dig(w: Wild, h: Herd, now: number, t: Threat | null): boolean {
  const { k } = h;
  let hid = false;
  for (const a of h.all) {
    if (!hidden(a)) continue;
    hid = true;
    emerge(w, a, now);
  }
  if (!t || t.d >= k.flee) return hid && h.all.every(a => a.under);
  if (now < h.calm) return true;
  h.calm = now + 30;
  const { x, z } = t.p.body;
  for (const a of h.all) {
    if (!hidden(a) && !bolting(a, 0.3) && gap(a.at, { x, z }) <= k.flee * 1.8) bury(w, a, { x, z });
  }
  return true;
}
function emerge(w: Wild, a: Animal, now: number) {
  const quiet = a.under && w.about.every(p => gap(p.body, a.at) > a.k.wary * 0.7);
  if (!quiet) {
    a.until = Math.max(a.until, now + ticks(w.span(3, 7)));
    return;
  }
  if (now <= a.until) return;
  const p = beside(w.land, a.k.needs, a.at, 3, w.rnd, 1.2);
  const stays = w.span(3, 8);
  if (!p || !w.dash(a, CALM, p, { stays })) w.set(a, CALM, [], stays);
}
/** Into its hole, if that is nearer to it than to whoever is there, and away from them if not. */
function bury(w: Wild, a: Animal, from: Place) {
  const { k, h } = a;
  if (k.name === 'crab') {
    sink(w, a, 5, w.rnd() * 14);
    return;
  }
  const den = h.den!;
  const home = gap(den, a.at);
  const shut = gap(den, from) < home;
  const goes = !shut && home < 26 && (k.name === 'marmot' || w.rnd() < 0.5);
  if (!goes || !w.send(a, HIDE, den, 4, w.rnd() * 10)) w.flee(a, from, 11);
}
/** Straight down into the sand it stands on. */
export function sink(w: Wild, a: Animal, stays: number, late: number) {
  w.from(a, late);
  const x = tenths(Math.floor(w.spot.x) + 0.5);
  const z = tenths(Math.floor(w.spot.z) + 0.5);
  w.set(a, HIDE, [x, z], stays, late);
}
/** All of them, wherever they are. */
export function takeCover(w: Wild, h: Herd, from: Place, now: number) {
  h.calm = now + 60;
  for (const a of h.all) {
    if (hidden(a)) continue;
    if (h.k.name === 'crab') sink(w, a, 4, w.rnd() * 10);
    else if (!w.send(a, HIDE, h.den!, 4, w.rnd() * 10)) w.flee(a, from, 10);
  }
}
