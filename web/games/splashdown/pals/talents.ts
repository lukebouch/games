// The one thing that each kind is good at, on the server: a dog points, a piglet roots, a goat butts, a fox listens, a
// parrot repeats what it heard, and a raccoon goes and gets something.
import { sees } from '../../../engine/world.ts';
import { ticks } from '../../../engine/numbers.ts';
import { TICK } from '../../../shared/protocol.ts';
import { marksOf } from '../chests/hoard.ts';
import type { Player } from '../fight/players.ts';
import type { Kind as Find } from '../gear.ts';
import { jumper, type Spot } from '../parts.ts';
import type { Herds } from '../wildlife/herds.ts';
import { ERRANDS, canStand, wayFor } from './comings.ts';
import { eyeOf, free, isFoe } from './eyes.ts';
import { BRACES } from './go.ts';
import { CRAB, DOG, FOX, KID, PARROT, PIGLET, RACCOON } from './kinds.ts';
import type { One, Pack } from './pack.ts';
import { GROUND, type Lead } from './pal.ts';
import { BUTT, HEEL, POINT, ROOT, SHOT, WAY, tenth, voiceOf } from './told.ts';

/**
 * The dog: how near somebody or something hidden is, in metres, how slow they have to be for it, how long before it is
 * sure of them, how long it points, how long until the next time, and how often it sniffs about, in seconds.
 */
const NOSE = 14;
const CREEPS = 2.7;
const SURE = 2.2;
const POINTS_FOR = 4.2;
const NEXT_POINT = 13;
const SNIFFS = ticks(0.25);
/** All it lets on is which way, to the nearest of sixteen. */
const SIXTEENTH = Math.PI / 8;
/** The piglet: how near whatever it smells is, how long it roots for it, and how long until the next time. */
const SNOUT = 11;
const ROOTS_FOR = 6.5;
const NEXT_ROOT = 24;
/**
 * The goat: how close behind its person somebody has to come, how near it has to get to them, how fast they go off,
 * along and up, and how long until the next time.
 */
const CROWDS = 2.7;
const BUTTS = 0.95;
const SENDS = 6.4;
const SENDS_UP = 4.1;
const NEXT_BUTT = 9;
/** The fox: how far off it hears somebody running that fast, or that many ticks after shooting. */
const HEARS = 24;
const LOUD = 3.4;
const RINGS = 90;
/** The raccoon: what it brings back, by how likely. */
const BRINGS: readonly (readonly [Find, number])[] = [
  ['paint', 7],
  ['grenades', 1.2],
  ['smoke', 1],
  ['duck', 1],
  ['pad', 0.8],
  ['slingshot', 0.5],
  ['boots', 0.5],
  ['smock', 0.5],
];
/** The parrot: how far off it hears, how long it remembers, and how long between saying it and saying it again. */
const EARSHOT = 42;
const REMEMBERS = 45;
const REPEATS = [8, 15] as const;

type Place = { x: number; z: number };

export class Talents {
  private readonly pack: Pack;
  private readonly chests: readonly Spot[];
  private readonly opened = new Set<number>();
  /** When each person last fired. */
  private readonly shots = new Map<number, number>();

  constructor(pack: Pack) {
    this.pack = pack;
    this.chests = marksOf(pack.host.world, 'chest');
  }

  /** Now and then one that is by its person, and has nothing else on its mind, does what it is good at. */
  use(o: One, p: Player, lead: Lead) {
    const { ticks: now, left } = this.pack.host;
    const { kind } = o.dealt;
    if (kind === FOX) {
      if ((now + o.n * 7) % 90 < 2) this.harks(o, p);
      return;
    }
    if (kind === CRAB || now < o.next) return;
    if (kind === DOG) {
      if ((now + o.n) % SNIFFS < 2 && o.pal.place === GROUND && !o.pal.swims) this.points(o, p);
    } else if (kind === PIGLET) {
      if (now % 40 < 2) this.roots(o, p);
    } else if (kind === KID) {
      if (now % 6 < 2) this.guards(o, p);
    } else if (kind === RACCOON) {
      if (!o.brings && lead.speed < 4 && left > 40) this.setsOff(o, p);
    }
  }
  forgets(id: number) {
    this.shots.delete(id);
  }

  // ---- The dog
  /** Somebody keeping still and out of sight near by, or a chest nobody has opened. */
  private points(o: One, p: Player) {
    const { pal } = o;
    const to = this.smells(o, p) ?? this.chestBy(o, p);
    if (!to) return;
    const way = Math.round(Math.atan2(to.x - pal.x, to.z - pal.z) / SIXTEENTH) * SIXTEENTH;
    this.pack.act(o, POINT, tenth(pal.x + Math.sin(way) * 4), tenth(pal.z + Math.cos(way) * 4));
    o.till = this.pack.after(POINTS_FOR);
    o.next = o.till + ticks(NEXT_POINT);
  }
  /** Somebody it has smelt for long enough to be sure of them. */
  private smells(o: One, p: Player): Place | null {
    const now = new Set<number>();
    let sure: Place | null = null;
    for (const q of this.pack.host.players) {
      if (!isFoe(this.pack.host, p, q) || !free(q) || !this.isHidden(o, p, q)) continue;
      now.add(q.id);
      const long = (o.sniffed.get(q.id) ?? 0) + SNIFFS;
      o.sniffed.set(q.id, long);
      if (long > ticks(SURE)) {
        sure = q.body;
        o.sniffed.clear();
        break;
      }
    }
    for (const id of o.sniffed.keys()) {
      if (!now.has(id)) o.sniffed.delete(id);
    }
    return sure;
  }
  /** Whether `q` lies low close by it, where its person can't make them out. */
  private isHidden({ pal }: One, p: Player, q: Player): boolean {
    const { host: h } = this.pack;
    const { x, y, z, vx, vz } = q.body;
    if (Math.hypot(x - pal.x, z - pal.z) > NOSE || Math.abs(y - pal.y) > 4 || Math.hypot(vx, vz) > CREEPS) return false;
    const eye = { x: p.body.x, y: eyeOf(p), z: p.body.z };
    return !sees(h.world, eye.x, eye.y, eye.z, x, y + 1.2, z) || h.hid(p, eye, q);
  }
  private chestBy(o: One, p: Player): Place | null {
    const { pal } = o;
    for (const [i, c] of this.chests.entries()) {
      if (this.opened.has(i) || o.known.has(i)) continue;
      const near = Math.hypot(c.x - pal.x, c.z - pal.z) < NOSE && Math.abs(c.y - pal.y) < 3;
      if (near && Math.hypot(c.x - p.body.x, c.z - p.body.z) > 4) {
        o.known.add(i);
        return c;
      }
    }
    return null;
  }
  opens(chest: number) {
    this.opened.add(chest);
  }

  // ---- The piglet
  /** Off to the nearest thing lying about that nobody has picked up. */
  private roots(o: One, p: Player) {
    const { pack } = this;
    const { pal } = o;
    let to: Place | null = null;
    let near = SNOUT;
    for (const find of pack.host.finds()) {
      const [x, y, z] = find.p;
      const d = Math.hypot(x - pal.x, z - pal.z);
      if (d >= near || d <= 1 || Math.abs(y - pal.y) >= 0.8) continue;
      if (Math.hypot(x - p.body.x, z - p.body.z) > 3 && !o.known.has(patch(x, z))) {
        near = d;
        to = { x, z };
      }
    }
    if (!to || !wayFor(pack, o, pal, to, 16)) {
      o.next = pack.after(3);
      return;
    }
    o.known.add(patch(to.x, to.z));
    pack.act(o, ROOT, tenth(to.x), tenth(to.z));
    o.till = pack.after(ROOTS_FOR);
    o.next = o.till + ticks(NEXT_ROOT);
  }

  // ---- The goat
  /** Has had enough of whoever comes up close behind its person. */
  private guards(o: One, p: Player) {
    const { pack } = this;
    const { body, yaw } = p;
    for (const q of pack.host.players) {
      if (!isFoe(pack.host, p, q) || !free(q) || jumper(q).swim) continue;
      const x = q.body.x - body.x;
      const z = q.body.z - body.z;
      const d = Math.hypot(x, z);
      const behind = x * -Math.sin(yaw) + z * -Math.cos(yaw) < -0.2 * d;
      if (
        d < CROWDS &&
        Math.abs(q.body.y - body.y) < 1 &&
        behind &&
        Math.hypot(q.body.x - o.pal.x, q.body.z - o.pal.z) < 4
      ) {
        pack.act(o, BUTT, q.id);
        o.till = pack.after(BRACES + 0.8);
        o.next = o.till + ticks(NEXT_BUTT);
        return;
      }
    }
  }
  /** Sends whoever that is flying, once it has got to them at a run. */
  butts(o: One) {
    const { pack } = this;
    const { pal, act } = o;
    const q = pack.host.find(act[2]);
    const t = (pack.host.ticks - act[1]) * TICK;
    if (!q || !free(q) || t < BRACES || pal.speed < 1.2) return;
    const { body } = q;
    const x = body.x - pal.x;
    const z = body.z - pal.z;
    const d = Math.hypot(x, z);
    if (d > BUTTS || Math.abs(body.y - pal.y) > 1) return;
    // Right on top of them, the way that it faces has to do.
    const apart = d > 0.05;
    const k = 1 / d;
    body.vx = (apart ? x * k : -Math.sin(pal.yaw)) * SENDS;
    body.vz = (apart ? z * k : -Math.cos(pal.yaw)) * SENDS;
    body.vy = SENDS_UP;
    body.ground = body.climb = false;
    pack.sign(o, 1);
    pack.act(o, HEEL);
  }

  // ---- The fox
  /** Turns its ears to the nearest of the other side who makes any noise. */
  private harks(o: One, p: Player) {
    const { host: h } = this.pack;
    let way = 0;
    let near = HEARS;
    for (const q of h.players) {
      if (!isFoe(h, p, q) || q.body.crouch) continue;
      const x = q.body.x - o.pal.x;
      const z = q.body.z - o.pal.z;
      const d = Math.hypot(x, z);
      const fired = h.ticks - (this.shots.get(q.id) ?? -999) < RINGS;
      if (d < near && (Math.hypot(q.body.vx, q.body.vz) > LOUD || fired)) {
        near = d;
        way = 1 + ((Math.round(Math.atan2(x, z) / SIXTEENTH) + 16) % 16);
      }
    }
    if (way !== o.sign[0]) this.pack.sign(o, way);
  }
  /** Somebody has fired, for every fox and parrot to have heard. */
  fired(p: Player) {
    this.shots.set(p.id, this.pack.host.ticks);
    if (p.alive) this.hears(SHOT + p.weapon.gun, p.body.x, p.body.z);
  }

  // ---- The parrot
  /** There was a noise there, for any parrot with somebody to say again (told.ts). */
  hears(what: number, x: number, z: number, far = EARSHOT) {
    for (const o of this.pack.all) {
      if (o.dealt.kind === PARROT && o.by && Math.hypot(o.pal.x - x, o.pal.z - z) < far)
        o.heard = [what, this.pack.host.ticks];
    }
  }
  /** Some animal near by, if one can be heard, says something for it to remember. */
  overhears(o: One, wild: Herds) {
    const { rnd, ticks: now } = this.pack.host;
    const animal = wild.all[Math.floor(rnd() * wild.all.length)];
    const what = animal ? voiceOf(animal.h.k.name) : 0;
    if (what && Math.hypot(animal.at.x - o.pal.x, animal.at.z - o.pal.z) < EARSHOT) o.heard = [what, now];
  }
  /** Says what it last heard, or something of its own. */
  repeats(o: One) {
    const { rnd, ticks: now } = this.pack.host;
    const [what, when] = o.heard;
    this.pack.sign(o, what && now - when < ticks(REMEMBERS) ? what : 1 + Math.floor(rnd() * 3));
    o.next = this.pack.within(REPEATS);
  }

  // ---- The raccoon
  /** Off it goes behind their back, and in a while it is back, with something in its mouth. */
  private setsOff(o: One, p: Player) {
    const { pack } = this;
    const { rnd } = pack.host;
    for (let i = 0; i < 6; i++) {
      const a = p.yaw + (rnd() - 0.5) * 3.6;
      const d = 14 + rnd() * 10;
      const to = { x: o.pal.x + Math.sin(a) * d, z: o.pal.z + Math.cos(a) * d };
      const way = canStand(pack, to.x, to.z) ? wayFor(pack, o, o.pal, to, 40) : null;
      if (way) {
        pack.act(o, WAY, ...way);
        o.till = pack.after(9);
        o.owes = true;
        o.gone = pack.host.ticks;
        return;
      }
    }
    o.next = pack.after(5);
  }
  /** It has something for them, whatever that is. */
  fetched(o: One) {
    const all = BRINGS.reduce((sum, [, likely]) => sum + likely, 0);
    const pick = this.pack.host.rnd() * all;
    let sum = 0;
    const i = BRINGS.findIndex(([, likely]) => pick < (sum += likely));
    if (i >= 0) o.brings = BRINGS[i][0];
    o.owes = false;
    this.pack.sign(o, 1 + i);
  }
  /** Puts down what it brought at their feet. */
  laysDown(o: One) {
    const { pack } = this;
    const { x, y, z } = o.pal;
    pack.host.lay(o.brings!, [x, y, z]);
    o.brings = null;
    o.next = pack.within(ERRANDS);
    pack.sign(o, 0);
    pack.gladdens(o);
  }
}
/** A square metre of ground, as one number. */
const patch = (x: number, z: number) => Math.round(x) * 1000 + Math.round(z);
