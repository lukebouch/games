// The fleet for scripts/splashdown-models.ts: each with someone in every seat, from before and behind.
import type { Boxes } from '../../../kit/three/boxes.ts';
import { COLORS } from '../../../shared/protocol.ts';
import { POSE, fighter } from '../screen/models.ts';
import { SPEC } from './craft.ts';
import { BOOST, CRAFT, type Craft } from './drive.ts';
import { craft, handsOn, legsOn, type Look } from './models.ts';
import { seatAt } from './solid.ts';

const LOOK: Look = {
  steer: 0.5,
  gas: 1,
  speed: 6,
  on: BOOST,
  t: 1.3,
  spin: 1,
  drop: [0, 0, 0, 0],
  n: 0,
  far: 0,
  manned: true,
};
/** One at a place, facing `yaw`, with everyone in it who can be. */
function full(b: Boxes, kind: Craft, x: number, z: number, yaw: number, l: Partial<Look> = {}, riders = 4) {
  const look = { ...LOOK, ...l };
  const p = { x, y: 0, z, yaw, pitch: 0, roll: 0 };
  const s = SPEC[kind];
  craft(b.rig.reset().move(x, 0, z).ry(yaw), kind, look);
  s.seats.slice(0, riders).forEach((seat, i) => {
    const at = seatAt(p, seat);
    const hands = i ? null : handsOn(kind, look.steer);
    fighter(b.rig.reset().move(at.x, at.y, at.z).ry(yaw), {
      ...POSE,
      c: COLORS[(i * 3 + 1) % COLORS.length],
      team: -1,
      sit: true,
      legs: legsOn(kind),
      ...(hands ? { hands } : {}),
    });
  });
}
const pair = (kind: Craft, far: number, up: number, fov = 40) => ({
  eye: [far * 0.35, up, -far] as [number, number, number],
  to: [0, 0.9, 0] as [number, number, number],
  fov,
  size: 14,
  ground: kind === 'cart' || kind === 'buggy' || kind === 'carpet' ? 0 : -1.4,
  draw: (b: Boxes) => {
    const w = kind === 'speedboat' || kind === 'sub' ? 2.6 : 2;
    full(b, kind, w, 0, 0.5);
    full(b, kind, -w, 0, Math.PI + 0.6, { n: 1, on: 0 }, 1);
  },
});
export const FLEET = {
  ...(Object.fromEntries(CRAFT.map(k => [k, pair(k, k === 'speedboat' || k === 'sub' ? 11 : 8.5, 3.2)])) as Record<
    Craft,
    ReturnType<typeof pair>
  >),
  'fleet-far': {
    eye: [0, 4, -40] as [number, number, number],
    to: [0, 1, 0] as [number, number, number],
    fov: 40,
    size: 20,
    ground: -0.6,
    draw: (b: Boxes) => CRAFT.forEach((k, i) => full(b, k, (i - 3) * 4.4, 0, 0.7, { far: 1 })),
  },
};
/** How many boxes each is made of, near to and far away. */
export const fleetCounts = (b: Boxes) =>
  Object.fromEntries(
    CRAFT.map(k => [
      k,
      [0, 1, 2]
        .map(far => {
          b.begin();
          craft(b.rig.reset(), k, { ...LOOK, far: far as 0 | 1 | 2 });
          return b.count;
        })
        .join('/'),
    ]),
  );
