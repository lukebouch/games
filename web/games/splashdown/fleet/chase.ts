// The camera behind whatever you drive: it comes round with that, but only once you have done looking about for
// yourself, and stands as high as there is room.
import { still } from '../../../kit/canvas/motion.ts';
import { angle, clamp } from '../../../kit/math.ts';
import { cast, type World } from '../../../engine/world.ts';
import type { Stage } from '../parts.ts';
import type { Aloft } from '../screen/given.ts';
import type { Craft } from './drive.ts';
import type { Ship } from './ships.ts';

/**
 * Where it is for whoever drives each: how far over their eye, and how far back, and further the faster it goes.
 */
const STANDS: Record<Craft, readonly [up: number, back: number]> = {
  cart: [1.3, 5.4],
  buggy: [1.4, 5.8],
  jetski: [1.4, 5.6],
  speedboat: [1.9, 8.2],
  sub: [2, 8.4],
  pedalo: [1.6, 6],
  carpet: [1.9, 7],
};
/** Shares of its height that it tries, from the lowest. */
const RISES = [0, 0.25, 0.6, 1];
/** How high the eye is over their feet, and how much room it keeps from what is about it, in metres. */
const EYE = 1.65;
const ROOM = 0.4;
/** Seconds after looking about for themselves that the view begins to come round again, and that it takes to. */
const WAITS = 0.8;
const COMES = 0.7;

export class Chase {
  private readonly stage: Stage;
  /** How far it has turned with what they drive, which way they looked, and how much of that was our doing. */
  private round = 0;
  private looked = 0;
  private ours = 0;
  /** When they last looked round for themselves, and since when they have been in it. */
  private free = -9;
  private since = 0;
  private high = 0;
  /** Two, turn about, as the last one is compared with the next. */
  private camera = { yaw: 0, roll: 0, up: 0, back: 0 };
  private spare = { ...this.camera };

  constructor(stage: Stage) {
    this.stage = stage;
  }
  /** Turns the view after the one they drive, or null, at `time` seconds. */
  turn(ship: Ship | null, time: number, since: number, dt: number) {
    const look = this.stage.field.cam.rotation.y;
    this.since = since;
    if (ship) {
      if (Math.abs(angle(look - this.looked - this.ours)) > 0.006 && time - since > 0.2) this.free = time;
      const eases = clamp((time - this.free - WAITS) / COMES, 0, 1);
      const goes = clamp(Math.abs(ship.speed) / 3 + (time - since < 1.2 ? 1 : 0), 0, 1);
      const rate = (still() ? 9 : 3.4) * goes * eases;
      this.ours = angle(ship.yaw - look) * (1 - Math.exp(-dt * rate));
      this.round = angle(this.round + this.ours);
    } else {
      this.ours = 0;
      this.free = -9;
    }
    this.looked = look;
  }
  /** Where it is now. `dt` is how long this frame took. */
  place(w: World, ship: Ship, time: number, dt: number): Aloft {
    const { rotation } = this.stage.field.cam;
    const [up, back] = STANDS[ship.kind];
    const { x, z } = ship.at[0];
    const y = ship.at[0].y + EYE;
    const far = back + Math.min(3, Math.abs(ship.speed) * 0.09);
    const flat = Math.cos(rotation.x);
    const dx = Math.sin(rotation.y) * flat;
    const dy = -Math.sin(rotation.x);
    const dz = Math.cos(rotation.y) * flat;
    // Coming out from under an awning it would look down on that, so it stays as low as it must to see them till it is
    // out as well.
    const roof = cast(w, x, y, z, 0, 1, 0, up + ROOM);
    const over = roof ? Math.max(0, roof.dist - ROOM) : up;
    let best = -1;
    // Nor does it go up past the edge of it, only as far as all is clear on the way there.
    for (const share of RISES) {
      if (!cast(w, x, y + share * over, z, dx, dy, dz, far + ROOM)) best = share * over;
      else if (best >= 0) break;
    }
    if (best < 0) best = over;
    this.high += (best - this.high) * (this.since === time ? 1 : 1 - Math.exp(-dt * (best < this.high ? 14 : 3)));
    [this.camera, this.spare] = [this.spare, this.camera];
    this.camera.yaw = this.round;
    this.camera.roll = still() ? 0 : ship.roll * 0.3;
    this.camera.up = Math.min(this.high, over);
    this.camera.back = far;
    return this.camera;
  }
}
