// Where the camera goes to show you yourself (kit/three/camera.ts), and what your gun really points at from there.
// Balls still leave from your eye.
import { stepBall, type Ball, type Target } from './ball.ts';
import { TICK } from '../shared/protocol.ts';
import {
  BEHIND,
  FACING,
  FIRST,
  INSIDE,
  VIEWS,
  place as put,
  roomFor as room,
  type Solid,
  type Spot,
} from '../kit/three/camera.ts';
import { cast, overlaps, type World } from './world.ts';

export { BEHIND, FACING, FIRST, INSIDE, VIEWS, type Solid };
const solids = new WeakMap<World, Solid>();
function solid(w: World | Solid): Solid {
  if ('cast' in w) return w;
  let s = solids.get(w);
  if (!s) solids.set(w, (s = { cast: (...a) => cast(w, ...a), overlaps: (...a) => overlaps(w, ...a) }));
  return s;
}
export const roomFor = (w: World | Solid, eye: Spot, view: number, most?: number) => room(solid(w), eye, view, most);
export const place = (w: World | Solid, eye: Spot, view: number, back: number, out: Spot) =>
  put(solid(w), eye, view, back, out);
/** What is straight ahead of an eye: the first wall or player, or somewhere far off. */
export function aimedAt(w: World, eye: Spot, targets: Iterable<Target>, far = 80) {
  const c = (Math.cos(eye.pitch) * far) / TICK;
  const b: Ball = {
    g: 0,
    t: 9,
    x: eye.x,
    y: eye.y,
    z: eye.z,
    vx: -Math.sin(eye.yaw) * c,
    vy: (Math.sin(eye.pitch) * far) / TICK,
    vz: -Math.cos(eye.yaw) * c,
  };
  stepBall(w, b, targets);
  return b;
}
