// The camera while they are in the air or in something: it stands well back, and turns the view round with it.
import { BEHIND, FIRST, VIEWS } from '../../../engine/behind.ts';
import { MAX_PITCH } from '../../../engine/control.ts';
import { cast } from '../../../engine/world.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { angle, clamp, lerp } from '../../../kit/math.ts';
import type { Aloft as Way } from './given.ts';
import type { Play } from './play.ts';

/** How fast the camera goes out behind them, and comes in again, in times a second. */
const OUT = 3;
const IN = 6;
/** How far it is kept off walls, in metres. */
const CLEAR = 0.4;
/** How much of how far they lean over the view leans, at their own eye and from behind. */
const LEAN = 0.85;
const LEAN_BEHIND = 0.4;

export class Aloft {
  private readonly play: Play;
  /** How they go now, or null on foot. */
  private way: Way | null = null;
  /** How they last went, for the camera to come back in from. */
  private last: Pick<Way, 'up' | 'back'> = { up: 0, back: 0 };
  /** They want to be seen from behind while they do, and how far the camera has gone there from their eye, 0 to 1. */
  private behind = true;
  private away = 0;
  constructor(play: Play) {
    this.play = play;
  }
  /** Changes how they are seen. False on foot. */
  turnView() {
    if (!this.way) return false;
    this.behind = !this.behind;
    this.play.hud.say(VIEWS[this.behind ? BEHIND : FIRST], performance.now() / 1000);
    return true;
  }
  /** They are in the air or in something, and see it with their own eyes. */
  get inside() {
    return !!this.way && !this.behind;
  }

  /** Goes on for a frame, once the island has. */
  frame(dt: number) {
    const { ahead, isle, input } = this.play;
    const was = this.way;
    const way = ahead.me ? (isle.air() ?? null) : null;
    this.way = way;
    // They look about from under it, so it takes the view round with it.
    if (way && was) {
      input.yaw = angle(input.yaw + angle(way.yaw - was.yaw));
      input.pitch = clamp(input.pitch + (way.pitch ?? 0) - (was.pitch ?? 0), -MAX_PITCH, MAX_PITCH);
    }
    if (way) this.last = way;
    else this.behind = true;
    const to = way && !way.only && this.behind ? 1 : 0;
    this.away += (to - this.away) * (still() ? 1 : 1 - Math.exp(-dt * (way ? OUT : IN)));
    if (this.away < 0.01) this.away = 0;
  }
  /**
   * Moves the camera straight behind them and above, so that all of a canopy is in sight. Down the gun it comes in to
   * their own eye, as it does on foot.
   */
  stand() {
    if (!this.away) return;
    const { eyes, match } = this.play;
    const { cam, eye } = eyes;
    const { up, back } = this.last;
    const out = this.away * (1 - eyes.zoom);
    const s = Math.sin(eye.yaw);
    const c = Math.cos(eye.yaw);
    const level = Math.cos(eye.pitch);
    const down = Math.sin(eye.pitch);
    const y = eye.y + up;
    const wall = cast(match.world, eye.x, y, eye.z, s * level, -down, c * level, back + CLEAR);
    const far = wall ? Math.max(0, wall.dist - CLEAR) : back;
    cam.x = lerp(cam.x, eye.x + s * level * far, out);
    cam.y = lerp(cam.y, y - down * far, out);
    cam.z = lerp(cam.z, eye.z + c * level * far, out);
    eyes.back = lerp(eyes.back, far, out);
    if (!this.way) return;
    cam.yaw = eye.yaw;
    cam.pitch = eye.pitch;
  }
  /** How far the view leans over. */
  get roll() {
    if (!this.way || still()) return 0;
    return this.way.roll * lerp(LEAN, LEAN_BEHIND, this.away * (1 - this.play.eyes.zoom));
  }
}
