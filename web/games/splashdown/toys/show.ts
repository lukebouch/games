// What browsers draw, play and stop balls on for the toys. How each looks and sounds is in its entry in table.ts.
import { TICK } from '../../../shared/protocol.ts';
import { still } from '../../../kit/canvas/motion.ts';
import type { Own, View } from '../protocol.ts';
import type { Show, Stage } from '../parts.ts';
import { Doing, Subject, type Shown } from './subject.ts';
import { KINDS } from './table.ts';
import { DONE, Field, STANDS, furnish, newToy, settle, type Kind, type Toy } from './toy.ts';

/**
 * How far off most can be seen, in metres, and how far off their shadows and everything that runs on are bothered with.
 */
const SEEN = 62;
const NEAR = 26;
const RUNS = 60;
/** The most shadows at once: everyone else's come out of the same few. */
const SHADOWS = 9;
/**
 * Seconds ago at the most that something can have happened for it to be heard now by someone who has only just been
 * told.
 */
const LATE = 2;
/** Seconds that one which doesn't say goes on running for. */
const LONG = 12;
/** Its holds past this many aren't told apart. */
const HOLDS = 32;
const NOBODY: readonly number[] = [];

/** Whether that is where it already stands, by its numbers in Told.toys from `o` on. */
const stands = (t: Toy, k: Kind, l: readonly number[], o: number) =>
  t.k === k && t.x === l[o + 1] && t.y === l[o + 2] && t.z === l[o + 3] && t.yaw === l[o + 4];

/** The toys of this match as this browser has them. */
class Yard {
  private readonly stage: Stage;
  private readonly field = new Field();
  private readonly all: Shown[] = [];
  private readonly near: Shown[] = [];
  private readonly subject: Subject;
  private readonly doing: Doing;
  /** What it was told last. */
  private told: number[] | null = null;
  private done: number[] | null = null;
  private tick = 0;
  private sweep = 0;
  private spied: readonly number[] = [];
  private cross: readonly [x: number, z: number] | null = null;
  constructor(stage: Stage) {
    this.stage = stage;
    this.subject = new Subject(stage.field, this.all);
    this.doing = new Doing(stage, this.subject);
  }

  view(v: View, own: Own) {
    this.tick = v.tick;
    this.sweep = own.sweep ?? 0;
    this.spied = own.spied ?? NOBODY;
    this.cross = own.cross ?? null;
    if (v.toys !== this.told) {
      this.place((this.told = v.toys));
      this.done = null;
    }
    if (v.toyed !== this.done) this.change((this.done = v.toyed), v.tick);
  }
  /** Sets them all out, or moves whichever has got up and gone. */
  private place(l: number[]) {
    const { all, stage } = this;
    for (let i = 0; i * STANDS < l.length; i++) {
      const o = i * STANDS;
      const k: Kind | undefined = KINDS[l[o]];
      const had = all[i];
      if (!k || (had && stands(had.t, k, l, o))) continue;
      const t = newToy(i, k, { x: l[o + 1], y: l[o + 2], z: l[o + 3] }, l[o + 4], l[o + 5]);
      const light = new Float32Array(4);
      if (had) {
        t.n = had.t.n;
        t.t = had.t.t;
        t.by = had.t.by;
        t.on = had.t.on;
      }
      stage.field.light(t.x, t.y + 0.9, t.z, light);
      all[i] = { t: settle(t), at: had?.at ?? -Infinity, ats: had?.ats ?? [], c: had?.c ?? '#f4ecd6', d: 0, light };
    }
    all.length = l.length / STANDS;
    this.field.set(all.map(a => a.t));
    const w = stage.world();
    if (w) furnish(w, this.field);
  }
  /** How each is now, and what is heard of whatever has just happened. */
  private change(l: number[], now: number) {
    const { subject } = this;
    for (const a of this.all) {
      const o = a.t.i * DONE;
      const { t } = a;
      const was = t.t;
      if (t.n === l[o] && was === l[o + 1] && t.by === l[o + 2] && t.on === l[o + 3]) continue;
      t.n = l[o];
      t.t = l[o + 1];
      t.by = l[o + 2];
      t.on = l[o + 3];
      settle(t);
      if (t.by) a.c = this.stage.colour(t.by);
      if (t.t === was) continue;
      const ago = Math.max(0, (now - t.t) * TICK);
      a.at = subject.time - ago;
      if (t.on < HOLDS) a.ats[t.on] = a.at;
      if (ago < LATE && t.k.hear) {
        subject.shown = a;
        a.d = this.apart(a);
        t.k.hear(subject, this.doing);
      }
    }
  }
  /** How far off it is being looked at from. */
  private apart({ t }: Shown) {
    const c = this.stage.field.cam.position;
    return Math.hypot(t.x - c.x, t.y + 1 - c.y, t.z - c.z);
  }

  frame(dt: number, clock: number) {
    const { subject } = this;
    subject.time += dt;
    subject.clock = clock;
    for (const a of this.all) {
      const { runs, sky, always } = a.t.k;
      if (!runs || (!always && (subject.time - a.at > (sky?.long ?? LONG) || still()))) continue;
      a.d = this.apart(a);
      if (sky || a.d < RUNS) {
        subject.shown = a;
        runs(subject, this.doing, dt);
      }
    }
  }

  draw(where: Subject['where']) {
    this.subject.where = where;
    this.gather();
    let shadows = 0;
    for (const a of this.near) {
      this.drawOne(a);
      const wide = a.t.k.shade ?? 1;
      if (wide && a.d < NEAR && shadows < SHADOWS) {
        shadows++;
        this.drawShadow(a.t, wide);
      }
    }
    this.drawSkies();
  }
  /** Which of them can be seen. */
  private gather() {
    const { near, stage } = this;
    near.length = 0;
    for (const a of this.all) {
      const { k } = a.t;
      a.d = this.apart(a);
      const up = (k.tall ?? 2.4) / 2;
      const reach = (k.size ?? 1.5) + up + 0.4;
      if (a.d < (k.seen ?? SEEN) && stage.field.inView(a.t.x, a.t.y + up, a.t.z, reach)) near.push(a);
    }
    // The nearest first, in case there is ever no room for all of them.
    near.sort((a, b) => a.d - b.d);
  }
  private drawOne(a: Shown) {
    const { stage, subject } = this;
    const { t } = a;
    subject.shown = a;
    subject.lit(false);
    const afloat = t.k.where.some(w => w.by === 'sea');
    const r = stage.field.things.rig.reset();
    t.k.look(r.move(t.x, t.y + (afloat ? stage.heave(t.x, t.z) : 0), t.z).ry(t.yaw), subject);
  }
  private drawShadow(t: Toy, wide: number) {
    this.stage.field.shades.rig
      .reset()
      .move(t.x, t.y + 0.012, t.z)
      .ry(t.yaw)
      .box(wide, 0.004, wide * 0.9, '#000');
  }
  /** What any of them does to the sky or over the land. */
  private drawSkies() {
    const { subject } = this;
    for (const a of this.all) {
      const { t } = a;
      const { sky } = t.k;
      // Without motion there is none of it, as `age` is by then long past.
      if (!sky || subject.time - a.at > sky.long || still()) continue;
      subject.shown = a;
      sky.look(subject.lit(true).reset().move(t.x, t.y, t.z).ry(t.yaw), subject);
    }
  }

  pins() {
    const { cross } = this;
    return cross ? [{ x: cross[0], z: cross[1], c: '#e0301e', kind: 'cross' as const }] : [];
  }
  /** Whether something they have set off shows whoever is there on their map. */
  finds(x: number, z: number) {
    if (this.sweep > this.tick) return true;
    for (const id of this.spied) {
      const p = this.subject.where?.(id);
      if (p && Math.abs(p.x - x) < 1 && Math.abs(p.z - z) < 1) return true;
    }
    return false;
  }
  blocks(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number) {
    return this.field.cast(ox, oy, oz, dx, dy, dz, this.subject.clock)?.f ?? null;
  }
  soft(x: number, y: number, z: number) {
    return (this.field.near(x, z) ?? []).some(
      t => Math.hypot(t.x - x, t.z - z) < (t.k.size ?? 1.5) + 0.6 && y > t.y - 1 && y < t.y + 9,
    );
  }
}

export const showToys: Show = stage => {
  const yard = new Yard(stage);
  return {
    view: (v, own) => yard.view(v, own),
    frame: (dt, tick, part) => yard.frame(dt, (tick + part) * TICK),
    draw: (_, __, at) => yard.draw(at),
    pins: () => yard.pins(),
    finds: (x, z) => yard.finds(x, z),
    blocks: (ox, oy, oz, dx, dy, dz) => yard.blocks(ox, oy, oz, dx, dy, dz),
    soft: ([x, y, z]) => yard.soft(x, y, z),
  };
};
