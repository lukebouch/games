// The server's side of being a seagull: whoever is out for good can be one until the match is over. A gull can do
// nobody any harm. It eats fries, and it poops on people's heads.
import { seeded } from '../../../kit/math.ts';
import { isRobot } from '../../../kit/robots.ts';
import { TICK } from '../../../shared/protocol.ts';
import { FIRE, GADGET } from '../fight/messages.ts';
import { JUMP, type Control, type Vec } from '../../../engine/control.ts';
import { cast, segment, waterAt } from '../../../engine/world.ts';
import type { Player } from '../fight/players.ts';
import type { Host, Part } from '../parts.ts';
import { DIZZY, fly, hatch, type Gull } from './fly.ts';
import { DIZZIED, DOWN, FLAPPING, UNDER, fallsTo, type Mine, type Poop, type Told } from './told.ts';

export type { Mine, Told } from './told.ts';

/** Ticks after going out before they can be one, so that whoever was jumping when hit still sees who did it. */
const WAIT = 90;
/** Ticks between two poops, and seconds that one can be in the air, and how far down it can get, before it is lost. */
const REST = 50;
const LOST = 8;
const DEPTHS = -40;
/** Helpings of fries about at once, how near a gull has to be to eat one, and how far off the next is, in metres. */
const HELPINGS = 3;
const BITE = 1.5;
const NEAR = 35;
const FAR = 120;
/** How near paint going past a gull, or poop going past somebody's head, has to be to hit it. */
const SIZE = 0.55;
const HEAD = 0.55;
/**
 * Ticks that poop stays on somebody's head, unless water gets it off, and on the ground, and the most there is on the
 * ground at once.
 */
const WORN = 20 * 60;
const LEFT = 30 * 60;
const MOST = 40;

/** Someone as a gull, the way they look, and the ticks until they can poop again. */
type Bird = { gull: Gull; yaw: number; pitch: number; rest: number };
/** The spots poop falls between in a tick, filled in over and over. */
const above: Vec = [0, 0, 0];
const below: Vec = [0, 0, 0];

const rounded = (n: number) => Math.round(n * 100) / 100;
const doing = ({ down, flaps, dizzy, under }: Gull) =>
  (down ? DOWN : 0) | (flaps ? FLAPPING : 0) | (dizzy ? DIZZIED : 0) | (under ? UNDER : 0);

export const gulls = (h: Host): Part => new Gulls(h);

class Gulls implements Part {
  private readonly host: Host;
  private readonly birds = new Map<number, Bird>();
  /** Helpings eaten and heads hit, kept for when somebody stops being a gull and is one again. */
  private readonly scores = new Map<number, [eaten: number, hit: number]>();
  /** What each held down a tick ago. */
  private readonly held = new Map<number, number>();
  private readonly pooped = new Map<number, { by: number; t: number }>();
  private poops: Poop[] = [];
  private messes: number[][] = [];
  private fries: Vec[] = [];
  private lastPoop = 0;
  /** Fries collected by all gulls this match, including those now watching. */
  private flock = 0;
  /** Collecting or rerolling fries must never change the next roll in the water fight. */
  private readonly random: () => number;

  constructor(host: Host) {
    this.host = host;
    this.random = seeded(host.world.w * 7919 + host.world.d);
  }

  // ---- Whoever is one
  after(p: Player, k: Control) {
    if (isRobot(p.id)) return;
    if (p.away) {
      this.birds.delete(p.id);
      this.held.delete(p.id);
      return;
    }
    const pressed = k.b & ~(this.held.get(p.id) ?? k.b);
    this.held.set(p.id, k.b);
    let bird = this.birds.get(p.id);
    if (bird && pressed & GADGET) {
      this.birds.delete(p.id);
      return;
    }
    if (!bird) {
      if (!(pressed & JUMP) || this.host.ticks - p.lasted < WAIT) return;
      bird = this.hatches(p, k);
    }
    fly(this.host.world, bird.gull, k);
    bird.yaw = k.yaw;
    bird.pitch = k.pitch;
    if (bird.rest) bird.rest--;
    else if (pressed & FIRE && !bird.gull.dizzy && !bird.gull.under) this.drops(p.id, bird);
    this.eats(p.id, bird.gull);
  }
  private hatches({ id, fate, body: { x, y, z } }: Player, { yaw, pitch }: Control): Bird {
    const { world } = this.host;
    let up = Math.max(y + 0.8, waterAt(world, x, y, z) ?? -Infinity);
    // Late arrivals have no fall site. Clear the scenery above their starting point.
    if (fate === 'late') up = Math.max(up, cast(world, x, 120, z, 0, -1, 0, 160)?.y ?? 0) + 12;
    const bird = { gull: hatch(x, up, z), yaw, pitch, rest: 0 };
    this.birds.set(id, bird);
    this.scores.set(id, this.scores.get(id) ?? [0, 0]);
    while (this.fries.length < HELPINGS) this.fries.push(this.leftOut(bird.gull));
    return bird;
  }
  private drops(by: number, bird: Bird) {
    const { x, y, z, vx, vy, vz } = bird.gull;
    bird.rest = REST;
    const poop: Poop = {
      id: ++this.lastPoop,
      by,
      t: this.host.ticks,
      p: [rounded(x), rounded(y - 0.1), rounded(z)],
      v: [rounded(vx * 0.8), rounded(vy * 0.5 - 2), rounded(vz * 0.8)],
    };
    this.poops = [...this.poops, poop];
  }
  private eats(id: number, { x, y, z }: Gull) {
    const eaten = this.fries.findIndex(at => Math.hypot(at[0] - x, at[1] + 0.2 - y, at[2] - z) < BITE);
    if (eaten < 0) return;
    this.flock++;
    this.scored(id, 1, 0);
    this.fries = this.fries.map((at, i) => (i === eaten ? this.leftOut({ x, z }) : at));
  }
  private scored(id: number, eaten: number, hit: number) {
    const [ate, hits] = this.scores.get(id) ?? [0, 0];
    this.scores.set(id, [ate + eaten, hits + hit]);
  }
  /** Where the next fries are: out in the open, on whatever is highest there, a roof, a treetop or a rock. */
  private leftOut(from: { x: number; z: number }): Vec {
    const { random } = this;
    const { world } = this.host;
    for (let tries = 0; ; tries++) {
      const way = random() * Math.PI * 2;
      const far = NEAR + (FAR - NEAR) * random();
      const x = from.x + Math.cos(way) * far;
      const z = from.z + Math.sin(way) * far;
      const isInside = Math.abs(x) < world.w / 2 - 8 && Math.abs(z) < world.d / 2 - 8;
      const top = isInside ? cast(world, x, 100, z, 0, -1, 0, 140) : null;
      // After enough tries anything to stand on will do, and in the end thin air.
      if (top && (tries > 30 || (top.ny > 0.9 && waterAt(world, x, top.y, z) === undefined)))
        return [rounded(x), rounded(top.y), rounded(z)];
      if (tries > 60) return [rounded(from.x), 20, rounded(from.z)];
    }
  }

  // ---- What they let go of
  tick() {
    const { host, birds } = this;
    for (const id of birds.keys()) {
      if (!host.find(id)) birds.delete(id);
    }
    this.washes();
    if (this.messes.length && host.ticks - this.messes[0][1] > LEFT) this.messes = this.messes.slice(1);
    if (birds.size || this.poops.length) this.poops = this.poops.filter(poop => this.falls(poop));
    else this.fries = [];
  }
  /** Gets it off the heads of whoever has had it long enough, or is up to their chest in water. */
  private washes() {
    const { host, pooped } = this;
    for (const [id, { t }] of pooped) {
      const body = host.find(id)?.body;
      const isClean = !body || host.ticks - t > WORN || waterAt(host.world, body.x, body.y + 1.1, body.z) !== undefined;
      if (isClean) pooped.delete(id);
    }
  }
  /** One tick of poop on its way down. True if it is falling still. */
  private falls(poop: Poop): boolean {
    const { ticks, world } = this.host;
    const t = (ticks - poop.t) * TICK;
    if (t <= 0) return true;
    const from = fallsTo(poop, t - TICK, above);
    const to = fallsTo(poop, t, below);
    if (!this.host.find(poop.by) || to[1] < DEPTHS || t > LOST) return false;
    const under = this.host.players.find(p => isOnHead(p, from, to));
    if (under) {
      this.pooped.set(under.id, { by: poop.by, t: ticks });
      if (this.birds.has(poop.by)) this.scored(poop.by, 0, 1);
      return false;
    }
    const hit = segment(world, ...from, ...to);
    const sea = waterAt(world, ...to);
    if (sea !== undefined && !(hit && hit.y > sea)) {
      this.lands(poop.id, to[0], sea, to[2]);
      return false;
    }
    if (hit) this.lands(poop.id, hit.x, hit.y, hit.z, hit);
    return !hit;
  }
  /** `on` is the way what it landed on faces, all 0 for water. */
  private lands(id: number, x: number, y: number, z: number, on = { nx: 0, ny: 0, nz: 0 }) {
    const mess = [id, this.host.ticks, ...[x, y, z, on.nx, on.ny, on.nz].map(rounded)];
    this.messes = [...this.messes.slice(1 - MOST), mess];
  }

  // ---- What is done to them
  graze(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number) {
    const l = dx * dx + dy * dy + dz * dz;
    for (const { gull } of this.birds.values()) {
      const x = gull.x - ox;
      const y = gull.y + 0.2 - oy;
      const z = gull.z - oz;
      const t = l ? Math.max(0, Math.min(1, (x * dx + y * dy + z * dz) / l)) : 0;
      if (gull.dizzy || Math.hypot(x - dx * t, y - dy * t, z - dz * t) >= SIZE) continue;
      gull.dizzy = DIZZY;
      gull.vy = 3;
    }
  }
  /** A soaking has one good side. */
  doused(p: Player) {
    this.pooped.delete(p.id);
  }
  out(p: Player) {
    this.pooped.delete(p.id);
  }

  // ---- What browsers are told
  view(): Told {
    const { birds, poops, messes, pooped, fries } = this;
    if (!birds.size && !poops.length && !messes.length && !pooped.size) return {};
    return {
      gulls: [...birds].flatMap(([id, { gull, yaw, pitch }]) => [
        id,
        rounded(gull.x),
        rounded(gull.y),
        rounded(gull.z),
        rounded(yaw),
        rounded(pitch),
        doing(gull),
      ]),
      poops,
      messes: messes.flat(),
      pooped: [...pooped].flatMap(([id, { by, t }]) => [id, by, t]),
      fries: fries.flat(),
    };
  }
  own(id: number): Mine {
    const p = this.host.find(id);
    const score = this.scores.get(id);
    const isWaiting = p?.fate && (this.host.ticks - p.lasted < WAIT || !this.held.has(id));
    return { ...(isWaiting && { gullWait: 1 as const }), ...(score && { gull: score, flock: this.flock }) };
  }
}

/** Whether poop falling between those spots comes down on their head. */
function isOnHead({ alive, body: { x, y, z, crouch } }: Player, from: Vec, to: Vec): boolean {
  if (!alive || to[1] > y + (crouch ? 1.3 : 1.8) || from[1] < y) return false;
  return Math.hypot(to[0] - x, to[2] - z) <= HEAD;
}
