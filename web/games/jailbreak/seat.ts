import { HOTBAR, ITEMS, PIECES, SLOTS, add, bestCard, item, soaked, type ItemId, type Slot } from './items.ts';
import type { Told } from './journal.ts';
import { SPAWN, type Spot } from './level.ts';
import { IDLE, apart, type Control } from './physics.ts';
import { HEALTH, RESPAWN, type GameEvent, type Inmate, type Input } from './rules.ts';
import { clamp } from '../../kit/math.ts';
import { Inbox } from '../../kit/net/inbox.ts';

/**
 * `mineAt` is the ore block being mined and `mineT` the seconds spent on it. `smelt` is iron ore waiting in a furnace,
 * `smeltT` how far through one.
 */
export type Seat = Omit<Inmate, keyof Control> & {
  inbox: Inbox<Control>;
  k: Control;
  inv: Slot[];
  money: number;
  smelt: number;
  smeltT: number;
  mineAt: number;
  mineT: number;
  /** Told why they can't mine this, which they needn't be again until they let go. */
  told: boolean;
  way: Spot | null;
  wayAt: number;
  /** The armor pieces put on, as bits, and whether the right button was down last tick. */
  worn: number;
  alting: boolean;
  /** Told that their inventory is full, which they needn't be again until it isn't. */
  full: boolean;
};
export type Happenings = Told<GameEvent>;

/** A held control whose one-off parts aren't lost if two arrive in one tick. */
const merge = (next: Control, skipped: Control): Control => ({
  ...next,
  deal: next.deal || skipped.deal,
  hit: next.hit || skipped.hit,
  alt: next.alt || skipped.alt,
  jump: next.jump || skipped.jump,
});

/** Someone waking up in the hall with a hoe. `nth` is how many are there already, to stand beside. */
export function newSeat(id: number, color: number, nth: number): Seat {
  const inv: Slot[] = Array.from({ length: SLOTS }, () => null);
  add(inv, 'hoe', 1);
  return {
    id,
    color,
    x: SPAWN.x + (nth % 2 ? 1.2 : -1.2) * Math.ceil(nth / 2),
    y: SPAWN.y,
    z: 0,
    vz: 0,
    face: Math.PI,
    swing: 0,
    rest: 0,
    kx: 0,
    ky: 0,
    dead: false,
    armed: false,
    level: 0,
    hp: HEALTH,
    held: item('hoe'),
    armor: 0,
    wait: 0,
    kills: 0,
    inbox: new Inbox(IDLE, merge),
    k: IDLE,
    inv,
    money: 0,
    smelt: 0,
    smeltT: 0,
    mineAt: -1,
    mineT: 0,
    told: false,
    way: null,
    wayAt: 0,
    worn: 0,
    alting: false,
    full: false,
  };
}

/** What everybody may know of someone. */
export function asInmate(s: Seat): Inmate {
  const { id, color, x, y, z, vz, face, swing, rest, kx, ky, dead, armed, level, hp, held, armor, wait, kills, k } = s;
  return {
    id,
    color,
    x,
    y,
    z,
    vz,
    face,
    swing,
    rest,
    kx,
    ky,
    dead,
    armed,
    level,
    hp,
    held,
    armor,
    wait,
    kills,
    ...k,
  };
}

/** Controls as a browser sent them, brought within bounds. */
export const bounded = ({ seq: _, look, pitch, slot, deal, ...k }: Input): Control => ({
  ...k,
  look,
  pitch: clamp(pitch ?? 0, -1.5, 1.5),
  slot: clamp(Math.round(slot ?? 0), 0, HOTBAR - 1),
  deal: Math.round(deal ?? 0),
});

/** What is in hand and worn, and which doors open, from what they carry. */
export function dress(s: Seat) {
  const slot = s.inv[s.k.slot];
  s.held = slot ? slot[0] : -1;
  s.armed = s.held === item('sword');
  s.level = bestCard(s.inv);
  s.armor = s.worn;
}
export const heldId = (s: Seat): ItemId | null => (s.held >= 0 ? ITEMS[s.held].id : null);
/** The armor piece an item is, with the bit it is worn as. */
export const pieceOf = (slot: Slot) => slot && PIECES.find(([, id]) => item(id) === slot[0]);

/** Hurts someone, less what their armor takes, and knocks them away from `from`. */
export function hurt(s: Seat, { n, from, knock }: { n: number; from: Spot; knock: number }, events: Happenings) {
  if (s.dead) return;
  const taken = Math.round(n * (1 - soaked(s.armor)) * 2) / 2;
  s.hp -= taken;
  const d = apart(s, from) || 1;
  s.kx = ((s.x - from.x) / d) * knock;
  s.ky = ((s.y - from.y) / d) * knock;
  events.add({ e: 'hurt', id: s.id, x: s.x, y: s.y, n: taken });
  if (s.hp > 0) return;
  Object.assign(s, { hp: 0, dead: true, wait: RESPAWN, swing: 0, mineAt: -1 });
  events.must({ e: 'dead', id: s.id, x: s.x, y: s.y });
}
/** Back in the hall, well, with everything still on them. */
export const toHall = (s: Seat) => Object.assign(s, { ...SPAWN, z: 0, vz: 0, kx: 0, ky: 0, hp: HEALTH, face: Math.PI });
