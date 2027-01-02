// The server's side of being a seagull: whoever is out for good can be one until the match is over. A gull can do
// nobody any harm, nor get in their way. It eats fries.
import { seeded } from '../../../kit/math.ts';
import { isRobot } from '../../../kit/robots.ts';
import { GADGET } from '../fight/messages.ts';
import { JUMP, type Control, type Vec } from '../../../engine/control.ts';
import { cast, waterAt } from '../../../engine/world.ts';
import type { Player } from '../fight/players.ts';
import type { Host, Part } from '../parts.ts';
import { DIZZY, fly, hatch, type Gull } from './fly.ts';
import { DIZZIED, DOWN, FLAPPING, UNDER, type Mine, type Told } from './told.ts';

export type { Mine, Told } from './told.ts';

/** Ticks after going out before they can be one, so that whoever was jumping when hit still sees who did it. */
const WAIT = 90;
/** Helpings of fries about at once, how near a gull has to be to eat one, and how far off the next is, in metres. */
const HELPINGS = 3;
const BITE = 1.5;
const NEAR = 35;
const FAR = 120;
/** How near paint going past a gull has to be to hit it. */
const SIZE = 0.55;
/** Someone as a gull, and the way they look. */
type Bird = { gull: Gull; yaw: number; pitch: number };

const rounded = (n: number) => Math.round(n * 100) / 100;
const doing = ({ down, flaps, dizzy, under }: Gull) =>
  (down ? DOWN : 0) | (flaps ? FLAPPING : 0) | (dizzy ? DIZZIED : 0) | (under ? UNDER : 0);

export const gulls = (h: Host): Part => new Gulls(h);

class Gulls implements Part {
  private readonly host: Host;
  private readonly birds = new Map<number, Bird>();
  /** Helpings eaten, kept for when somebody stops being a gull and is one again. */
  private readonly scores = new Map<number, number>();
  /** What each held down a tick ago. */
  private readonly held = new Map<number, number>();
  private fries: Vec[] = [];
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
    this.eats(p.id, bird.gull);
  }
  private hatches({ id, fate, body: { x, y, z } }: Player, { yaw, pitch }: Control): Bird {
    const { world } = this.host;
    let up = Math.max(y + 0.8, waterAt(world, x, y, z) ?? -Infinity);
    // Late arrivals have no fall site. Clear the scenery above their starting point.
    if (fate === 'late') up = Math.max(up, cast(world, x, 120, z, 0, -1, 0, 160)?.y ?? 0) + 12;
    const bird = { gull: hatch(x, up, z), yaw, pitch };
    this.birds.set(id, bird);
    this.scores.set(id, this.scores.get(id) ?? 0);
    while (this.fries.length < HELPINGS) this.fries.push(this.leftOut(bird.gull));
    return bird;
  }
  private eats(id: number, { x, y, z }: Gull) {
    const eaten = this.fries.findIndex(at => Math.hypot(at[0] - x, at[1] + 0.2 - y, at[2] - z) < BITE);
    if (eaten < 0) return;
    this.flock++;
    this.scores.set(id, (this.scores.get(id) ?? 0) + 1);
    this.fries = this.fries.map((at, i) => (i === eaten ? this.leftOut({ x, z }) : at));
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

  tick() {
    const { host, birds } = this;
    for (const id of birds.keys()) {
      if (!host.find(id)) birds.delete(id);
    }
    if (!birds.size) this.fries = [];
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
  // ---- What browsers are told
  view(): Told {
    const { birds, fries } = this;
    if (!birds.size) return {};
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
      fries: fries.flat(),
    };
  }
  own(id: number): Mine {
    const p = this.host.find(id);
    const score = this.scores.get(id);
    const isWaiting = p?.fate && (this.host.ticks - p.lasted < WAIT || !this.held.has(id));
    return {
      ...(isWaiting && { gullWait: 1 as const }),
      ...(score !== undefined && { gull: score, flock: this.flock }),
    };
  }
}
