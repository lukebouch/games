// The animals people ride as a browser has them: others gliding between what the server tells, and yours a tick ahead of
// it by your own controls. How each looks for that is in gait.ts.
import { angle } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Sound } from '../../../engine/sounds.ts';
import { History } from '../fleet/history.ts';
import type { Spot, Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import type { Hang } from '../screen/given.ts';
import { KINDS, SPEC, type Name } from './kinds.ts';
import { BALKS, WILD } from './move.ts';
import { VOICE, creak } from './sounds.ts';
import { Swings } from './swings.ts';
import { EACH } from './told.ts';

/** How far off what they say is heard, and seconds that one says no more after it has spoken. */
const SAID = 60;
const QUIET = 0.8;
/** How many of the bits of Steed.on others are told of. */
const TOLD = 255;
/** Whoever sat down from further off than this, in metres, was not seen to. */
const LEAPS = 5;

type Turned = { x: number; y: number; z: number; yaw: number };
export type Beast = Turned & {
  id: number;
  kind: Name;
  /** Which of its coats it has, and the paint on it. */
  fur: number;
  coat: readonly number[];
  /** The bits of Steed.on, and who is on it, or 0. */
  on: number;
  rider: number;
  /** Where that is, and how they sit. */
  at: Spot;
  hang: Hang | null;
  pitch: number;
  /** Where it is as told or worked out, and what is left of how that jumped when it went from one to the other. */
  to: Turned & {
    pitch: number;
  };
  slip: Turned;
  vx: number;
  vy: number;
  vz: number;
  /** How fast it goes the way it faces, and turns. */
  v: number;
  turn: number;
  /** Strides it has taken, which gait it is in, and how much it goes at all, 0 to 1. */
  strides: number;
  gait: number;
  go: number;
  /** How long it has been off the ground, in seconds, and how fast it fell. */
  aloft: number;
  fell: number;
  /** When it last took to balking or was frightened. */
  since: number;
  /**
   * What it does with itself, eased, 0 to 1: its head down, up and alert, warning somebody off, its wings or fins out,
   * its legs tucked in, and its head low for whoever aims over it.
   */
  down: number;
  alert: number;
  warn: number;
  spread: number;
  tucked: number;
  bows: number;
  /** Which way it looks and leans, and how far it bends as it swims, by a clock of its own. */
  looks: number;
  lean: number;
  flex: number;
  clock: number;
  /** The light on it, and when that was last looked up. */
  light: Float32Array;
  lit: number;
  /** When it last spoke and threw up water, and seconds until the next piece of the water going by. */
  said: number;
  splashed: number;
  rush: number;
  /** Whether its feet are in water, and how high that stands where it is, while it swims. */
  wet: boolean;
  sea: number | null;
  /** How much of it is drawn: 0 all, 1 less, 2 least. */
  far: 0 | 1 | 2;
};

const newBeast = (id: number, f: readonly number[], o: number): Beast => {
  const pose = { x: f[o + 1], y: f[o + 2], z: f[o + 3], yaw: f[o + 4], pitch: f[o + 5] };
  return {
    id,
    kind: KINDS[f[o] >> 3],
    fur: f[o] & 7,
    coat: [],
    on: f[o + 6],
    rider: 0,
    at: { x: 0, y: 0, z: 0 },
    hang: null,
    ...pose,
    to: { ...pose },
    slip: { x: 0, y: 0, z: 0, yaw: 0 },
    vx: 0,
    vy: 0,
    vz: 0,
    v: 0,
    turn: 0,
    strides: id * 0.37,
    gait: 0,
    go: 0,
    aloft: 0,
    fell: 0,
    since: -99,
    down: 0,
    alert: 0,
    warn: 0,
    spread: 0,
    tucked: 0,
    bows: 0,
    looks: 0,
    lean: 0,
    flex: 0,
    clock: id,
    light: new Float32Array([0.5, 0.5, 0.5, 1]),
    lit: -9,
    said: 0,
    splashed: 0,
    rush: 0,
    wet: false,
    sea: null,
    far: 2,
  };
};

export class Beasts {
  readonly all: Beast[] = [];
  readonly history = new History();
  readonly swings = new Swings();
  /** The hitching rail, as if it were one of them, once there is one. */
  readonly hitch = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, on: 0, has: false };
  /** Where everyone was when last told. */
  readonly people = new Map<number, Spot>();
  /** Where you were when last on foot. */
  readonly foot: Spot = { x: 0, y: 0, z: 0 };
  /** Seconds since the start. */
  time = 0;
  /** Which is yours, or -1. */
  ride = -1;
  private readonly stage: Stage;
  /** Where yours is by your own controls, eased. */
  private readonly led: Turned = { x: 0, y: -999, z: 0, yaw: 0 };

  constructor(stage: Stage) {
    this.stage = stage;
  }
  /** Yours, or undefined. */
  get mine(): Beast | undefined {
    return this.all[this.ride];
  }
  /** The one that somebody else is on. */
  under(id: number): Beast | undefined {
    return this.all.find(b => b.rider === id && b.id !== this.ride);
  }
  told(view: View) {
    this.history.add(view.tick, view.steeds);
    for (let i = 0; i < this.all.length; i++) {
      if (view.steedCoats[i]) this.all[i].coat = view.steedCoats[i];
    }
    this.people.clear();
    for (const { id, p } of view.players) if (p) this.people.set(id, { x: p[0], y: p[1], z: p[2] });
  }

  /** Where everyone else's are: between the two views either side of the moment drawn. */
  follow(tick: number) {
    const { all, hitch, history, ride } = this;
    const { from: f } = history.goTo(tick);
    let n = 0;
    hitch.has = false;
    for (let o = 0; o < f.length; o += EACH) {
      const kind = f[o] >> 3;
      if (kind >= KINDS.length) {
        hitch.x = f[o + 1];
        hitch.y = f[o + 2];
        hitch.z = f[o + 3];
        hitch.yaw = f[o + 4];
        hitch.has = true;
        continue;
      }
      if (all[n]?.kind !== KINDS[kind] || all[n].fur !== (f[o] & 7)) all[n] = newBeast(n, f, o);
      const b = all[n];
      const rider = f[o + 7];
      history.glide(b.to, o);
      if (n !== ride) {
        this.heed(b, f[o + 6]);
        if (b.rider !== rider && rider !== this.stage.myId) this.boards(b, rider);
      }
      n++;
    }
    all.length = n;
  }
  /** What it has just taken it into its head to do. */
  private heed(b: Beast, on: number) {
    const now = on & ~b.on;
    b.on = on;
    if (!(now & (BALKS | WILD))) return;
    b.since = this.time;
    this.speak(b, now & WILD ? VOICE[b.kind].fright : VOICE[b.kind].no, 1.2, true);
  }
  /** Somebody has got on, or off if `id` is 0. */
  private boards(b: Beast, id: number) {
    if (id && this.time > 1) {
      const { to } = b;
      const from = id === this.stage.myId ? this.foot : this.people.get(id);
      if (from && Math.hypot(from.x - to.x, from.z - to.z) < LEAPS) this.swings.start(id, this.time, from, to);
      if (b.kind !== 'dolphin') this.stage.sound(creak, to.x, to.y + 1.4, to.z, 0.7);
      b.said = 0;
      this.speak(b, VOICE[b.kind].on, 0.8);
    }
    b.rider = id;
  }
  /** `now` is for what can't wait until it has been quiet for a while. */
  speak(b: Beast, words: Sound, loud: number, now = false) {
    const eye = this.stage.field.cam.position;
    if ((!now && this.time - b.said < QUIET) || Math.hypot(b.x - eye.x, b.z - eye.z) > SAID) return;
    b.said = this.time;
    this.stage.sound(words, b.x, b.y + SPEC[b.kind].high * 0.85, b.z, loud, { follow: () => b });
  }

  /**
   * Yours goes by your own controls, a tick ahead of the server's word, and what the word changes is eased in. `part`
   * is how far into this tick it is.
   */
  lead(b: Beast, dt: number, part: number) {
    const { led } = this;
    const { to } = b;
    const q = this.stage.me()!.mount!;
    const late = (1 - part) * TICK;
    const k = 1 - Math.exp(-dt * 18);
    const x = q.x - q.vx * late;
    const y = q.y - q.vy * late;
    const z = q.z - q.vz * late;
    const yaw = q.yaw - q.turn * late;
    if (Math.hypot(x - led.x, y - led.y, z - led.z) > 4) Object.assign(led, { x, y, z, yaw });
    led.x += q.vx * dt;
    led.y += q.vy * dt;
    led.z += q.vz * dt;
    led.yaw += q.turn * dt;
    led.x += (x - led.x) * k;
    led.y += (y - led.y) * k;
    led.z += (z - led.z) * k;
    led.yaw = angle(led.yaw + angle(yaw - led.yaw) * k);
    to.x = led.x;
    to.y = led.y;
    to.z = led.z;
    to.yaw = led.yaw;
    to.pitch = q.pitch;
    this.heed(b, q.on & TOLD);
  }
  /** You get on one. */
  mount(b: Beast, part: number) {
    this.led.y = -999;
    this.lead(b, 0, part);
    this.handOver(b);
    if (b.rider === this.stage.myId) return;
    b.rider = 0;
    this.boards(b, this.stage.myId);
  }
  /** You get off one, or are off it. */
  dismount(b: Beast) {
    this.handOver(b);
    b.rider = 0;
  }
  /**
   * From being told of it to riding it, or back, it is a few hundredths of a second further on or behind: that is let
   * out slowly.
   */
  private handOver(b: Beast) {
    const { slip, to } = b;
    slip.x = b.x - to.x;
    slip.y = b.y - to.y;
    slip.z = b.z - to.z;
    slip.yaw = angle(b.yaw - to.yaw);
    if (Math.hypot(slip.x, slip.y, slip.z) > 4) slip.x = slip.y = slip.z = slip.yaw = 0;
  }
}
