// The engine at work: its strokes, its smoke and its steam, what the train sounds like as it goes along, and what it
// throws off the line ahead of it.
import { clamp } from '../../../kit/math.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { groundAt, type World } from '../../../engine/world.ts';
import type { View } from '../protocol.ts';
import { BELL, CARS, NOSE, TAIL, outOf } from './cars.ts';
import { BIG, COCKS, STACK } from './engine-model.ts';
import { TOP, inTunnel, newOn, on } from './line.ts';
import { rings } from './signals.ts';
import { STEAM, type Smoke } from './smoke.ts';
import * as S from './sounds.ts';
import { EARS, type TrainScene } from './train-scene.ts';
import { Whistle } from './whistle.ts';

/** Metres from one stroke of the engine to the next, and between the joints in the rails. */
const STROKE = Math.PI * BIG;
const RAIL = 11;
/** How far off its engine, its wheels and its bell are heard, in metres. */
const WORKED = 150;
const ROLLED = 60;
const RUNG = 130;
/** Its brakes sing below this speed, in metres a second. */
const SINGS = 4.6;
const SMOKE = ['#e9e4db', '#f2eee6', '#dcd6cc', '#f7f4ee'];
const SNOW = ['#f6f9fd', '#dbe7f3'];
const both = [-1, 1];
const either = () => Math.random() - 0.5;
/** Just ahead of it, on the line. */
const way = newOn();
const p = { x: 0, y: 0, z: 0 };
/** How it goes in this frame. */
type Going = {
  dt: number;
  /** Metres a second whichever way, and 1 for forwards or -1. */ speed: number;
  forth: number;
  /** How hard it works, 0 to 1. */ hard: number;
  /** Its stack is in a tunnel. */ under: boolean;
  /** Its fire is lit. */ fired: boolean;
  /** Not still, for those who asked for less motion. */ lively: boolean;
};

export class Works {
  readonly whistle: Whistle;
  /** Metres it has gone, to turn its wheels by. */
  gone = 0;
  /** How shaken what is on the wagon is, 0 to 1. */
  fret = 0;
  private readonly scene: TrainScene;
  private readonly smoke: Smoke;
  /** How it gathers speed, and which stroke of it was last heard and seen. */
  private acc = 0;
  private stroke = 0;
  private heard = 0;
  /** The bell: how far it swings, and where in its swing it is. */
  private swing = 0;
  private phase = 0;
  private readonly later: { at: number; run(): void }[] = [];
  /** Seconds until the next piece of each noise that goes on, until it lets off steam, and for how long it still does. */
  private rolls = 0;
  private sings = 0;
  private simmers = 0;
  private ploughs = 0;
  private lifts = 9;
  private plume = 0;
  private readonly stack = { x: 0, y: 0, z: 0 };
  constructor(scene: TrainScene, smoke: Smoke) {
    this.scene = scene;
    this.smoke = smoke;
    this.whistle = new Whistle(scene, smoke);
  }
  /** How far over the bell leans. */
  get bell() {
    return this.swing * Math.sin(this.phase);
  }
  /** Somebody hit the bell. */
  strike() {
    this.swing = 1;
    this.clang(1, 1);
  }
  private clang(hard: number, loud: number) {
    this.scene.hear(S.clang(hard), this.scene.aboard(0, BELL.x, BELL.y, BELL.z), loud, RUNG, true);
  }

  step(dt: number, view: View, w: World | null) {
    const { now, before, time, frames } = this.scene;
    for (let i = this.later.length - 1; i >= 0; i--) {
      if (this.later[i].at <= time) this.later.splice(i, 1)[0].run();
    }
    const dv = Math.abs(now.v) - Math.abs(before.v);
    if (dt) this.acc += (clamp(dv / dt, -2, 2) - this.acc) * Math.min(1, dt * 4);
    this.gone += now.v * dt;
    const forth = Math.sign(now.v) || 1;
    const going: Going = {
      dt,
      speed: Math.abs(now.v),
      forth,
      hard: now.v ? clamp(0.42 + this.acc * 0.9 + frames[0].up * forth * 9, 0.08, 1) : 0,
      under: inTunnel(now.s + NOSE - 6),
      fired: now.leaves !== Infinity,
      lively: !still(),
    };
    outOf(frames[0], STACK.x, STACK.y, STACK.z, this.stack);
    this.strokes(going);
    this.ploughs -= dt;
    if (going.speed > 0.5 && w?.high) this.plough(w, going);
    if (now.v && !before.v) this.takeUpSlack(forth);
    this.alongTheRails(going);
    this.standing(going);
    this.whistle.step(dt, view, going.under ? this.scene.tunnelRoof(4.6) : Infinity);
    this.ringBell(dt);
    this.fret = Math.max(0, this.fret - dt * 0.22);
  }

  // ---- Its strokes
  /** Each is asked for a moment before it is due, so that they come evenly whatever the frames do. */
  private strokes(going: Going) {
    const { scene } = this;
    const { speed, hard, under } = going;
    const run = Math.abs(this.gone) / STROKE;
    const next = Math.floor(run) + 1;
    const late = speed > 0.05 ? ((next - run) * STROKE) / speed : 9;
    if (late < 0.07 && this.heard !== next) {
      this.heard = next;
      const chuff = S.chuff(late, hard, clamp(speed / TOP, 0, 1), next);
      scene.hear(chuff, scene.aboard(0, STACK.x, STACK.y, STACK.z), under ? 1.2 : 1, WORKED, true);
    }
    if (Math.floor(run) === this.stroke) return;
    this.stroke = Math.floor(run);
    if (going.lively || this.stroke % 2) this.chimney(going);
    if (scene.dark > 0.4 && hard > 0.4 && going.lively) this.sparks(going);
    if (speed < 2.2 && this.acc > 0.1) this.cylinders();
  }
  /** One stroke's worth of smoke. */
  private chimney({ hard, under }: Going) {
    const { x, y, z } = this.stack;
    const engine = this.scene.frames[0];
    const vx = engine.fx * this.scene.now.v;
    const vz = engine.fz * this.scene.now.v;
    const c = SMOKE[this.stroke % (hard > 0.5 ? 3 : 4)];
    const a = either();
    const b = either();
    if (under)
      this.smoke.puff({
        at: [x, y, z],
        go: [vx * 0.2 + a, 0.8, vz * 0.2 + b],
        life: 1.1,
        from: 0.3,
        to: 0.9,
        lift: 0.3,
        c,
        roof: this.scene.tunnelRoof(4.55),
      });
    else
      this.smoke.puff({
        at: [x + a * 0.2, y, z + b * 0.2],
        go: [vx * 0.42 + a * 0.7, 3 + hard * 3.6, vz * 0.42 + b * 0.7],
        life: 1.7 + hard * 1.9 + Math.random() * 0.8,
        from: 0.42 + hard * 0.2,
        to: 1.1 + hard * 1.1,
        lift: 0.7,
        c,
      });
  }
  /** To be seen in the dark. */
  private sparks({ under }: Going) {
    const { x, y, z } = this.stack;
    const engine = this.scene.frames[0];
    const { v } = this.scene.now;
    for (let i = 0; i < 2; i++)
      this.smoke.puff({
        at: [x, y, z],
        go: [engine.fx * v * 0.5 + either() * 2, 4 + Math.random() * 2, engine.fz * v * 0.5 + either() * 2],
        life: 0.7 + Math.random() * 0.5,
        from: 0.09,
        to: 0.04,
        lift: -1.5,
        c: '#ffb04a',
        roof: under ? this.scene.tunnelRoof(4.8) : Infinity,
        glows: true,
      });
  }
  /** Water is blown out of the cylinders for the first few turns. */
  private cylinders() {
    const { scene } = this;
    const engine = scene.frames[0];
    const { v } = scene.now;
    for (const s of both) {
      for (let i = 0; i < 3; i++) {
        outOf(engine, s * COCKS.x, COCKS.y, COCKS.z, p);
        this.smoke.puff({
          at: [p.x, p.y, p.z],
          go: [-engine.fz * s * (3 + i) + engine.fx * v * 0.5, 0.3, engine.fx * s * (3 + i) + engine.fz * v * 0.5],
          life: 0.9 + i * 0.15,
          from: 0.2,
          to: 1.1,
          lift: 0.3,
          c: STEAM[i % 2],
        });
      }
    }
    if (this.stroke % 2) scene.hear(S.cocks, scene.aboard(0, COCKS.x, COCKS.y, COCKS.z), 0.8, 60, true);
  }

  // ---- As it goes along
  /** Through snow that has come down on the line it goes with its cowcatcher down, and throws that off to both sides. */
  private plough(w: World, { dt, forth, lively }: Going) {
    const { scene } = this;
    const { s, v } = scene.now;
    on(forth > 0 ? s + NOSE + 2.5 : s - TAIL - 2.5, way);
    const deep = groundAt(w, way.x, way.z) - way.y;
    if (deep <= 0.2 || deep >= 2.2) return;
    if (this.ploughs <= 0) {
      this.ploughs = S.PIECE / 2;
      scene.hear(S.plough, scene.aboard(forth > 0 ? 0 : 5, 0, 0.5, forth * -3.5), 0.7 + deep * 0.3, 90, true);
    }
    for (const side of both) {
      for (let i = 0; i < 2; i++) {
        if (Math.random() >= dt * (lively ? 34 : 8)) continue;
        const out = side * (0.7 + Math.random() * 0.8);
        const thrown = 2.4 + Math.random() * 3;
        this.smoke.puff({
          at: [
            way.x - way.dx * forth * 1.8 - way.dz * out,
            way.y + 0.3 + Math.random() * deep,
            way.z - way.dz * forth * 1.8 + way.dx * out,
          ],
          go: [
            way.dx * v * 0.6 - way.dz * side * thrown,
            2 + Math.random() * 2.6,
            way.dz * v * 0.6 + way.dx * side * thrown,
          ],
          life: 0.8 + Math.random() * 0.5,
          from: 0.3,
          to: 0.75,
          lift: -5,
          c: SNOW[i],
        });
      }
    }
  }
  /** As it sets off, one coupling after another. */
  private takeUpSlack(forth: number) {
    const { scene, later } = this;
    for (let i = 1; i < CARS.length; i++)
      later.push({
        at: scene.time + (forth > 0 ? i : CARS.length - i) * 0.09,
        run: () => scene.hear(S.couple, scene.aboard(i, 0, 0.7, -CARS[i].half), 0.8, 46, true),
      });
  }
  /** Whatever goes on and on is loudest where the train is nearest. */
  private nearest() {
    let car = 0;
    let far = Infinity;
    this.scene.frames.forEach((f, i) => {
      const d = this.scene.far(f.x, f.y + 1, f.z);
      if (d < far) {
        far = d;
        car = i;
      }
    });
    return { car, far };
  }
  private alongTheRails({ dt, speed }: Going) {
    const { scene } = this;
    const { car, far } = this.nearest();
    const { ahead } = CARS[car];
    const at = scene.aboard(car, 0, 0.5, 0);
    const inside = inTunnel(scene.now.s + ahead);
    this.rolls -= dt;
    this.sings -= dt;
    if (speed > 0.2 && this.rolls <= 0) {
      this.rolls = S.PIECE / 2;
      scene.hear(S.roll(speed / TOP, inside), at, 0.9, ROLLED, true);
    }
    const jointBefore = Math.floor((this.gone - scene.now.v * dt + ahead) / RAIL);
    const overJoint = jointBefore !== Math.floor((this.gone + ahead) / RAIL);
    if (speed > 0.8 && far < EARS && overJoint)
      scene.hear(S.joint(clamp(0.95 / speed, 0.09, 0.5), inside), at, 0.9, EARS, true);
    if (this.acc < -0.3 && speed > 0.15 && speed < SINGS && this.sings <= 0) {
      this.sings = S.PIECE / 2;
      scene.hear(S.brakes(speed / SINGS), scene.aboard(1, 0, 0.5, 0), 0.8, 70, true);
    }
  }
  /** Steam with nothing to do, and now and then more than it can hold. */
  private standing({ dt, speed, fired, lively, under }: Going) {
    const { scene } = this;
    this.simmers -= dt;
    this.lifts -= dt;
    this.plume -= dt;
    if (!speed && fired && this.simmers <= 0) {
      this.simmers = S.PIECE / 2;
      scene.hear(S.simmer, scene.aboard(0, 0, 1.5, 0), 0.9, 34);
    }
    if (speed) {
      this.lifts = Math.min(this.lifts, 3.5);
    } else if (fired && this.lifts <= 0) {
      this.lifts = 15 + Math.random() * 10;
      this.plume = 2.4;
      scene.hear(S.lift, scene.aboard(0, 0, 2.9, 0.45), 0.8, 70);
    }
    const blowsOff = this.plume > 0;
    const smokes = (!speed && fired) || blowsOff;
    if (!smokes || !lively || Math.random() >= dt * (blowsOff ? 26 : 3)) return;
    const { x, y, z } = blowsOff ? outOf(scene.frames[0], 0, 2.95, 0.45, p) : this.stack;
    this.smoke.puff({
      at: [x, y, z],
      go: [either(), blowsOff ? 6 : 1.4, either()],
      life: blowsOff ? 1.1 : 2.4,
      from: 0.16,
      to: blowsOff ? 1 : 0.9,
      lift: 0.6,
      c: blowsOff ? STEAM[0] : SMOKE[3],
      roof: under ? scene.tunnelRoof(4.5) : Infinity,
    });
  }
  /** Rung for stations, or by whoever hits it. */
  private ringBell(dt: number) {
    this.swing *= Math.exp(-dt * 0.45);
    if (rings(this.scene.now)) this.swing += (0.6 - this.swing) * Math.min(1, dt * 2.5);
    const was = Math.floor(this.phase / Math.PI);
    this.phase += dt * 4.5;
    if (Math.floor(this.phase / Math.PI) !== was && this.swing > 0.1) this.clang(clamp(this.swing, 0, 1), 0.9);
  }
}
