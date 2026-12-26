// Every balloon there is, as the browser draws them: others between what the server tells, and yours as you fly it.
import type { MeshLambertMaterial } from 'three';
import { TICK } from '../../../shared/protocol.ts';
import type { Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import type { Balloon } from './fly.ts';
import { BASKET, SEATS } from './shape.ts';
import { between, gauge, glide, hear, newShip, walkAbout, type Ship } from './ship.ts';
import type { Aboard } from './step.ts';
import { BURN, DOWN, EACH, TIED, VENT } from './told.ts';

/** The most of the server's views that are kept. */
const KEPT = 40;
type Told = { tick: number; told: readonly number[] };
/** What is told of one that has changed: what its flags were, or that the air goes out of it. */
export type Changes = { flags(s: Ship, was: number): void; sinks(s: Ship): void };

const flagsOf = (q: Balloon) =>
  (q.on & 1 ? BURN : 0) | (q.on & 2 ? VENT : 0) | (q.tied ? TIED : 0) | (q.down ? DOWN : 0);

export class Ships {
  readonly all: Ship[] = [];
  /** Which of them you are in, or -1, and since when. */
  own = -1;
  since = -9;
  /** Seconds, which only go on. */
  time = 0;
  private readonly told: Told[] = [];
  private readonly stage: Stage;
  private readonly mat: MeshLambertMaterial;
  private readonly changes: Changes;
  constructor(stage: Stage, mat: MeshLambertMaterial, changes: Changes) {
    this.stage = stage;
    this.mat = mat;
    this.changes = changes;
  }
  view({ tick, balloons }: View) {
    const { told } = this;
    if (!told.length || tick > told[told.length - 1].tick) told.push({ tick, told: balloons });
    if (told.length > KEPT) told.shift();
  }
  /** What carries you, if that is one of them. */
  mine(): Aboard | null {
    const rail = this.stage.me()?.rail;
    return rail?.on === 'balloon' ? rail : null;
  }
  far(s: Ship) {
    const eye = this.stage.field.cam.position;
    return Math.hypot(s.x - eye.x, s.y + 2 - eye.y, s.z - eye.z);
  }
  /** Where someone in one is, but for you while your own controls don't have it yet. */
  seat(id: number) {
    for (const s of this.all) {
      for (const o of s.who) {
        if (o.id === id) return id === this.stage.myId && this.own !== s.n ? null : o.at;
      }
    }
    return null;
  }
  /** `part` is how far into this tick of your own it is, and `flies` whether you still do. */
  step(dt: number, tick: number, part: number, flies: boolean) {
    this.follow(tick, dt);
    if (flies) this.stepOwn(dt, part);
    else this.own = -1;
  }

  /** Where everything is between the two views either side of the moment drawn. */
  private follow(tick: number, dt: number) {
    const { told, all, time } = this;
    while (told.length > 2 && told[1].tick <= tick) told.shift();
    const moment = between(told[0], told[1] ?? told[0], tick);
    const mine = this.mine()?.n;
    for (let o = 0, n = 0; o < moment.from.length; o += EACH, n++) {
      if (all[n] && all[n].design !== moment.from[o]) {
        for (const bag of all[n].bag) bag.dispose();
        delete all[n];
      }
      const s = (all[n] ??= newShip(n, moment.from, o, this.mat, this.stage.field.things.mesh.parent!));
      const { on, x, y, z } = s;
      if (mine !== n) glide(s, o, moment);
      if (hear(s, o, moment) && time > 1) this.changes.sinks(s);
      walkAbout(s, o, moment, dt);
      if (mine !== n && dt > 0) gauge(s, x, y, z, dt);
      if (time > 1) this.changes.flags(s, on);
    }
  }
  /** Yours goes by your own controls, a tick ahead of the server's word, and what the word changes is eased in. */
  private stepOwn(dt: number, part: number) {
    const mine = this.mine();
    const s = mine && this.all[mine.n];
    if (!mine || !s) {
      this.own = -1;
      this.since = -9;
      return;
    }
    const { q } = mine;
    const back = (1 - part) * TICK;
    const { x: wasX, y: wasY, z: wasZ, on } = s;
    const x = q.x - q.vx * back;
    const y = q.y - q.vy * back;
    const z = q.z - q.vz * back;
    if (this.own !== mine.n || Math.hypot(x - s.x, y - s.y, z - s.z) > 3) {
      this.own = mine.n;
      if (this.since < 0) this.since = this.time;
      s.x = x;
      s.y = y;
      s.z = z;
    }
    const share = 1 - Math.exp(-dt * 16);
    s.x += q.vx * dt;
    s.y += q.vy * dt;
    s.z += q.vz * dt;
    s.x += (x - s.x) * share;
    s.y += (y - s.y) * share;
    s.z += (z - s.z) * share;
    s.yaw = Math.atan2(q.s, q.c);
    s.ax += (q.ax - s.ax) * share;
    s.az += (q.az - s.az) * share;
    s.heat = q.heat;
    s.gas = q.gas;
    s.on = flagsOf(q);
    const { myId } = this.stage;
    const seat = s.who.find(o => o.id === myId) ?? s.who[SEATS - 1];
    seat.id = myId;
    seat.r = mine.r - mine.vr * back;
    seat.d = mine.d - mine.vd * back;
    seat.at.vx = mine.vr;
    seat.at.vz = mine.vd;
    gauge(s, wasX, wasY, wasZ, dt);
    this.changes.flags(s, on);
  }
}
/** Puts everyone in it on the field, from where in it they are and how they walk about there. */
export function placeCrew(s: Ship) {
  const c = Math.cos(s.yaw);
  const n = Math.sin(s.yaw);
  for (const { id, r, d, at } of s.who) {
    if (!id) continue;
    const x = r * c + d * n;
    const z = d * c - r * n;
    const { vx: right, vz: back } = at;
    at.x = s.x + x;
    at.y = s.y + BASKET.floor - s.ax * x - s.az * z;
    at.z = s.z + z;
    at.vx = right * c + back * n;
    at.vz = back * c - right * n;
  }
}
