// Those that take to the air: flocks that go up all at once, condors and eagles that never come down, and bats.
import { clamp } from '../../../../kit/math.ts';
import { TICK } from '../../../../shared/protocol.ts';
import { beside, gap, pasture, summit, type Perch, type Place } from '../haunts.ts';
import { YOUNG } from '../kinds.ts';
import { cellAt, tenths } from '../land.ts';
import { BOLT, FLY, SOAR, SWARM, dm, ticks } from '../way.ts';
import { REACT, type Herd, type Threat, type Wild } from './wild.ts';

/** How high it sits once it is down there: on the ground, or on the water if it swims. */
function restOf({ land: l }: Wild, { k }: Herd, at: Place): number {
  const c = cellAt(l, at.x, at.z);
  return c < 0 ? 0 : Math.max(l.y[c], l.water[c] - (k.needs.float ?? 99));
}
/** Where a flock comes down: back to its own young, and otherwise wherever has nobody near. */
function landing(w: Wild, h: Herd, flying: number, young: boolean): Place {
  const { k } = h;
  const quiet = (p: Place) => w.about.every(q => gap(q.body, p) > k.flee * 2);
  for (let i = 0; i < 6 && !young; i++) {
    const home = i < 3 ? h.home : k.homes[Math.floor(w.rnd() * k.homes.length)];
    const p = pasture(w.land, k, home, flying, w.rnd, 8);
    if (p && quiet(p) && gap(p, h) < 170) return p;
  }
  return { x: h.x, z: h.z };
}
/**
 * The whole flock goes up at once, round over the place and down somewhere quieter. Those too young to fly run for
 * it.
 */
export function burst(w: Wild, h: Herd, from: Place) {
  const { k } = h;
  const { rnd, land: l } = w;
  const [wide, high] = k.wheel!;
  const long = ticks(w.span(12, 18));
  const flying = h.all.filter(a => a.look !== YOUNG && !w.away(a));
  const young = h.all.filter(a => a.look === YOUNG && !w.away(a));
  if (!flying.length) return;
  h.calm = w.host.ticks + 120;
  const perches = k.life === 'perch';
  const to: Place = perches ? h : landing(w, h, flying.length, young.length > 0);
  h.x = to.x;
  h.z = to.z;
  const away = Math.round(Math.atan2(from.x - flying[0].at.x, from.z - flying[0].at.z) * 100);
  const seats = perches ? [...h.roosts].sort(() => rnd() - 0.5) : [];
  const spread = 1.5 + Math.sqrt(flying.length) * k.size[0] * 1.6;
  flying.forEach((a, i) => {
    const seat: Perch | undefined = seats[i];
    const down = seat ?? beside(l, k.needs, to, spread, rnd, 0.3) ?? to;
    const y = seat ? seat.y : restOf(w, h, down);
    a.perch = seat;
    w.set(a, FLY, [dm(a.at.y), tenths(down.x), tenths(down.z), dm(y), long, dm(wide), dm(high), away], 0);
    a.until = a.act[1] + long;
  });
  for (const a of young) {
    const p = beside(l, k.needs, a.at, 9, rnd, 4);
    if (p) w.dash(a, BOLT, p, { stays: w.span(1, 3), late: rnd() * 10 });
  }
}

/** Round and round over their own peak, but for condors, which come to wherever somebody has just gone out. */
export function soar(w: Wild, h: Herd, now: number) {
  if (h.move > now || !h.tempt) return;
  h.tempt = null;
  const [x, z] = h.home;
  circle(w, h, { x, z }, summit(w.land, h.home) + h.k.wheel![1]);
}
export function circle(w: Wild, h: Herd, { x, z }: Place, y: number) {
  const [usual] = h.k.wheel!;
  const wide = h.tempt ? usual * 0.7 : usual;
  const t = w.host.ticks + REACT;
  for (const a of h.all) {
    const { act } = a;
    const stays = act[5] === act[2] && act[6] === act[3];
    // From the middle it has got to, not from where on its round it is.
    const mid = stays ? (i: number) => act[i + 3] : middleAt(act, t);
    a.act = [SOAR, t, mid(2), mid(3), mid(4), dm(x), dm(z), dm(y), dm(wide)];
  }
  h.x = x;
  h.z = z;
}
/** Where the middle of a round has got to by a tick, as it is on its way from one place to another: x, z or y by its index. */
export function middleAt(act: readonly number[], t: number): (i: number) => number {
  const far = Math.hypot(act[5] - act[2], act[6] - act[3]);
  const u = clamp(((t - act[1]) * TICK * 14) / (far / 10 + 12), 0, 1);
  const s = u * u * (3 - 2 * u);
  return i => Math.round(act[i] + (act[i + 3] - act[i]) * s);
}

/** Bats, which pour out over whoever has come in, or whatever went bang outside. */
export function roost(w: Wild, h: Herd, now: number, t: Threat | null) {
  if (t && t.d < h.k.flee) pour(w, h, now);
}
export function pour(w: Wild, h: Herd, now: number) {
  if (now < h.calm) return;
  const long = ticks(w.span(15, 20));
  h.calm = now + long + ticks(8);
  for (const a of h.all) {
    const t = now + REACT;
    const { x, y, z } = a.perch!;
    a.act = [SWARM, t, long, tenths(x), tenths(z), dm(y), ...h.out.map(dm)];
    a.until = t + long;
  }
}
