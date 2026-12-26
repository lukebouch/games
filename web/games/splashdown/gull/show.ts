// The browser's side of being a seagull: flies your own ahead of the server, and draws everybody's.
import { still } from '../../../kit/canvas/motion.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { clamp } from '../../../kit/math.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Control, Vec } from '../../../engine/control.ts';
import { bird } from '../../../engine/roost.ts';
import { sunk } from '../../../engine/world.ts';
import type { Show, Shown, Stage } from '../parts.ts';
import type { Own, View } from '../protocol.ts';
import type { Soul } from '../screen/given.ts';
import type { Pin } from '../screen/minimap.ts';
import { HEAD } from '../screen/models.ts';
import { stroke } from '../sea/sounds.ts';
import { lookOf } from '../wardrobe/deal.ts';
import { hatOf } from '../wardrobe/hats.ts';
import { beatOf, eases, newBird, type Aim, type Bird } from './drawn.ts';
import { Haul } from './haul.ts';
import { Heard } from './heard.ts';
import { bandana, drip, fries, mess, onHead } from './models.ts';
import { News } from './news.ts';
import { OwnGull } from './own.ts';
import { flap, munch, squark, squawk } from './sounds.ts';
import { DIZZIED, DOWN, FLAPPING, GULL, MESS, UNDER, fallsTo } from './told.ts';
import { Wake } from './wake.ts';

/** Seconds that what a gull can do stays up, and how to dive once it is first afloat. */
const TAUGHT = 14;
const DIVING = 7;
/**
 * Metres off that they are drawn, and that others' wings are heard, and how far one has to be from where it is drawn to
 * be put there at once.
 */
const SEEN = 170;
const WINGS = 25;
const JUMP = 15;
/** How much bigger they are than the island's own. */
const SIZE = 1.5;
/** Seconds after the server last spoke of one that it is gone. */
const GONE = 0.5;
/** How near fries need nothing to be seen by, in metres. */
const PLAIN = 14;
const GOLD = '#ffcf3f';

const HOW_TO_DIVE = {
  keys: 'Look down and press W, or hold C, to dive',
  pad: 'Look down and push forward, or hold B, to dive',
  touch: 'Look down and push forward, or hold Crouch, to dive',
};
const HOW_TO_SWIM = {
  keys: 'Look and hold W to swim · Space to come up',
  pad: 'Look and push forward to swim · A to come up',
  touch: 'Look and push forward to swim · Jump to come up',
};
const HOW_TO_FLY = {
  keys: 'Fly to the gold beams · W or Space to flap · Click to poop · E to watch',
  pad: 'Fly to the gold beams · A to flap · RT to poop · RB to watch',
  touch: 'Fly to the gold beams · Jump to flap · Fire to poop',
};
const HOW_TO_WATCH = { keys: 'E to watch', pad: 'RB to watch', touch: '' };
/** Where the last gull and the last poop asked after were, filled in over and over. */
const aim: Aim = {
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  pitch: 0,
  down: false,
  flaps: false,
  dizzy: false,
  under: false,
  isOwn: false,
};
const fallen: Vec = [0, 0, 0];

export const showGulls: Show = stage => new GullShow(stage);

class GullShow implements Shown {
  readonly turns = 'Gull fry hunt';
  private readonly stage: Stage;
  private readonly heard: Heard;
  private readonly wake: Wake;
  private readonly news: News;
  private readonly haul: Haul;
  private readonly own = new OwnGull();
  private readonly birds = new Map<number, Bird>();
  private latest: View | null = null;
  private score: [eaten: number, hit: number] | null = null;
  /** Seconds this has been going, and when you last became a gull. */
  private clock = 0;
  private since = 0;
  /** Seconds that you have been afloat, or DIVING once you have been under and know how. */
  private floated = 0;
  /** How far over yours leaned when it was last drawn. */
  private bank = 0;
  /** The tick that is drawn, and seconds since the last frame. */
  private shown = 0;
  private step = 0;

  constructor(stage: Stage) {
    this.stage = stage;
    this.heard = new Heard(stage);
    this.wake = new Wake(stage, this.heard);
    this.news = new News(stage, this.heard);
    this.haul = new Haul(stage);
  }

  // ---- What the server says
  view(next: View, { ack, gull: score, flock }: Own) {
    this.latest = next;
    const all = next.gulls ?? [];
    let amGull = false;
    for (let i = 0; i < all.length; i += GULL) {
      if (all[i] === this.stage.myId) {
        amGull = true;
        this.toldOwn(all, i, ack);
      }
      this.toldOf(all, i);
    }
    if (!amGull) this.own.gull = null;
    this.news.view(next);
    this.haul.view(next, amGull);
    if (score) this.scores(score, flock);
  }
  private toldOwn(all: readonly number[], i: number, ack: number) {
    const at = { x: all[i + 1], y: all[i + 2], z: all[i + 3] };
    if (!this.own.told(at, all[i + 6], ack)) return;
    this.since = this.clock;
    this.stage.tell(squawk, 0, 0.9);
  }
  private toldOf(all: readonly number[], i: number) {
    const [id, x, y, z, yaw, pitch, does] = all.slice(i, i + GULL);
    const b = this.birds.get(id);
    if (!b) {
      this.birds.set(id, newBird({ x, y, z, yaw, pitch, under: !!(does & UNDER) }, does, this.clock));
      return;
    }
    if (does & DIZZIED && !(b.does & DIZZIED)) this.stage.sound(squark, x, y, z, 1);
    b.does = does;
    b.seen = this.clock;
    if (Math.hypot(x - b.x, y - b.y, z - b.z) > JUMP) Object.assign(b, { x, y, z });
  }
  private scores([eaten, hit]: readonly [number, number], flock?: number) {
    this.haul.scores(eaten, this.score?.[0], flock);
    if (this.score && eaten > this.score[0]) this.stage.tell(munch);
    if (this.score && hit > this.score[1]) this.stage.tell(squawk);
    this.score = [eaten, hit];
  }

  // ---- What your controls do
  after(k: Control, seq: number): boolean {
    const world = this.stage.world();
    const { gull } = this.own;
    if (!gull || !world) return false;
    this.own.flies(world, gull, k, seq);
    return true;
  }
  soul(dt: number): Soul | null {
    const world = this.stage.world();
    const { gull } = this.own;
    if (!gull || !world || this.latest?.phase === 'ready') return null;
    const b = this.birds.get(this.stage.myId);
    return this.own.camera(world, b ?? gull, this.bank, dt);
  }

  // ---- From one frame to the next
  frame(dt: number, tick: number, part: number) {
    this.clock += dt;
    this.step = dt;
    this.shown = tick + part;
    this.news.frame(dt);
    const { gull, look } = this.own;
    if (gull && this.latest?.fries) this.haul.frame(gull, look.yaw, this.latest.fries);
    const all = this.latest?.gulls ?? [];
    for (let i = 0; i < all.length; i += GULL) {
      const b = this.birds.get(all[i]);
      if (b) this.moves(b, this.aims(all, i), dt);
    }
    for (const [id, b] of this.birds) {
      if (b.seen < this.clock - GONE) this.birds.delete(id);
    }
    this.floats(dt);
  }
  /** Where one is to be drawn: where your own controls have taken yours, and where the server says of the rest. */
  private aims(all: readonly number[], i: number): Aim {
    const { gull, look } = this.own;
    aim.isOwn = all[i] === this.stage.myId && !!gull;
    if (gull && aim.isOwn) {
      aim.x = gull.x;
      aim.y = gull.y;
      aim.z = gull.z;
      aim.yaw = look.yaw;
      aim.pitch = look.pitch;
      aim.down = gull.down;
      aim.flaps = gull.flaps;
      aim.dizzy = gull.dizzy > 0;
      aim.under = gull.under;
      return aim;
    }
    const does = all[i + 6];
    aim.x = all[i + 1];
    aim.y = all[i + 2];
    aim.z = all[i + 3];
    aim.yaw = all[i + 4];
    aim.pitch = all[i + 5];
    aim.down = !!(does & DOWN);
    aim.flaps = !!(does & FLAPPING);
    aim.dizzy = !!(does & DIZZIED);
    aim.under = !!(does & UNDER);
    return aim;
  }
  private moves(b: Bird, to: Aim, dt: number) {
    const { x, y, z } = b;
    const { isOwn, under } = to;
    const hasFlapped = eases(b, to, dt);
    if (hasFlapped && (isOwn || this.heard.far(b.x, b.y, b.z) < WINGS))
      this.heard.from(b, under ? stroke(true) : flap, isOwn, isOwn ? 0.4 : 0.5);
    if (isOwn) this.bank = b.roll;
    const speed = dt ? Math.hypot((b.x - x) / dt, (b.y - y) / dt, (b.z - z) / dt) : 0;
    this.wake.follows(b, under, isOwn, speed, dt);
  }
  private floats(dt: number) {
    const world = this.stage.world();
    const { gull } = this.own;
    if (gull?.under) this.floated = DIVING;
    else if (gull?.down && world && sunk(world, gull.x, gull.y - 1, gull.z)) this.floated += dt;
  }

  // ---- What is drawn
  wear(id: number, r: Rig) {
    if (!this.news.isWorn(id)) return;
    r.push().m.set(HEAD);
    onHead(r);
    r.pop();
  }
  draw(now: number) {
    const { latest } = this;
    if (!latest) return;
    const time = still() ? 0 : now;
    this.wake.draw(this.step);
    for (const [id, b] of this.birds) this.drawsBird(id, b, latest, time);
    this.drawsPoops(latest);
    this.drawsMesses(latest);
    // Only gulls care where there are fries.
    if (this.own.gull) this.drawsFries(latest, time);
  }
  private drawsBird(id: number, b: Bird, latest: View, time: number) {
    const { colour, field, myId } = this.stage;
    if (this.heard.far(b.x, b.y, b.z) > SEEN || !field.inView(b.x, b.y + 0.3, b.z, 1.6)) return;
    const { gull } = this.own;
    const flaps = gull && id === myId ? gull.flaps : !!(b.does & FLAPPING);
    // It leaves them holding the bird's head, where a small one of their own hat goes.
    bird(this.at(b), 'gulls', id, time, b.spread, beatOf(b) * (flaps ? 0.75 : 0.12), 0);
    const { rig } = field.things;
    hatOf(hatOn(id, latest)).draw(rig.move(0, 0.095, 0.01).scale(0.47), colour(id), time);
    bandana(this.at(b), colour(id), b.spread);
  }
  private at(b: Bird): Rig {
    return this.stage.field.things.rig
      .reset()
      .move(b.x, b.y + 0.3, b.z)
      .ry(b.yaw)
      .rx(b.pitch * 0.8 + b.spin)
      .rz(b.roll)
      .move(0, -0.3, 0)
      .scale(SIZE);
  }
  private drawsPoops({ poops = [] }: View) {
    const { field } = this.stage;
    for (const poop of poops) {
      const [x, y, z] = fallsTo(poop, Math.max(0, this.shown - poop.t) * TICK, fallen);
      if (field.inView(x, y, z, 0.5)) drip(field.things.rig.reset().move(x, y, z));
    }
  }
  private drawsMesses({ messes = [] }: View) {
    const { field } = this.stage;
    for (let i = 0; i < messes.length; i += MESS) {
      const [id, , x, y, z, nx, ny, nz] = messes.slice(i, i + MESS);
      const isOnLand = nx || ny || nz;
      if (!isOnLand || this.heard.far(x, y, z) >= SEEN / 2 || !field.inView(x, y, z, 0.6)) continue;
      const r = field.things.rig.reset().move(x, y, z);
      mess(r.ry(Math.atan2(nx, nz)).rx(Math.acos(clamp(ny, -1, 1))), id);
    }
  }
  private drawsFries({ fries: all = [] }: View, time: number) {
    const { field } = this.stage;
    for (let i = 0; i < all.length; i += 3) {
      const [x, y, z] = [all[i], all[i + 1], all[i + 2]];
      if (!field.inView(x, y + 0.6, z, 2)) continue;
      fries(field.things.rig.reset().move(x, y, z), time + i);
      this.drawsBeam(x, y, z);
    }
  }
  /** So that fries are seen from far off. */
  private drawsBeam(x: number, y: number, z: number) {
    const far = this.heard.far(x, y, z);
    if (far < PLAIN) return;
    const wide = Math.min(0.5, far / 240);
    const r = this.stage.field.things.rig.reset().move(x, y + 1.6, z);
    r.up(wide, 9, wide, GOLD);
  }

  // ---- What you are told
  ask(): string | null {
    const { gull } = this.own;
    if (!gull) return null;
    if (gull.down && this.floated > 0 && this.floated < DIVING) return forDevice(HOW_TO_DIVE);
    if (this.clock - this.since >= TAUGHT) return forDevice(HOW_TO_WATCH);
    return forDevice(gull.under ? HOW_TO_SWIM : HOW_TO_FLY);
  }
  gadget(): string | null {
    return this.own.gull ? 'Watch' : null;
  }
  pins(): Pin[] {
    if (!this.own.gull) return [];
    const all = this.latest?.fries ?? [];
    return Array.from({ length: all.length / 3 }, (_, i) => ({
      x: all[i * 3],
      z: all[i * 3 + 2],
      c: GOLD,
      kind: 'spot',
      name: 'Fries',
    }));
  }
}

/** Which hat they wore last, or were dealt. */
function hatOn(id: number, { hats, outfits }: View): number {
  for (let i = 0; i < hats.length; i += 2) {
    if (hats[i] === id) return hats[i + 1];
  }
  return lookOf(outfits, id).hat;
}
