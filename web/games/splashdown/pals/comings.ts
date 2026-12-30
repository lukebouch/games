// How a small animal comes to somebody and goes home again by itself, on the server: always from somewhere nobody is
// looking, and out of sight before it is gone.
import { ticks } from '../../../engine/numbers.ts';
import type { Player } from '../fight/players.ts';
import { onTrack } from '../railway/line.ts';
import { can, cellAt, route, type Needs } from '../wildlife/land.ts';
import { seen } from './eyes.ts';
import { RACCOON } from './kinds.ts';
import type { One, Pack } from './pack.ts';
import { GROUND } from './pal.ts';
import { AWAY, GLAD, WAY, tenth } from './told.ts';

/** Seconds it is glad for, once it has somebody. */
const GLADS = 1.7;
/** Seconds one takes over going home before it is there, and how far of that way it goes on foot, in metres. */
const HOMEWARD = 9;
const WALKS_HOME = 26;
/**
 * How far off one that has lost its person turns up again, in metres, how long it looks for somewhere nobody sees
 * before it settles for far away, in seconds, and how far that is.
 */
const TURNS_UP = [13, 28] as const;
const SETTLES = 14;
const FAR = 44;
/** The raccoon: seconds between one errand and the next, and how much sooner the first is. */
export const ERRANDS = [65, 105] as const;
const FIRST_ERRAND = 25;
/** What one needs of the ground to come and go by itself. */
const FEET: Needs = { wide: 0, tall: 8, step: 0.62, wade: 0.3, rails: true };
const FINS: Needs = { ...FEET, float: 0.4 };

/**
 * A way there over the ground from where that is, as the rest of a WAY act, or null if there is none or it is more than
 * `most` metres.
 */
export function wayFor(pack: Pack, o: One, from: Place, to: Place, most: number): number[] | null {
  const corners = route(pack.land, o.pal.kind.float === undefined ? FEET : FINS, from.x, from.z, to.x, to.z);
  if (!corners) return null;
  let long = 0;
  let { x, z } = from;
  for (let i = 0; i < corners.length; i += 2) {
    long += Math.hypot(corners[i] - x, corners[i + 1] - z);
    x = corners[i];
    z = corners[i + 1];
  }
  return long > most ? null : [tenth(from.x), tenth(from.z), ...corners.map(tenth)];
}
type Place = { x: number; z: number };
export const canStand = ({ land }: Pack, x: number, z: number): boolean => can(land, FEET, cellAt(land, x, z));

/** Somewhere near them that nobody can see, and a way from there to them. */
export function wayBack(pack: Pack, o: One, p: Player): number[] | null {
  const { host: h, land } = pack;
  const { x, y, z } = p.body;
  const late = h.ticks - o.gone > ticks(SETTLES);
  for (let i = 0; i < 5; i++) {
    // Behind them, for choice.
    const a = p.yaw + (h.rnd() - 0.5) * 4.4;
    const d = late ? FAR + h.rnd() * 8 : TURNS_UP[0] + h.rnd() * (TURNS_UP[1] - TURNS_UP[0]);
    const from = { x: x + Math.sin(a) * d, z: z + Math.cos(a) * d };
    const cell = cellAt(land, from.x, from.z);
    const floor = land.y[cell];
    const suits = can(land, FEET, cell) && Math.abs(floor - y) <= 9 && !onTrack(h.world, from.x, floor, from.z, 0.8);
    if (!suits || seen(h, from.x, floor, from.z)) continue;
    const way = wayFor(pack, o, from, { x, z }, d * 1.7);
    if (way) return way;
  }
  return null;
}

/** Off home, wherever that is, by itself. */
export function leaves(pack: Pack, o: One) {
  pack.parts(o);
  o.sniffed.clear();
  const way = o.pal.here && o.pal.place === GROUND ? wayHome(pack, o) : null;
  if (way) pack.act(o, WAY, ...way);
  else pack.act(o, AWAY);
  o.till = pack.after(HOMEWARD);
  o.gone = pack.host.ticks;
}
/** The first of the way home, or a way more or less there, and more so with each try. */
function wayHome(pack: Pack, o: One): number[] | null {
  const { x, z } = o.pal;
  const homeX = o.home.x - x;
  const homeZ = o.home.z - z;
  const on = Math.min(1, WALKS_HOME / (Math.hypot(homeX, homeZ) || 1));
  const dx = homeX * on;
  const dz = homeZ * on;
  for (let i = 0; i < 6; i++) {
    const a = (pack.host.rnd() - 0.5) * i;
    const to = {
      x: x + dx * Math.cos(a) - dz * Math.sin(a),
      z: z + dz * Math.cos(a) + dx * Math.sin(a),
    };
    const way = canStand(pack, to.x, to.z) ? wayFor(pack, o, { x, z }, to, 60) : null;
    if (way) return way;
  }
  return null;
}

/** Goes with them from now on, and whatever they had before goes home. */
export function takes(pack: Pack, p: Player, o: One) {
  const had = pack.of(p.id);
  if (had) leaves(pack, had);
  pack.parts(o);
  o.by = p.id;
  o.met = true;
  o.gone = 0;
  o.sniffed.clear();
  o.next = pack.after(9 + pack.host.rnd() * 6);
  if (o.dealt.kind === RACCOON) o.next = pack.within(ERRANDS) - ticks(FIRST_ERRAND);
  pack.act(o, GLAD);
  o.till = pack.after(GLADS);
  pack.host.did(p, 'pal', o.dealt.kind);
}
