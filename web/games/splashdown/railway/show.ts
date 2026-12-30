// The railway in the browser: the train and everyone on it, drawn where the match's clock says it is, its smoke and its
// noise, the crossings that shut for it, and the line on the map.
import { MeshLambertMaterial } from 'three';
import { Boxes } from '../../../kit/three/boxes.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { clamp } from '../../../kit/math.ts';
import { lit } from '../../../engine/shading.ts';
import type { Sound } from '../../../engine/sounds.ts';
import { cast, overlaps, type World } from '../../../engine/world.ts';
import type { Solid } from '../../../engine/behind.ts';
import { KINDS } from '../gear.ts';
import type { Show, Shown, Stage } from '../parts.ts';
import { want } from '../sound/moments.ts';
import type { View } from '../protocol.ts';
import { roar, moo } from '../wildlife/sounds.ts';
import { BELL, CARS, LOADS, NOSE, STOWED, WHISTLE, into, outOf, today, trainAt, type Frame } from './cars.ts';
import { Cars } from './cars-drawn.ts';
import { CrossingShow } from './crossing-show.ts';
import { BIG, engineLive } from './engine-model.ts';
import { TOP, inTunnel } from './line.ts';
import { railwayPins } from './line-map.ts';
import { lodger } from './lodger-model.ts';
import { wheels } from './models.ts';
import { LIVERY } from './paint.ts';
import { Plan } from './plan.ts';
import { Smoke } from './smoke.ts';
import * as S from './sounds.ts';
import { inWay } from './in-the-way.ts';
import { lay, type Rails } from './rails.ts';
import type { Itinerary } from './told.ts';
import { Timetable } from './timetable.ts';
import { PLATFORM } from './told.ts';
import { FULL, TrainScene, upon } from './train-scene.ts';
import { Travellers } from './travellers.ts';
import { MARKS, WetMarks } from './wet-marks.ts';
import { Works } from './works.ts';

/** How far off its wheels are drawn at all, and its shadow, in metres. */
const TURNS = 150;
const SHADED = 80;
/** The car with something on it, and the one with things in it. */
const WAGON = 3;
const FREIGHT = 4;
const p = { x: 0, y: 0, z: 0 };
const q = { x: 0, y: 0, z: 0 };

/** Its cars as they were last drawn, front to back, for whatever else is in one. */
export const drawnTrain: { cars: readonly Frame[] } = { cars: [] };

const runs = (rails: View['rails']): rails is Itinerary => rails.length > 0;

export const showRailway: Show = stage => new RailwayShow(stage).shown();

class RailwayShow {
  private readonly stage: Stage;
  private readonly scene: TrainScene;
  private readonly smoke = new Smoke();
  private readonly works: Works;
  private readonly travellers: Travellers;
  private readonly marks: WetMarks;
  private readonly timetable: Timetable;
  private crossings: CrossingShow | null = null;
  private drawn: Drawn | null = null;
  private view: View | null = null;
  private world: World | null = null;
  private plan: Plan | null = null;
  /** What the server said the plan is, to notice when that changes. */
  private planned = '';
  private rails: Rails | null = null;
  private knocks: readonly number[] | null = null;
  constructor(stage: Stage) {
    this.stage = stage;
    this.scene = new TrainScene(stage);
    this.works = new Works(this.scene, this.smoke);
    this.travellers = new Travellers(this.scene);
    this.marks = new WetMarks(this.scene);
    this.timetable = new Timetable(this.scene);
    drawnTrain.cars = this.scene.frames;
  }
  shown(): Shown {
    return {
      view: next => this.read(next),
      frame: (dt, tick, part) => this.frame(dt, tick, part),
      seat: id => this.travellers.seat(id),
      // It takes the view round with it, and leaves the camera to them.
      air: () =>
        this.travellers.aboard && !still()
          ? { yaw: this.travellers.turned, roll: 0, up: 0, back: 0, only: true }
          : null,
      around: () => this.around(),
      draw: () => this.draw(),
      ask: () => this.ask(),
      soft: at => this.soft(at),
      lies: put => this.lies(put),
      pins: () =>
        this.plan && this.scene.clock >= 0 ? railwayPins(this.scene.frames, LIVERY[today(this.plan.seed).livery]) : [],
      blocks: (ox, oy, oz, dx, dy, dz) => this.inWay(ox, oy, oz, dx, dy, dz, true)?.share ?? null,
      veils: (ax, ay, az, bx, by, bz) => !!this.inWay(ax, ay, az, bx - ax, by - ay, bz - az),
    };
  }

  // ---- What the server tells
  private read(next: View) {
    if (!runs(next.rails)) return;
    this.view = next;
    const plan = this.planFrom(next.rails, next.ring);
    const w = this.stage.world();
    if (w) {
      this.rails = lay(w, plan);
      if (w !== this.world) {
        this.world = w;
        this.crossings = new CrossingShow(this.scene, w);
      }
    }
    this.travellers.view(next);
    if (this.rails) this.marks.view(next, this.rails);
    if (!this.knocks || next.knocks.some((n, i) => n !== this.knocks![i])) this.knocked(next.knocks, plan);
  }
  private planFrom(rails: Itinerary, ring: View['ring']): Plan {
    const planned = rails.join();
    if (planned === this.planned && this.plan) return this.plan;
    this.planned = planned;
    const had = this.plan;
    const [since, whole, seed, ...halts] = rails;
    if (had?.since !== since || had.seed !== seed || had.whole !== whole) this.scene.clock = -1;
    return (this.plan = new Plan(since, whole, seed, ring ?? null, halts));
  }
  /** Somebody has hit the bell, the whistle or what is on the wagon. */
  private knocked(knocks: readonly number[], plan: Plan) {
    const had = this.knocks;
    this.knocks = knocks;
    if (!had) return;
    if (knocks[0] !== had[0]) this.works.strike();
    if (knocks[1] !== had[1]) this.works.whistle.blow('hit');
    if (knocks[2] === had[2]) return;
    this.works.fret = 1;
    const { is } = LOADS[today(plan.seed).load];
    const at = this.scene.aboard(WAGON, 0, 1.6, 0);
    const animals: Record<string, Sound> = { cow: moo, circus: roar };
    this.scene.hear(animals[is] ?? S.KNOCKED[is], at, 1, 60, true);
    if (is === 'hay') this.stage.burst([at.x, at.y + 0.8, at.z], [0, 1, 0], '#e2bd55', 16, 1.3);
  }

  // ---- As time goes on
  private frame(dt: number, tick: number, part: number) {
    const { scene, plan, view, travellers } = this;
    scene.time += dt;
    if (!plan || !view) return;
    const you = this.stage.me();
    scene.move(plan, you?.train ? you.train.t - 1 + part : tick, dt);
    travellers.step(dt, tick, part);
    scene.lookOut(view);
    this.marks.step();
    this.works.step(dt, view, this.world);
    this.smoke.step(dt, scene.wind);
    this.crossings?.step(dt, view);
    const speed = Math.abs(scene.now.v);
    if (travellers.aboard && speed > 1) want('train', speed / TOP);
    this.timetable.step(plan, you?.ground && !travellers.aboard ? you : null);
  }

  // ---- What there is to do, and what is in the way
  private ask(): string | null {
    if (!this.plan || this.view?.phase !== 'play') return null;
    const aboard = this.travellers.aboard ? this.timetable.askAboard(this.travellers.own.since) : undefined;
    return aboard === undefined ? this.timetable.askWaiting() : aboard;
  }
  /** Whatever of the train is in the way of something from o along d. */
  private inWay(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, bells = false) {
    const { rails, plan } = this;
    if (!rails || !plan || this.scene.clock < 0) return null;
    return inWay(rails, trainAt(plan, Math.round(this.scene.clock)), ox, oy, oz, dx, dy, dz, bells);
  }
  /** The bell and the whistle make a noise of their own. */
  private soft(at: readonly number[]) {
    if (!this.plan) return false;
    into(this.scene.frames[0], at[0], at[1], at[2], p);
    const near = Math.abs(p.z - BELL.z) < 0.8 || Math.abs(p.z - WHISTLE.z) < 0.6;
    return near && Math.abs(p.x) < 1 && p.y > 2.6 && p.y < 3.7;
  }
  /** Things in the freight car, and on the platforms. */
  private lies(put: Parameters<NonNullable<Shown['lies']>>[0]) {
    const goods = this.view?.goods;
    if (!goods || this.scene.clock < 0) return;
    goods.forEach((n, i) => {
      if (!n) return;
      const kind = KINDS[n - 1];
      if (i < STOWED.length) {
        outOf(this.scene.frames[FREIGHT], ...STOWED[i], p);
        put(kind, p.x, p.y, p.z);
      } else {
        put(kind, ...PLATFORM[i - STOWED.length]);
      }
    });
  }
  /** What keeps the camera in: the island, and the car you are in. */
  private around(): Solid | null {
    const { rails, world: w, travellers } = this;
    if (!travellers.aboard || !rails || !w) return null;
    const { car } = travellers.own;
    const f = this.scene.frames[car];
    const inside = rails.in[car];
    return {
      cast(x, y, z, dx, dy, dz, max) {
        const outer = cast(w, x, y, z, dx, dy, dz, max);
        into(f, x, y, z, p);
        into(f, x + dx, y + dy, z + dz, q);
        const inner = cast(inside, p.x, p.y, p.z, q.x - p.x, q.y - p.y, q.z - p.z, max);
        return !outer || (inner && inner.dist < outer.dist) ? inner : outer;
      },
      overlaps(x0, y0, z0, x1, y1, z1) {
        const s = (x1 - x0) / 2;
        const h = (y1 - y0) / 2;
        into(f, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, p);
        return (
          overlaps(w, x0, y0, z0, x1, y1, z1) || overlaps(inside, p.x - s, p.y - h, p.z - s, p.x + s, p.y + h, p.z + s)
        );
      },
    };
  }

  // ---- Drawing
  private draw() {
    const { plan, view, scene } = this;
    if (!plan || !view || scene.clock < 0) return;
    this.drawn ??= new Drawn(this.stage);
    const { cars, live, air, damp, light } = this.drawn;
    const { now, dark, time } = scene;
    const fired = now.leaves !== Infinity;
    const headlight = Math.max(dark, inTunnel(now.s + NOSE) ? 0.8 : 0);
    cars.draw(plan.seed, scene.frames, time, dark, fired ? headlight : 0);
    live.begin();
    this.drawn.lookAtLight(scene);
    this.movingParts(this.drawn, plan.seed);
    this.crossings?.draw(live);
    live.end();
    air.begin();
    this.smoke.draw(air, dark);
    damp.begin();
    this.marks.draw(damp, light);
    damp.end();
    air.end();
  }
  /** What turns, swings or breathes on the cars, and their shadows. */
  private movingParts({ cars, live, light }: Drawn, seed: number) {
    const { scene, works } = this;
    const { time, now } = scene;
    const { livery, load } = today(seed);
    const calm = still();
    const fire = now.leaves === Infinity ? 0 : 0.4 + 0.6 * clamp(Math.abs(now.v) / 4, 0, 1);
    const flicker = calm ? 0.6 : 0.6 + 0.25 * Math.sin(time * 9) + 0.15 * Math.sin(time * 23);
    const spin = works.gone / BIG;
    scene.frames.forEach((f, i) => {
      const d = scene.far(f.x, f.y + 1, f.z);
      if (d > TURNS || !cars.boxes[i].mesh.visible) return;
      const near = d < FULL;
      const stood = upon(live.rig, f).m;
      live.light = light;
      if (i) wheels(live, CARS[i].kind, spin, near);
      else engineLive(live, LIVERY[livery], { spin, bell: works.bell, fire, flicker, near });
      if (i === WAGON) lodger(live, LOADS[load].is, calm ? 0 : time, works.fret, near);
      if (d >= SHADED) return;
      const shade = this.stage.field.shades.rig.reset();
      shade.m.set(stood);
      shade.box(2.5, 0.004, CARS[i].half * 2, '#000', 0, 0.2, 0);
    });
  }
}

/** What it is all drawn with. Three draws what was made first first, so the order here matters. */
class Drawn {
  readonly cars: Cars;
  /** What moves on the cars and the gates, what can be seen through, and wet patches. */
  readonly live: Boxes;
  readonly air: Boxes;
  readonly damp: Boxes;
  /** The light on the train, and when that is next looked up. */
  readonly light = new Float32Array([0, 0, 0, 1]);
  private due = 0;
  constructor({ field }: Stage) {
    this.cars = new Cars(field);
    this.live = new Boxes(2600, lit(new MeshLambertMaterial()));
    this.air = new Boxes(660, seeThrough(0.72));
    this.damp = new Boxes(MARKS * 7, seeThrough(0.42));
    this.live.mesh.receiveShadow = true;
    this.damp.mesh.renderOrder = 1;
    this.air.mesh.renderOrder = 2;
    field.stage.add(this.live.mesh, this.damp.mesh, this.air.mesh);
  }
  lookAtLight({ time, frames, stage }: TrainScene) {
    if (time <= this.due) return;
    this.due = time + 0.2;
    stage.field.light(frames[2].x, frames[2].y + 1.5, frames[2].z, this.light);
  }
}
const seeThrough = (opacity: number) => lit(new MeshLambertMaterial({ transparent: true, opacity, depthWrite: false }));
