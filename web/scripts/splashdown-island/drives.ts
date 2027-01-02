// Whether what waits on Splashdown's island to be driven gets away from where it waits, and how far along the roads:
// driven with the game's own wheels and hulls. For the scripts that lay the island out and the test that guards it.
import * as K from '../../games/splashdown/fight/messages.ts';
import { groundAt, type Mark, type World } from '../../engine/world.ts';
import { coast, moveOn, parked, type Craft, type Drive } from '../../games/splashdown/fleet/drive.ts';
import { room, waterAt } from '../../games/splashdown/fleet/solid.ts';
import { BACK, along, type Ramp } from './lanes.ts';
import type { Spot } from './reach.ts';

const ahead = { ...K.IDLE, fwd: 1 };
const SECOND = 60;
/**
 * Left alone for a second and a half and then driven straight on for three: how far it slid, whether it has room to
 * stand, and how far it got.
 */
export function setOff(w: World, m: Mark, secs = 3) {
  let q = parked(0, m.is as Craft, m.x, m.y, m.z, m.yaw);
  for (let i = 0; i < 1.5 * SECOND; i++) q = coast(w, q);
  const from = q;
  const fits = room(w, q.kind, q.x, q.y, q.z, q.yaw);
  for (let i = 0; i < secs * SECOND; i++) q = moveOn(w, q, ahead);
  return {
    slid: Math.hypot(from.x - m.x, from.z - m.z),
    fits,
    went: Math.hypot(q.x - from.x, q.z - from.z),
    at: q as Spot,
  };
}
/** How far each should get in that time, with something to spare. */
export const FAR: Record<Craft, number> = {
  buggy: 14,
  cart: 12,
  jetski: 14,
  speedboat: 12,
  sub: 7,
  pedalo: 4,
  carpet: 14,
};

/**
 * Drives along a line of points as anybody would, slowing for the bends. Says where it was when it had got no further
 * for six seconds, or nothing if it got there.
 */
export function tour(
  w: World,
  kind: Craft,
  line: readonly (readonly number[])[],
  y: number,
): { x: number; y: number; z: number; of: number } | undefined {
  const turned = (i: number) => Math.atan2(-(line[i][0] - q.x), -(line[i][1] - q.z));
  let q: Drive = parked(
    0,
    kind,
    line[0][0],
    y + 0.1,
    line[0][1],
    Math.atan2(
      -(line[Math.min(5, line.length - 1)][0] - line[0][0]),
      -(line[Math.min(5, line.length - 1)][1] - line[0][1]),
    ),
  );
  let to = 1;
  let since = 0;
  while (to < line.length) {
    if (Math.hypot(line[to][0] - q.x, line[to][1] - q.z) < 3.2) {
      to++;
      since = 0;
      continue;
    }
    if (++since > 6 * SECOND) return { x: q.x, y: q.y, z: q.z, of: to / line.length };
    const off = turned(to) - q.yaw;
    const e = Math.atan2(Math.sin(off), Math.cos(off));
    q = moveOn(w, q, {
      ...K.IDLE,
      side: Math.max(-1, Math.min(1, -e * 2.5)),
      fwd: Math.hypot(q.vx, q.vz) < 3 ? 1 : Math.abs(e) > 0.9 ? 0.35 : Math.hypot(q.vx, q.vz) > 9 ? 0.2 : 0.85,
    });
  }
}

/**
 * Drives straight at a ramp with the foot down, `aside` metres off its middle, from as far back in its lane as there is
 * room. Says how far back that was, how fast it left the lip, how far on it came down, and where it ran into something,
 * if it did before it was `far` metres past the lip or in the water. All in metres from the middle of the ramp.
 */
export function leap(w: World, r: Ramp, aside: number, boost: boolean, far: number) {
  const h = Number(r.set?.h ?? 2);
  const top = (x: number, z: number) => waterAt(w, x, z)?.y ?? groundAt(w, x, z);
  const [ax, az] = along(r, 0);
  const [bx, bz] = along(r, 1);
  const ux = bx - ax;
  const uz = bz - az;
  const from = (back: number) => {
    const [x, z] = along(r, -h - back);
    const X = x - uz * aside;
    const Z = z + ux * aside;
    return parked(0, waterAt(w, X, Z) ? 'jetski' : 'buggy', X, top(X, Z), Z, Math.atan2(-ux, -uz));
  };
  let back = BACK;
  let q = from(back);
  let lip = 0;
  let down = 0;
  let was = 0;
  while (back > 0 && !room(w, q.kind, q.x, q.y, q.z, q.yaw)) q = from((back -= 0.5));
  const wet = q.kind === 'jetski';
  for (let i = 0; i < 12 * SECOND; i++) {
    q = moveOn(w, q, { ...ahead, b: boost ? K.JUMP : 0 });
    const on = (q.x - r.x) * ux + (q.z - r.z) * uz;
    const fast = Math.hypot(q.vx, q.vz);
    if (on > h && !lip) lip = fast;
    if (on > h + 1 && !down && q.y - top(q.x, q.z) < 0.4) {
      down = on;
      if (!wet && waterAt(w, q.x, q.z)) break;
    }
    if (on > h + far) break;
    if (fast < was - 2.5) return { back, lip, down, hit: on };
    was = fast;
  }
  return { back, lip, down };
}
