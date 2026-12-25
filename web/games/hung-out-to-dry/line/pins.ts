// Clothespins in the air, as they are seen and heard. Our own leave at once, before the server has said where they go.
import { PIN_LIFE, type Vec } from '../rules.ts';
import type { Drawn } from '../flying/drawn.ts';
import type { Moments } from '../scene/moments.ts';
import * as sounds from '../sound/sounds.ts';
import type { Speaker } from '../sound/speaker.ts';
import { age } from './airborne.ts';
import type { Washing } from './washing.ts';

/**
 * It left from x, y, z at `v` a second. `off` is how far it is drawn from its real way, which it soon joins, and
 * `guess` whether it was fired here and the server hasn't said yet where it really goes.
 */
export type Pin = {
  by: number;
  x: number;
  y: number;
  z: number;
  v: Vec;
  age: number;
  heard: boolean;
  off: Vec;
  guess: boolean;
};
/** One that comes this near the camera is heard. */
const NEAR = 22;

export class Pins {
  private all: Pin[] = [];
  /**
   * Our own that were over here before the server said a word about them, on a very slow connection. They have been
   * seen and heard already.
   */
  private unsaid = 0;
  private washing: Washing;
  private moments: Moments;
  private speaker: Speaker;
  constructor(washing: Washing, moments: Moments, speaker: Speaker) {
    this.washing = washing;
    this.moments = moments;
    this.speaker = speaker;
  }
  /** How many of ours the server hasn't said anything of yet. */
  get guessed() {
    return this.all.filter(pin => pin.guess).length;
  }
  fire(by: number, from: Vec, v: Vec, guess: boolean) {
    const [x, y, z] = from;
    this.moments.pin(from, v);
    this.all.push({ by, x, y, z, v, age: 0, heard: false, off: [0, 0, 0], guess });
  }
  /** The server says how one of ours went. False if it is one that hasn't been seen here. */
  confirm(from: Vec, v: Vec) {
    const pin = this.all.find(pin => pin.guess);
    if (pin) {
      correct(pin, from, v);
      return true;
    }
    if (!this.unsaid) return false;
    this.unsaid--;
    return true;
  }
  /** Nothing more will be said of those from before. */
  forget() {
    this.unsaid = 0;
  }
  draw(now: number, dt: number, planes: ReadonlyMap<number, Drawn>, spin: number) {
    for (const pin of this.all) {
      if (pin.guess && pin.age + dt >= PIN_LIFE) this.unsaid++;
    }
    age(this.all, dt, PIN_LIFE);
    const join = 1 - Math.exp(-dt * 12);
    for (const pin of this.all) {
      const { off, v, age } = pin;
      pin.x -= off[0] * join;
      pin.y -= off[1] * join;
      pin.z -= off[2] * join;
      for (let i = 0; i < 3; i++) off[i] -= off[i] * join;
      this.washing.clothespin(
        pin.x + v[0] * age,
        pin.y + v[1] * age + 1.8 * Math.exp(-age * 7),
        pin.z + v[2] * age,
        Math.atan2(-v[0], -v[2]),
        Math.atan2(v[1], Math.hypot(v[0], v[2])),
        now * 14 * spin,
      );
      this.moments.twang(pin, planes.get(pin.by));
    }
  }
  /** Others' as they go by, once each. */
  whizz(cam: { x: number; y: number; z: number }, me: number) {
    for (const pin of this.all) {
      if (pin.heard || pin.by === me) continue;
      const x = pin.x + pin.v[0] * pin.age;
      const y = pin.y + pin.v[1] * pin.age;
      const z = pin.z + pin.v[2] * pin.age;
      if (Math.hypot(x - cam.x, y - cam.y, z - cam.z) >= NEAR) continue;
      pin.heard = true;
      this.speaker.from([x, y, z], sounds.whizz, 60);
    }
  }
}
/** The way our own pin really goes, by where the server had the line it goes for. */
function correct(pin: Pin, from: Vec, v: Vec) {
  const shown: Vec = [pin.x, pin.y, pin.z];
  pin.off = shown.map((s, i) => s + pin.v[i] * pin.age - from[i] - v[i] * pin.age) as Vec;
  [pin.x, pin.y, pin.z] = from.map((f, i) => f + pin.off[i]);
  pin.v = v;
  pin.guess = false;
}
