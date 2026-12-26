// The server's list of what people have out, thrown there or set down.
import { mm } from '../../../engine/control.ts';
import type { Thing } from '../gear.ts';
import type { Host } from '../parts.ts';
import { HITS, OUT, THINGS, stops, veiled, type Prop } from './rules.ts';

/** A ball's way this tick: from where, and how far. */
type Way = [ox: number, oy: number, oz: number, dx: number, dy: number, dz: number];

export class Out {
  all: Prop[] = [];
  /** As they are sent, PROP numbers each, made again only when something changes. */
  told: number[] = [];
  private readonly host: Host;
  constructor(host: Host) {
    this.host = host;
  }
  changed() {
    this.told = this.all.flatMap(p => [p.id, THINGS.indexOf(p.kind), p.by, p.at, p.x, p.y, p.z, p.yaw, p.n]);
  }
  gone(p: Prop) {
    this.all = this.all.filter(o => o !== p);
    this.changed();
  }
  /** One more of theirs, with their oldest gone if they have too many out. */
  put(id: number, kind: Thing, by: number, at: { x: number; y: number; z: number }, yaw: number) {
    const mine = this.all.filter(p => p.by === by && p.kind === kind);
    if (mine.length >= OUT) this.all = this.all.filter(p => p !== mine[0]);
    const { ticks } = this.host;
    this.all = [...this.all, { id, kind, by, at: ticks, x: mm(at.x), y: mm(at.y), z: mm(at.z), yaw: mm(yaw), n: 0 }];
    this.changed();
  }
  hurt(p: Prop, n: number) {
    p.n += n;
    if (p.n >= (HITS[p.kind] ?? Infinity)) this.gone(p);
    else this.changed();
  }
  /** The first of them that stops a ball on its way, and how far along that is, 0 to 1. */
  met(way: Way): { p: Prop; at: number } | null {
    let near: { p: Prop; at: number } | null = null;
    for (const p of this.all) {
      const at = stops(p, ...way);
      if (at !== null && (!near || at < near.at)) near = { p, at };
    }
    return near;
  }
  /** Whether nobody can see from one place to another for them. */
  veils(ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
    return this.all.some(p => veiled(p, this.host.ticks, ax, ay, az, bx, by, bz));
  }
}
