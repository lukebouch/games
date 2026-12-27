// A look round your plane, or your pilot after a crash, for as long as it is asked for. The camera goes round them from
// wherever it would be, and back there afterwards.
import * as land from '../land.ts';
import type { Lens, Place } from './lens.ts';
import { angle, clamp } from '../../../kit/math.ts';

/** Radians for each pixel the mouse moves. */
const TURN = 0.004;
/** How far up and down it goes, as angles from level, and how quickly it goes back. */
const LOW = -1.2;
const HIGH = 1.4;
const RETURN = 9;
/** It comes no nearer than this much of the way out, and tries for more in steps of so much. */
const NEAREST = 0.25;
const NEARER = 0.05;
/** How much room it wants over the ground, and round it. */
const OVER = 1.6;
const ROOM = 1.2;

export class Glance {
  /** It is asked for now. */
  held = false;
  private lens: Lens;
  /** How far round and up it has gone. */
  private yaw = 0;
  private up = 0;
  /** How much of the way out there is room for. */
  private room = 1;
  /** Where the camera would have been: x, y, z, yaw and pitch, and how it was turned. */
  private was: { at: [number, number, number, number, number]; turned: [number, number, number] } | null = null;
  constructor(lens: Lens) {
    this.lens = lens;
  }
  /** The mouse went this far, in pixels. */
  turn(x: number, y: number) {
    this.yaw = angle(this.yaw - x * TURN);
    this.up = clamp(this.up + y * TURN, LOW - HIGH, HIGH - LOW);
  }
  /** Puts the camera back where it would have been, for whatever goes on from there. */
  undo() {
    if (!this.was) return;
    const { at, cam } = this.lens;
    const [x, y, z, yaw, pitch] = this.was.at;
    Object.assign(at, { x, y, z, yaw, pitch });
    cam.position.set(x, y, z);
    cam.rotation.set(...this.was.turned);
    this.was = null;
  }
  /** `round` is what it looks at, if there is anything to look round. */
  frame(dt: number, round: Place | null) {
    if (!round) this.yaw = this.up = 0;
    if (!this.held) {
      const left = Math.exp(-dt * RETURN);
      this.yaw *= left;
      this.up *= left;
      if (Math.hypot(this.yaw, this.up) < 1e-3) this.yaw = this.up = 0;
    }
    if (!round || (!this.yaw && !this.up)) {
      this.room = 1;
      return;
    }
    this.go(dt, round);
  }
  private go(dt: number, round: Place) {
    const { at, cam } = this.lens;
    const { rotation } = cam;
    this.was = { at: [at.x, at.y, at.z, at.yaw, at.pitch], turned: [rotation.x, rotation.y, rotation.z] };
    const x = at.x - round.x;
    const y = at.y - round.y;
    const z = at.z - round.z;
    const far = Math.hypot(x, y, z) || 1e-3;
    const from = Math.asin(y / far);
    const way = Math.atan2(x, z) + this.yaw;
    // What is past the end of its reach isn't kept, or it would have to be undone before it came back.
    const wanted = clamp(from + this.up, Math.min(LOW, from), Math.max(HIGH, from));
    this.up = wanted - from;
    let part = 1;
    while (part > NEAREST && !clear(round, way, wanted, far * part)) part -= NEARER;
    this.room += (part - this.room) * (1 - Math.exp(-dt * (part < this.room ? 16 : 4)));
    const off = far * this.room;
    const up = overGround(round, way, wanted, off);
    Object.assign(at, stand(round, way, up, off));
    at.y = Math.max(at.y, land.surface(at.x, at.z) + OVER);
    at.yaw += this.yaw;
    at.pitch += from - up;
    cam.position.set(at.x, at.y, at.z);
    rotation.y += this.yaw;
    rotation.x += from - up;
  }
}

const stand = (round: Place, way: number, up: number, off: number): Place => ({
  x: round.x + Math.sin(way) * Math.cos(up) * off,
  y: round.y + Math.sin(up) * off,
  z: round.z + Math.cos(way) * Math.cos(up) * off,
});
/** As far up as was asked for, or as it takes to be over the ground there. */
function overGround(round: Place, way: number, up: number, off: number) {
  for (let i = 0; i < 3; i++) {
    const p = stand(round, way, up, off);
    const least = land.surface(p.x, p.z) + OVER - round.y;
    if (p.y - round.y >= least) break;
    up = Math.asin(clamp(least / off, -1, Math.sin(HIGH)));
  }
  return up;
}
/** Whether there is room for it there, and nothing between. */
function clear(round: Place, way: number, wanted: number, off: number) {
  const up = overGround(round, way, wanted, off);
  const p = stand(round, way, up, off);
  if (p.y < land.surface(p.x, p.z) + OVER * 0.5 || land.blocked(p.x, p.y, p.z, ROOM)) return false;
  for (const f of [0.4, 0.6, 0.8]) {
    const q = stand(round, way, up, off * f);
    if (q.y < land.surface(q.x, q.z) || land.blocked(q.x, q.y, q.z, 0)) return false;
  }
  return true;
}
