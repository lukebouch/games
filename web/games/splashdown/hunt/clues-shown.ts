// The clues as a browser has them: where each has got to, how it is drawn, and the sounds it makes.
import { angle, clamp } from '../../../kit/math.ts';
import { ease } from '../../../kit/canvas/smooth.ts';
import type { Light } from '../../../kit/three/boxes.ts';
import { waterAt, type World } from '../../../engine/world.ts';
import { WHO } from '../folk/told.ts';
import type { Mine, Stage } from '../parts.ts';
import type { About } from './about.ts';
import { roughness } from './about.ts';
import { bottle, glint, loose, pinned, roll, thief } from './models.ts';
import { clink, flutter, scuttle } from './sounds.ts';
import { BOTTLE, CLUE, CRAB, KEPT, LOOSE, PINNED, TOUCH } from './told.ts';

/** How far off they are drawn, in metres. */
const FAR = 130;
const LAMP: Light = [0.8, 0.8, 0.8, 0];
/** How high over a clue the sun catches it. */
const GLINTS = { [BOTTLE]: 0.55, [CRAB]: 1.25, [KEPT]: 0.85 } as Record<number, number>;

/**
 * One of them, where it is and where it was last said to be. `go` is 1 while it runs, `s` how far it has run, and
 * `due` when it next makes a sound.
 */
type Clue = {
  id: number;
  how: number;
  x: number;
  y: number;
  z: number;
  to: { x: number; y: number; z: number };
  yaw: number;
  go: number;
  s: number;
  light: Float32Array;
  afloat: boolean;
  due: number;
  seen: number;
};

export class CluesShown {
  private readonly all = new Map<number, Clue>();
  private readonly stage: Stage;
  private readonly about: About;
  private reading = 0;
  constructor(stage: Stage, about: About) {
    this.stage = stage;
    this.about = about;
  }

  // ---- What the server says
  /** `folk` is everyone who lives there (folk/told.ts), and `first` whether nothing was known before. */
  read(told: readonly number[], folk: readonly number[], w: World, first: boolean) {
    this.reading++;
    for (let i = 0; i < told.length; i += CLUE) this.readOne(told, i, folk, w);
    for (const [id, c] of this.all) {
      if (c.seen === this.reading) continue;
      this.all.delete(id);
      if (!first) this.gone(c);
    }
  }
  private readOne(told: readonly number[], i: number, folk: readonly number[], w: World) {
    const [id, how, x, y, z, facing] = [told[i], told[i + 1], told[i + 2], told[i + 3], told[i + 4], told[i + 5]];
    let c = this.all.get(id);
    // Whatever one was in, it is a sheet of paper on the ground from then on.
    if (!c || c.how !== how) {
      c = this.begin(id, how, x, y, z);
      if (how !== KEPT) c.yaw = facing / 100;
      this.all.set(id, c);
    }
    c.seen = this.reading;
    c.to.x = x;
    c.to.y = y;
    c.to.z = z;
    if (how === CRAB) {
      if (facing && !c.go) this.about.sound(scuttle, x, y + 0.2, z, 0.8);
      c.go = facing;
    } else if (how === KEPT) {
      const n = folk.findIndex((who, j) => j % WHO === 0 && who === facing);
      if (n >= 0) c.yaw = folk[n + 8] / 100;
    } else {
      c.x = x;
      c.y = y;
      c.z = z;
    }
    const top = how === BOTTLE || how === LOOSE ? waterAt(w, x, y - 0.12, z) : null;
    c.afloat = typeof top === 'number' && Math.abs(top - y) < 0.3;
  }
  private begin(id: number, how: number, x: number, y: number, z: number): Clue {
    return {
      id,
      how,
      x,
      y,
      z,
      to: { x, y, z },
      yaw: 0,
      go: 0,
      s: 0,
      light: this.about.lightAt(x, y, z),
      afloat: false,
      due: Math.random() * 5,
      seen: 0,
    };
  }
  /** One has been taken, or has come out of what it was in. */
  private gone({ how, x, y, z }: Clue) {
    if (how === BOTTLE) {
      this.about.sound(clink, x, y + 0.4, z, 1);
      if (this.about.far(x, y, z) < 60) this.stage.burst([x, y + 0.4, z], [0, 1, 0], '#8fd4e6', 7, 0.6, false);
    } else if (how !== KEPT) this.about.sound(flutter, x, y + 0.4, z, 0.9);
  }

  // ---- Each frame
  frame(dt: number) {
    for (const c of this.all.values()) {
      if (c.how === CRAB) this.run(c, dt);
      if ((c.due -= dt) < 0) {
        c.due = 3 + Math.random() * 4;
        this.stir(c);
      }
    }
  }
  /** A crab is told of thirty times a second, and goes on smoothly in between. */
  private run(c: Clue, dt: number) {
    const k = ease(16, dt);
    const dx = (c.to.x - c.x) * k;
    const dz = (c.to.z - c.z) * k;
    const on = Math.hypot(dx, dz);
    c.x += dx;
    c.y += (c.to.y - c.y) * k;
    c.z += dz;
    c.s += on;
    const eye = this.stage.field.cam.position;
    const to = c.go && on > 1e-4 ? Math.atan2(dx, dz) : Math.atan2(eye.x - c.x, eye.z - c.z);
    const turn = angle(to - c.yaw);
    if (c.go || Math.abs(turn) > 0.5) c.yaw += turn * ease(c.go ? 14 : 5, dt);
  }
  private stir({ how, afloat, x, y, z }: Clue) {
    if (this.about.far(x, y, z) >= 20) return;
    if (how === BOTTLE && afloat) this.stage.sound(clink, x, y + 0.3, z, 0.4);
    else if (how === PINNED) this.stage.sound(flutter, x, y, z, 0.25);
  }

  draw(now: number) {
    for (const c of this.all.values()) {
      const d = this.about.far(c.x, c.y, c.z);
      if (d < FAR && this.stage.field.inView(c.x, c.y + 0.5, c.z, 1.4)) this.drawOne(c, d, now);
    }
  }
  private drawOne(c: Clue, d: number, now: number) {
    const { things } = this.stage.field;
    const r = things.rig;
    const far = roughness(d);
    const y = c.y + (c.afloat ? this.stage.heave(c.x, c.z) : 0);
    things.light = c.light;
    r.reset().move(c.x, y, c.z);
    if (c.how === BOTTLE) bottle(r, now, c.afloat, c.id, far);
    else if (c.how === PINNED) pinned(r.ry(c.yaw), now, c.id, far);
    else if (c.how === LOOSE) loose(r.ry(c.yaw), now, c.id, c.afloat, far);
    else if (c.how === CRAB) thief(r.ry(c.yaw), now, c.id, c.go, c.s, far);
    else roll(r.ry(c.yaw).move(0.6, 0, -0.06).rz(0.2), 0.82, 0.085);
    // The sun catches it every so often, which is how it is seen from a way off.
    const u = (now * 0.4 + c.id * 0.37) % 1;
    if (u >= 0.24 || !now) return;
    things.light = LAMP;
    r.reset().move(c.x, y, c.z);
    const size = Math.sin((u / 0.24) * Math.PI) * clamp(0.5 + d * 0.013, 0.5, 1.5);
    glint(r, 0, GLINTS[c.how] ?? 0.2, 0, size, u * 5);
  }

  /** Whether one they could have instead of the sketch they hold is within reach. */
  canSwap(me: Mine) {
    return [...this.all.values()].some(
      c =>
        c.how !== KEPT &&
        Math.hypot(c.x - me.x, c.z - me.z) < TOUCH + 0.35 &&
        Math.abs(c.y - (c.how === PINNED ? 1.4 : 0) - me.y) < 1.5,
    );
  }
  /** Whether a ball that stopped there met one. */
  isAt(at: readonly number[]) {
    return [...this.all.values()].some(c => c.how !== KEPT && Math.hypot(c.x - at[0], c.y - at[1], c.z - at[2]) < 0.9);
  }
}
