// The camera itself: where it is, which way it looks and how wide, and what it was last following.
import type { PerspectiveCamera } from 'three';
import { angle, clamp } from '../../../kit/math.ts';

export type Place = { x: number; y: number; z: number };
/** The ways of following someone that go on from where they were a frame before. */
type Following = 'behind' | 'front' | 'abreast';

/** How wide it usually sees, up and down, in degrees. */
export const FOV = 57;

export class Lens {
  /**
   * Where it is and which way it looks. `lean` is how far it is tilted, or for a shot that goes along beside a plane,
   * which way it takes that to be going.
   */
  readonly at = { x: 0, y: 90, z: 620, yaw: 0, pitch: -0.1, lean: 0, fov: FOV };
  readonly cam: PerspectiveCamera;
  private how: Following | null = null;
  private who = 0;
  /** Until there is somebody to look at it looks up the fjord, or it would be in the ground. */
  constructor(cam: PerspectiveCamera) {
    this.cam = cam;
    this.put(this.at.pitch, this.at.yaw, 0);
  }
  get aspect() {
    return this.cam.aspect;
  }
  /** Whether it was following them like this already, and has only to go on. */
  follows(how: Following, who = 0) {
    return this.how === how && this.who === who;
  }
  follow(how: Following, who = 0) {
    this.how = how;
    this.who = who;
  }
  /** Whatever comes next, it goes there at once. */
  cut() {
    this.how = null;
  }
  move({ x, y, z }: Place) {
    this.at.x = x;
    this.at.y = y;
    this.at.z = z;
  }
  /** Has the camera look this way from where it is now. */
  put(pitch: number, yaw: number, lean: number) {
    const { at, cam } = this;
    cam.fov = at.fov;
    cam.position.set(at.x, at.y, at.z);
    cam.rotation.order = 'YXZ';
    cam.rotation.set(pitch, yaw, lean);
  }
  /** Looks straight at something, turning no faster than is comfortable unless it has just cut there. */
  aim(dt: number, { x, y, z }: Place, fresh: boolean, rate: number) {
    const { at } = this;
    const yaw = Math.atan2(at.x - x, at.z - z);
    const pitch = Math.atan2(y - at.y, Math.hypot(x - at.x, z - at.z));
    const part = fresh ? 1 : 1 - Math.exp(-dt * rate);
    at.yaw += angle(yaw - at.yaw) * part;
    at.pitch += (pitch - at.pitch) * part;
    this.put(at.pitch, at.yaw, 0);
  }
}

/** From 0 to 1 without a jerk at either end. */
export const smooth = (t: number) => {
  t = clamp(t, 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
};
/** The tangent of half the angle it sees up and down. */
export const halfHeight = (fov: number) => Math.tan(((fov / 2) * Math.PI) / 180);
