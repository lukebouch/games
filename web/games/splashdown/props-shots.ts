// What stands about and goes off in Splashdown, for scripts/splashdown-models.ts: rides, chests, drops and what comes up out of the ground.
import type { Boxes } from '../../kit/three/boxes.ts';
import { chest, key } from './chests/model.ts';
import { SOFT } from './dress/soft.ts';
import { crate, smoke } from './drops/models.ts';
import * as Ride from './rides/models.ts';

type P = [number, number, number];
const shot = (eye: P, to: P, size: number, draw: (b: Boxes) => void, ground = 0, fov = 40) => ({ eye, to, size, draw, ground, fov });
export const PROPS = {
  'ride-car': shot([4.4, 3.4, -7], [0, 1.2, 0], 8, b => Ride.gondola(b.rig.reset(), 0, 0.5, 0.4, 0.2, true)),
  'ride-car-back': shot([-6, 1.6, 6], [0, 1.4, 0], 8, b => Ride.gondola(b.rig.reset(), 1, 0, 0.4, 0, true)),
  'ride-line': shot([5, 2.6, -8], [0, 2.8, 0], 9, b => { Ride.gantry(b.rig.reset().move(0, 0, 1.5)); Ride.pylon(b.rig.reset().move(-6, 0, 4), 7, 1.6, true); Ride.bullwheel(b.rig.reset().move(5, 0.6, 3), 0.3, 1.5); }, 0, 60),
  'ride-trolley': shot([0.9, 0.3, -1.2], [0, -0.1, 0], 3, b => Ride.trolley(b.rig.reset(), 0.4, 0.2, true), -2),
  'ride-cannon': shot([4, 2.8, -5], [0, 0.6, -0.6], 6, b => Ride.barrel(b.rig.reset().move(0, 1, 0).rx(0.5), 0.2, 0, 1), -0.4),
  'ride-soft': shot([0, 5, -13], [0, 0, 0], 10, b => { (['red', 'gold', 'violet'] as const).forEach((c, i) => Ride.cap(b.rig.reset().move((i - 1) * 5, 0, 3), c, i * 0.4, 0, 0, true)); Ride.raft(b.rig.reset().move(-6, 0, -1.5), 0.1); Object.values(SOFT).forEach((f, i) => f(b.rig.reset().move((i - 1.6) * 3.4 - 0.4, 0, -2).ry(0.5), 0.1)); }, -0.95, 50),
  chests: shot([1.2, 1.9, 4.2], [0, 0.4, 0], 5, b => { chest(b.rig.reset().move(-1.7, 0, 0).ry(0.3), false, 0, 1, true); chest(b.rig.reset(), true, 0, 1, true); chest(b.rig.reset().move(1.7, 0, 0).ry(-0.2), false, 1, 0.8, true); chest(b.rig.reset().move(1.7, 0, -2).ry(2.6), true, 1, 0.8, true); key(b.rig.reset().move(-1.2, 0.6, 1.6).ry(0.3)); }),
  drops: shot([5, 3, -8], [0, 0.8, 0], 8, b => { crate(b.rig.reset().move(2, 0, 0).ry(0.5), false); crate(b.rig.reset().move(-2, 0, 1), true); smoke(b.rig.reset().move(4, 0, 12), 3); }),
};
