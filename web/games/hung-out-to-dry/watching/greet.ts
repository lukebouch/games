// Before the start: round from your plane's nose to where it is flown from, which it reaches a moment before anyone may
// move.
import type { Drawn } from '../flying/drawn.ts';
import { halfHeight, smooth, type Lens } from './lens.ts';
import { angle, lerp } from '../../../kit/math.ts';

/** How long it takes, and how long before the start it is done, in seconds. */
const TAKES = 2.5;
const EARLY = 0.3;
/** Where it starts: how far round from behind, as an angle, how far off and how high. */
const ROUND = 2.55;
const OFF = 11.5;
const HIGH = 0.9;

/** Which way to look down at the plane from so high and so far off. */
const downAt = (high: number, far: number) => -Math.atan2(high, far);

/** The camera is where it would be behind the plane, and is moved from there. `left` is in seconds. */
export function greet(lens: Lens, plane: Drawn, left: number) {
  const { at, cam, aspect } = lens;
  const done = smooth(1 - (left - EARLY) / TAKES);
  const far = 1 - done;
  if (!far) return;
  // As a turn round the plane, a distance and a height, each ending as it already is.
  const sin = Math.sin(plane.yaw);
  const cos = Math.cos(plane.yaw);
  const dx = at.x - plane.x;
  const dz = at.z - plane.z;
  const back = dx * sin + dz * cos;
  const right = dx * cos - dz * sin;
  const high = at.y - plane.y;
  const endTurn = Math.atan2(right, back);
  const endOff = Math.hypot(right, back);
  const turn = endTurn - ROUND * far;
  const off = lerp(endOff, OFF * Math.max(1, Math.sqrt(1.25 / aspect)), far * (1 - 0.25 * Math.sin(far * Math.PI)));
  const up = lerp(high, HIGH, far);
  const endYaw = angle(cam.rotation.y - (plane.yaw + endTurn));
  const endPitch = cam.rotation.x - downAt(high, endOff);
  const yaw = plane.yaw + turn;
  const behind = Math.cos(turn) * off;
  const beside = Math.sin(turn) * off;
  at.x = plane.x + behind * sin + beside * cos;
  at.z = plane.z + behind * cos - beside * sin;
  at.y = plane.y + up;
  // It is kept to the right of a wide screen and low on a tall one, clear of the count in the middle, until it is nearly
  // over.
  const tall = aspect < 1;
  const half = halfHeight(at.fov);
  const aside = far * (2 - far);
  lens.put(
    downAt(up, off) + endPitch * done + Math.atan((tall ? 0.36 : 0.12) * half) * aside,
    yaw + endYaw * done + Math.atan((tall ? 0 : 0.46) * half * aspect) * aside,
    0,
  );
}
