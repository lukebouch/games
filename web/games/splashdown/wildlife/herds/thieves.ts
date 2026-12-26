// Raccoons, which carry off what is lying about and hoard it by their stump.
import { gap, type Place } from '../haunts.ts';
import { floorAt } from '../land.ts';
import { BOLT, GO, ticks } from '../way.ts';
import { pass } from './graze.ts';
import type { Animal, Herd, Wild } from './wild.ts';

/** How far one smells something worth having, in metres, and how many things it hoards. */
const NOSE = 36;
const HOARD = 6;
/** Seconds from the start before it goes after anything. */
const FIRST = 12;

export function prowl(w: Wild, h: Herd, now: number) {
  const a = h.all[0];
  if (a.load || a.quest || now < a.until) return;
  const to = h.hoard < HOARD && now > ticks(FIRST) ? smell(w, a) : null;
  if (!to) return pass(w, h, now);
  if (w.send(a, GO, to, 1.2)) a.quest = to;
  else a.until = now + ticks(6);
}
/** The nearest thing worth having that nobody is standing by, paint counting for less. */
function smell(w: Wild, a: Animal): Place | null {
  const den = a.h.den!;
  let best: Place | null = null;
  let near = NOSE;
  for (const f of w.host.finds()) {
    const [x, y, z] = f.p;
    const at = { x, z };
    const d = gap(at, a.at) + (f.kind === 'paint' ? 12 : 0);
    if (d >= near || Math.abs(floorAt(w.land, x, z) - y) >= 0.6 || gap(at, den) <= 4) continue;
    if (w.about.some(p => gap(p.body, at) <= 7)) continue;
    near = d;
    best = at;
  }
  return best;
}
/** Once it has got to what it went for, or home with it. */
export function steal(w: Wild, a: Animal, now: number) {
  if (a.at.rest < 0 || now < a.act[1]) return;
  if (a.quest) grab(w, a, a.quest);
  else heap(w, a, now);
}
function grab(w: Wild, a: Animal, at: Place) {
  a.quest = null;
  if (gap(at, a.at) > 1.4) return;
  for (const f of w.host.finds()) {
    if (Math.hypot(f.p[0] - at.x, f.p[2] - at.z) >= 1.5 || Math.abs(f.p[1] - a.at.y) >= 1.2) continue;
    f.take();
    a.load = { kind: f.kind, n: f.n };
    if (!w.send(a, BOLT, a.h.den!, 1, 14)) w.flee(a, at, 14);
    return;
  }
}
/** Lays it down by the rest, each a turn further round. */
function heap(w: Wild, a: Animal, now: number) {
  const { h, at } = a;
  const turn = h.hoard++ * 2.4;
  const d = gap(h.den!, at) < 3 ? 1.5 : 0;
  const x = at.x + Math.cos(turn) * d;
  const z = at.z + Math.sin(turn) * d;
  shed(w, a, Math.abs(floorAt(w.land, x, z) - at.y) < 0.6 ? { x, z } : at);
  a.until = now + ticks(w.span(14, 30));
}
export function shed(w: Wild, a: Animal, at: Place) {
  if (a.load) w.host.lay(a.load.kind, [at.x, floorAt(w.land, at.x, at.z), at.z], a.load.n);
  a.load = null;
}
/** Somebody has gone out there, and what they had is lying about. */
export function scent(w: Wild, h: Herd, to: Place) {
  const a = h.all[0];
  if (h.k.life !== 'thief' || a.load || a.quest || h.hoard >= HOARD || gap(a.at, to) >= 60) return;
  if (w.send(a, GO, to, 1.5, 70)) a.quest = to;
}
