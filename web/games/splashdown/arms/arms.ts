// The server's side of what is thrown or set down, and of whoever is a bush: where each thing is, what it does to
// people, paint and sight, and when robots reach for one.
import { USE, itemOf } from '../fight/messages.ts';
import { mm, type Control } from '../../../engine/control.ts';
import { USE_TICKS } from '../fight/numbers.ts';
import { ticks } from '../../../engine/numbers.ts';
import { toss, type Nade } from '../fight/thrown.ts';
import { sees } from '../../../engine/world.ts';
import type { Player } from '../fight/players.ts';
import type { Jumper } from '../jumper.ts';
import { jumper, type Host, type Part } from '../parts.ts';
import type { Thing } from '../gear.ts';
import { thingIn } from '../slots.ts';
import { Bushes } from './bushes.ts';
import { DROPS } from './guns.ts';
import { Out } from './out.ts';
import { manyOf, pocket } from './pocket.ts';
import { Robots, against } from './robots.ts';
import {
  HITS,
  LASTS,
  PAD,
  SPRINKLER,
  TENT,
  THINGS,
  ageOf,
  flies,
  isThrown,
  rests,
  spotFor,
  thrown,
  type Prop,
  type Tossed,
} from './rules.ts';

export type Told = {
  /** Everything of anyone's that is out, PROP numbers each (rules.ts). */
  props: number[];
  /** Everything thrown that is still going, TOSSED numbers each. */
  tossed: number[];
  /** Whoever wears a bush, two numbers each: their id, and 1 while they are being one or 0. */
  bushes: number[];
};
/** How near a pad has to be for their browser to be told of it, in metres. */
const ABOUT = 16;

class Arms implements Part {
  private readonly host: Host;
  private readonly props: Out;
  private readonly bushes: Bushes;
  private readonly robots: Robots;
  /** What is in the air, and how that is told: TOSSED numbers each, made again only when something changes. */
  private going: { t: Tossed; ball: Nade }[] = [];
  private tossed: number[] = [];
  /** How many there have been. */
  private made = 0;
  /** The one that stopped the ball last asked about. */
  private met: Prop | null = null;
  constructor(host: Host) {
    this.host = host;
    this.props = new Out(host);
    this.bushes = new Bushes(host);
    this.robots = new Robots(host, this.props, (p, k, kind) => this.use(p, k, kind));
  }

  /** Throws or sets down one of a kind they have. False if there is no room for it. */
  private use(p: Player, k: Control, kind: Thing): boolean {
    const id = ++this.made;
    if (isThrown(kind)) this.toss(p, k, kind, id);
    else {
      const at = spotFor(this.host.world, p.body, k.yaw, kind);
      if (!at) return false;
      this.props.put(id, kind, p.id, at, k.yaw);
    }
    pocket(p, kind, manyOf(p, kind) - 1);
    p.busy = USE_TICKS;
    p.shield = 0;
    return true;
  }
  private toss(p: Player, k: Control, kind: Thing, id: number) {
    const g = toss(p.body, k, id, p.id);
    const t: Tossed = {
      id,
      kind,
      by: p.id,
      at: this.host.ticks,
      x: mm(g.x),
      y: mm(g.y),
      z: mm(g.z),
      vx: mm(g.vx),
      vy: mm(g.vy),
      vz: mm(g.vz),
    };
    this.going.push({ t, ball: thrown(t) });
    this.sailed();
  }
  private sailed() {
    this.tossed = this.going.flatMap(({ t }) => [
      t.id,
      THINGS.indexOf(t.kind),
      t.by,
      t.at,
      t.x,
      t.y,
      t.z,
      t.vx,
      t.vy,
      t.vz,
    ]);
  }

  tick() {
    const { host, props } = this;
    this.land();
    for (const p of props.all) {
      if (ageOf(p, host.ticks) >= (LASTS[p.kind] ?? Infinity)) props.gone(p);
      else if (p.kind === 'sprinkler') this.sprinkle(p);
    }
    if (host.ticks % 3 === 0) {
      this.pads();
      this.bushes.tick();
    }
    this.robots.tick();
  }
  /** Whatever has come down is there from now on. */
  private land() {
    const { world } = this.host;
    const down = this.going.filter(g => flies(world, g.ball));
    if (!down.length) return;
    this.going = this.going.filter(g => !down.includes(g));
    this.sailed();
    for (const { t, ball } of down) this.props.put(t.id, t.kind, t.by, rests(world, ball), Math.atan2(-t.vx, -t.vz));
  }
  private sprinkle(p: Prop) {
    const { host } = this;
    const by = host.find(p.by);
    const t = host.ticks - p.at;
    if (!by) {
      this.props.gone(p);
      return;
    }
    if (t < ticks(0.6) || t % SPRINKLER.every) return;
    // One nozzle and then the other, each drop flung further or nearer than the last.
    const i = t / SPRINKLER.every;
    const yaw = p.yaw + ageOf(p, host.ticks) * SPRINKLER.turn + (i & 1) * Math.PI;
    host.squirt(
      by,
      p.x - Math.sin(yaw) * SPRINKLER.out,
      p.y + SPRINKLER.up,
      p.z - Math.cos(yaw) * SPRINKLER.out,
      yaw,
      0.15 + ((i * 0.618) % 1) * 0.65,
      DROPS,
    );
  }
  /** Their body has the pads about them, so that their browser throws them just as the server does. */
  private pads() {
    const all = this.props.all.filter(p => p.kind === 'pad');
    for (const p of this.host.players) {
      const b = jumper(p);
      if (!all.length && !b.pads) continue;
      const near = all.filter(o => Math.hypot(o.x - b.x, o.z - b.z) < ABOUT).flatMap(o => [o.x, o.y, o.z]);
      if (near.join() === (b.pads ?? []).join()) continue;
      if (near.length) b.pads = near;
      else delete b.pads;
    }
  }

  moved(p: Player, k: Control) {
    const b = jumper(p);
    this.bushes.moved(p, k);
    // Only a pad ever gives them just that speed.
    if (b.pads && b.vy === PAD.up) this.bounced(b);
    const kind = k.b & USE ? thingIn(itemOf(k)) : null;
    if (kind && b.things?.[kind] && !p.busy && !b.aboard && !b.air && !b.rail) this.use(p, k, kind);
  }
  /** One of them is that much nearer to being worn out. */
  private bounced(b: Jumper) {
    const on = this.props.all.find(
      o => o.kind === 'pad' && Math.hypot(o.x - b.x, o.z - b.z) < PAD.half * 1.5 && Math.abs(o.y - b.y) < 1,
    );
    if (!on) return;
    if (++on.n >= PAD.times) this.props.gone(on);
    else this.props.changed();
  }

  blocks(...way: Parameters<NonNullable<Part['blocks']>>) {
    const near = this.props.met(way);
    if (near) this.met = near.p;
    return near && near.at;
  }
  /** Their own side's paint is stopped, and does no harm. */
  hit(by: Player) {
    const { met } = this;
    if (met && this.props.all.includes(met) && against(this.host, by, met.by)) this.props.hurt(met, 1);
  }
  boom(by: Player, [x, y, z]: readonly number[], reach: number) {
    for (const p of this.props.all) {
      if (!HITS[p.kind] || !against(this.host, by, p.by)) continue;
      if (Math.hypot(p.x - x, p.y + 0.7 - y, p.z - z) >= reach + 0.5) continue;
      if (sees(this.host.world, x, y + 0.2, z, p.x, p.y + 0.9, p.z)) this.props.hurt(p, reach > 5 ? Infinity : 5);
    }
  }
  soaked(rough: (x: number, y: number, z: number) => boolean) {
    for (const p of this.props.all) {
      if (p.kind !== 'smoke' && rough(p.x, p.y, p.z)) this.props.gone(p);
    }
  }
  painted(by: number, at: readonly number[]) {
    this.robots.painted(by, at);
  }
  out(p: Player) {
    this.bushes.out(p);
    delete jumper(p).things;
  }
  veils(...way: Parameters<Out['veils']>) {
    return this.props.veils(...way);
  }
  hides(o: Player, p: Player) {
    return this.bushes.hides(o, p);
  }
  /** Ducks and sprinklers of the other side's, and tents with one of them in or behind. */
  baits(p: Player) {
    return this.props.all
      .filter(o => this.tempts(p, o) && against(this.host, p, o.by))
      .map(o => ({ id: -o.id, by: o.by, x: o.x, y: o.y, z: o.z }));
  }
  private tempts(p: Player, o: Prop) {
    if (o.kind !== 'tent') return o.kind === 'duck' || o.kind === 'sprinkler';
    return this.host.players.some(
      q => q.alive && against(this.host, p, q.id) && Math.hypot(q.body.x - o.x, q.body.z - o.z) < TENT.w * 0.8,
    );
  }
  view() {
    return { props: this.props.told, tossed: this.tossed, bushes: this.bushes.told };
  }
}
export const arms = (host: Host): Part => new Arms(host);
