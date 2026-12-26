// The instruments where they were left, and what was brought to sit on, as a browser has them.
import { still } from '../../../kit/canvas/motion.ts';
import type { Boxes } from '../../../kit/three/boxes.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Post } from '../../../engine/world.ts';
import { MADE, MAKES, SET } from './company.ts';
import type { Here, Player } from './here.ts';
import { KINDS, type Kind } from './kinds.ts';
import { left, rocker, seesaw, stands, throne, type Drawn } from './models.ts';
import { planted, teeter } from './poses.ts';
import { lumps } from './solid.ts';

/**
 * How far off an instrument is seen, in metres, from how far there is less to it, and how near its shadow is bothered
 * with.
 */
const SEEN = 110;
export const FULL = 30;
const SHADED = 26;
/** How far over a seesaw is tipped with one end down. */
export const TIPPED = 0.22;

/** An instrument as it stands here. */
export type Thing = {
  kind: Kind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  drawn: Drawn;
  light: Float32Array;
  /** Whoever plays it. */ by: Player | null;
};
type Make = (typeof MAKES)[number];
export type Seat = {
  make: Make;
  x: number;
  y: number;
  z: number;
  yaw: number;
  light: Float32Array;
  /** How far over it is tipped, and how much it is rocked. */ tilt: number;
  go: number;
  /** Whether somebody is at each end, and the tick the last of them came. */ ends: [boolean, boolean];
  since: number;
};
/** How wide and deep the shadow of each is, in metres, and how far behind whoever plays it. */
type Shade = readonly [wide: number, deep: number, ahead: number];
const SHADE: Shade = [0.9, 0.7, -0.65];
const SHADES: Partial<Record<Kind, Shade>> = { drums: [1.9, 1.1, -0.65], guitar: [0.9, 0.7, -0.1] };
const SEAT_SHADES: Record<Make, Shade> = { throne: [1.5, 1.4, 0], seesaw: [0.8, 3.4, 0], rocker: [0.8, 0.8, 0] };

export class Furniture {
  readonly things: Thing[] = [];
  readonly seats: Seat[] = [];
  /** What of it is in people's way. */
  posts: readonly Post[] = [];
  private readonly here: Here;
  private readonly boxes: Boxes;
  private set: readonly number[] | null = null;
  private made: readonly number[] | null = null;
  constructor(here: Here, boxes: Boxes) {
    this.here = here;
    this.boxes = boxes;
  }
  /** What there is this match, which may come in new lists that say the same. */
  view(set: readonly number[], made: readonly number[]) {
    if (set === this.set && made === this.made) return;
    const had = this.set;
    this.set = set;
    this.made = made;
    if (had && had.length === set.length && had.every((n, i) => n === set[i])) return;
    this.place(set, made);
  }
  private lightAt(x: number, y: number, z: number) {
    const light = new Float32Array(4);
    this.here.stage.field.light(x, y, z, light);
    return light;
  }
  private place(set: readonly number[], made: readonly number[]) {
    this.things.length = this.seats.length = 0;
    for (let i = 0; i < set.length; i += SET) {
      const [k, cx, cy, cz, yaw, look] = set.slice(i, i + SET);
      const [x, y, z] = [cx / 100, cy / 100, cz / 100];
      this.things.push({
        kind: KINDS[k],
        x,
        y,
        z,
        yaw: yaw / 100,
        drawn: { look, beat: 0, busy: 0, flash: 0, far: false },
        light: this.lightAt(x, y + 0.9, z),
        by: null,
      });
    }
    for (let i = 0; i < made.length; i += MADE) {
      const [k, cx, cy, cz, yaw] = made.slice(i, i + MADE);
      const [x, y, z] = [cx / 100, cy / 100, cz / 100];
      this.seats.push({
        make: MAKES[k],
        x,
        y,
        z,
        yaw: yaw / 100,
        light: this.lightAt(x, y + 0.8, z),
        tilt: MAKES[k] === 'seesaw' ? (i % 2 ? 1 : -1) * TIPPED : 0,
        go: 0,
        ends: [false, false],
        since: 0,
      });
    }
    this.posts = lumps(set, made);
  }
  /** Where a seat has got to, and whoever is in it with it. */
  rock(dt: number) {
    const { here, seats } = this;
    for (const q of seats) q.ends[0] = q.ends[1] = false;
    for (const p of here.people.values()) {
      const q = p.i < 0 && p.of >= 0 && seats[p.of];
      if (!q || !here.about(p.id)) continue;
      const near = q.make !== 'seesaw' || Math.sin(p.yaw - q.yaw) ** 2 + (Math.cos(p.yaw - q.yaw) + 1) ** 2 < 1;
      q.ends[near ? 0 : 1] = true;
      q.since = Math.max(q.since, p.since);
    }
    for (const q of seats) {
      if (q.make === 'rocker') {
        const on = q.ends[0] || q.ends[1];
        q.go += ((on ? 1 : 0.12) - q.go) * Math.min(1, dt * 1.5);
        q.tilt = 0.13 * q.go * Math.sin(here.stage.field.clock * 1.6 + q.x);
      } else if (q.make === 'seesaw') this.tip(q, dt);
    }
  }
  private tip(q: Seat, dt: number) {
    const [near, far] = q.ends;
    const calm = still();
    let to = Math.sign(q.tilt || 1) * TIPPED;
    if (near && far && calm) to = 0;
    else if (near || far) to = teeter(this.here.clock * TICK - q.since * TICK, near, far) * TIPPED;
    q.tilt += (to - q.tilt) * (calm ? 1 : 1 - Math.exp(-dt * (near && far ? 9 : 5)));
  }

  draw() {
    for (const t of this.things) this.thing(t);
    for (const q of this.seats) this.seat(q);
  }
  private thing(t: Thing) {
    const { here, boxes } = this;
    const { field } = here.stage;
    const d = here.far(t.x, t.y, t.z);
    const o = t.drawn;
    if (d > SEEN || !field.inView(t.x, t.y + 1, t.z, t.kind === 'alphorn' ? 4 : 1.8)) return;
    const by = t.by && here.about(t.by.id);
    const put = () => boxes.rig.reset().move(t.x, t.y, t.z).ry(t.yaw);
    /** The island's own is there without being drawn. */
    const ours = o.look >= 0;
    o.far = d > FULL;
    if (!by) o.flash = 0;
    boxes.light = t.light;
    if (ours) stands(put(), t.kind, o);
    if (ours && !by) {
      o.beat = 0;
      left(put(), t.kind, o);
    }
    if (by) planted(put(), t.kind, o);
    if (ours && d < SHADED) this.shade(t, SHADES[t.kind] ?? SHADE);
  }
  private seat(q: Seat) {
    const { here, boxes } = this;
    const d = here.far(q.x, q.y, q.z);
    if (d > SEEN || !here.stage.field.inView(q.x, q.y + 0.8, q.z, 2.4)) return;
    boxes.light = q.light;
    const r = boxes.rig.reset().move(q.x, q.y, q.z).ry(q.yaw);
    const look = Math.abs(Math.round(q.x));
    if (q.make === 'throne') throne(r, d > FULL);
    else if (q.make === 'seesaw') seesaw(r, q.tilt, look, d > FULL);
    else rocker(r, q.tilt, look, d > FULL);
    if (d < SHADED) this.shade(q, SEAT_SHADES[q.make]);
  }
  private shade(q: Thing | Seat, [wide, deep, ahead]: Shade) {
    this.here.stage.field.shades.rig
      .reset()
      .move(q.x, q.y + 0.012, q.z)
      .ry(q.yaw)
      .box(wide, 0.004, deep, '#000', 0, 0, ahead);
  }
}
