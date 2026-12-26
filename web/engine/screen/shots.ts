// What is in the air: a copy of every ball that the server says was fired, and your own before it says so.
import { targetOf, type Ball, type Impact, type Target } from '../ball.ts';
import type { Vec } from '../control.ts';
import { EYE, EYE_LOW, PAINT_KEPT } from '../numbers.ts';
import { nearPass } from '../spatial.ts';
import { alreadyDrawn } from '../splat.ts';
import type { Spray } from '../spray.ts';
import { lerp } from '../../kit/math.ts';
import type { Light } from '../../kit/three/boxes.ts';
import { ALIVE, CROUCHED } from '../match/states.ts';
import type { Body } from './bodies.ts';
import type { Spot } from './eyes.ts';
import { whiz } from './gun-sounds.ts';
import type { Mine, Play } from './play.ts';

/** A ball as the server says it was fired, by the control numbered `seq` of `by`, at the end of server tick `tick`. */
export type Fired<Gun extends number = number> = {
  b: number;
  by: number;
  seq: number;
  tick: number;
  at: Vec;
  v: Vec;
  gun: Gun;
  sentry?: 1;
};
export type Shot<B extends Ball = Ball, Gun extends number = number> = {
  /** The server's id for it, 0 until it has given one, or below 0 once it is to be forgotten. */
  b: number;
  by: number;
  seq: number;
  gun: Gun;
  ball: B;
  c: string;
  /** Fired by you, and not by a sentry of yours. */
  mine: boolean;
  sentry: boolean;
  /** Its place among those that left the gun with it. */
  n: number;
  seed: number;
  /** Seconds since it was first drawn. */
  age: number;
  /** Where it was a tick ago, and how far from its place it is drawn until it has caught up with that. */
  px: number;
  py: number;
  pz: number;
  dx: number;
  dy: number;
  dz: number;
  /** It has landed, and is out of sight until the server says so too. */
  spent: boolean;
  /** Where its paint was drawn before the server said. */
  prediction?: Vec;
  /** It has been heard going by. */
  passed?: boolean;
};

/** Ticks that a ball which has landed waits for the server's word, and that one is caught up by at most. */
const WAITS = 60;
const LATE = 30;
/** How far ahead of somebody the end of their gun is, seen from outside, and how high as they stand and crouch. */
const GUN_AHEAD = 0.7;
const OWN_AHEAD = 0.8;
const GUN_UP = 1.25;
const GUN_UP_LOW = 0.85;
/** Further than this from where it was fired, in metres, whoever fired it isn't drawn where they were. */
const ASTRAY = 4;
/** Seconds that a ball takes to come over from the gun it is seen to leave to its true way: yours, and others'. */
const MINE_OVER = 0.11;
const OVER = 0.22;

export const gunHeight = (crouched: boolean) => (crouched ? GUN_UP_LOW : GUN_UP);
/** Where the end of somebody's gun is, near enough. */
export const gunOf = (b: Body): Spot => ({
  x: b.x - Math.sin(b.yaw) * GUN_AHEAD,
  y: b.y + gunHeight(b.crouch > 0.5),
  z: b.z - Math.cos(b.yaw) * GUN_AHEAD,
});

type Used = Pick<Play, 'field' | 'match' | 'bodies' | 'eyes' | 'input' | 'ears'> & { readonly spray: Spray };

export abstract class Shots<B extends Ball, Gun extends number> {
  list: Shot<B, Gun>[] = [];
  protected readonly play: Used;
  /** Those over this many are forgotten, the oldest first. */
  protected abstract readonly most: number;
  /** The balls whose marks are drawn. */
  private readonly painted = new Set<number>();
  private readonly near: Target[] = [];
  constructor(play: Used) {
    this.play = play;
  }
  /** One tick of a ball, which is `restored` if all of that was long ago. */
  protected abstract fly(s: Shot<B, Gun>, restored?: boolean): void;
  protected abstract colour(id: number): string;

  clear() {
    this.list = [];
    this.painted.clear();
  }
  protected add(s: Shot<B, Gun>) {
    this.list.push(s);
    if (this.list.length > this.most) this.list.shift();
    return s;
  }
  tick(ack: number) {
    for (const s of this.list) this.fly(s);
    const over = (s: Shot) => s.b < 0 || (s.spent && !s.b && s.seq <= ack);
    if (this.list.some(over)) this.list = this.list.filter(s => !over(s));
  }

  // ---- fired ----

  /** One of yours, at once. The rest of what left the gun with it is numbered on from 0. */
  fire(ball: B, m: Mine, gun: Gun, seq: number, n = 0) {
    const { match, eyes, input } = this.play;
    const s = this.add({
      b: 0,
      by: match.myId,
      seq,
      gun,
      ball,
      c: this.colour(match.myId),
      mine: true,
      sentry: false,
      n,
      seed: seq + n,
      age: 0,
      px: ball.x,
      py: ball.y,
      pz: ball.z,
      dx: 0,
      dy: 0,
      dz: 0,
      spent: false,
    });
    if (eyes.outside) {
      s.dx = -Math.sin(input.yaw) * OWN_AHEAD;
      s.dz = -Math.cos(input.yaw) * OWN_AHEAD;
      s.dy = gunHeight(m.crouch) - (m.crouch ? EYE_LOW : EYE) + Math.sin(input.pitch) * 0.6;
    }
    return s;
  }
  /** The server says that the `seq`th control of yours fired it. False if it was never drawn. */
  protected answered(e: Fired) {
    let known = false;
    if (e.by !== this.play.match.myId || e.sentry) return false;
    for (const s of this.list) {
      if (s.b || s.seq !== e.seq) continue;
      s.b = e.b + s.n;
      known = true;
    }
    return known;
  }
  /** One of somebody else's, brought up to where it has got to since, by `most` ticks at most. */
  protected put(e: Fired<Gun>, ball: B, n: number, restored: boolean, most = LATE) {
    const { match } = this.play;
    const s = this.add({
      b: e.b + n,
      by: e.by,
      seq: e.seq,
      gun: e.gun,
      ball,
      c: this.colour(e.by),
      mine: e.by === match.myId && !e.sentry,
      sentry: !!e.sentry,
      n,
      seed: e.b + n,
      age: 0,
      px: ball.x,
      py: ball.y,
      pz: ball.z,
      dx: 0,
      dy: 0,
      dz: 0,
      spent: false,
    });
    for (let left = Math.min(most, Math.floor(match.tickNow() - e.tick)); left > 0 && !s.spent; left--)
      this.fly(s, restored);
    return s;
  }
  /** It comes from the gun of whoever fired it, wherever they are drawn by now. */
  protected comeFrom(s: Shot, e: Fired) {
    const b = e.sentry ? undefined : this.play.bodies.get(e.by);
    const [x, y, z] = e.at;
    const gun = b?.shown ? gunOf(b) : { x, y: y - 0.2, z };
    if (Math.hypot(gun.x - x, gun.y - y, gun.z - z) >= ASTRAY) return;
    s.dx = gun.x - s.ball.x;
    s.dy = gun.y - s.ball.y;
    s.dz = gun.z - s.ball.z;
  }

  // ---- landed ----

  /** The server says that ball `b` is no more. */
  drop(b: number) {
    this.list = this.list.filter(s => s.b !== b);
  }
  /** Lets go of those you fired up to the control numbered `ack` that the server never did. */
  refuse(ack: number) {
    for (const s of this.list) {
      if (!s.b && s.seq <= ack) s.spent = true;
    }
  }
  /** On a new connection, all of yours that the server never said it fired: the whole view brings those it did. */
  forget() {
    for (const s of this.list) {
      if (s.b) continue;
      s.spent = true;
      s.seq = 0;
    }
  }
  /** Whether the mark of ball `b` at `at` is still to be drawn. It is asked once for each. */
  protected unmarked(b: number, at: Vec, prediction?: Vec) {
    const { painted } = this;
    if (painted.has(b)) return false;
    painted.add(b);
    // Forget only the oldest, so a mark still on the walls is never drawn twice.
    if (painted.size > PAINT_KEPT * 2) painted.delete(painted.values().next().value!);
    return !alreadyDrawn(prediction, at);
  }
  /** Takes away the one whose mark the server gives, and says where that was drawn already, if it was. */
  protected landed(b: number) {
    const i = this.list.findIndex(s => s.b === b);
    return i < 0 ? undefined : this.list.splice(i, 1)[0].prediction;
  }

  // ---- in the air ----

  /** A copy that has landed waits out of sight for the server's word. True for one of those. */
  protected waits(s: Shot) {
    if (!s.spent) return false;
    if (--s.ball.t < -WAITS) s.b = -1;
    return true;
  }
  /** Seen going by, close to the camera. */
  protected passes(s: Shot) {
    const { eyes, ears } = this.play;
    if (s.mine || s.passed) return;
    const pass = nearPass(eyes.cam, s.px, s.py, s.pz, s.ball);
    if (!pass) return;
    s.passed = true;
    const { x, y, z } = pass.at;
    const { vx, vy, vz } = s.ball;
    ears.sound(whiz, x, y, z, pass.loud, { velocity: { x: vx, y: vy, z: vz } });
  }
  /** It has come to an end, with a few drops in the `tint` given if that was in the air. */
  protected ends(s: Shot, hit: Impact | 'gone', restored: boolean, tint: string | readonly string[]) {
    s.spent = true;
    if (!restored && hit === 'gone' && s.ball.t > 0)
      this.play.spray.burst([s.ball.x, s.ball.y, s.ball.z], [0, 1, 0], tint, 4, 1, false);
  }
  /**
   * Where others are drawn. Only to guess whether your own ball hit the wall behind them. With sides, your paint goes
   * through your own.
   */
  targets() {
    const { match, bodies } = this.play;
    const { near } = this;
    const { side } = match;
    near.length = 0;
    for (const p of match.view.players) {
      const b = bodies.get(p.id);
      if (p.id === match.myId || !(p.f & ALIVE) || !b?.shown || (side >= 0 && p.team === side)) continue;
      near.push(targetOf(p.id, { x: b.x, y: b.y, z: b.z, crouch: !!(p.f & CROUCHED) }));
    }
    return near;
  }

  // ---- drawn ----

  /** Where the one being drawn is, and how much of a streak, from 0 to 1, each leaves behind it. */
  protected readonly at: Spot = { x: 0, y: 0, z: 0 };
  protected blur = 0;
  /**
   * Draws a streak behind the one being drawn, which covers up to 12 ms of its flight. It is `size` across and begins
   * `gap` behind it.
   */
  protected streak({ ball: { vx, vy, vz } }: Shot, light: Light, size: number, gap: number, c: string) {
    const { streaks } = this.play.field;
    const { x, y, z } = this.at;
    const length = Math.min(0.65, Math.hypot(vx, vy, vz) * 0.012 * this.blur);
    streaks.light = light;
    streaks.rig
      .reset()
      .move(x, y, z)
      .ry(Math.atan2(-vx, -vz))
      .rx(Math.atan2(vy, Math.hypot(vx, vz)))
      .box(size, size, length, c, 0, 0, length / 2 + gap);
  }
  /** Has it drawn as coming out of a gun that ends at `tip`. */
  protected leave(s: Shot, tip: Spot) {
    s.dx = tip.x - s.px;
    s.dy = tip.y - s.py;
    s.dz = tip.z - s.pz;
  }
  /** Moves the one being drawn on by a frame, to `part` of the way through this tick. */
  protected moveOn(s: Shot, dt: number, part: number) {
    const { at } = this;
    s.age += dt;
    const over = Math.max(0, 1 - s.age / (s.by === this.play.match.myId ? MINE_OVER : OVER));
    at.x = lerp(s.px, s.ball.x, part) + s.dx * over;
    at.y = lerp(s.py, s.ball.y, part) + s.dy * over;
    at.z = lerp(s.pz, s.ball.z, part) + s.dz * over;
  }
}
