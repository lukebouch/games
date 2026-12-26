// Where water has hit the train: a wet patch darkens what is under it, glints while it is fresh, and draws in as it
// dries.
import { clamp } from '../../../kit/math.ts';
import type { Boxes, Light } from '../../../kit/three/boxes.ts';
import { cast } from '../../../engine/world.ts';
import type { Spot } from '../parts.ts';
import type { View } from '../protocol.ts';
import { CARS, into, trainAt, type Frame } from './cars.ts';
import type { Rails } from './rails.ts';
import { FULL, upon, type TrainScene } from './train-scene.ts';

/** On a car, by which its place and the way it faces are. */
type Mark = Spot & {
  car: number;
  nx: number;
  ny: number;
  nz: number;
  size: number;
  /** The ball's id. */ b: number;
  /** Since when it has been there. */ at: number;
};
/** The most of them, how many seconds one takes to dry, and after how many it begins to. */
export const MARKS = 70;
const DRY = 20;
const DRIES = 8;
/** As a wall is when it is wet (engine/paintwork.ts). */
const WET = '#26597c';
const GLINT = '#eafaff';
const p = { x: 0, y: 0, z: 0 };

export class WetMarks {
  private readonly scene: TrainScene;
  private readonly all: Mark[] = [];
  constructor(scene: TrainScene) {
    this.scene = scene;
  }
  view(view: View, rails: Rails) {
    for (const e of view.events) {
      if (e.e !== 'ding' || this.all.some(m => m.b === e.b)) continue;
      const train = trainAt(rails.plan, view.tick);
      for (let car = 0; car < CARS.length; car++) {
        const mark = this.markOn(train.cars[car], car, rails, e);
        if (!mark) continue;
        this.all.push(mark);
        if (this.all.length > MARKS) this.all.shift();
        break;
      }
    }
  }
  /** Back along the way it came, onto whatever of a car is there, if anything is. */
  private markOn(
    f: Frame,
    car: number,
    rails: Rails,
    { at, n, b }: { at: readonly number[]; n: readonly number[]; b: number },
  ): Mark | null {
    into(f, at[0], at[1], at[2], p);
    if (Math.abs(p.x) > 1.9 || Math.abs(p.z) > CARS[car].half + 0.8 || p.y < 0 || p.y > 4.6) return null;
    const nx = n[2] * f.fx - n[0] * f.fz;
    const ny = n[1];
    const nz = -(n[0] * f.fx + n[2] * f.fz);
    const hit = cast(rails.in[car], p.x + nx * 0.7, p.y + ny * 0.7, p.z + nz * 0.7, -nx, -ny, -nz, 1.6);
    if (!hit || hit.box < 0) return null;
    const back = 0.7 - hit.dist;
    return {
      car,
      x: p.x + nx * back,
      y: p.y + ny * back,
      z: p.z + nz * back,
      nx: hit.nx,
      ny: hit.ny,
      nz: hit.nz,
      size: 0.26 + (b % 5) * 0.035,
      b,
      at: this.scene.time,
    };
  }
  /** Lets go of those that are dry. */
  step() {
    while (this.all.length && this.scene.time - this.all[0].at > DRY) this.all.shift();
  }
  /** No part of one lies over another, or that would be darker still. */
  draw(boxes: Boxes, light: Light) {
    const { scene } = this;
    boxes.light = light;
    for (const m of this.all) {
      const f = scene.frames[m.car];
      const far = scene.far(f.x, f.y + 1, f.z);
      if (far > 70) continue;
      const age = scene.time - m.at;
      const s = m.size * clamp((DRY - age) / (DRY - DRIES), 0, 1);
      const r = upon(boxes.rig, f).move(m.x, m.y, m.z);
      if (Math.abs(m.ny) > 0.5) r.rx(Math.PI / 2);
      else if (Math.abs(m.nx) > 0.5) r.ry(Math.PI / 2);
      r.rz(m.b * 1.7).box(s, s * 0.8, 0.03, WET);
      if (far > FULL) continue;
      r.box(s * 0.55, s * 0.22, 0.03, WET, s * 0.06, s * 0.51, 0)
        .box(s * 0.62, s * 0.2, 0.03, WET, -s * 0.05, -s * 0.5, 0)
        .box(s * 0.16, s * 0.4, 0.03, WET, -s * 0.58, s * 0.05, 0)
        .box(s * 0.22, s * 0.22, 0.03, WET, s * 0.78, s * 0.4, 0);
      if (age >= 3) continue;
      const fresh = 1 - age / 3;
      r.box(s * 0.34 * fresh, s * 0.09, 0.05, GLINT, -s * 0.12, s * 0.2, 0);
      r.box(s * 0.1, s * 0.09 * fresh, 0.05, GLINT, s * 0.2, s * 0.2, 0);
    }
  }
}
