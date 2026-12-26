// Everyone on the train, as the browser draws them: others between what the server tells, in whichever car carries
// them just then, and you by your own controls.
import { angle, clamp, lerp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Spot } from '../parts.ts';
import type { View } from '../protocol.ts';
import { into, outOf } from './cars.ts';
import { EACH } from './told.ts';
import type { TrainScene } from './train-scene.ts';

type Rider = Spot & {
  /** The car they are in, with where in it as x, y and z. */ car: number;
  /** How fast they walk about, by the car. */ vx: number;
  vz: number;
  on: boolean;
  /** Since when they have been on, or off. */ since: number;
  /** What is left of the step between where they were drawn and where they are. */ step: Spot;
  /** Where they are drawn. */ at: Spot & { vx: number; vz: number };
  /** When the server last had them on it. */ seen: number;
};
/** The two views either side of the moment drawn, and how far it is from one to the other. */
type Moment = { a: View; b: View; share: number };
/** The most views that are kept. */
const KEPT = 40;
/** Seconds that someone who has got off is still drawn on their way down, and from how far. */
const LANDS = 0.4;
const STEP = 4;
const none = (): Spot => ({ x: 0, y: 0, z: 0 });
const p = none();
const q = none();

const put = (to: Spot, { x, y, z }: Spot) => {
  to.x = x;
  to.y = y;
  to.z = z;
};
const between = (a: Spot, b: Spot, share: number, to: Spot) => {
  to.x = lerp(a.x, b.x, share);
  to.y = lerp(a.y, b.y, share);
  to.z = lerp(a.z, b.z, share);
};
const fade = (step: Spot, share: number) => {
  step.x *= share;
  step.y *= share;
  step.z *= share;
};
/** Where someone's five numbers begin in View.riding, or -1. */
const numbersOf = (riding: readonly number[], id: number) => {
  for (let i = 0; i < riding.length; i += EACH) {
    if (riding[i] === id) return i;
  }
  return -1;
};
/** The last three of someone's numbers. */
const readPlace = (riding: readonly number[], i: number, to: Spot) => {
  to.x = riding[i + 2];
  to.y = riding[i + 3];
  to.z = riding[i + 4];
};
/** Where someone was told to be at a moment, whether they are on the train or not. */
function toldAt(id: number, { a, b, share }: Moment, to: Spot): boolean {
  const from = a.players.find(o => o.id === id)?.p;
  const next = b.players.find(o => o.id === id)?.p ?? from;
  if (!from || !next) return false;
  to.x = lerp(from[0], next[0], share);
  to.y = lerp(from[1], next[1], share);
  to.z = lerp(from[2], next[2], share);
  return true;
}

/** You on the train: which tick of your controls, the car, and where in it you were a tick before and are now. */
class Own {
  tick = -1;
  car = -1;
  readonly was = none();
  readonly now = none();
  /** Where you are drawn. */
  readonly at = none();
  /** When you got on. */
  since = -9;
}

export class Travellers {
  readonly own = new Own();
  /** How far round the train has turned your view. */
  turned = 0;
  private readonly scene: TrainScene;
  private readonly views: View[] = [];
  private readonly riders = new Map<number, Rider>();
  constructor(scene: TrainScene) {
    this.scene = scene;
  }
  /** Whether you are on it. */
  get aboard() {
    return this.own.tick >= 0;
  }
  view(next: View) {
    const { views } = this;
    if (!views.length || next.tick > views[views.length - 1].tick) views.push(next);
    if (views.length > KEPT) views.shift();
  }
  /** `part` is how far into this tick of your own it is. */
  step(dt: number, tick: number, part: number) {
    this.stepOthers(dt, tick);
    this.stepOwn(part);
    if (this.aboard) this.turned = angle(this.turned + this.scene.turned[this.own.car]);
  }
  seat(id: number) {
    if (id === this.scene.stage.myId && this.aboard) return this.own.at;
    const r = this.riders.get(id);
    return r && (r.seen === this.scene.time || !r.on) ? r.at : null;
  }

  // ---- The others
  private stepOthers(dt: number, tick: number) {
    const { views, riders } = this;
    const { stage, time } = this.scene;
    while (views.length > 2 && views[1].tick <= tick) views.shift();
    const a = views[0];
    const b = views[1] ?? a;
    const share = a === b ? 0 : clamp((tick - a.tick) / (b.tick - a.tick || 1), 0, 1);
    const moment = { a, b, share };
    const left = Math.exp(-dt * 11);
    for (let i = 0; i < a.riding.length; i += EACH) {
      const id = a.riding[i];
      if (id === stage.myId && this.aboard) continue;
      this.carry(id, i, moment, dt, left);
    }
    for (const [id, r] of riders) {
      if (r.seen !== time && !this.getOff(id, r, moment, dt, left)) riders.delete(id);
    }
  }
  /** Where in the car they are in someone is, whose numbers begin at `i`, on their way to where they are next. */
  private inCar(id: number, i: number, { a, b, share }: Moment, to: Spot) {
    readPlace(a.riding, i, to);
    const j = numbersOf(b.riding, id);
    if (j < 0) return;
    readPlace(b.riding, j, q);
    const car = a.riding[i + 1];
    const nextCar = b.riding[j + 1];
    if (nextCar !== car) this.between(nextCar, car, q, q);
    between(to, q, share, to);
  }
  /** Turns a place in one car into the same place by another. */
  private between(from: number, to: number, at: Spot, out: Spot) {
    outOf(this.scene.frames[from], at.x, at.y, at.z, out);
    into(this.scene.frames[to], out.x, out.y, out.z, out);
  }
  private carry(id: number, i: number, moment: Moment, dt: number, left: number) {
    const { frames, time } = this.scene;
    const car = moment.a.riding[i + 1];
    const f = frames[car];
    this.inCar(id, i, moment, p);
    let r = this.riders.get(id);
    if (!r?.on) {
      r = this.getOn(id, car, moment, r);
    } else if (r.car !== car) {
      this.between(r.car, car, r, r);
      r.car = car;
    }
    if (dt) {
      const share = Math.min(1, dt * 14);
      r.vx += ((p.x - r.x) / dt - r.vx) * share;
      r.vz += ((p.z - r.z) / dt - r.vz) * share;
    }
    put(r, p);
    fade(r.step, left);
    r.seen = time;
    outOf(f, r.x, r.y, r.z, r.at);
    r.at.x += r.step.x;
    r.at.y += r.step.y;
    r.at.z += r.step.z;
    r.at.vx = -f.fz * r.vx - f.fx * r.vz;
    r.at.vz = f.fx * r.vx - f.fz * r.vz;
  }
  /** Someone new on it, at `p` in their car, who steps there from wherever they were drawn. */
  private getOn(id: number, car: number, moment: Moment, last?: Rider): Rider {
    const at = outOf(this.scene.frames[car], p.x, p.y, p.z, none());
    const from = last?.at ?? (toldAt(id, moment, q) ? q : at);
    const near = Math.hypot(from.x - at.x, from.y - at.y, from.z - at.z) < STEP;
    const r: Rider = {
      car,
      ...p,
      vx: 0,
      vz: 0,
      on: true,
      since: this.scene.time,
      step: near ? { x: from.x - at.x, y: from.y - at.y, z: from.z - at.z } : none(),
      at: last?.at ?? { ...at, vx: 0, vz: 0 },
      seen: this.scene.time,
    };
    this.riders.set(id, r);
    return r;
  }
  /** Off it: from where they were drawn to where they are, in a moment. False once they are there. */
  private getOff(id: number, r: Rider, moment: Moment, dt: number, left: number) {
    const { stage, time } = this.scene;
    if (!toldAt(id, moment, p) || (id === stage.myId && stage.me())) return false;
    const { step, at } = r;
    if (r.on) {
      r.on = false;
      r.since = time;
      put(step, { x: at.x - p.x, y: at.y - p.y, z: at.z - p.z });
    }
    if (time - r.since > LANDS || Math.hypot(step.x, step.y, step.z) > STEP) return false;
    fade(step, left);
    const x = p.x + step.x;
    const z = p.z + step.z;
    if (dt) {
      at.vx = (x - at.x) / dt;
      at.vz = (z - at.z) / dt;
    }
    put(at, { x, y: p.y + step.y, z });
    return true;
  }

  // ---- You
  /** You go a tick at a time, and are drawn on the way from one to the next, where the train is just then. */
  private stepOwn(part: number) {
    const { own } = this;
    const riding = this.scene.stage.me()?.train;
    if (!riding?.on) {
      own.tick = -1;
      return;
    }
    const { c: car, at } = riding.on;
    if (riding.t !== own.tick) {
      if (riding.t !== own.tick + 1) {
        if (own.tick < 0) own.since = this.scene.time;
        put(own.was, {
          x: at.x - at.vx * TICK,
          y: at.y - (at.ground ? 0 : at.vy * TICK),
          z: at.z - at.vz * TICK,
        });
      } else if (car === own.car) {
        put(own.was, own.now);
      } else {
        this.between(own.car, car, own.now, own.was);
      }
      own.tick = riding.t;
      own.car = car;
    }
    put(own.now, at);
    between(own.was, own.now, part, p);
    outOf(this.scene.frames[car], p.x, p.y, p.z, own.at);
  }
}
