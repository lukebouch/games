// The camera while you are at something in the park: it turns to face what there is to see, and stands back from it.
import { still } from '../../../kit/canvas/motion.ts';
import { angle } from '../../../kit/math.ts';
import type { World } from '../../../engine/world.ts';
import type { Spot } from '../parts.ts';
import type { Aloft } from '../screen/given.ts';
import { DOWNWIND } from '../skies/today.ts';
import { watching } from './ground.ts';
import {
  BITE,
  DRINK,
  FLY,
  HOLD,
  LIGHT,
  LOOK,
  REEL,
  SOAK,
  TOAST,
  WAIT,
  facing,
  type Doing,
  type Stand,
} from './stand.ts';
import type { Use } from './uses.ts';

/**
 * How far over their eyes the camera is, and how far back, in metres: over the rail of a pier to watch the float, and
 * low down to look up at a catch or a kite.
 */
type Stood = { up: number; back: number };
const FISHING: Stood = { up: 0.35, back: 4.6 };
const STANDS_BACK: Record<Doing, Stood> = {
  [WAIT]: FISHING,
  [BITE]: FISHING,
  [REEL]: FISHING,
  [HOLD]: { up: -0.4, back: 3.9 },
  [LOOK]: FISHING,
  [LIGHT]: { up: 0.4, back: 4.6 },
  [TOAST]: { up: 0.35, back: 4.3 },
  [SOAK]: { up: 0.35, back: 4.6 },
  [DRINK]: { up: -0.2, back: 4.4 },
  [FLY]: { up: -0.8, back: 6 },
};
/** Which way you are turned to see it all, a little to one side so that you are not in the way yourself. */
function bestSeen(s: Stand, me: Spot | null) {
  if (s.kind === 'kite') return Math.atan2(-DOWNWIND[0], -DOWNWIND[1]) + 0.12;
  return (me ? facing(s, me) : s.yaw) + 0.42;
}

export class Camera {
  private readonly now = { yaw: 0, pitch: 0, roll: 0, up: 0, back: 0 };
  /** Handed out in turn, as whoever is given one goes by the last to tell how far it has turned since. */
  private readonly given = [{ ...this.now }, { ...this.now }];
  /** How far it means to turn and tilt in all. */
  private readonly aim = { yaw: 0, pitch: 0 };
  /** It has been looked through since you began. */
  private used = false;

  /** You have just begun something. */
  begin(u: Use, s: Stand, world: World | null, me: Spot | null) {
    const stood = STANDS_BACK[u.what];
    if (s.float) {
      const [turn, tilt] = (world && watching(world, s, stood)) ?? [0, 0];
      this.aim.yaw = angle(s.yaw + turn - u.yaw);
      this.aim.pitch = tilt - u.pitch;
    } else {
      this.aim.yaw = angle(bestSeen(s, me) - u.yaw);
      this.aim.pitch = 0;
    }
    this.used = false;
    Object.assign(this.now, stood, { yaw: 0, pitch: 0 });
  }
  step(dt: number, what: Doing) {
    if (!this.used) return;
    const { now, aim } = this;
    const by = still() ? 1 : 1 - Math.exp(-dt * 4);
    const { up, back } = STANDS_BACK[what];
    now.yaw += (aim.yaw - now.yaw) * by;
    now.pitch += (aim.pitch - now.pitch) * by;
    now.up += (up - now.up) * by;
    now.back += (back - now.back) * by;
  }
  look(): Aloft {
    this.used = true;
    this.given.reverse();
    return Object.assign(this.given[0], this.now);
  }
}
