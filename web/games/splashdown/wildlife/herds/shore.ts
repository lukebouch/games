// Seals, beavers and whoever else lies by deep water: in and out of it, and all in together when somebody comes.
import { beside, gap, type Place } from '../haunts.ts';
import { cellAt, depthAt } from '../land.ts';
import { BOLT, CALM, GO, LOOK, SLEEP, ticks } from '../way.ts';
import { watches, type Animal, type Herd, type Threat, type Wild } from './wild.ts';

const depth = ({ land }: Wild, { at }: Animal) => depthAt(land, cellAt(land, at.x, at.z));

export function haul(w: Wild, h: Herd, now: number, t: Threat | null) {
  const { k } = h;
  if (t && t.d < k.flee && now >= h.calm) return launch(w, h, t.p.body);
  if (t && t.d < k.wary) return eye(w, h, now, t.p.body);
  for (const a of h.all) {
    if (now >= a.until && a.at.rest >= 0) shift(w, a, now);
  }
}
/** They watch whoever it is. */
function eye(w: Wild, h: Herd, now: number, to: Place) {
  h.all.forEach((a, i) => {
    if (a.at.rest >= 0 && !watches(a, to, 0.3)) w.face(a, LOOK, to, w.span(3, 5), i * 9);
    a.until = Math.max(a.until, now + ticks(w.span(3, 6)));
  });
}
/** Out of the water, into it, or somewhere else on the same side of that. */
function shift(w: Wild, a: Animal, now: number) {
  const { land: l, rnd } = w;
  const { k } = a;
  const wet = depth(w, a) > 0.5;
  const u = rnd();
  if (wet && u < 0.55) {
    if (!w.send(a, GO, a.dry!, w.span(4, 9))) a.until = now + 300;
    return;
  }
  const swims = wet || u < 0.35;
  if (!swims && k.lies) {
    w.set(a, SLEEP, [], w.span(18, 45));
    return;
  }
  const to = swims ? beside(l, k.needs, a.deep!, 7, rnd, 1.5) : beside(l, k.needs, a.dry!, 4, rnd, 1);
  if (!to || !w.send(a, CALM, to, swims ? w.span(2, 7) : w.span(4, 9))) a.until = now + 200;
}
/** All into the water. */
export function launch(w: Wild, h: Herd, from: Place) {
  h.calm = w.host.ticks + 90;
  h.all.forEach((a, i) => {
    if (depth(w, a) > 0.8 && gap(a.at, from) > h.k.flee) return;
    const p = beside(w.land, h.k.needs, a.deep!, 6, w.rnd) ?? a.deep!;
    if (!w.send(a, BOLT, p, w.span(8, 16), i * 5)) w.flee(a, from, 8);
  });
}
