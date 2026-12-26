// People digging as a browser draws them: where they stand, how they swing their spade, and the camera while it is you.
import { still } from '../../../kit/canvas/motion.ts';
import { ease } from '../../../kit/canvas/smooth.ts';
import { angle, clamp } from '../../../kit/math.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { cast } from '../../../engine/world.ts';
import type { Later } from '../later.ts';
import type { Spot, Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import type { Aloft } from '../screen/given.ts';
import type { About } from './about.ts';
import { numberOf } from './finds.ts';
import { sideOf, swing, swung, whichOf, type Soil, type Swing } from './models.ts';
import { LOOKS, SPADE, STROKE } from './told.ts';

/** Which way they face, and how far they have stepped back from it and to where, 0 to 1 and in metres. */
type Digger = {
  at: number;
  x: number;
  z: number;
  soil: Soil;
  yaw: number;
  back: number;
  dx: number;
  dz: number;
  done: boolean;
};
type P3 = [number, number, number];
/**
 * How far from the middle of a hole somebody who digs it stands, in metres, and how fast they step back to there, in
 * how much of the way a second.
 */
const STANDS = 0.98;
const STEPS = 6;
/** How high over their feet their hands are told from (screen/given.ts Hang). */
const CHEST = 0.78;
/**
 * How far round to one side of you the camera goes while you dig, in radians. It comes back most of the way for what
 * comes up, so many seconds after the last spadeful.
 */
const ASIDE = 1.2;
const REMAINS = 0.3;
const TURNS_BACK: Record<number, number> = { [numberOf('mole')]: 0.8, [numberOf('main')]: 1.1 };

/** Where on the spade each hand is, as a share of the way from its handle to its tip. */
function gripAt(hand: P3, { hold, tip }: Swing, along: number) {
  for (let i = 0; i < 3; i++) hand[i] = hold[i] + (tip[i] - hold[i]) * along - (i === 1 ? CHEST : 0);
}

export class Diggers {
  private readonly all = new Map<number, Digger>();
  private readonly stage: Stage;
  private readonly about: About;
  private readonly later: Later;
  private tick = 0;
  private readonly swing: Swing = { hold: [0, 0, 0], tip: [0, 0, 0], lean: 0, load: 0 };
  private readonly hands: [P3, P3] = [
    [0, 0, 0],
    [0, 0, 0],
  ];
  private readonly hung = { yaw: 0, pitch: 0, roll: 0, hands: this.hands };
  private readonly stood: Spot = { x: 0, y: 0, z: 0 };
  /**
   * How the camera stands while you dig: behind you and to one side, so that the hole, the heap and you are all to be
   * seen. It is given as two in turn, as arena.ts goes by the last to tell how far this has turned.
   */
  private readonly camera: Aloft & { pitch: number } = { yaw: 0, pitch: 0, roll: 0, up: 0.15, back: 2.7 };
  private readonly given = [{ ...this.camera }, { ...this.camera }];
  /** Where the camera is turning to, which side of you that is, and whether you have only just begun. */
  private facing = 0;
  private tilt = 0;
  private side = 1;
  private isFresh = false;
  constructor(stage: Stage, about: About, later: Later) {
    this.stage = stage;
    this.about = about;
    this.later = later;
  }

  // ---- What the server says
  read(v: View) {
    for (const d of this.all.values()) d.done = true;
    for (let i = 0; i < v.spades.length; i += SPADE) {
      const [id, at, x, z] = v.spades.slice(i, i + SPADE);
      const d = this.all.get(id);
      if (d && d.x === x && d.z === z) {
        d.at = at;
        d.done = false;
      } else this.begin(v, id, at, x, z);
    }
  }
  /** Somebody begins on a hole. They face it, and if they are all but in it, take a step back. */
  private begin(v: View, id: number, at: number, x: number, z: number) {
    const { stage } = this;
    const isMe = id === stage.myId;
    const me = isMe ? stage.me() : null;
    const told = v.players.find(p => p.id === id)?.p;
    const px = me?.x ?? told?.[0] ?? x;
    const pz = me?.z ?? told?.[2] ?? z;
    const away = Math.hypot(px - x, pz - z);
    const isOff = away > 0.15;
    let yaw = isMe ? stage.yaw() : (told?.[3] ?? 0);
    if (isOff) yaw = Math.atan2(px - x, pz - z);
    const by = isOff ? Math.max(0, STANDS - away) : STANDS;
    this.all.set(id, {
      at,
      x,
      z,
      soil: this.about.soilAt(x, z),
      yaw,
      back: 0,
      dx: Math.sin(yaw) * by,
      dz: Math.cos(yaw) * by,
      done: false,
    });
    if (isMe) this.aim(yaw, sideOf(whichOf(x, z)), told?.[4] ?? 0);
  }
  /** Sends the camera round to whichever side has room for it, for choice the one the earth goes to. */
  private aim(yaw: number, earth: number, pitch: number) {
    this.side = this.roomOn(yaw, earth) < this.roomOn(yaw, -earth) - 0.3 ? -earth : earth;
    this.facing = angle(yaw + ASIDE * this.side - this.stage.yaw());
    this.tilt = -0.32 - pitch;
    this.camera.yaw = this.camera.pitch = 0;
    this.isFresh = true;
  }
  private roomOn(yaw: number, side: number) {
    const w = this.stage.world();
    const me = this.stage.me();
    if (!w || !me) return 9;
    const to = yaw + ASIDE * side;
    return cast(w, me.x, me.y + 1.7, me.z, Math.sin(to), 0.3, Math.cos(to), this.camera.back + 0.4)?.dist ?? 9;
  }
  /** Something has come up there. True if it was you who dug it, and the camera comes round for a look. */
  found(x: number, z: number, what: number): boolean {
    const me = this.all.get(this.stage.myId);
    if (!me || me.done || Math.hypot(me.x - x, me.z - z) >= 0.5) return false;
    this.later.after(TURNS_BACK[what] ?? LOOKS - (still() ? 0.1 : 0.55), () => {
      if (!me.done) this.facing -= (ASIDE - REMAINS) * this.side;
    });
    return true;
  }

  // ---- Each frame
  /** `tick` is the one others are drawn at, part of one and all. */
  frame(dt: number, tick: number) {
    this.tick = tick;
    let by = still() ? 1 : ease(5, dt);
    if (this.isFresh) by = 0;
    this.isFresh = false;
    this.camera.yaw += (this.facing - this.camera.yaw) * by;
    this.camera.pitch += (this.tilt - this.camera.pitch) * by;
    for (const [id, d] of this.all) {
      d.back += clamp((d.done ? 0 : 1) - d.back, -dt * STEPS, dt * STEPS);
      if (d.done && d.back <= 0) this.all.delete(id);
    }
  }
  get amDigging() {
    return this.all.get(this.stage.myId)?.done === false;
  }
  /** Where they have stepped back to, or null if they are where they were. */
  seat(id: number, v: View | null): Spot | null {
    const d = this.all.get(id);
    if (!d || (!d.dx && !d.dz)) return null;
    const me = id === this.stage.myId ? this.stage.me() : null;
    const told = me ? null : v?.players.find(p => p.id === id)?.p;
    if (!me && !told) return null;
    const k = d.back * d.back * (3 - 2 * d.back);
    this.stood.x = (me ? me.x : told![0]) + d.dx * k;
    this.stood.y = me ? me.y : told![1];
    this.stood.z = (me ? me.z : told![2]) + d.dz * k;
    return this.stood;
  }
  /** Their spade now. For anyone who asked for less motion it is in the ground. */
  private swinging(d: Digger) {
    const through = still() ? 0.5 : clamp((this.tick - d.at) / STROKE, 0, 1);
    return swing(through, sideOf(whichOf(d.x, d.z)), this.swing);
  }
  hang(id: number) {
    const d = this.all.get(id);
    if (!d || d.done) return null;
    const s = this.swinging(d);
    const isLeft = s.hold[0] <= 0;
    gripAt(this.hands[isLeft ? 0 : 1], s, 0.02);
    gripAt(this.hands[isLeft ? 1 : 0], s, 0.42);
    this.hung.yaw = d.yaw;
    this.hung.pitch = s.lean;
    return this.hung;
  }
  air(): Aloft | null {
    if (!this.amDigging || !this.stage.me()) return null;
    this.given.reverse();
    return Object.assign(this.given[0], this.camera);
  }
  wear(id: number, r: Rig) {
    const d = this.all.get(id);
    if (d && !d.done) swung(r, this.swinging(d), d.soil);
  }
}
