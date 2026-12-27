// Where it is all seen from: behind a plane, and for whoever is only looking on, from in front of it, from the ground
// and from beyond the hoop. Around a match it shows you your plane, your pilot under a sheet, and whoever won.
import type { PerspectiveCamera } from 'three';
import type * as land from '../land.ts';
import type { Drawn } from '../flying/drawn.ts';
import { Abreast } from './abreast.ts';
import { Behind } from './behind.ts';
import type { Shot } from './director.ts';
import { Dodge } from './dodge.ts';
import { Fallen } from './fallen.ts';
import { Glance } from './glance.ts';
import { greet } from './greet.ts';
import { FOV, Lens, type Place } from './lens.ts';
import { BeyondHoop, FromGround, inFront } from './shots.ts';
import { still } from '../../../kit/canvas/motion.ts';

/** What there is to look at this frame. */
type Sight = {
  /** Who is watched, and their plane if they are up. */
  who: number;
  plane: Drawn | undefined;
  /** Whether they are boosting. */
  fast: boolean;
  hoop: land.Spot;
  /** How someone looking on sees them. */
  shot: Shot;
  /** Who else to keep out of the way of, for someone looking on. */
  others: ReadonlyMap<number, Drawn>;
  /** Where your pilot is, after a crash. */
  fallen: Place | null;
  /** Seconds until the match starts. */
  left: number;
  /** How many are abreast at the front of the lap of honor, or 0 before it. */
  lap: number;
};
export class Eye {
  /** The shot it was asked for can't be had any more, and whoever chose it should choose again. */
  lost = false;
  /** Where to look from instead of where the camera would be: x, y, z, yaw, pitch and how wide. */
  from: number[] | null = null;
  /** Their own look round. */
  readonly glance: Glance;
  private lens: Lens;
  private behind: Behind;
  private dodge: Dodge;
  private ground: FromGround;
  private beyond: BeyondHoop;
  private fallen: Fallen;
  private abreast: Abreast;
  private last: Shot = 'chase';
  /** How hard it is shaken, since when, and what time it is now. */
  private shake = 0;
  private jolt = 0;
  private time = 0;
  constructor(cam: PerspectiveCamera) {
    this.lens = new Lens(cam);
    this.glance = new Glance(this.lens);
    this.behind = new Behind(this.lens);
    this.dodge = new Dodge(this.lens);
    this.ground = new FromGround(this.lens);
    this.beyond = new BeyondHoop(this.lens);
    this.fallen = new Fallen(this.lens);
    this.abreast = new Abreast(this.lens);
  }
  /** Where it is and which way it looks. */
  get at() {
    return this.lens.at;
  }
  /** Somebody new, or somewhere new: go there at once. */
  cut() {
    this.lens.cut();
  }
  /**
   * Knocked, 0 to 1. It is a nod and a tremble that is over in a moment, and only ever turns the camera a little, so
   * nothing is lost sight of.
   */
  knock(k: number) {
    this.shake = Math.max(this.shake, k);
    this.jolt = this.time;
  }

  look(dt: number, sight: Sight) {
    this.time += dt;
    this.glance.undo();
    if (sight.shot !== this.last) {
      this.last = sight.shot;
      this.ground.leave();
      this.beyond.leave();
      this.cut();
    }
    if (!sight.fallen) this.fallen.end();
    this.show(dt, sight);
    this.glance.frame(dt, sight.lap ? null : (sight.fallen ?? (sight.plane?.on ? sight.plane : null)));
    this.tremble(dt);
    if (this.from) this.lookFrom(this.from);
    this.lens.cam.updateMatrixWorld();
  }
  private show(dt: number, sight: Sight) {
    const { plane, hoop, shot, fallen, lap } = sight;
    const up = plane?.on ? plane : null;
    if (lap) {
      if (up) this.abreast.frame(dt, up, lap);
    } else if (fallen) {
      this.fallen.frame(dt, fallen);
    } else if (shot === 'hoop') {
      this.beyond.frame(dt, hoop, plane);
    } else if (up) {
      this.follow(dt, up, sight);
    }
  }
  /** Sees them as was asked for, or from behind where that can't be had. */
  private follow(dt: number, plane: Drawn, { who, fast, hoop, shot, others, left }: Sight) {
    if (shot === 'ground' && this.ground.frame(dt, plane, who)) this.lost = false;
    else if (shot === 'front' && inFront(this.lens, dt, plane, who)) this.lost = false;
    else {
      this.lost = shot !== 'chase';
      this.behind.frame(dt, plane, who, fast, hoop);
      if (others.size) this.dodge.frame(dt, who, others);
      if (left > 0 && !still()) greet(this.lens, plane, left);
    }
  }
  private lookFrom([x, y, z, yaw = 0, pitch = 0, fov = FOV]: number[]) {
    const { at, cam } = this.lens;
    Object.assign(at, { x, y, z, yaw, pitch });
    cam.fov = fov;
    cam.position.set(x, y, z);
    cam.rotation.set(pitch, yaw, 0, 'YXZ');
  }
  private tremble(dt: number) {
    if (this.shake <= 0) return;
    this.shake = Math.max(0, this.shake - dt * 2.6);
    if (still()) return;
    const t = this.time - this.jolt;
    const k = this.shake * this.shake;
    const { rotation } = this.lens.cam;
    rotation.x += (Math.sin(t * 41) * 0.011 - Math.exp(-t * 9) * 0.016) * k;
    rotation.y += Math.sin(t * 33 + 1) * 0.008 * k;
    rotation.z += Math.sin(t * 27) * 0.016 * k;
  }
}
