// Walks a body along a way by giving the controls for each tick, like a player would.
import type { Body } from '../body.ts';
import { CROUCH as HOLD_CROUCH, IDLE, JUMP as HOLD_JUMP, tidy, type Control } from '../control.ts';
import { CROUCH, TUCK } from '../numbers.ts';
import type { Ladder } from '../world.ts';
import { foot, nodeAt, type Nav } from './graph.ts';
import { path } from './path.ts';
import type { Way } from './search.ts';

/** Further than this from the next way, a walker heads straight at it. */
const STRAIGHT = 0.7;
/** After this many ticks without getting anywhere they back off and think again. */
const PATIENCE = 60;

const flatFar = (to: Way, b: Body) => Math.hypot(to.x - b.x, to.z - b.z);

/** How hard to make for the next way: hardest on a ladder or in the air, and softest where there is an edge near. */
function eagerness(b: Body, next: Way, careful: boolean) {
  if (next.ladder || (next.by === 'jump' && !b.ground)) return 10;
  return careful ? 2.5 : 8;
}

/** Pass a yaw to look somewhere else on the way, and add buttons and pitch as you please. */
export class Walker {
  readonly nav: Nav;
  /** What is left of the way. */
  ways: Way[] = [];
  protected goal = -1;
  /** How near they have got to the next way, and for how many ticks they have got no nearer. */
  private best = Infinity;
  private slow = 0;
  /** Ticks left of backing off, and how many times they have had to. */
  private back = 0;
  private tries = 0;
  /** The way they last went through. */
  private last = { x: 0, z: 0 };
  /** Where they are heading this tick, and what they hold down. */
  private aimX = 0;
  private aimZ = 0;
  private buttons = 0;

  constructor(nav: Nav) {
    this.nav = nav;
  }
  get arrived() {
    return this.goal >= 0 && !this.ways.length;
  }
  /** False if there is no way there. */
  go(b: Body, x: number, y: number, z: number): boolean {
    return this.goTo(b, nodeAt(this.nav, x, y, z));
  }
  goTo(b: Body, node: number): boolean {
    return this.set(b, node, path(this.nav, nodeAt(this.nav, b.x, b.y, b.z), node));
  }
  protected set(b: Body, node: number, ways: Way[] | null): boolean {
    this.goal = ways ? node : -1;
    this.ways = ways ?? [];
    this.best = Infinity;
    this.slow = 0;
    this.last = { x: b.x, z: b.z };
    return !!ways;
  }

  control(b: Body, yaw?: number): Control {
    this.passThrough(b);
    const next = this.ways[0];
    if (!next) return tidy({ ...IDLE, yaw: yaw ?? 0 });
    const far = flatFar(next, b);
    const rung = next.ladder && b.y < next.ladder.y1 - 0.1 ? next.ladder : null;
    this.aim(b, next, rung);
    this.notice(b, next, far);
    if (this.back > 0) this.backOff(b);

    // That may have found them another way.
    const after = this.ways[1];
    const careful = next.by !== 'walk' || after?.by !== 'walk';
    this.press(b, next, after, far);

    let wx = this.aimX - b.x;
    let wz = this.aimZ - b.z;
    if (careful || rung || this.back > 0 || far < STRAIGHT) {
      // Harder while crouched, which is slow, or an edge is never quite stepped off.
      const push = this.buttons & HOLD_CROUCH && b.ground ? TUCK / CROUCH : 1;
      const hard = eagerness(b, next, careful);
      // Each axis by itself, so being a hair out of line with a gap is soon put right.
      wx = pull(wx, hard, push);
      wz = pull(wz, hard, push);
    } else {
      // On foot along a long stretch, straight at it rather than first one way and then the other.
      const l = Math.hypot(wx, wz);
      wx /= l;
      wz /= l;
    }
    const len = Math.hypot(wx, wz);
    const look = yaw ?? (this.slow > 10 || !len ? 0 : Math.atan2(-wx, -wz));
    if (len > 1) {
      wx /= len;
      wz /= len;
    }
    const s = Math.sin(look);
    const c = Math.cos(look);
    return tidy({ b: this.buttons, side: wx * c - wz * s, fwd: -wx * s - wz * c, yaw: look, pitch: 0 });
  }

  /** Ducks for what is low and jumps for a jump, a little before getting there. */
  private press(b: Body, next: Way, after: Way | undefined, far: number) {
    if (next.low || (after?.low && far < 0.6)) this.buttons |= HOLD_CROUCH;
    if (next.by === 'jump' && b.ground && far < 1.2) this.buttons |= HOLD_JUMP;
  }

  /** Lets go of the ways they have got to: through corners a little early, but exactly onto the far side of a jump. */
  private passThrough(b: Body) {
    for (let next = this.ways[0]; next; next = this.ways[0]) {
      const walking = next.by === 'walk';
      const near = this.ways[1]?.by === 'walk' ? 0.18 : 0.08;
      const there = flatFar(next, b) < near && Math.abs(next.y - b.y) < (walking ? 0.6 : 0.3);
      if (!there || !(b.ground || walking)) return;
      this.last = next;
      this.ways.shift();
      this.best = Infinity;
      this.slow = 0;
    }
  }

  private aim(b: Body, next: Way, rung: Ladder | null) {
    this.aimX = next.x;
    this.aimZ = next.z;
    this.buttons = 0;
    if (rung) {
      // Line up with the rungs, then lean on them.
      const [x, z] = foot(rung);
      const linedUp = (rung.nx ? Math.abs(b.z - z) : Math.abs(b.x - x)) < 0.15;
      this.aimX = x - (linedUp ? rung.nx : 0);
      this.aimZ = z - (linedUp ? rung.nz : 0);
    }
    if (next.by === 'lift') {
      // Up or down until level with the floor wanted, and there it stops by itself.
      if (b.y < next.y - 0.05) this.buttons = HOLD_JUMP;
      else if (b.y > next.y + 0.05) this.buttons = HOLD_CROUCH;
    } else if (next.by === 'drop' && b.y > next.y + 0.1) {
      if (b.climb) {
        this.buttons = HOLD_CROUCH;
        this.aimX = b.x;
        this.aimZ = b.z;
      } else if (b.ground) {
        // Past the edge, or they would stop on it.
        this.aimX += Math.sign(Math.round((next.x - this.last.x) * 4)) * 0.2;
        this.aimZ += Math.sign(Math.round((next.z - this.last.z) * 4)) * 0.2;
      }
    }
  }

  /** Keeps count of how long they have been getting nowhere. */
  private notice(b: Body, next: Way, far: number) {
    const gap = far + Math.abs(next.y - b.y) * 0.5;
    if (gap < this.best - 0.02) {
      this.best = gap;
      this.slow = 0;
    } else if (++this.slow > PATIENCE) {
      this.back = 8 + (++this.tries % 5) * 6;
      this.slow = 0;
    }
  }
  private backOff(b: Body) {
    if (--this.back === 0 && this.goal >= 0) {
      // In the air there may be nowhere to start from, and then they keep to the way they had until they land.
      const { goal, ways } = this;
      if (!this.goTo(b, goal)) {
        this.goal = goal;
        this.ways = ways;
      }
    }
    this.aimX = 2 * b.x - this.aimX;
    this.aimZ = 2 * b.z - this.aimZ;
  }
}
const pull = (d: number, hard: number, push: number) =>
  Math.abs(d) < 1e-4 ? 0 : Math.sign(d) * Math.max(0.02 * push, Math.min(1, Math.abs(d) * hard * push));
