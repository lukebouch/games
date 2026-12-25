// Throwing by eye: how hard to lob something, whether it clears what is in the way, and the moment a robot spends with
// something other than its gun in hand.
import { angle as spin, clamp } from '../../kit/math.ts';
import { eyeOf, type Body } from '../body.ts';
import { bell, type Hand } from '../hand.ts';
import { ticks } from '../numbers.ts';
import { RAISE, type NadeSpec } from '../thrown.ts';
import { segment, sees, type World } from '../world.ts';
import type { Bearing } from './aim.ts';
import type { Dice } from './dice.ts';
import { apart, toward, type Spot } from './spots.ts';
import type { Temper } from './temper.ts';

type Flight = Pick<NadeSpec, 'speed' | 'gravity'>;

/** Where to look to lob something `d` metres off and `dy` up, low or high, or null if it won't reach. */
export function lob(d: number, dy: number, { speed, gravity }: Flight, high = false): number | null {
  const a = (gravity * d * d) / (2 * speed * speed);
  const disc = d * d - 4 * a * (a + dy);
  if (d < 0.5 || disc < 0) return null;
  const up = Math.atan((d + (high ? 1 : -1) * Math.sqrt(disc)) / (2 * a)) - RAISE;
  return up > 1.35 ? null : up;
}
/** Whether a lob that way from `eye` clears everything until it comes down `d` metres off. */
export function clears(w: World, eye: Spot, { yaw, pitch }: Bearing, d: number, { speed, gravity }: Flight): boolean {
  const up = pitch + RAISE;
  const along = Math.cos(up) * speed;
  const vy = Math.sin(up) * speed;
  const dx = -Math.sin(yaw);
  const dz = -Math.cos(yaw);
  const end = d / along;
  let { x, y, z } = eye;
  for (let i = 1; i <= 5; i++) {
    const t = (end * 0.92 * i) / 5;
    const nx = eye.x + dx * along * t;
    const ny = eye.y + vy * t - (gravity * t * t) / 2;
    const nz = eye.z + dz * along * t;
    if (segment(w, x, y, z, nx, ny, nz)) return false;
    x = nx;
    y = ny;
    z = nz;
  }
  return true;
}
/** The furthest off someone can be for something thrown as far as it goes to catch them, in metres. */
export const lobReach = ({ speed, gravity }: Flight) => (speed * speed) / gravity + 6;
/**
 * Which way to throw something to land at a spot, judged by eye: often short, sometimes long. Null if it is out of
 * reach, or the throw would catch them or one of their own.
 */
export function throwAt(
  w: World,
  b: Body,
  at: Spot,
  mates: readonly { body: Spot }[],
  spec: NadeSpec,
  t: Temper,
  dice: Dice,
): Bearing | null {
  const eye = { x: b.x, y: eyeOf(b), z: b.z };
  const d = apart(at, b);
  if (d > lobReach(spec)) return null;
  // Short of it to roll on in, or over whatever hides it, by however far looks right.
  const over = !sees(w, eye.x, eye.y, eye.z, at.x, at.y + 0.5, at.z);
  const far =
    d * clamp((over ? 1.05 : 0.8) + bell(dice.rnd) * 0.14 * (1.3 - 0.4 * t.knack - 0.4 * t.grenades), 0.5, 1.3);
  const yaw = toward(b, at) + bell(dice.rnd) * 0.05;
  // Too far to reach, they throw it as far as they can.
  for (const f of [far, far * 0.93, far * 0.86]) {
    if (f < spec.blast + 1) return null;
    const lands = { x: b.x - Math.sin(yaw) * f, z: b.z - Math.cos(yaw) * f };
    if (mates.some(o => apart(o.body, lands) < spec.blast)) continue;
    for (const high of [false, true]) {
      const pitch = lob(f, at.y + 0.3 - eye.y, spec, high);
      if (pitch !== null && clears(w, eye, { yaw, pitch }, f, spec)) return { yaw, pitch };
    }
  }
  return null;
}

/** Something to throw or put down: where to look, ticks to get it in hand, ticks spent lining up, and when it was used. */
type Act = Bearing & { item: number; ready: number; wait: number; done: number };
/** What a robot has in hand when that isn't its gun. */
export class Pocketed {
  private readonly hand: Hand;
  private readonly dice: Dice;
  private act: Act | null = null;
  /** Ticks until the gun is back up after putting something away. */
  private swap = 0;
  constructor(hand: Hand, dice: Dice) {
    this.hand = hand;
    this.dice = dice;
  }
  begin() {
    this.act = null;
    this.swap = 0;
  }
  /** What is in hand, or null for the gun. */
  get item() {
    return this.act?.item ?? null;
  }
  get isUsed() {
    return !!this.act?.done;
  }
  /** The gun isn't back up yet. */
  get isSwapping() {
    return this.swap > 0;
  }
  /** Gets something out, to use that way in `ready` ticks. */
  take(item: number, { yaw, pitch }: Bearing, ready: number) {
    this.act = { item, yaw, pitch, ready, wait: 0, done: 0 };
  }
  /** Back to the gun at once, which takes so many ticks. */
  putAway(swap: number) {
    this.act = null;
    this.swap = swap;
  }
  tick() {
    if (this.swap > 0) this.swap--;
  }
  /**
   * With something in hand: line up, use it, and a moment later the gun is back up. True on the tick it is to be used.
   * `may` says whether it can be, facing that way. Refused, they give up on it rather than press again.
   */
  use(now: number, busy: boolean, may: (item: number, yaw: number) => boolean): boolean {
    const act = this.act!;
    const { hand } = this;
    if (act.done) {
      hand.move(hand.yaw, hand.pitch, 0, 0, 0.5);
      if (now >= act.done) this.putAway(ticks(0.15));
      return false;
    }
    hand.move(act.yaw, act.pitch, 0, 0, 0.9);
    if (act.ready > 0) {
      act.ready--;
      return false;
    }
    if (++act.wait > ticks(2)) {
      this.act = null;
      return false;
    }
    if (Math.abs(spin(act.yaw - hand.yaw)) + Math.abs(act.pitch - hand.pitch) > 0.04 || busy) return false;
    if (!may(act.item, hand.yaw)) {
      this.act = null;
      return false;
    }
    act.done = now + this.dice.ticks(0.25, 0.6);
    return true;
  }
}
