// Which legend is about this match, where it lives, and the footprints that lead to it.
import { pick } from '../../../../kit/math.ts';
import type { Host } from '../../parts.ts';
import { cells, middle, summit, type Place } from '../haunts.ts';
import type { Home } from '../kinds.ts';
import { LEGENDS, type Legend } from '../legends.ts';
import { can, cellAt, depthAt, route, tenths, type Needs } from '../land.ts';
import { CALM, LOOK, SOAR, type Act } from '../way.ts';
import type { Body } from './body.ts';
import { tallest } from './sky.ts';

/** What somebody on foot needs, for the way its footprints lead. */
const AFOOT: Needs = { wide: 0, tall: 22, step: 0.56, wade: 0.4 };
const TRACKS: Needs = { ...AFOOT, tall: 30 };
/** How wide the thunderbird circles until somebody bothers it, in tenths of a metre. */
const HOMELY = 180;

/** `only` is for trying one out: the number of it. */
export function choose({ ring, rnd }: Host, only?: number): { kind: number; k: Legend; home: Home } {
  const first = ring.stages?.[1];
  // Only one whose home is inside the first circle the ring closes to, so that there is time to go and find it.
  const all = LEGENDS.map((k, kind) => ({
    k,
    kind,
    homes: k.homes.filter(h => !first || Math.hypot(h[0] - first.x, h[1] - first.z) < first.r),
  })).filter(q => (only === undefined ? q.homes.length : q.kind === only));
  const { k, kind, homes } = all.length ? pick(all, rnd) : { k: LEGENDS[0], kind: 0, homes: LEGENDS[0].homes };
  return { k, kind, home: pick(homes.length ? homes : k.homes, rnd) };
}

/** What it is at as the match starts. */
export function settled(b: Body): Act {
  const { k, land, home } = b;
  const [x, z] = home;
  if (b.flies) {
    const y = tenths(Math.max(summit(land, home) + 9, tallest(b.host.world, x, z) + 7));
    return [SOAR, 0, tenths(x), tenths(z), y, tenths(x), tenths(z), y, HOMELY];
  }
  const p = roam(b) ?? { x, z };
  return k.shy ? [LOOK, 0, tenths(p.x), tenths(p.z), 0] : [CALM, 0, tenths(p.x), tenths(p.z)];
}
/** Somewhere at home it can stand, out under the sky. */
export function roam({ k, land: l, home, host: { rnd } }: Body): Place | null {
  for (let i = 0; i < 60; i++) {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * home[2];
    const x = home[0] + Math.cos(a) * d;
    const z = home[1] + Math.sin(a) * d;
    const c = cellAt(l, x, z);
    if (can(l, k.needs, c) && l.head[c] > 60 && !l.thick[c] && (!k.on.length || k.on.includes(l.of[c])))
      return { x, z };
  }
  for (const c of cells(l, home)) {
    if (can(l, k.needs, c)) return middle(l, c);
  }
  return null;
}

/** The way it came, each corner of it in tenths of a metre: from some way off, and here on foot. */
export function tracks(b: Body): number[] {
  const {
    land: l,
    host: { rnd },
  } = b;
  const end = dry(b);
  if (!end) return [];
  for (let i = 0; i < 24; i++) {
    const a = rnd() * Math.PI * 2;
    const d = 46 - i * 1.2;
    const x = end.x + Math.cos(a) * d;
    const z = end.z + Math.sin(a) * d;
    const c = cellAt(l, x, z);
    if (!can(l, TRACKS, c) || l.head[c] < 60) continue;
    const way = route(l, TRACKS, x, z, end.x, end.z);
    if (way) return [tenths(x), tenths(z), ...way.map(tenths)];
  }
  return [];
}
/** The nearest dry ground to it. */
function dry({ land: l, at }: Body): Place | null {
  let best: Place | null = null;
  let near = Infinity;
  for (const c of cells(l, [at.x, at.z, 44])) {
    const p = middle(l, c);
    const d = Math.hypot(p.x - at.x, p.z - at.z);
    if (d < near && !depthAt(l, c) && can(l, AFOOT, c)) {
      near = d;
      best = p;
    }
  }
  return best;
}
