// The clues of a match: how each is to be had, where it lies, and what it is a sketch of.
import { round } from '../../../kit/math.ts';
import type { Player } from '../fight/players.ts';
import { waterAt } from '../../../engine/world.ts';
import type { Host, Spot } from '../parts.ts';
import type { Cache } from './caches.ts';
import type { Lie } from './lie.ts';
import { CRAB, KEPT, LOOSE, PINNED } from './told.ts';

export type Leg = 0 | 1;
/** Where a crab lives, where it runs to, and until when it runs, or rests. */
export type Crab = { home: Spot; to: { x: number; z: number } | null; till: number };
export type Clue = Lie & {
  id: number;
  how: number;
  /** What it is a sketch of, once somebody has had it in their hands. */ to: Cache | null;
  leg: Leg;
  crab?: Crab;
};
/** How far over somebody's feet a clue pinned to a sign may be, and how far off its sign it lands, in metres. */
const HANGS = 1.4;
const OFF_SIGN = 0.5;

const facing = (c: Clue) => {
  if (c.how === CRAB) return c.crab!.to ? 1 : 0;
  return c.how === KEPT ? c.yaw : Math.round(c.yaw * 100);
};

export class Clues {
  readonly all: Clue[] = [];
  /** As browsers are told of them. A new list whenever anything in it is, so that one already sent never changes. */
  told: number[] = [];
  private readonly host: Host;
  private readonly nextId: () => number;
  /** How high what is underfoot is there, from about that high. */
  private readonly floor: (x: number, y: number, z: number) => number;
  constructor(host: Host, nextId: () => number, floor: (x: number, y: number, z: number) => number) {
    this.host = host;
    this.nextId = nextId;
    this.floor = floor;
  }

  /** Tells browsers of whatever has changed. */
  tell() {
    this.told = this.all.flatMap(c => [c.id, c.how, round(c.x, 100), round(c.y, 100), round(c.z, 100), facing(c)]);
  }
  add(how: number, at: Lie, to: Cache | null = null, leg: Leg = 0) {
    const crab: Crab | undefined =
      how === CRAB ? { home: { x: at.x, y: at.y, z: at.z }, to: null, till: 0 } : undefined;
    this.all.push({ ...at, id: this.nextId(), how, to, leg, ...(crab && { crab }) });
    this.tell();
  }
  remove(c: Clue) {
    this.all.splice(this.all.indexOf(c), 1);
    this.tell();
  }
  /** Whoever had it no longer does, and it lies where it was. */
  leave(c: Clue) {
    c.how = LOOSE;
    this.tell();
  }
  /** Knocked off a sign, or out of a crab's claws or a bottle: it lies there. */
  loosen(c: Clue) {
    if (c.how === KEPT || c.how === LOOSE) return;
    const off = c.how === PINNED ? OFF_SIGN : 0;
    const x = c.x + (off && Math.sin(c.yaw) * off);
    const z = c.z + (off && Math.cos(c.yaw) * off);
    const y = waterAt(this.host.world, x, c.y - 0.1, z) ?? this.floor(x, c.y, z);
    this.remove(c);
    this.add(LOOSE, { x, y, z, yaw: c.yaw }, c.to, c.leg);
  }
}

/** Whether a clue can be picked up at all, and isn't somebody's to give. */
export const isForTaking = (c: Clue) => c.how !== KEPT;
export const awayFrom = (c: Clue, p: Player) => Math.hypot(c.x - p.body.x, c.z - p.body.z);
export const isBeside = (p: Player, c: Clue, reach: number) =>
  awayFrom(c, p) < reach && Math.abs(c.y - p.body.y - (c.how === PINNED ? HANGS : 0)) < 1.5;
