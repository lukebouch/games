// The tracks somebody leaves, for the small animal that goes along with them to come after them by where it has no way
// straight there: through the same gap in a wall, and up and down where they jumped.
import { cast } from '../../../engine/world.ts';
import { clear, found, hatesWater, tread } from './ground.ts';
import { TRACKS, aims, type Lead, type Moment, type Pal, type Spot } from './pal.ts';
import { LEAST, lineBy } from './train.ts';
import { leapTo } from './walk.ts';

/** Metres between two tracks, and how far apart two can't be from anybody going on foot. */
const APART = 0.55;
const JUMPED = 9;
/** How far and how high it jumps to where they went, and how far down, in metres. */
const JUMPS = 4.6;
const JUMPS_UP = 1.8;
const JUMPS_DOWN = 5;
/** How many tracks back from the last it looks for one it can get straight to. */
const BACK = [1, 3, 6, 10, 16, 24, 34];
/** What each time it finds no way past something adds to how long it has been stuck, in seconds. */
const STICKS = 0.1;

const spot: Spot = { x: 0, y: 0, z: 0 };
/** Track number `i` of those it keeps, in the same Spot every time. */
function trackAt(p: Pal, i: number): Spot {
  const c = (i % TRACKS) * 3;
  spot.x = p.track[c];
  spot.y = p.track[c + 1];
  spot.z = p.track[c + 2];
  return spot;
}
/** Notes where its person has been. */
export function notes(p: Pal, lead: Lead) {
  if (!lead.on) return;
  const last = p.made ? trackAt(p, p.made - 1) : null;
  const d = last ? Math.hypot(lead.x - last.x, lead.y - last.y, lead.z - last.z) : Infinity;
  if (d < APART) return;
  // Somewhere else altogether all at once: there are no tracks to that.
  if (last && d > JUMPED) {
    p.at = p.made;
    if (Math.hypot(lead.x - p.x, lead.z - p.z) > 12) p.lost = true;
  }
  const c = (p.made++ % TRACKS) * 3;
  p.track[c] = lead.x;
  p.track[c + 1] = lead.y;
  p.track[c + 2] = lead.z;
  if (p.at < p.made - TRACKS + 2) p.at = p.made - TRACKS + 2;
}
/** Leaves behind those it has got to already. */
export function passes(p: Pal) {
  while (p.at < p.made) {
    const { x, y, z } = trackAt(p, p.at);
    if (!(Math.hypot(x - p.x, z - p.z) < 0.75 && Math.abs(y - p.y) < 0.7)) return;
    p.at++;
  }
}
/** Off to the furthest of them it can get straight to, or else after its person by a jump. */
export function retraces(p: Pal, now: Moment, going: boolean) {
  for (const back of BACK) {
    const i = p.made - back;
    if (i < p.at) break;
    const { x, y, z } = trackAt(p, i);
    if (Math.abs(y - p.y) < 6 && Math.hypot(x - p.x, z - p.z) < 14 && clear(now.world, p, x, z, now.tide)) {
      aims(p, x, z);
      p.stuck = 0;
      p.at = Math.max(p.at, i - 1);
      return;
    }
  }
  if (p.at >= p.made) {
    aims(p, p.x, p.z);
    if (going) p.stuck += STICKS;
    return;
  }
  if (jumpsAfter(p, now)) return;
  const { x, z } = trackAt(p, p.at);
  aims(p, x, z);
  if (!lineBy(now.world, p.x, p.y, p.z, now.tick)) p.stuck += STICKS;
}
/**
 * Where they jumped, or climbed, or came down, so does it, if that is no more than it can, and not in front of the
 * train.
 */
function jumpsAfter(p: Pal, { world: w, tick, tide }: Moment): boolean {
  const line = lineBy(w, p.x, p.y, p.z, tick);
  for (let i = Math.min(p.made - 1, p.at + 6); i >= p.at; i--) {
    const { x, y: trackY, z } = trackAt(p, i);
    const d = Math.hypot(x - p.x, z - p.z);
    const up = trackY - p.y;
    if (d > JUMPS || up > JUMPS_UP || up < -JUMPS_DOWN || (p.swims && up > 1)) continue;
    if (line && line.out + (x - p.x) * line.nx + (z - p.z) * line.nz < line.keeps - LEAST) continue;
    const roof = cast(w, p.x, p.y + 0.3, p.z, 0, 1, 0, Math.max(0.1, up + 0.4));
    const over = Math.max(p.y, trackY) + 0.45;
    const wall = d > 0.05 && cast(w, p.x, over, p.z, (x - p.x) / d, 0, (z - p.z) / d, d);
    if (roof || wall) continue;
    const y = tread(w, p.kind, x, z, trackY + 0.05, tide);
    if (Number.isNaN(y) || (found.swims && hatesWater(p))) continue;
    leapTo(p, x, y, z);
    p.at = i + 1;
    p.stuck = 0;
    return true;
  }
  return false;
}
