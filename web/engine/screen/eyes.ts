// The camera and your own eye, which are in one place until you see yourself from outside, and looking down a gun.
import { BEHIND, FACING, FIRST, INSIDE, place, roomFor, type Solid } from '../behind.ts';
import type { World } from '../world.ts';
import { still } from '../../kit/canvas/motion.ts';
import { clamp } from '../../kit/math.ts';
import type { Feel } from './feel.ts';

export type Spot = { x: number; y: number; z: number };
export type View = Spot & { yaw: number; pitch: number };
type Put = (x: number, y: number, z: number) => void;
/** `fov` is how far across it sees, in degrees. */
type Lens = { fov: number; position: { set: Put }; rotation: { z: number; set: Put } };

/** How fast they bring a scope up, in times a second, and how far up it must be for the glass to fill the screen. */
const RAISE = 7;
const THROUGH = 0.6;
/** Metres a second that the camera goes back by once there is room. */
const EASE_BACK = 9;
/** Seconds that the shot which emptied a scoped gun is given to leave, before it is asked after. */
const LEAVES = 0.3;

export class Eyes {
  readonly cam: View = { x: 0, y: 12, z: 0, yaw: 0, pitch: -0.3 };
  readonly eye: View = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  /** Where you are drawn, at your feet. */
  readonly feet: Spot = { x: 0, y: 0, z: 0 };
  readonly lens: Lens;
  /** From 0 at the hip to 1 looking down it. */
  zoom = 0;
  /** How far the camera is from your eye. */
  back = 0;
  private readonly here: () => boolean;
  /** How many times nearer a scope brings it all. */
  private near = 1;
  /** What was in hand last. */
  private inHand = 0;
  /** Seconds left to stay in the scope after the shot that emptied the gun. */
  private stay = 0;
  /** `here` is whether there is a body of yours to look out of. */
  constructor(lens: Lens, here: () => boolean) {
    this.lens = lens;
    this.here = here;
  }
  /** Looks over a whole field from its edge. */
  overlook({ w, d }: { w: number; d: number }) {
    const size = Math.max(w, d);
    this.cam.x = 0;
    this.cam.z = size * 0.6;
    this.cam.y = size * 0.5;
  }
  /** Whether you are seen from outside. */
  get outside() {
    return this.here() && this.back > INSIDE;
  }
  /** Zoomed in far enough for a scope to show. */
  get magnified() {
    return this.zoom > THROUGH;
  }
  /** Zoomed in, with the camera at your own eye: a scope is never drawn over yourself seen from outside. */
  get scoped() {
    return this.magnified && !this.outside;
  }

  /** Stays in the scope for as long as the last ball flies, though the reload is under way meanwhile. */
  watchShot(seconds: number) {
    this.stay = seconds;
  }
  /**
   * Whether to stay in it still. `up` is that they are looking down that gun and want to, and `flies` is asked whether
   * a ball of its, which flies for `life` seconds, is in the air.
   */
  staying(dt: number, up: boolean, life: number, flies: () => boolean) {
    this.stay = up ? Math.max(0, this.stay - dt) : 0;
    if (this.stay > 0 && this.stay < life - LEAVES && !flies()) this.stay = 0;
    return this.stay > 0;
  }
  /** Brings what is in hand up to the eye, or down again. */
  raise(dt: number, up: boolean, item: number) {
    this.zoom = still() ? +up : clamp(this.zoom + (up ? dt : -dt) * RAISE, 0, 1);
    if (item === this.inHand) return;
    this.inHand = item;
    if (!up) this.zoom = 0;
  }
  /** Sees everything `near` times nearer than at `fov` degrees across, and slows the aim to match. */
  magnify(near: number, fov: number, aim: { scale: number }) {
    this.near = near;
    aim.scale = 1 / near;
    this.lens.fov = (Math.atan(Math.tan((fov * Math.PI) / 360) / near) * 360) / Math.PI;
  }
  /** Your eye is over your feet, looking that way. */
  open(aim: { yaw: number; pitch: number }, feel: Feel, part: number) {
    const { eye, feet } = this;
    eye.x = feet.x;
    eye.y = feet.y + feel.eyeY + feel.climb.at(part) + feel.dip;
    eye.z = feet.z;
    eye.yaw = aim.yaw;
    eye.pitch = aim.pitch;
  }
  /**
   * Puts the camera where `view`, one of VIEWS, shows you from. Down the gun, or through binoculars, it is always your
   * own eye. Walls push the camera in at once, and it eases out again.
   */
  stand(walls: World | Solid, view: number, dt: number) {
    const { eye } = this;
    const most = view === FIRST || (view === FACING && this.zoom > 0) ? 0 : roomFor(walls, eye, view);
    const how = view === FACING && most <= INSIDE ? FIRST : view;
    const room = how === FIRST ? 0 : most * (1 - this.zoom);
    const atOnce = room < this.back || still() || how === FACING;
    this.back = atOnce ? room : Math.min(room, this.back + dt * EASE_BACK);
    place(walls, eye, how === FACING ? FACING : BEHIND, this.back, this.cam);
  }
  /**
   * Turns the lens the way the camera looks. Firing jolts it by `shake`, harder the heavier the gun; mostly up, as the
   * barrel climbs. Down a scope that is magnified, so it is cut back, though not all the way. `roll` leans it over.
   */
  aim(now: number, shake: number, roll = 0) {
    const { cam, lens } = this;
    const j = shake / Math.sqrt(this.near);
    lens.position.set(cam.x, cam.y, cam.z);
    lens.rotation.set(
      cam.pitch + j * (0.7 + 0.3 * Math.sin(now * 97)),
      cam.yaw + j * 0.6 * Math.sin(now * 83 + 1),
      j * 0.8 * Math.sin(now * 71 + 2) - roll,
    );
  }

  /** Where something is on a screen `w` by `h`, in pixels, and how far ahead as `z`. False if it is behind. */
  project(x: number, y: number, z: number, w: number, h: number, out: Spot) {
    const { cam, lens } = this;
    const dx = x - cam.x;
    const dy = y - cam.y;
    const dz = z - cam.z;
    const sy = Math.sin(cam.yaw);
    const cy = Math.cos(cam.yaw);
    const sp = Math.sin(cam.pitch);
    const cp = Math.cos(cam.pitch);
    const right = dx * cy - dz * sy;
    const level = -dx * sy - dz * cy;
    const ahead = level * cp + dy * sp;
    const up = dy * cp - level * sp;
    const lean = lens.rotation.z;
    const cr = Math.cos(lean);
    const sr = Math.sin(lean);
    const k = h / 2 / Math.tan((lens.fov * Math.PI) / 360);
    const q = k / Math.max(0.05, ahead);
    out.x = w / 2 + (right * cr + up * sr) * q;
    out.y = h / 2 - (up * cr - right * sr) * q;
    out.z = ahead;
    return ahead > 0.1;
  }
  /** How many pixels that angle is from the middle of a screen `h` high. */
  across(angle: number, h: number) {
    return (angle * h) / 2 / Math.tan((this.lens.fov * Math.PI) / 360);
  }
}
