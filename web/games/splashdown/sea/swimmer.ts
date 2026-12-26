// Someone in the water as drawn, eased from how they were to how they are: how far over they lie, how hard they swim,
// and where their hands are.
import { clamp, lerp } from '../../../kit/math.ts';
import type { Spot } from '../parts.ts';
import type { Hang } from '../screen/given.ts';
import { FINS, PACE } from './swim.ts';

/**
 * How high over their feet a swimmer turns about, at the top and under water, where they are doubled up in all that can
 * be hit.
 */
const TOP = 1.25;
const UNDER = 0.62;
/**
 * Stretched out they lean this far forward, in radians, under water and at the top, where they also lie this much
 * lower, and treading water this far.
 */
const LAID = 1.38;
const LYING = 1.24;
const SUNK = 0.16;
const TREAD = 0.14;
/** Seconds for which they keep hold of their gun once they have used it. */
const ARMED = 1.1;
/** How quickly they stroke, in radians a second, treading water, and at full speed bare and with fins. */
const TREADS = 2.6;
const STROKES = 9;
const FINNED = 7.5;

type Hands = [[number, number, number], [number, number, number]];
/** What the server says of how they swim just now. */
export type Doing = { yaw: number; under: boolean; fins: boolean; armed: boolean };

export class Swimmer {
  /** The last frame they were drawn in. */
  seen: number;
  under: boolean;
  /** How fast they go, eased, along the field's axes, over the ground and in all. */
  vx = 0;
  vy = 0;
  vz = 0;
  across = 0;
  speed = 0;
  /** The same as a share of how fast anyone swims, 0 to 1, and how quickly they stroke for it. */
  fast = 0;
  pace = 0;
  /** How far they lie flat, 0 to 1. */
  flat = 0;
  /** What is next due: a stroke's sound, in radians, a breath out, in seconds, and a fleck of foam, in metres. */
  beat = 0;
  breath: number;
  foam = 0;
  readonly hang: Hang & { swim: { stroke: number; hard: number; flat: number; follow: number }; hands?: Hands } = {
    yaw: 0,
    pitch: 0,
    roll: 0,
    up: TOP,
    swim: { stroke: 0, hard: 0, flat: 0, follow: 0 },
  };
  private x: number;
  private y: number;
  private z: number;
  private stroke: number;
  private hard = 0;
  private follow = 0;
  private up: number;
  /** Seconds for which they still hold their gun. */
  private busy = 0;
  private readonly reach: Hands = [
    [0, 0, 0],
    [0, 0, 0],
  ];

  constructor(p: Spot, under: boolean, count: number) {
    this.seen = count;
    this.under = under;
    this.x = p.x;
    this.y = p.y;
    this.z = p.z;
    this.stroke = Math.random() * 6;
    this.up = under ? UNDER : TOP;
    this.breath = 1 + Math.random();
  }

  /** Carries them on by a frame, the `count`th, to where they have got to. */
  carry(p: Spot, { yaw, under, fins, armed }: Doing, dt: number, count: number) {
    this.seen = count;
    this.under = under;
    this.move(p, dt);
    const on = -Math.sin(yaw) * this.vx - Math.cos(yaw) * this.vz;
    this.across = Math.hypot(this.vx, this.vz);
    this.speed = Math.hypot(this.vx, this.vy, this.vz);
    this.fast = clamp(this.speed / PACE, 0, 1);
    this.pace = lerp(TREADS, fins ? FINNED : STROKES, this.fast) * (this.speed > FINS * 1.2 ? 1.3 : 1);
    this.stroke += this.pace * dt;
    this.busy = armed ? ARMED : Math.max(0, this.busy - dt);
    this.ease(this.lies(on), 1 - Math.exp(-dt * 9));
    this.pose();
  }
  private move(p: Spot, dt: number) {
    if (dt > 0) {
      const e = 1 - Math.exp(-dt * 12);
      this.vx += ((p.x - this.x) / dt - this.vx) * e;
      this.vy += ((p.y - this.y) / dt - this.vy) * e;
      this.vz += ((p.z - this.z) / dt - this.vz) * e;
    }
    this.x = p.x;
    this.y = p.y;
    this.z = p.z;
  }
  /** How flat they lie at that speed, `on` of it the way they look: upright to tread water or go backwards. */
  private lies(on: number): number {
    const { across, fast } = this;
    if (this.under) return on > -0.4 || across < 0.5 ? lerp(0.62, 1, fast) : 0.35;
    return on > across * 0.5 ? clamp((across - 0.7) / 1.6, 0, 1) * 0.92 : 0;
  }
  private ease(flat: number, k: number) {
    const { under } = this;
    this.hard += (lerp(under ? 0.22 : 0.3, 1, this.fast) - this.hard) * k;
    this.flat += (flat - this.flat) * k * 0.7;
    this.follow += ((under ? flat : 0) - this.follow) * k;
    this.up += ((under ? UNDER : TOP) - this.up) * k;
  }
  /** A gun in both hands, unless they are busy swimming. */
  private pose() {
    const { hang, reach, under, flat } = this;
    const free = !this.busy && this.speed > 0.9;
    const a = this.stroke * 0.5;
    hang.pitch = -lerp(TREAD, under ? LAID : LYING, flat);
    hang.up = this.up - (under ? 0 : SUNK * flat);
    hang.swim.stroke = this.stroke;
    hang.swim.hard = this.hard;
    hang.swim.flat = flat;
    hang.swim.follow = this.follow;
    hang.roll = !under && free ? Math.sin(a) * 0.3 * flat : 0;
    hang.hands = free ? reach : undefined;
    if (!free) return;
    if (under) breast(reach, a);
    else crawl(reach, a);
  }
}

/** Both hands out to the sides and in again. `a` is how far through the stroke they are, in radians. */
function breast(reach: Hands, a: number) {
  const u = Math.max(0, Math.sin(a));
  for (const s of [0, 1]) {
    const h = reach[s];
    h[0] = (s ? 1 : -1) * (0.16 + 0.56 * u);
    h[1] = 0.82 + 0.4 * Math.cos(a);
    h[2] = -0.24 + 0.1 * u;
  }
}
/** One hand after the other, over the water and back under them. */
function crawl(reach: Hands, a: number) {
  for (const s of [0, 1]) {
    const h = reach[s];
    const b = a + s * Math.PI;
    h[0] = (s ? 1 : -1) * (0.3 + 0.12 * Math.abs(Math.sin(b)));
    h[1] = 0.6 + 0.62 * Math.cos(b);
    h[2] = -0.08 - 0.42 * Math.sin(b);
  }
}
