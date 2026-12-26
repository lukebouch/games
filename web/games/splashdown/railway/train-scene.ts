// The train where it is in this frame: its cars, how it goes, and what is heard from somewhere on it or beside its line.
import { angle, clamp } from '../../../kit/math.ts';
import type { Sound } from '../../../engine/sounds.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import type { Spot, Stage } from '../parts.ts';
import { dark as darkness } from '../sound/wilds.ts';
import { today as dayOf } from '../skies/today.ts';
import type { View } from '../protocol.ts';
import { CARS, headOf, newFrame, outOf, place, type Frame } from './cars.ts';
import { newNow, type Plan } from './plan.ts';

/** Within how many metres its wheels, its passengers' things and the crossings are drawn in full. */
export const FULL = 34;
/**
 * Beyond this, in metres, a sound is made in your own ears, as those with a place of their own have faded away by
 * PLACED (kit/three/sound.ts).
 */
export const EARS = 28;
const PLACED = 46;
/**
 * How fast its clock may be put right, as a share of how fast it goes, and by how many ticks at once it is only set.
 */
const EASE = 0.35;
const SET = 45;

/** Puts a rig on a car, with its middle on the rails and its front along minus z. */
export function upon(rig: Rig, f: Frame) {
  const m = rig.reset().m;
  m[0] = -f.fz;
  m[1] = 0;
  m[2] = f.fx;
  m[3] = 0;
  m[4] = 1;
  m[5] = 0;
  m[6] = -f.fx;
  m[7] = -f.up;
  m[8] = -f.fz;
  m[9] = f.x;
  m[10] = f.y;
  m[11] = f.z;
  return rig;
}
/** A place on a car, and where that is on the field. */
type Fixed = Spot & { car: number; at: Spot };

export class TrainScene {
  readonly stage: Stage;
  /** Seconds, which only go on. */
  time = 0;
  /** The match's tick as the train is drawn, and below 0 until there is one. */
  clock = -1;
  readonly now = newNow();
  readonly before = newNow();
  /** Its cars, front to back, and how far each has turned since the last frame. */
  readonly frames = CARS.map(newFrame);
  readonly turned = CARS.map(() => 0);
  /** How dark the day is, 0 to 1, and how hard the wind blows. */
  dark = 0;
  wind = 1;
  private looked = 0;
  private readonly fixed: Fixed[] = [];
  constructor(stage: Stage) {
    this.stage = stage;
  }

  /** On to a tick, or nearer to it if it is only a little out. */
  move(plan: Plan, to: number, dt: number) {
    const off = to - this.clock - dt * 60;
    const first = this.clock < 0;
    if (first || Math.abs(off) > SET) this.clock = to;
    else this.clock += dt * 60 + clamp(off * (1 - Math.exp(-dt * 12)), -dt * 60 * EASE, dt * 60 * EASE);
    Object.assign(this.before, this.now);
    plan.at(this.clock, this.now);
    if (first) Object.assign(this.before, this.now);
    this.frames.forEach((f, i) => {
      const head = headOf(f);
      place(i, this.now.s, this.now.v, f);
      this.turned[i] = first ? 0 : angle(headOf(f) - head);
    });
    for (const spot of this.fixed) outOf(this.frames[spot.car], spot.x, spot.y, spot.z, spot.at);
  }
  /** Looks up now and then what kind of day it is. */
  lookOut(view: View) {
    if (this.time - this.looked <= 1) return;
    this.looked = this.time;
    const day = dayOf(view);
    if (!day) return;
    this.dark = darkness(day);
    this.wind = day.wind;
  }

  far(x: number, y: number, z: number) {
    const eye = this.stage.field.cam.position;
    return Math.hypot(x - eye.x, y - eye.y, z - eye.z);
  }
  /**
   * Plays a sound at a place, or if it is too far off for that, faint and from its side. It fades with how far off it is
   * the same way on both sides of that.
   */
  hear(sound: Sound, at: Spot, loud: number, reach: number, follow = false) {
    const d = this.far(at.x, at.y, at.z);
    if (d > Math.max(reach, PLACED)) return;
    const near = Math.max(0, 1 - d / PLACED) ** 1.6;
    const level = Math.max(near, 0.75 * Math.max(0, 1 - d / reach) ** 1.4);
    if (d < EARS) {
      this.stage.sound(sound, at.x, at.y, at.z, (loud * level) / near, follow ? { follow: () => at } : undefined);
      return;
    }
    const { position, rotation } = this.stage.field.cam;
    const side = ((at.x - position.x) * Math.cos(rotation.y) - (at.z - position.z) * Math.sin(rotation.y)) / d;
    this.stage.tell(sound, side * 0.8, loud * level);
  }
  /** A place on a car, that goes along with it: the same one each time it is asked for. */
  aboard(car: number, x: number, y: number, z: number): Spot {
    let spot = this.fixed.find(s => s.car === car && s.x === x && s.y === y && s.z === z);
    if (!spot) this.fixed.push((spot = { car, x, y, z, at: { x: 0, y: 0, z: 0 } }));
    return outOf(this.frames[car], x, y, z, spot.at);
  }
  /** A tunnel's roof over the engine, `high` over its bed, for smoke to stay under. */
  tunnelRoof(high: number) {
    return this.frames[0].y + high;
  }
}
