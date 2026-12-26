// One great wave as a browser has it: worked out as the match does it, drawn, and known to whatever it goes over.
import { DataUtils } from 'three';
import { saving } from '../../../kit/canvas/battery.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Flow } from '../../../engine/sea.ts';
import { groundAt, type World } from '../../../engine/world.ts';
import type { Stage } from '../parts.ts';
import { seaAt, type Tide } from '../sea/surface.ts';
import { flood } from './flood.ts';
import { Gulls } from './gulls.ts';
import { Look, frame, type Frame, type Ground } from './look.ts';
import { Scout, shoreOf } from './scout.ts';
import { Sea } from './sea.ts';
import { Lumps } from './spray.ts';
import { DRY, forget, runOf, sample, surgeOf, type Run, type Still } from './tide.ts';
import { CELL } from './water.ts';
import { BACK, EVERY, LASTS, LONG, STEPS, WAYS, wayOf } from './wave.ts';

/** Milliseconds a frame may spend catching up, and looking ahead. */
const SPARE = 7;
const AHEAD = 3;
/** Ticks it may be out by before it jumps to where it should be, rather than drawing level bit by bit. */
const JUMPS = 30;
/** Steps it may be behind by before it leaves out those between. */
const BEHIND = 12;
/** Seconds it takes the ground to dry, and the last of it to, however late it was wet. */
const DRIES = 50;
const AIRS = 18;
/** How much wetter each step under water makes it, up to 1. */
const SOAKS = 0.08;
/** Steps from one time that paint is washed off to the next. */
const RINSES = 5;

export class Surf {
  readonly id: number;
  readonly scout: Scout;
  readonly run: Run;
  /** The way it goes, east and south. */
  readonly way: readonly [x: number, z: number];
  /** Numbers by chance, the same in every browser. */
  readonly rnd: () => number;
  readonly gulls: Gulls;
  /** Where it will come, as a picture to lay over the map, once that is known. */
  map: HTMLCanvasElement | null = null;
  /** Ticks since it set off, as drawn. */
  t: number;
  /** How far along its way the crest is, in metres from the island's middle. */
  crest = 0;
  /** Whether it is up to be seen, and not the sea as it always is. */
  drawn = false;
  /** The last step that has been taken in. */
  taken = -1;
  /** Whether each cell has been under water. */
  readonly been: Uint8Array;

  private readonly stage: Stage;
  private readonly from: number;
  private readonly sea: Sea;
  private readonly lumps: Lumps;
  /** The water round the island, and the strip of open sea: each as it looks after the last two steps. */
  private readonly look: Look;
  private readonly far: Look;
  private readonly frames: readonly [Frame, Frame];
  private readonly fars: readonly [Frame, Frame];
  private readonly open: Ground;
  private readonly none = new Float32Array(LONG);
  /** How damp each cell is, and how far over the sea's level it has been under water. */
  private readonly damp: Float32Array;
  private readonly mark: Float32Array;
  /** Where the water is, for the field. */
  private readonly flow: Flow;
  /** The step that the world was last told of, and the last that washed paint off. */
  private surged = -1;
  private washed = 0;

  constructor(stage: Stage, w: World, tide: Tide, rnd: () => number) {
    const run = runOf(w, tide);
    const { bed, surge } = run;
    const cells = bed.nx * bed.nz;
    this.stage = stage;
    this.id = tide.id;
    this.from = tide.from;
    this.t = tide.t;
    this.run = run;
    this.rnd = rnd;
    this.way = wayOf(tide.from);
    this.sea = new Sea(bed, stage.field.waterAt(bed.sea));
    this.sea.u.way.value.set(...this.way);
    this.lumps = new Lumps();
    this.look = new Look(bed.nx, bed.nz);
    this.far = new Look(LONG, 1);
    this.frames = [frame(cells), frame(cells)];
    this.fars = [frame(LONG), frame(LONG)];
    this.open = { high: surge.strip.bed, sea: bed.sea, still: null, x0: 0, z0: 0 };
    this.scout = new Scout(w, tide.from, tide.size);
    const along = shoreOf(bed, WAYS).filter(s => (s.open >> tide.from) & 1);
    this.gulls = new Gulls(along, this.way, rnd);
    this.been = new Uint8Array(cells);
    this.damp = new Float32Array(cells);
    this.mark = new Float32Array(cells);
    this.flow = {
      map: this.sea.map,
      x: bed.x0,
      z: bed.z0,
      w: bed.nx * CELL,
      d: bed.nz * CELL,
      high: bed.sea,
      top: (x, z) => {
        const s = run.after(this.taken);
        return s ? (sample(bed, s, x, z)?.y ?? null) : null;
      },
      rise: (x, z) => this.rise(x, z),
    };
    stage.field.stage.add(...this.sea.meshes, this.lumps.mesh);
  }

  /** Seconds since it set off, as drawn. */
  get seconds() {
    return this.t * TICK;
  }
  get step() {
    return Math.min(STEPS - 1, Math.floor(this.t / EVERY));
  }
  /** Where it breaks. */
  get breaks() {
    return this.look.breaks;
  }
  /** The wave as it is for someone just now (sea/surface.ts). */
  tide(t = this.t): Tide {
    return { id: this.id, from: this.from, size: this.run.surge.size, t };
  }

  /** On to `due` ticks after it set off, or most of the way. Whether there is anything of it to be seen. */
  frame(dt: number, due: number, world: World): boolean {
    const to = this.t + dt / TICK;
    this.t = Math.abs(due - this.t) > JUMPS ? due : to + (due - to) * Math.min(1, dt * 4);
    if (this.seconds > LASTS) {
      this.rests(world);
      return false;
    }
    const { field } = this.stage;
    const { bed } = this.run;
    const { step } = this;
    const reached = this.run.reach(step + 1, SPARE);
    const ready = this.take(step) && (field.lighting !== 'Ultra' || this.sea.ultra(field.waterAt(bed.sea).time));
    if (reached && !this.map && this.scout.go(Infinity, AHEAD)) this.map = flood(world, this.scout);
    field.moveWater(bed.sea, ready ? this.flow : null);
    this.drawn = ready;
    if (step !== this.surged || !ready) {
      this.surged = step;
      world.surge = ready ? surgeOf(bed, this.run.after(step)) : undefined;
    }
    this.show(dt, step, ready);
    if (ready) this.rinse(step);
    return ready;
  }

  /** The sea lies still again. */
  private rests(world: World) {
    this.drawn = false;
    world.surge = undefined;
    this.stage.field.moveWater(this.run.bed.sea, null);
    this.hide();
  }
  private hide() {
    for (const m of this.sea.meshes) m.visible = false;
  }

  /** Takes in every step up to the one after `step`. Whether they are all worked out yet. */
  private take(step: number) {
    if (this.taken < 0 || step + 1 - this.taken > BEHIND) this.taken = Math.max(-1, step - 1);
    while (this.taken < step + 1) {
      const s = this.run.after(this.taken + 1);
      if (!s) return false;
      this.taken++;
      const near = this.frames[this.taken & 1];
      const far = this.fars[this.taken & 1];
      this.look.dress(s, this.run.bed, near);
      this.far.dress({ level: s.open, vx: s.go, vz: this.none }, this.open, far);
      this.turn(far);
      this.sea.take(near, far, s.level, this.look.breaks);
      this.soak(s.level);
    }
    return true;
  }
  /** The strip of open sea runs along x whichever way the wave goes: its speeds and leans are turned to that way. */
  private turn({ lean, run }: Frame) {
    const [x, z] = this.way;
    for (let i = 0; i < lean.length; i += 4) {
      const leans = DataUtils.fromHalfFloat(lean[i + 2]);
      const goes = DataUtils.fromHalfFloat(run[i]);
      lean[i + 2] = DataUtils.toHalfFloat(leans * x);
      lean[i + 3] = DataUtils.toHalfFloat(leans * z);
      run[i] = DataUtils.toHalfFloat(goes * x);
      run[i + 1] = DataUtils.toHalfFloat(goes * z);
    }
  }
  /** What it is over is wet, up to where it reached, and dries once it has gone. */
  private soak(level: Float32Array) {
    const { been, damp, mark } = this;
    const { bed } = this.run;
    const most = Math.min(1, Math.max(0, (LASTS - this.taken * EVERY * TICK) / AIRS));
    let high = 0;
    for (let c = 0; c < level.length; c++) {
      if (level[c] !== DRY) {
        been[c] = 1;
        damp[c] = Math.min(most, damp[c] + SOAKS);
        mark[c] = Math.max(mark[c], level[c] - bed.sea);
      } else if (bed.still[c] <= 0 && damp[c] > 0) {
        damp[c] = Math.min(most, Math.max(0, damp[c] - (EVERY * TICK) / DRIES));
      }
      if (damp[c] > 0 && mark[c] > high) high = mark[c];
    }
    this.sea.tell(level, damp, mark);
    this.flow.high = bed.sea + high + 0.4;
  }

  private show(dt: number, step: number, ready: boolean) {
    const { field } = this.stage;
    const { sea, lumps, run } = this;
    const eye = field.cam.position;
    const sees = (x: number, y: number, z: number, r: number) => field.inView(x, y, z, r);
    this.crest = crestOf(run.after(step));
    sea.u.part.value = Math.min(1, this.t / EVERY - step);
    const { plain, light } = field.waterAt(run.bed.sea);
    lumps.by(light);
    sea.show(eye, sees, this.crest, plain);
    if (!ready) {
      this.hide();
      return;
    }
    // The open sea is always in sight.
    sea.meshes[sea.meshes.length - 1].visible = true;
    const next = run.after(step + 1);
    const level = (x: number, z: number) => {
      const l = next?.level[this.cell(x, z)];
      return l === undefined || l === DRY ? null : l;
    };
    lumps.move(dt, this.breaks, eye, sees, level, still() ? 0.12 : saving() ? 0.4 : 1);
  }
  private cell(x: number, z: number) {
    const { nx, x0, z0 } = this.run.bed;
    return Math.floor((z - z0) / CELL) * nx + Math.floor((x - x0) / CELL);
  }
  /** Washes off the paint that it is over, a few times a second. */
  private rinse(step: number) {
    const now = this.run.after(step + 1);
    if (!now || step < this.washed + RINSES) return;
    this.washed = step;
    this.stage.field.rinse((x, y, z) => {
      const c = this.cell(x, z);
      const l = now.level[c];
      return !!this.been[c] && l !== DRY && l > y + 0.05;
    });
  }

  /** How far the sea stands above its level at rest, or its bed where that is bare. */
  rise(x: number, z: number): number {
    const w = this.stage.world();
    if (!w) return 0;
    const { bed } = this.run;
    const { nx, nz, x0, z0, sea } = bed;
    const inGrid = x > x0 + CELL && z > z0 + CELL && x < x0 + (nx - 1) * CELL && z < z0 + (nz - 1) * CELL;
    return inGrid ? (seaAt(w, x, z, this.tide())?.y ?? groundAt(w, x, z)) - sea : this.openRise(x, z);
  }
  /** The same out at sea, where it is the same all along the wave. */
  private openRise(x: number, z: number) {
    const { step, way } = this;
    const a = this.run.after(step);
    const b = this.run.after(step + 1);
    if (!a || !b) return 0;
    const i = Math.max(0, Math.min(LONG - 1.001, (x * way[0] + z * way[1] + BACK) / CELL - 0.5));
    const j = Math.floor(i);
    const u = i - j;
    const f = Math.min(1, this.t / EVERY - step);
    return (
      (a.open[j] * (1 - u) + a.open[j + 1] * u) * (1 - f) +
      (b.open[j] * (1 - u) + b.open[j + 1] * u) * f -
      this.run.bed.sea
    );
  }

  /** It is over, and the sea is as it always is. */
  end() {
    const w = this.stage.world();
    if (w) {
      forget(w, this.id);
      this.stage.field.moveWater(this.run.bed.sea, null);
      w.surge = undefined;
    }
    this.sea.dispose();
    this.lumps.dispose();
  }
}

/** Where the open sea stands highest after a step, in metres along the way the wave goes. */
function crestOf(now: Still | null) {
  let most = 0;
  if (now) {
    for (let i = 1; i < LONG; i++) {
      if (now.open[i] > now.open[most]) most = i;
    }
  }
  return (most + 0.5) * CELL - BACK;
}
