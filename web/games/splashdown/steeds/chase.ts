// The camera behind whatever you ride, and the eyes you see out of from its saddle.
import { still } from '../../../kit/canvas/motion.ts';
import { clamp } from '../../../kit/math.ts';
import { cast, type World } from '../../../engine/world.ts';
import type { Spot, Stage } from '../parts.ts';
import type { Aloft } from '../screen/given.ts';
import type { Beast, Beasts } from './beasts.ts';
import { SPEC, type Name } from './kinds.ts';
import type { Looks } from './looks.ts';
import { seated } from './rider.ts';
import { HIPS } from './step.ts';
import { DOWN } from './swings.ts';

/** Where the camera is for whoever rides each: how far over their eye, and how far back. */
const STANDS: Record<Name, readonly [up: number, back: number]> = {
  horse: [0.95, 6],
  bison: [1.05, 6.7],
  ostrich: [0.95, 5.9],
  tortoise: [1.05, 5.8],
  moose: [1.05, 6.9],
  dolphin: [1.25, 6.2],
};
/** How high the eye is over their feet, and how much room the camera keeps from what is about it, in metres. */
const EYE = 1.65;
const ROOM = 0.4;
/** Further from their eye than this, in metres, the camera sees them from outside. */
const OUTSIDE = 0.75;
/** How far the calm height below may be from its own, in metres. */
const SMOOTHS = 0.45;

export class Chase {
  private readonly stage: Stage;
  private readonly beasts: Beasts;
  private readonly looks: Looks;
  /** Since when they have been on it, how high it goes along over the rough, and how high and far back the camera is. */
  private since = -99;
  private calm = 0;
  private high = 0;
  private back = 0;
  /** Where the eye and the saddle last were, and where they are as seen out of their own eyes. */
  private readonly eye: Spot = { x: 0, y: 0, z: 0 };
  private readonly last: Spot = { x: 0, y: 0, z: 0 };
  private readonly inside: Spot = { x: 0, y: 0, z: 0 };
  /** Two, turn about, as the last one is compared with the next. */
  private camera = { yaw: 0, roll: 0, up: 0, back: 0 };
  private spare = { ...this.camera };

  constructor(stage: Stage, beasts: Beasts, looks: Looks) {
    this.stage = stage;
    this.beasts = beasts;
    this.looks = looks;
  }
  /** Seconds since they got on. */
  get ridden(): number {
    return this.beasts.time - this.since;
  }
  /** They have just got on that one. */
  start(b: Beast) {
    this.since = this.beasts.time;
    this.calm = b.y;
  }
  /** They have just got off, and are at `m`. */
  stop(m: Spot) {
    this.beasts.swings.start(DOWN, this.beasts.time, this.last, m);
  }
  /** Goes on with it for a frame. */
  follow(b: Beast, dt: number) {
    this.calm += clamp(b.y - this.calm, -60 * dt, 60 * dt) * (1 - Math.exp(-dt * 9));
    this.calm = clamp(this.calm, b.y - SMOOTHS, b.y + SMOOTHS);
    this.last.x = b.at.x;
    this.last.y = b.at.y;
    this.last.z = b.at.z;
  }

  /** Whether they see themselves, by where the camera was last. */
  outside(): boolean {
    const c = this.stage.field.cam.position;
    return Math.hypot(c.x - this.eye.x, c.y - this.eye.y, c.z - this.eye.z) > OUTSIDE;
  }
  private seen(at: Spot): Spot {
    this.eye.x = at.x;
    this.eye.y = at.y + EYE;
    this.eye.z = at.z;
    return at;
  }
  /** Where they are in the saddle. */
  saddle(b: Beast): Spot {
    const { inside, beasts, stage } = this;
    if (this.outside()) return this.seen(b.at);
    // Out of their own eyes the saddle rocks them only a little, and what it goes over jolts them less than it does its
    // feet.
    const look = this.looks.of(b, beasts.time, stage.now());
    look.go *= still() ? 0 : 0.3;
    look.tilt *= 0.4;
    seated(b.kind, b, look, b.yaw, inside);
    inside.y += this.calm - b.y;
    beasts.swings.bring(stage.myId, beasts.time, inside, b);
    return this.seen(inside);
  }
  /** Where they are on their way down from the saddle to their feet, or null once they are there. */
  down(): Spot | null {
    const { eye, stage, beasts } = this;
    const { foot, swings, time } = beasts;
    const m = stage.me();
    eye.x = foot.x;
    eye.y = foot.y;
    eye.z = foot.z;
    if (m && !m.drive && !m.seat && !m.rail && swings.bring(DOWN, time, eye, foot)) return eye;
    swings.stop(DOWN);
    return null;
  }
  /** Where the camera is now. `dt` is how long this frame took. */
  place(w: World, b: Beast, dt: number): Aloft {
    const { rotation } = this.stage.field.cam;
    const [up, far] = STANDS[b.kind];
    const { x, z } = b.at;
    const y = b.at.y + EYE;
    const fresh = this.ridden === 0;
    const roof = cast(w, x, y, z, 0, 1, 0, up + ROOM);
    const over = roof ? Math.max(0, roof.dist - ROOM) : up;
    this.high = fresh ? over : this.high + (over - this.high) * (1 - Math.exp(-dt * (over < this.high ? 12 : 3)));
    // Drawn in by whatever gets between them, and only slowly out again, so that it doesn't jump about among trees.
    const flat = Math.cos(rotation.x);
    const dx = Math.sin(rotation.y) * flat;
    const dy = -Math.sin(rotation.x);
    const dz = Math.cos(rotation.y) * flat;
    const wants = far + clamp(Math.abs(b.v) * 0.09, 0, 1.2);
    const hit = cast(w, x, y + this.high, z, dx, dy, dz, wants + ROOM);
    const room = hit ? Math.max(0.6, hit.dist - ROOM) : wants;
    this.back = fresh ? room : this.back + (room - this.back) * (1 - Math.exp(-dt * (room < this.back ? 16 : 2)));
    [this.camera, this.spare] = [this.spare, this.camera];
    // It goes along over the rough, and lets the rider bob.
    this.camera.yaw = 0;
    this.camera.roll = still() ? 0 : -b.lean * 0.35;
    this.camera.up = Math.max(0, this.high + this.calm + SPEC[b.kind].seat[1] - HIPS - b.at.y);
    this.camera.back = this.back;
    return this.camera;
  }
}
