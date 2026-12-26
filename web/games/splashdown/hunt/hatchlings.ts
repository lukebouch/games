// Something small that has made up its mind who its mother is, and goes wherever they go.
import { ease } from '../../../kit/canvas/smooth.ts';
import { angle, clamp } from '../../../kit/math.ts';
import type { Spot, Stage } from '../parts.ts';
import type { About } from './about.ts';
import { hatchling } from './models.ts';
import { peep } from './sounds.ts';

/** Seconds between two words from one, more or less, and how fast it can go, in metres a second. */
const PEEPS = 5;
const RUNS = 7.5;
/** Metres it may be left behind before it is simply there again, and how many places it remembers of the way. */
const LOST = 14;
const TRAIL = 24;

/**
 * Where one is, how fast it goes, 0 to 1, and how far it has gone. `trail` is the way whoever it follows went, three
 * numbers a place, and `after` where they are, neither known at first.
 */
type Hatchling = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  go: number;
  s: number;
  trail: number[];
  due: number;
  after: Spot;
};

export class Hatchlings {
  private readonly all = new Map<number, Hatchling>();
  private readonly stage: Stage;
  private readonly about: About;
  constructor(stage: Stage, about: About) {
    this.stage = stage;
    this.about = about;
  }
  read(mothers: readonly number[]) {
    for (const id of this.all.keys()) {
      if (!mothers.includes(id)) this.all.delete(id);
    }
    for (const id of mothers) {
      if (this.all.has(id)) continue;
      const after = { x: NaN, y: 0, z: 0 };
      this.all.set(id, { x: NaN, y: 0, z: 0, yaw: 0, go: 0, s: 0, trail: [], due: 1, after });
    }
  }
  frame(dt: number) {
    for (const [id, c] of this.all) {
      if (Number.isNaN(c.after.x)) continue;
      this.follow(c, dt);
      if ((c.due -= dt) < 0) {
        c.due = PEEPS * (0.6 + Math.random());
        this.about.sound(peep, c.x, c.y + 0.4, c.z, id === this.stage.myId ? 0.35 : 0.5);
      }
    }
  }
  /** It goes where its mother went, a little behind, and hurries when it is left. */
  private follow(c: Hatchling, dt: number) {
    const { trail, after } = c;
    if (Number.isNaN(c.x) || Math.hypot(after.x - c.x, after.z - c.z) > LOST) {
      c.x = after.x + 0.9;
      c.y = after.y;
      c.z = after.z + 0.9;
      trail.length = 0;
    }
    const n = trail.length;
    if (!n || Math.hypot(after.x - trail[n - 3], after.z - trail[n - 1]) > 0.3) trail.push(after.x, after.y, after.z);
    if (trail.length > 3 * TRAIL) trail.splice(0, 3);
    while (trail.length > 3 && Math.hypot(trail[0] - c.x, trail[2] - c.z) < 0.35) trail.splice(0, 3);
    const gap = Math.hypot(after.x - c.x, after.z - c.z);
    const dx = trail[0] - c.x;
    const dz = trail[2] - c.z;
    const d = Math.hypot(dx, dz);
    const to = gap < 1.25 ? 0 : clamp((gap - 1.1) * 0.9, 0, 1);
    const k = ease(10, dt);
    c.go += (to - c.go) * k;
    if (d > 0.05 && c.go > 0.02) {
      const step = Math.min(d, c.go * RUNS * dt);
      c.x += (dx / d) * step;
      c.z += (dz / d) * step;
      c.s += step;
      c.y += (trail[1] - c.y) * Math.min(1, (step / d) * 1.5);
    }
    const want = c.go > 0.05 ? Math.atan2(-dx, -dz) : Math.atan2(c.x - after.x, c.z - after.z);
    c.yaw += angle(want - c.yaw) * k;
  }
  /** `at` is where someone is drawn, for each to go after. */
  draw(clock: number, at: (id: number) => Spot | undefined) {
    const { field } = this.stage;
    for (const [id, c] of this.all) {
      const mother = at(id);
      if (mother) {
        c.after.x = mother.x;
        c.after.y = mother.y;
        c.after.z = mother.z;
      }
      if (!Number.isNaN(c.x) && this.about.far(c.x, c.y, c.z) < 60 && field.inView(c.x, c.y + 0.4, c.z, 0.8))
        hatchling(field.things.rig.reset().move(c.x, c.y, c.z).ry(c.yaw), clock, clock ? c.go : 0, c.s, id);
    }
  }
}
