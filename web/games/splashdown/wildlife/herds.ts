// The server's side of the animals: who is about this match, and what each of them does about whoever comes near.
// Browsers are told only what each is doing (way.ts), never where it has got to.
import { clamp } from '../../../kit/math.ts';
import { paintOf, type Player } from '../fight/players.ts';
import { REEK } from '../forage/plants.ts';
import { jumper, type Host } from '../parts.ts';
import { dreadOf } from '../tempest/great.ts';
import { splat, splatted } from './coat.ts';
import { gap, type Place } from './haunts.ts';
import { circle } from './herds/air.ts';
import { lure } from './herds/graze.ts';
import { ALARMS, LIVES, sting } from './herds/lives.ts';
import { populate } from './herds/settle.ts';
import { dodge, rage, trample } from './herds/temper.ts';
import { scent, steal } from './herds/thieves.ts';
import { heed, uphill } from './herds/wave.ts';
import { THINK, Wild, type Animal, type Herd, type Threat } from './herds/wild.ts';
import { YOUNG, type Kind } from './kinds.ts';
import { floorAt } from './land.ts';
import { meets } from './meets.ts';
import { CALM, HIDE, ticks } from './way.ts';

export { REACT, type Animal, type Herd } from './herds/wild.ts';

/** How far off a shot, and a grenade, is heard, in metres. */
const SHOT = 38;
const BANG = 75;
/** Splats kept on a coat: on the big ones, and on the rest. */
const COAT = 14;
const FEW = 7;
/** How big the young are to a ball beside the grown. */
const SMALL = 0.6;
/** Seconds condors stay over where somebody went out. */
const WAKE = 45;

/** How much further off somebody seems than they are. Creeping up on them works, and driving up to them doesn't. */
function hush(p: Player): number {
  const b = jumper(p);
  if (b.ate?.k === REEK) return 0.45;
  if (b.drive) return 0.6;
  if (b.crouch) return 2;
  return b.vx * b.vx + b.vz * b.vz < 0.5 ? 1.25 : 1;
}
/** The braver a kind is, the nearer a noise has to be, as a share of how far off it is heard. */
function nerve(k: Kind): number {
  if (k.temper) return 0.3;
  if (k.name === 'cow') return 0.35;
  return k.life === 'cave' ? 0.5 : 1;
}

export class Herds extends Wild {
  /** Whichever a ball last met. */
  private met: Animal | null = null;
  /** Whether the great wave is on its way. */
  private wave = false;

  /** Those of a match, each herd in its home. `only` names the only kinds there may be. */
  static *settled(host: Host, only?: readonly string[]): Generator<void, Herds> {
    const w = new Herds(host);
    yield* populate(w, only);
    return w;
  }

  tick() {
    const now = this.host.ticks;
    this.about = this.host.players.filter(p => this.counts(p));
    for (const a of this.all) {
      this.place(a, now);
      if (a.act[0] === HIDE && a.at.rest > 0) a.under = true;
    }
    this.listen(now);
    for (let i = now % THINK; i < this.herds.length; i += THINK) this.think(this.herds[i], now);
    for (const a of this.all) {
      if (a.mad) rage(this, a, now);
      if (a.at.v > 4 && a.k.temper && !a.at.off) trample(this, a);
      if (a.quest || a.load) steal(this, a, now);
    }
  }
  /** Whether they are on the ground, or near enough to it for the animals to mind. */
  private counts(p: Player): boolean {
    const b = jumper(p);
    return p.alive && !b.aboard && !b.perch && (!b.air || b.y - floorAt(this.land, b.x, b.z) < 14);
  }
  private listen(now: number) {
    const on = !!this.host.world.surge;
    if (on === this.wave) return;
    this.wave = on;
    heed(this, on, now);
  }
  private think(h: Herd, now: number) {
    if (h.heed && now >= h.heed) {
      h.heed = undefined;
      uphill(this, h);
      return;
    }
    const { life } = h.k;
    // Nothing waits for a twister or an avalanche (tempest/).
    const dread = life !== 'soar' && now >= h.calm ? dreadOf(this.host.world) : undefined;
    if (dread && gap(h, dread) < dread.r) ALARMS[life](this, h, { x: dread.x, z: dread.z }, now);
    else LIVES[life](this, h, now, this.nearest(h));
  }
  private nearest(h: Herd): Threat | null {
    let best: Threat | null = null;
    for (const p of this.about) {
      const b = p.body;
      if (Math.abs(b.x - h.x) > 90 || Math.abs(b.z - h.z) > 90) continue;
      const further = hush(p);
      for (const a of h.all) {
        if (a.under) continue;
        const dx = b.x - a.at.x;
        const dz = b.z - a.at.z;
        const dy = (b.y - a.at.y) * 0.8;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) * further;
        if (!best || d < best.d) best = { p, d, a };
      }
    }
    return best;
  }

  /** Sends one over to something it would like, if there is a way there and nothing is bothering it. */
  treat(a: Animal, to: Place): boolean {
    return !this.away(a) && !a.mad && !a.load && !a.quest && this.send(a, CALM, to, 6);
  }
  /** Somebody is playing there (band/). */
  lure(x: number, z: number) {
    const now = this.host.ticks;
    for (const h of this.herds) lure(this, h, { x, z }, now);
  }

  // ---- Paint, and noise
  /** How far along a ball's way this tick the first animal in it is. */
  blocks(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): number | null {
    let near: number | null = null;
    for (const a of this.all) {
      if (a.under) continue;
      const f = meets(a.at, a.k, a.look === YOUNG ? SMALL : 1, ox, oy, oz, dx, dy, dz);
      if (f !== null && (near === null || f < near)) {
        near = f;
        this.met = a;
      }
    }
    return near;
  }
  hit(by: Player, at: readonly [number, number, number]) {
    const a = this.met;
    if (!a) return;
    this.stain(a, by, at[0], at[1], at[2]);
    sting(this, a, by);
    this.host.did(by, 'animal', a.i);
  }
  /** Its coat keeps the paint, where it landed. */
  private stain(a: Animal, by: Player, x: number, y: number, z: number) {
    const { at } = a;
    const [l, w, h] = a.k.size;
    const k = a.look === YOUNG ? SMALL : 1;
    const rx = x - at.x;
    const rz = z - at.z;
    const along = clamp(-(rx * at.dx + rz * at.dz) / (l * k), -0.5, 0.5);
    const across = clamp((rx * -at.dz + rz * at.dx) / (w * k), -0.5, 0.5);
    const up = clamp((y - at.y) / (h * k) - 0.5, -0.5, 0.5);
    const side = sideOf(along, across, up);
    const u = Math.round((along + 0.5) * 15);
    const v = Math.round(((side === 2 ? across : up) + 0.5) * 15);
    const n = splat(paintOf(this.host.teams, by), side, u, v);
    this.coat[a.i] = splatted(this.coat[a.i], n, a.k.temper ? COAT : FEW, this.rnd);
  }
  /** A shot, a grenade going off, or paint coming down beside them. */
  noise(x: number, z: number, far: number) {
    const now = this.host.ticks;
    for (const h of this.herds) {
      const { k } = h;
      if (now < h.calm || Math.abs(h.x - x) > far + 20 || Math.abs(h.z - z) > far + 20 || k.life === 'soar') continue;
      const from = { x, z };
      let near = Infinity;
      for (const a of h.all) {
        if (!a.under) near = Math.min(near, gap(a.at, from));
      }
      if (near <= far * nerve(k)) ALARMS[k.life](this, h, from, now);
    }
  }
  shot(x: number, z: number) {
    this.noise(x, z, SHOT);
  }
  boom(by: Player, [x, y, z]: readonly [number, number, number], reach: number) {
    const { rnd } = this;
    for (const a of this.all) {
      if (a.under) continue;
      const { at } = a;
      const tall = a.k.size[2];
      const dx = at.x - x;
      const dz = at.z - z;
      if (Math.hypot(dx, at.y + tall / 2 - y, dz) > reach * 0.85) continue;
      for (let i = 0; i < 3; i++) {
        const sx = at.x - dx * 0.5 + rnd() * 1.6 - 0.8;
        const sy = at.y + rnd() * tall;
        this.stain(a, by, sx, sy, at.z - dz * 0.5 + rnd() * 1.6 - 0.8);
      }
      sting(this, a, by);
    }
    this.noise(x, z, BANG);
  }
  /** Paint has come down there. */
  landed(x: number, y: number, z: number) {
    for (const h of this.herds) {
      if (this.host.ticks < h.calm || Math.abs(h.x - x) >= 40 || Math.abs(h.z - z) >= 40) continue;
      if (h.all.some(a => !a.under && Math.hypot(a.at.x - x, a.at.y - y, a.at.z - z) < 2.5)) this.noise(x, z, 6);
    }
  }
  /** Somebody has gone out there. */
  fallen(x: number, z: number) {
    for (const h of this.herds) {
      if (h.k.name === 'condor') {
        h.tempt = { x, z };
        circle(this, h, h.tempt, floorAt(this.land, x, z) + 24);
        h.move = this.host.ticks + ticks(WAKE);
      }
      scent(this, h, { x, z });
    }
  }
  /** Which way a robot had better go to be out of the way of one that is coming, or null if none is. */
  dodge(p: Player): Place | null {
    return dodge(this, p);
  }
}
/** Which side of an animal paint has landed on, as splats.ts has them. */
function sideOf(along: number, across: number, up: number): number {
  if (up > 0.4) return 2;
  if (Math.abs(along) > 0.46) return along < 0 ? 4 : 3;
  return across < 0 ? 0 : 1;
}
