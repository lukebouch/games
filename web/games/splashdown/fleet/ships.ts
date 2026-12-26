// Where each of the fleet is as a browser draws it: others gliding between what the server tells, and yours by your own
// controls.
import { angle, clamp, lerp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Mine, Spot, Stage } from '../parts.ts';
import { SPEC } from './craft.ts';
import { CRAFT, type Craft } from './drive.ts';
import { History } from './history.ts';
import type { Mark } from './marks.ts';
import type { Look } from './models.ts';
import { newNoise, type Noise } from './noises.ts';
import { seatAt, type Pose } from './solid.ts';
import { getIn } from './sounds.ts';
import { EACH, SEATS, unhelm } from './told.ts';
import { newWake, type Wake } from './wakes.ts';

export type Ship = Pose &
  Look & {
    id: number;
    kind: Craft;
    /** Who is in each seat, or 0, and where each of those is. */
    seats: number[];
    at: Spot[];
    /** As told or worked out, before what is only for looks, and how fast it goes. */
    to: Pose;
    raw: number;
    /** How fast it is seen to go, in metres a second. */
    vx: number;
    vy: number;
    vz: number;
    /** The light on it, and when that was last looked up. */
    light: Float32Array;
    lit: number;
    marks: Mark[];
    wake: Wake;
    noise: Noise;
  };
/** Ticks into the match before which whoever is in a seat has always been there. */
const SEATED = 60;
/** Further off than this, in metres, yours is put where it should be at once. */
const LOST = 5;

export class Ships {
  readonly all: Ship[] = [];
  readonly history = new History();
  private readonly stage: Stage;
  /** Which of them you were last in, or -1. */
  private led = -1;

  constructor(stage: Stage) {
    this.stage = stage;
  }
  /** The one you are in and your seat in it, by your own controls. */
  mine(): readonly [ship: Ship, seat: number] | null {
    const m = this.stage.me();
    const ship = this.all[m?.drive?.id ?? m?.seat?.id ?? -1];
    return m && ship ? [ship, m.seat?.n ?? 0] : null;
  }
  /** The one somebody is in, and their seat in it. */
  of(id: number): readonly [ship: Ship, seat: number] | null {
    if (id === this.stage.myId) return this.mine();
    for (const ship of this.all) {
      const n = ship.seats.indexOf(id);
      if (n >= 0) return [ship, n];
    }
    return null;
  }

  private make(id: number, f: readonly number[], o: number): Ship {
    const kind = CRAFT[f[o]];
    const pose = { x: f[o + 1], y: f[o + 2], z: f[o + 3], yaw: f[o + 4], pitch: f[o + 5], roll: f[o + 6] };
    return {
      id,
      kind,
      ...pose,
      seats: [0, 0, 0, 0],
      at: SPEC[kind].seats.map(() => ({ x: 0, y: 0, z: 0 })),
      to: { ...pose },
      raw: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      light: new Float32Array([0, 0, 0, 1]),
      lit: -9,
      marks: [],
      wake: newWake(),
      noise: newNoise(),
      steer: 0,
      gas: 0,
      speed: 0,
      on: 0,
      t: 0,
      spin: id,
      drop: [0, 0, 0, 0],
      n: id,
      far: 2,
      manned: false,
    };
  }
  /** Where everyone else's are: between the two views either side of the moment drawn. */
  follow(tick: number) {
    const { history, stage } = this;
    const { from: f, to: g } = history.goTo(tick);
    const settled = (stage.view()?.tick ?? 0) > SEATED;
    for (let o = 0, i = 0; o < f.length; o += EACH, i++) {
      const ship = (this.all[i] ??= this.make(i, f, o));
      const { to } = ship;
      const share = history.glide(to, o);
      to.roll = lerp(f[o + 6], g[o + 6], share);
      ship.raw = lerp(f[o + 7], g[o + 7], share);
      ship.on = f[o + 9];
      const { steer, gas } = unhelm(f[o + 8]);
      ship.steer += (steer - ship.steer) * 0.25;
      ship.gas += (gas - ship.gas) * 0.25;
      for (let j = 0; j < SEATS; j++) {
        const id = f[o + 10 + j];
        if (id && !ship.seats[j] && settled) stage.sound(getIn, to.x, to.y + 0.6, to.z, 0.6);
        ship.seats[j] = id;
      }
    }
  }

  /** Where one is as you drive it, and how fast it turns. */
  private driven(ship: Ship, d: NonNullable<Mine['drive']>): Pose & { turn: number } {
    ship.steer = d.steer;
    ship.gas = d.gas;
    ship.on = d.on;
    ship.raw = -Math.sin(d.yaw) * d.vx - Math.cos(d.yaw) * d.vz;
    return d;
  }
  /** The same for a passenger, who is told only where they are: the rest of it follows from their seat. */
  private ridden(ship: Ship, m: Mine, seat: number): Pose & { turn: number } {
    const last = this.history.last!;
    const { before } = this.history;
    const f = last.told;
    const o = ship.id * EACH;
    const gap = Math.max(1, last.tick - (before?.tick ?? 0));
    const yaw = f[o + 4];
    const pitch = f[o + 5];
    const roll = f[o + 6];
    const at = seatAt({ x: 0, y: 0, z: 0, yaw, pitch, roll }, SPEC[ship.kind].seats[seat]);
    const { steer, gas } = unhelm(f[o + 8]);
    ship.steer = steer;
    ship.gas = gas;
    ship.raw = f[o + 7];
    ship.on = f[o + 9];
    return {
      x: m.x - at.x,
      y: m.y - at.y,
      z: m.z - at.z,
      yaw,
      pitch,
      roll,
      turn: clamp(angle(yaw - (before?.told ?? f)[o + 4]) / (gap * TICK), -3, 3),
    };
  }
  /**
   * Yours goes by your own controls, a tick ahead of the server's word, and what the word changes is eased in. `part` is
   * how far into this tick it is.
   */
  lead([ship, seat]: readonly [ship: Ship, seat: number], dt: number, part: number) {
    const { me, myId } = this.stage;
    const m = me()!;
    const { turn, pitch, roll, ...now } = m.drive ? this.driven(ship, m.drive) : this.ridden(ship, m, seat);
    const late = (1 - part) * TICK;
    const x = now.x - m.vx * late;
    const y = now.y - m.vy * late;
    const z = now.z - m.vz * late;
    const yaw = now.yaw - turn * late;
    if (this.led !== ship.id || Math.hypot(x - ship.x, y - ship.y, z - ship.z) > LOST) {
      this.led = ship.id;
      Object.assign(ship, { x, y, z, yaw, pitch, roll });
    }
    const k = 1 - Math.exp(-dt * 16);
    const { to } = ship;
    to.x = ship.x + m.vx * dt;
    to.y = ship.y + m.vy * dt;
    to.z = ship.z + m.vz * dt;
    to.yaw = ship.yaw + turn * dt;
    to.x += (x - to.x) * k;
    to.y += (y - to.y) * k;
    to.z += (z - to.z) * k;
    to.yaw = angle(to.yaw + angle(yaw - to.yaw) * k);
    to.pitch = ship.pitch + (pitch - ship.pitch) * k;
    to.roll = ship.roll + (roll - ship.roll) * k;
    ship.seats[seat] = myId;
  }
  /** You are in none of them. */
  leave() {
    this.led = -1;
  }
}
