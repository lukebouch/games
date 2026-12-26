// What the animals people ride run into, and what goes off under them.
import type { World } from '../../../engine/world.ts';
import { craftOf } from '../fleet/fleet.ts';
import { meet } from '../fleet/solid.ts';
import type { Host } from '../parts.ts';
import { spouting } from '../rides/lines.ts';
import { against, listed, met as blocked } from './ground.ts';
import { SPEC } from './kinds.ts';
import type { Steed } from './move.ts';
import type { Saddle } from './saddle.ts';
import type { Mount, Stable } from './stable.ts';
import type { Temper } from './temper.ts';

/** How heavy one must be to push craft along, and how fast it must go to put anything out of its way. */
const HEFTY = 10;
const BARGES = 3.5;

export class Barging {
  private readonly host: Host;
  private readonly w: World;
  private readonly stable: Stable;
  private readonly temper: Temper;
  private readonly saddle: Saddle;

  constructor(host: Host, stable: Stable, temper: Temper, saddle: Saddle) {
    this.host = host;
    this.w = host.world;
    this.stable = stable;
    this.temper = temper;
    this.saddle = saddle;
  }

  /** One that is heavy and going somewhere puts lighter ones and craft out of its way. */
  barge(m: Mount) {
    const q = m.at;
    const { mass, toss } = SPEC[q.kind];
    if (!toss || Math.hypot(q.vx, q.vz) < BARGES) return;
    for (const other of this.stable.all) if (other !== m && SPEC[other.at.kind].mass < mass) this.shove(q, other);
    if (mass >= HEFTY) this.pushCraft(q);
  }

  private shove(q: Steed, other: Mount) {
    const o = other.at;
    const { wide, long } = SPEC[q.kind];
    const spec = SPEC[o.kind];
    if (Math.abs(o.x - q.x) > 5 || Math.abs(o.z - q.z) > 5 || Math.abs(o.y - q.y) > 2) return;
    if (!meet(q.x, q.z, q.yaw, wide + 0.15, long + 0.25, o.x, o.z, o.yaw, spec.wide, spec.long)) return;
    const side = (o.x - q.x) * Math.cos(q.yaw) - (o.z - q.z) * Math.sin(q.yaw) < 0 ? -1 : 1;
    const vx = q.vx * 0.8 + Math.cos(q.yaw) * side * 3;
    const vz = q.vz * 0.8 - Math.sin(q.yaw) * side * 3;
    this.stable.put(other, { ...o, vx, vz });
    this.temper.scare(other, q.x, q.z, 0.6);
  }

  private pushCraft(q: Steed) {
    const fleet = craftOf.get(this.w);
    const x = q.x - Math.sin(q.yaw) * 0.3;
    const z = q.z - Math.cos(q.yaw) * 0.3;
    for (const c of fleet?.all() ?? []) {
      if (Math.abs(c.x - q.x) >= 6 || Math.abs(c.z - q.z) >= 6 || Math.abs(c.y - q.y) >= 2) continue;
      const deep = against(this.w, q.kind, x, q.y, z, q.yaw, undefined, listed([c], q.x, q.y, q.z, 6));
      if (deep > 0 && blocked.x * q.vx + blocked.z * q.vz < 0) fleet!.push(c.id, q.vx * 0.85, q.vz * 0.85);
    }
  }

  /** Over a geyser as it goes off, whoever is on one goes up without it. */
  gush(m: Mount) {
    if (this.host.ticks % 6 || !m.awake) return;
    const q = m.at;
    const up = spouting(this.w, q.x, q.y, q.z, this.host.ticks);
    if (!up) return;
    const rider = this.stable.riderOf(m);
    if (rider) this.saddle.tossed(rider, q, up);
    this.stable.put(m, { ...m.at, vy: 9, up: 0.1 });
    this.temper.scare(m, q.x + 1, q.z);
  }
}
