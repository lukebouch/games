// The server's puffballs: what sets one off, the cloud that comes out of it, and the others it sets off in turn.
import { ticks } from '../../../engine/numbers.ts';
import { CLOUD, clouds, type Prop } from '../arms/rules.ts';
import type { Player } from '../fight/players.ts';
import type { Host, Spot } from '../parts.ts';
import { cloudOf, met } from './ball.ts';
import type { Grown } from './place.ts';
import { PUFFBALL } from './plants.ts';

/**
 * How near somebody's feet have to come to one for it to go off, and hooves, and paint or another puffball, in metres,
 * and how many ticks later the next one does.
 */
const TREAD = 0.75;
const HOOF = TREAD + 0.5;
const SPLAT = 1.25;
const CHAIN = 3.1;
const FUSE = [9, 22] as const;
/** Metres to each side of the squares they are looked for in. */
const BIN = 16;

export class Puffballs {
  /** Clouds there are, PUFF numbers each, in a new list whenever they change. */
  told: number[] = [];
  private readonly all: readonly Grown[];
  private readonly host: Host;
  private readonly gone: ReadonlySet<number>;
  /** Marks one as gone, unless it was already. */
  private readonly pick: (n: number) => boolean;
  /** By square, west to east and then north to south. */
  private readonly bins: Grown[][];
  private readonly across: number;
  private readonly down: number;
  private clouds: Prop[] = [];
  /** Those about to go off, and when. */
  private readonly fuses = new Map<number, { g: Grown; at: number }>();
  /** The one in the way of the ball last asked about. */
  private struck: Grown | null = null;
  constructor(host: Host, all: readonly Grown[], gone: ReadonlySet<number>, pick: (n: number) => boolean) {
    this.host = host;
    this.all = all;
    this.gone = gone;
    this.pick = pick;
    this.across = Math.max(1, Math.ceil(host.world.w / BIN));
    this.down = Math.max(1, Math.ceil(host.world.d / BIN));
    this.bins = Array.from({ length: this.across * this.down }, () => []);
    for (const g of all) this.bins[this.row(g.z) * this.across + this.column(g.x)].push(g);
  }
  private column(x: number) {
    return Math.max(0, Math.min(this.across - 1, Math.floor((x + this.host.world.w / 2) / BIN)));
  }
  private row(z: number) {
    return Math.max(0, Math.min(this.down - 1, Math.floor((z + this.host.world.d / 2) / BIN)));
  }

  /** Whatever is under somebody's feet goes off, or under the hooves of what they ride. */
  tread(p: Player, hooves?: Spot) {
    const feet = hooves ?? p.body;
    const wide = hooves ? HOOF : TREAD;
    for (let k = this.row(feet.z - wide); k <= this.row(feet.z + wide); k++) {
      for (let i = this.column(feet.x - wide); i <= this.column(feet.x + wide); i++) {
        for (const g of this.bins[k * this.across + i]) {
          if (this.gone.has(g.n) || Math.abs(g.x - feet.x) >= wide || Math.abs(g.z - feet.z) >= wide) continue;
          if (Math.abs(g.y - feet.y) >= 0.7) continue;
          this.burst(g);
          this.host.did(p, 'forage', PUFFBALL);
        }
      }
    }
  }
  /** It goes off, and sets off whichever others are near it a moment later. */
  private burst(g: Grown) {
    const { ticks: now } = this.host;
    this.fuses.delete(g.n);
    if (!this.pick(g.n)) return;
    this.clouds.push(cloudOf(g, now));
    this.tell();
    for (const o of this.all) {
      if (this.gone.has(o.n) || this.fuses.has(o.n)) continue;
      if (Math.hypot(o.x - g.x, o.y - g.y, o.z - g.z) >= CHAIN) continue;
      this.fuses.set(o.n, { g: o, at: now + Math.round(FUSE[0] + this.host.rnd() * (FUSE[1] - FUSE[0])) });
    }
  }
  private tell() {
    this.told = this.clouds.flatMap(q => [q.id, q.at]);
  }
  tick() {
    const now = this.host.ticks;
    for (const { g, at } of this.fuses.values()) {
      if (now >= at) this.burst(g);
    }
    while (this.clouds.length && now - this.clouds[0].at > ticks(CLOUD.last)) {
      this.clouds.shift();
      this.tell();
    }
  }

  /** How far along its way a ball meets one, 0 to 1, or null. */
  blocks(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number) {
    const m = met(this.all, this.gone, ox, oy, oz, dx, dy, dz);
    this.struck = m?.g ?? null;
    return m?.f ?? null;
  }
  /** That ball stopped there. */
  hit() {
    if (this.struck) this.burst(this.struck);
    this.struck = null;
  }
  /** Paint lands at a place, or something goes off there. */
  splat([x, y, z]: readonly number[], reach = SPLAT) {
    for (const g of this.all) {
      if (!this.gone.has(g.n) && Math.hypot(g.x - x, g.y + 0.3 - y, g.z - z) < reach) this.burst(g);
    }
  }
  veils(...way: [ax: number, ay: number, az: number, bx: number, by: number, bz: number]) {
    return this.clouds.some(q => clouds(q, this.host.ticks, ...way));
  }
}
