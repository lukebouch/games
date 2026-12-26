// Goats, from ledge to ledge.
import { gap, springs, type Place } from '../haunts.ts';
import { floorAt, tenths } from '../land.ts';
import { CHARGE, LEAP, LOOK, ticks } from '../way.ts';
import { crowd } from './temper.ts';
import { watches, type Animal, type Herd, type Threat, type Wild } from './wild.ts';

/** How far one springs at most, along and across, and how much room it leaves another, in metres. */
const FAR = 6.5;
const ROOM = 1.5;

export function climb(w: Wild, h: Herd, now: number, t: Threat | null) {
  const { k } = h;
  const scared = !!t && t.d < k.flee && now >= h.calm;
  if (scared) h.calm = now + 70;
  for (const a of h.all) crowd(w, a, now);
  for (const a of h.all) {
    if (w.away(a) || a.mad || (a.act[0] === CHARGE && a.at.rest < 0)) continue;
    if (scared && gap(a.at, t.p.body) < k.flee * 1.6) spring(w, a, 3, t.p.body);
    else if (t && t.d < k.wary) {
      if (!watches(a, t.p.body, 0.3)) w.face(a, LOOK, t.p.body, w.span(3, 6), w.rnd() * 30);
    } else if (now >= a.until) idle(w, a, now);
  }
}
function idle(w: Wild, a: Animal, now: number) {
  if (w.rnd() < 0.55) spring(w, a, w.rnd() < 0.4 ? 2 : 1, null);
  else a.until = now + ticks(w.span(3, 8));
}
/** From ledge to ledge, a few at a time, and away from somebody if there is somebody. */
export function spring(w: Wild, a: Animal, hops: number, from: Place | null) {
  const way: number[] = [];
  const been: Place[] = [{ x: a.at.x, z: a.at.z }];
  for (let n = 0; n < hops; n++) {
    const next = ledge(w, a, been, from);
    if (!next) break;
    way.push(tenths(next.x), tenths(next.z));
    been.push(next);
  }
  if (way.length) w.set(a, LEAP, way, w.span(4, 11), w.rnd() * 10);
  // Off the ledges, after a charge say: back up on foot.
  else if (!from || !w.flee(a, from, 9)) a.until = w.host.ticks + ticks(4);
}
/** The best ledge to spring to from the last of those it has `been` on, or null if there is none. */
function ledge(w: Wild, a: Animal, been: readonly Place[], from: Place | null): Place | null {
  const { h } = a;
  const at = been[been.length - 1];
  let best: Place | null = null;
  let most = -Infinity;
  for (const c of h.crags) {
    if (Math.abs(c.x - at.x) > FAR || Math.abs(c.z - at.z) > FAR) continue;
    if (been.some(b => gap(b, c) < ROOM) || h.all.some(o => o !== a && gap(o.at, c) < ROOM)) continue;
    const luck = w.rnd() * 6;
    const score = luck + (from ? gap(c, from) * 1.5 + floorAt(w.land, c.x, c.z) : -gap(c, h) * 0.15);
    if (score > most && springs(w.land, at, c)) {
      most = score;
      best = c;
    }
  }
  return best;
}
