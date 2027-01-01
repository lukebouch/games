// Pieces maps are built from. x, z is a piece's middle and y its bottom unless said otherwise, and w, d its size along
// x and z.
import { finish, isWork } from '../kit/steps.ts';
import { cloudsBeyond, fenceIn, treesBeyond } from './kit/beyond.ts';
import { Buildings } from './kit/buildings.ts';
import { EARTH } from './kit/ground.ts';
import type { KitOptions } from './kit/options.ts';
import {
  BASE_DOOR,
  BASE_L,
  BASE_W,
  C,
  door,
  FACING,
  FLOOR,
  GRASS,
  type Opening,
  OUT,
  outline,
  type Side,
  spin,
  SUNNY,
  win,
  yawOf,
  yawTo,
} from './kit/shapes.ts';
import { moveSpans, moveSpot } from './kit/turn.ts';
import { CEILING } from './numbers.ts';
import {
  type Base,
  type Bounds,
  type Flag,
  indexWorld,
  type Mark,
  type Place,
  type Spawn,
  type Stand,
  type Water,
  type World,
  type Zone,
} from './world.ts';

export type { DigOptions, KitOptions } from './kit/options.ts';
export {
  type Axis,
  BASE_DOOR,
  BASE_L,
  BASE_W,
  C,
  cut,
  door,
  FACING,
  type Flags,
  FLOOR,
  GRASS,
  hash,
  type Opening,
  OUT,
  type Rect,
  RISE,
  RUN,
  type Side,
  spin,
  STAIR_L,
  STAIR_W,
  SUNNY,
  turnAxes,
  win,
  yawOf,
  yawTo,
} from './kit/shapes.ts';

export class Kit extends Buildings {
  readonly waters: Water[] = [];
  readonly airs: Bounds[] = [];
  readonly marks: Mark[] = [];
  readonly flags: Flag[] = [];
  readonly spawns: Spawn[] = [];
  readonly scattered: Place[] = [];
  readonly bases: Base[] = [];
  readonly stands: Stand[] = [];
  private hill: Zone | null = null;
  private seed: number;

  constructor(o: KitOptions) {
    super(o);
    this.seed = o.seed ?? 77;
  }
  /** Repeatable chance. */
  rnd(a = 0, b = 1) {
    this.seed = (this.seed * 16807) % 2147483647;
    return a + (this.seed / 2147483647) * (b - a);
  }

  water(x0: number, z0: number, x1: number, z1: number, y: number, flow?: Water['flow']) {
    const q: Water = { x0, z0, x1, z1, y };
    if (flow) q.flow = [...spin(flow[0], flow[1], this.frame?.turn ?? 0), flow[2]];
    this.waters.push(q);
  }
  /** A room of air under deep water, up to its ceiling. */
  air(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
    this.airs.push({ x0, y0, z0, x1, y1, z1 });
  }
  /** Something a game of its own puts here. See world.ts Mark. */
  mark(
    kind: string,
    x: number,
    y: number,
    z: number,
    more: { yaw?: number; to?: Mark['to']; is?: string; n?: number } = {},
  ) {
    this.marks.push({ kind, x, y, z, yaw: 0, ...more });
  }

  flag(x: number, y: number, z: number, c: string = C.red) {
    this.flags.push({ x, y, z, c });
  }
  /** The hill, with its yellow outline and flag. Its flag moves with `fx, fz`, from its middle. */
  zone(x: number, y: number, z: number, w: number, d: number, { h = 2.5, fx = 0, fz = 0 } = {}) {
    this.hill = { x, y, z, w, d, h };
    this.boxes.push(...outline(this.hill));
    this.flags.push({ x: x + fx, y, z: z + fz, c: C.cream, hill: true });
  }
  /** Side 0 red, 1 blue. Faces the middle of the map unless told otherwise. */
  spawn(side: 0 | 1, x: number, z: number, yaw = yawTo(x, z, 0, 0), y = this.floor(x, z)) {
    this.spawns.push({ x, y, z, yaw, side });
  }
  /** Where a side's flag stands: a plate to walk over. */
  stand(side: 0 | 1, x: number, z: number, y = this.floor(x, z)) {
    this.stands.push({ x, y, z, side });
    this.deco(1.8, 0.05, 1.8, side ? C.blue : C.red, x, y, z);
    this.deco(1.4, 0.07, 1.4, C.stone, x, y, z);
  }
  /**
   * Where everyone comes in without teams, and the way they look. Best out of sight of each other, and clear of the
   * bases and the hill.
   */
  scatter(l: [x: number, z: number, front: Side][]) {
    for (const [x, z, front] of l) this.scattered.push({ x, y: this.floor(x, z), z, yaw: yawOf(front) });
  }

  /**
   * A side's spawn building, with eight places to come in. It is long across the way it faces, with two doors there and
   * one at each end. Needs level ground.
   * Each pair of columns starts behind an open door so holding forward takes everyone outside.
   */
  base(side: 0 | 1, x: number, z: number, front: Side) {
    const c = side ? C.blue : C.red;
    const across = front === 'n' || front === 's';
    const [w, d] = across ? [BASE_L, BASE_W] : [BASE_W, BASE_L];
    const ops: Partial<Record<Side, Opening[]>> = {};
    const face = [door(-BASE_DOOR[0], BASE_DOOR[1]), door(BASE_DOOR[0], BASE_DOOR[1])];
    for (const s of ['n', 's', 'e', 'w'] as const)
      ops[s] = s === front ? face : s === FACING[front] ? [win(-2.4), win(2.4)] : [door()];
    this.house(x, z, w, d, { ...ops, c: side ? '#a9d2e8' : '#f0b8a0', rc: c, inner: false });
    this.deco(w - 0.8, 0.05, d - 0.8, C.cream, x, 2.96, z);
    for (const i of [-1, 1]) this.lamp(x + (across ? (i * w) / 4 : 0), 2.6, z + (across ? 0 : (i * d) / 4), 6);
    const [i, j] = OUT[front];
    // The team's sign over the front, kept between the wide doors' lintels.
    const sign = 0.44;
    this.deco(across ? sign : 0.06, 0.5, across ? 0.06 : sign, c, x + i * (w / 2 + 0.03), 2.4, z + j * (d / 2 + 0.03));
    this.bases.push({
      side,
      x0: x - w / 2 + 0.2,
      z0: z - d / 2 + 0.2,
      x1: x + w / 2 - 0.2,
      z1: z + d / 2 - 0.2,
      y0: 0,
      y1: FLOOR,
    });
    for (const a of [-3.1, -1.05, 1.05, 3.1]) {
      for (const b of [-1.05, 1.05]) this.spawn(side, x + (across ? a : b), z + (across ? b : a), yawOf(front));
    }
  }

  /**
   * Builds round 0, 0 and puts it down turned clockwise, as seen from above, by quarters. Ground is dug that far below
   * `y`. Keep x and z to whole metres for anything that digs.
   */
  placed(x: number, y: number, z: number, turn: number, f: () => void) {
    finish(this.placedInSteps(x, y, z, turn, f));
  }
  /** The same, pausing wherever `f` does. Nothing else may be built meanwhile. */
  *placedInSteps(x: number, y: number, z: number, turn: number, f: () => void): Generator<void, void> {
    if (this.frame) throw new Error('Already placing something');
    const spans = [this.boxes, this.panels, this.ladders, this.waters, this.airs, this.bases, this.lifts];
    const spots = [this.lamps, this.flags, this.spawns, this.scattered, this.stands, this.axles, this.marks];
    const spansBefore = spans.map(list => list.length);
    const spotsBefore = spots.map(list => list.length);
    const marks = this.marks.length;
    const timbers = this.timbers.length;
    const { hill } = this;
    const at = { x, y, z, turn: ((turn % 4) + 4) % 4 };
    this.frame = at;
    try {
      const more: unknown = f();
      if (isWork(more)) yield* more;
    } finally {
      this.frame = null;
    }
    spans.forEach((list, i) => moveSpans(list, spansBefore[i], at));
    spots.forEach((list, i) => {
      for (const spot of list.slice(spotsBefore[i])) moveSpot(spot, at);
    });
    for (const mark of this.marks.slice(marks)) {
      if (!mark.to) continue;
      const to = { x: mark.to[0], y: mark.to[1], z: mark.to[2] };
      moveSpot(to, at);
      mark.to = [to.x, to.y, to.z];
    }
    const sideways = at.turn % 2 === 1;
    if (this.hill && this.hill !== hill) {
      moveSpot(this.hill, at);
      if (sideways) [this.hill.w, this.hill.d] = [this.hill.d, this.hill.w];
    }
    for (const t of this.timbers.slice(timbers)) {
      const [a, b] = t.ax === 'x' ? spin(t.u, t.v, at.turn) : spin(t.v, t.u, at.turn);
      t.floor += y;
      if (sideways) t.ax = t.ax === 'x' ? 'z' : 'x';
      [t.u, t.v] = t.ax === 'x' ? [x + a, z + b] : [z + b, x + a];
    }
  }
  /** The finished map: fills in roofs, timbers, the fence and what is beyond it. */
  done(): World {
    return finish(this.doneInSteps());
  }
  /** The same, in a few steps. */
  *doneInSteps(): Generator<void, World> {
    this.settle();
    const { name, soil = EARTH, turf, palette = SUNNY, land, ground, undergrowth, deep } = this.o;
    const { w, d, hill, lie } = this;
    if (!hill) throw new Error(`${name} has no hill`);
    const cap = Array.from({ length: w * d }, (_, c) => this.dug[c] ?? this.colour(c));
    yield;
    this.closeRoofs();
    this.propRoofs();
    yield;
    fenceIn(this, w, d, land?.fence);
    const rnd = (a: number, b: number) => this.rnd(a, b);
    const trees = treesBeyond(w, d, rnd);
    const clouds = cloudsBeyond(w, rnd);
    if (deep && land) {
      for (const water of this.waters) {
        if (!water.flow && Math.abs(water.y - land.water) < 1e-3) water.deep = true;
      }
    }
    return indexWorld({
      ...(this.airs.length ? { airs: this.airs } : {}),
      ...(this.marks.length ? { marks: this.marks } : {}),
      name,
      w,
      d,
      terrain: {
        w,
        d,
        h: this.h,
        cap,
        soil: new Array<string>(w * d).fill(soil),
        ...(turf ? { turf: this.turfs(turf) } : {}),
        ...(lie ? { lie } : {}),
      },
      boxes: this.boxes,
      ladders: this.ladders,
      ...(this.lifts.length ? { lifts: this.lifts } : {}),
      water: this.waters,
      lamps: this.lamps,
      flags: this.flags,
      zone: hill,
      spawns: this.spawns,
      scattered: this.scattered,
      bases: this.bases,
      stands: this.stands,
      palette,
      ...(undergrowth ? { undergrowth } : {}),
      backdrop: { trees, clouds, land, ground: ground ?? [...GRASS[0]] },
      ceiling: CEILING + (lie ? lie.reduce((a, v) => Math.max(a, v), 0) : 0),
    });
  }
}
