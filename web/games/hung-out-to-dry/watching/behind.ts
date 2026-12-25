// Behind a plane, as it is flown. It comes in closer, or goes up over a rock, well before it has to, so that it is never
// thrown.
import * as land from '../land.ts';
import * as physics from '../physics.ts';
import type { Drawn } from '../flying/drawn.ts';
import { FOV, smooth, type Lens, type Place } from './lens.ts';
import { Rim } from './rim.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { angle, clamp } from '../../../kit/math.ts';

/**
 * Where the camera is from the plane, how quickly it follows, how much of the plane's lean and pitch it shares, and how
 * far down it looks.
 */
const BACK = 23;
const UP = 5.4;
const FOLLOW = 7;
const TILT = 0.07;
const NOD = 0.42;
const DOWN = 0.14;
/** How much wider it sees while they boost, in degrees. */
const FOV_BOOST = 8;
/**
 * How many seconds ahead it looks for what will be in its way, by when it wants to be clear of that, and how much of
 * the way in it comes in a second.
 */
const SOON = 0.7;
const BY = 0.2;
const CLOSE = 1.2;
/** It comes no nearer than this much of the way back, and tries for more in steps of so much. */
const NEAREST = 0.25;
const NEARER = 0.08;
/** How much room it wants over the ground. */
const OVER = 1.6;

/** Goes to where it should be without ever starting or stopping short. */
class Glide {
  at: number;
  private speed = 0;
  /** How quickly it goes. */
  private pull: number;
  constructor(at: number, pull: number) {
    this.at = at;
    this.pull = pull;
  }
  set(to: number) {
    this.at = to;
    this.speed = 0;
  }
  to(to: number, dt: number) {
    const off = this.at - to;
    const k = (this.speed + this.pull * off) * dt;
    const left = Math.exp(-this.pull * dt);
    this.at = to + (off + k) * left;
    this.speed = (this.speed - this.pull * k) * left;
  }
  /** No lower than this, whatever it takes. */
  least(to: number, dt: number) {
    if (this.at >= to) return;
    this.speed = dt ? clamp((to - this.at) / dt, 0, 20) : 0;
    this.at = to;
  }
}
/** How much air there is under a place, beyond so much. */
const over = (p: Place, room: number) => p.y - land.surface(p.x, p.z) - room;

export class Behind {
  private lens: Lens;
  /** How much of the way back it is, and how much higher than it would be. */
  private room = new Glide(1, 9);
  private lift = new Glide(0, 9);
  private rim = new Rim();
  /** How far behind the plane it would be, and how far to the right of that, now. */
  private back = 0;
  private right = 0;
  /** What `stand` last worked out. */
  private spot: Place = { x: 0, y: 0, z: 0 };
  constructor(lens: Lens) {
    this.lens = lens;
  }

  frame(dt: number, plane: Drawn, who: number, fast: boolean, hoop: land.Spot) {
    const { lens, room, lift } = this;
    const { at, aspect } = lens;
    const cut = !lens.follows('behind', who) || !dt;
    lens.follow('behind', who);
    this.turn(dt, plane, cut);
    // Tall screens see less to the sides, so they stand further off.
    this.back = BACK / Math.sqrt(clamp(aspect / 1.5, 0.55, 1));
    this.right = clamp(1 - aspect, 0, 0.5) * 6;
    this.comeIn(dt, plane, cut);
    Object.assign(at, this.stand(plane, 0, room.at));
    at.y += lift.at;
    const from = Math.atan2(at.x - plane.x, at.z - plane.z);
    this.rim.keepOff(at, plane, hoop, dt, cut);
    // A tall screen sees so little to the sides that it turns to them as it goes round, or they would be out of sight.
    const turn = angle(Math.atan2(at.x - plane.x, at.z - plane.z) - from) * clamp(1.5 - aspect, 0, 0.9);
    at.fov += (FOV + (fast && !still() ? FOV_BOOST : 0) - at.fov) * (1 - Math.exp(-dt * 5));
    lens.put(at.pitch - DOWN - Math.atan2(lift.at, this.back * room.at) * 0.7, at.yaw + turn, at.lean);
  }
  /** Looks where they go, a little after them. */
  private turn(dt: number, plane: Drawn, cut: boolean) {
    const { at } = this.lens;
    const part = cut ? 1 : 1 - Math.exp(-dt * FOLLOW);
    at.yaw += angle(plane.yaw - at.yaw) * (cut ? 1 : 1 - Math.exp(-dt * (FOLLOW * 0.75)));
    at.pitch += (plane.pitch * NOD - at.pitch) * part;
    at.lean += ((still() ? 0 : (plane.w / physics.TURN) * TILT) - at.lean) * part;
  }
  /** Where it would be in so many seconds, going on as they are, so much of the way back. */
  private stand(plane: Drawn, seconds: number, part: number): Place {
    const { spot, back, right } = this;
    const { at } = this.lens;
    const nod = Math.cos(at.pitch);
    const dip = Math.sin(at.pitch);
    const go = plane.v * seconds;
    const flat = Math.cos(plane.pitch) * go;
    const yaw = at.yaw + plane.w * seconds;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const level = nod * back + dip * UP;
    spot.x = plane.x - Math.sin(plane.yaw) * flat + (sin * level + cos * right) * part;
    spot.y = plane.y + Math.sin(plane.pitch) * go + (nod * UP - dip * back) * part;
    spot.z = plane.z - Math.cos(plane.yaw) * flat + (cos * level - sin * right) * part;
    return spot;
  }
  /** How much of the way back there is room for in so many seconds. */
  private free(plane: Drawn, seconds: number) {
    let part = 1;
    for (; part > NEAREST; part -= NEARER) {
      const p = this.stand(plane, seconds, part);
      if (over(p, 2) <= 0 || land.blocked(p.x, p.y, p.z, 1.2)) continue;
      const between = part * 0.6;
      if (between < 0.2 || over(this.stand(plane, seconds, between), 0.8) > 0) break;
    }
    return part;
  }
  /** Closer in, or higher, if the ground or something built is in the way of it, or soon will be. */
  private comeIn(dt: number, plane: Drawn, cut: boolean) {
    const { room, lift } = this;
    // Whatever is beyond where they would crash, they will steer clear of.
    let soon = 0;
    while (!cut && soon < SOON && over(this.stand(plane, soon + 0.05, 0), 1) > 0) soon += 0.05;
    let part = 1;
    for (let t = 0; t <= soon; t += 0.05) part = Math.min(part, this.free(plane, t) + Math.max(0, t - BY) * CLOSE);
    if (cut) room.set(part);
    else room.to(part, dt);
    let up = 0;
    for (let t = 0; t <= soon; t += 0.02)
      up = Math.max(up, -over(this.stand(plane, t, room.at), OVER) * smooth((SOON - t) / (SOON - BY)));
    if (cut) {
      lift.set(up);
    } else {
      lift.to(up, dt);
      lift.least(-over(this.stand(plane, 0, room.at), OVER), dt);
    }
  }
}
