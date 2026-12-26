// Flying a balloon somewhere without anybody's hands: what a robot at the burner does, and what keeps one up that
// drifts about with nobody in it. It goes up or down to whichever wind goes nearest to where it is bound, and comes
// down as that brings it there.
import { groundAt, waterAt, type World } from '../../../engine/world.ts';
import { BURNS, CEILING, VENTS, heatFor, needs, type Balloon } from './fly.ts';
import { EACH, LAYERS, blowOver, type Blow } from './wind.ts';

/**
 * How fast it goes up and down when it is in no hurry, in metres a second, and how fast it comes down onto the ground.
 */
const CLIMBS = 2.7;
const SINKS = 2.3;
const LANDS = 1;
/** How much room it leaves under it on the way, and how far ahead it looks for what it has to clear, in metres. */
const ROOM = 15;
const LOOKS = 45;
/** Seconds ahead it thinks, and how near is near enough. */
const AHEAD = 34;
const NEAR = 15;
export type Course = {
  x: number;
  z: number;
  /** How high it means to be, and whether it is on its way down to land. */ y: number;
  lands: boolean;
  /** The tick it thinks again. */ next: number;
};
export const courseTo = (x: number, z: number, y = 0): Course => ({ x, z, y, lands: false, next: 0 });

/** What to do at the burner to go to a height and stay there. */
export function hold(q: Balloon, y: number, up = CLIMBS, down = SINKS): number {
  const want = Math.max(-down, Math.min(up, (y - q.y) * 0.2));
  const over = heatFor(want) + (want - q.vy) * 0.055;
  const have = q.heat + q.flame - needs(q);
  return have < over - 0.01 ? BURNS : have > over + 0.09 && q.vy > want + 0.3 ? VENTS : 0;
}
const air: Blow = { x: 0, z: 0 };
const blow = (w: World, q: Balloon, x: number, y: number, z: number) =>
  blowOver(q.winds, x, y + 1, z, w.w / 2, w.d / 2, air);
/** The highest ground from there on the way it goes. */
function crest(w: World, q: Balloon): number {
  const v = Math.sqrt(q.vx * q.vx + q.vz * q.vz) || 1;
  let top = Math.max(0, groundAt(w, q.x, q.z));
  for (let d = 5; d <= LOOKS; d += 5) {
    for (const s of [-6, 0, 6])
      top = Math.max(top, groundAt(w, q.x + (q.vx * d - q.vz * s) / v, q.z + (q.vz * d + q.vx * s) / v));
  }
  return top;
}
const out = { x: 0, z: 0 };
/** Where it would come to the ground if it went straight down from now on, from there. */
function falls(w: World, q: Balloon, x: number, y: number, z: number) {
  for (let i = 0; i < 40; i++) {
    const g = Math.max(-0.5, groundAt(w, x, z));
    if (y <= g) break;
    const d = Math.min(3, y - g + 0.01);
    const a = blow(w, q, x, y, z);
    x += (a.x * d) / SINKS;
    z += (a.z * d) / SINKS;
    y -= d;
  }
  out.x = x;
  out.z = z;
  return out;
}
/** Whether it could land there: on land, and not up something. */
export const dry = (w: World, x: number, z: number) => {
  const y = groundAt(w, x, z);
  return y > 0 && waterAt(w, x, y + 0.02, z) === undefined;
};

/**
 * One tick of getting there: what to do at the burner. The course is changed as it goes. `now` is any count of ticks.
 */
export function steer(w: World, q: Balloon, c: Course, now: number): number {
  if (c.lands) {
    // Down there it slows, so as not to bump.
    const up = q.y - Math.max(-0.5, groundAt(w, q.x, q.z));
    // Over water it goes on to the shore if it has the gas for it.
    if (up < 14 && q.gas > 0.12 && !dry(w, q.x, q.z) && now >= c.next) {
      c.lands = false;
      c.next = now + 240;
      c.y = q.y + 14;
    } else {
      return hold(q, -99, CLIMBS, up < 9 ? LANDS : SINKS);
    }
  }
  if (now >= c.next) {
    c.next = now + 30;
    const low = crest(w, q) + ROOM;
    const off = (x: number, z: number) => Math.sqrt((x - c.x) ** 2 + (z - c.z) ** 2);
    const at = falls(w, q, q.x, q.y, q.z);
    const land = off(at.x, at.z);
    const good = dry(w, at.x, at.z);
    if ((land < NEAR && good) || q.gas < 0.06) {
      c.lands = true;
      c.next = now + 60;
      return 0;
    }
    let best = Infinity;
    let to = c.y;
    for (let i = 0; i < LAYERS; i++) {
      const y = Math.min(CEILING - 6, Math.max(low, q.winds[i * EACH]));
      // How near it could come down if it went there and stayed for a while.
      let x = q.x;
      let z = q.z;
      let h = q.y;
      let near = Infinity;
      for (let t = 0; t < AHEAD; t += 2) {
        h += Math.max(-SINKS * 2, Math.min(CLIMBS * 2, y - h));
        const a = blow(w, q, x, h, z);
        x += a.x * 2;
        z += a.z * 2;
        if (t % 4 === 0) {
          const f = falls(w, q, x, h, z);
          near = Math.min(near, off(f.x, f.z) + t * 0.15);
        }
      }
      // A little loyal to what it is already doing.
      const cost = near + Math.abs(y - q.y) * 0.12 - (Math.abs(y - c.y) < 4 ? 4 : 0);
      if (cost < best) {
        best = cost;
        to = y;
      }
    }
    c.y = to;
  }
  return hold(q, c.y);
}
/** Seconds of gas it has left, burning no more than it must. */
export const lasts = (q: Balloon) => (q.gas * 200) / (1 + q.holes * 0.3);
