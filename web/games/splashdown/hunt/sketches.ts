// Who holds which sketch, how they come by one and what becomes of it.
import { isRobot } from '../../../kit/robots.ts';
import { ticks } from '../../../engine/numbers.ts';
import { waterAt } from '../../../engine/world.ts';
import type { Player } from '../fight/players.ts';
import type { Host } from '../parts.ts';
import type { Cache, Caches } from './caches.ts';
import type { Clue, Clues, Leg } from './clues.ts';
import { LOOSE } from './told.ts';

/** `aim` is it as told to whoever has it. With nowhere to lead, its ink has run. */
type Held = { to: Cache | null; leg: Leg; aim: readonly number[]; at: number };
/** Seconds that a sketch nothing can be made out on is held. */
const BLANK = 4;

/** What browsers draw it by (told.ts Mine). */
const aimOf = ({ view: v, id }: Cache) => [
  v.x,
  v.y,
  v.z,
  v.yaw,
  v.pitch,
  v.wide,
  v.cross.x,
  v.cross.y,
  v.cross.z,
  (id * 17) % 97,
];

export class Sketches {
  private readonly held = new Map<number, Held>();
  private readonly host: Host;
  private readonly clues: Clues;
  private readonly caches: Caches;
  /** Whether there are places enough to send people to. */
  private readonly ready: () => boolean;
  private readonly floor: (x: number, y: number, z: number) => number;
  constructor(
    host: Host,
    clues: Clues,
    caches: Caches,
    ready: () => boolean,
    floor: (x: number, y: number, z: number) => number,
  ) {
    this.host = host;
    this.clues = clues;
    this.caches = caches;
    this.ready = ready;
    this.floor = floor;
  }

  has(id: number) {
    return this.held.has(id);
  }
  /** Where the one they hold leads, if they hold one that can still be read. */
  leadOf(id: number): Cache | null {
    return this.held.get(id)?.to ?? null;
  }
  aimFor(id: number) {
    return this.held.get(id)?.aim;
  }
  /** Everyone with one that can still be read. */
  holders() {
    return [...this.held].flatMap(([id, h]) => (h.to ? [id] : []));
  }

  /** What they hold is left lying at their feet, or in the water there. */
  drop(p: Player) {
    const had = this.held.get(p.id);
    if (!had) return;
    this.held.delete(p.id);
    if (!had.to) return;
    const { body } = p;
    const top = waterAt(this.host.world, body.x, body.y + 0.1, body.z);
    const yaw = p.yaw + Math.PI;
    const x = body.x + Math.sin(yaw) * 0.3;
    const z = body.z + Math.cos(yaw) * 0.3;
    this.clues.add(LOOSE, { x, y: top ?? this.floor(x, body.y, z), z, yaw }, had.to, had.leg);
  }
  give(p: Player, to: Cache | null, leg: Leg) {
    this.drop(p);
    this.held.set(p.id, { to, leg, aim: to ? aimOf(to) : [], at: this.host.ticks });
  }
  /**
   * A clue is theirs, and says where to go from here, unless it did already. False if there is nowhere to send them
   * yet.
   */
  take(p: Player, c: Clue): boolean {
    const old = c.to && this.caches.isOpen(c.to) ? c.to : null;
    if (!old && !this.ready()) return false;
    this.clues.remove(c);
    this.give(p, old ?? this.caches.drawFrom(p.body, c.leg, isRobot(p.id)), c.leg);
    return true;
  }
  /** It has been dug up, and is no use to anybody now. */
  spend(c: Cache) {
    for (const [id, h] of this.held) {
      if (h.to === c) this.held.delete(id);
    }
  }
  tick() {
    for (const [id, h] of this.held) {
      if (!h.to && this.host.ticks - h.at > ticks(BLANK)) this.held.delete(id);
    }
  }
}
