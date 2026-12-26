// The holes as a browser has them, and everything that comes up out of them.
import { still } from '../../../kit/canvas/motion.ts';
import { clamp, lerp } from '../../../kit/math.ts';
import type { Light } from '../../../kit/three/boxes.ts';
import { TICK } from '../../../shared/protocol.ts';
import { land as landed } from '../chests/sounds.ts';
import { KINDS } from '../gear.ts';
import type { Later } from '../later.ts';
import { find, floating } from '../models.ts';
import type { Stage } from '../parts.ts';
import { roughness, type About } from './about.ts';
import { FINDS, numberOf } from './finds.ts';
import { EARTH, FLUNG, HANGS, clods, dust, hole, whichOf, type Soil } from './models.ts';
import { rising } from './rising.ts';
import type { Rise } from './risen/effects.ts';
import { HEARD, PHRASE, SPOUT, bite, dance, ends, heap, spout } from './sounds.ts';
import { BITE, DIGS, HEAVE, HOLE, RUNS, STROKE } from './told.ts';

/** How far off they are drawn, and how far a spade is heard, and what comes up, in metres. */
const FAR = 95;
const CARRIES = 85;
const LOUD = 120;
/**
 * Seconds from something coming up until the first of what was with it does, between that and the next, and how long
 * each is in the air.
 */
const OUT = 1.05;
const EACH = 0.13;
const FLIGHT = 0.62;
/** Seconds the wireless plays. */
const PLAYS = 40;
const MAIN = numberOf('main');
const WIRELESS = numberOf('wireless');
const LAMP: Light = [0.8, 0.8, 0.8, 0];

type Hole = {
  id: number;
  x: number;
  y: number;
  z: number;
  /** Spadefuls out of it, and the tick of the last. */ dug: number;
  at: number;
  /** One more than its place in FINDS once something is up, or 0. */ what: number;
  yaw: number;
  light: Float32Array;
  soil: Soil;
  /** Which of the ways a hole can look it has. */ n: number;
  /** When each spadeful came out. */ flew: number[];
  /** Seconds until it next makes a sound of its own, and how many it has made. */ due: number;
  sounds: number;
};
/** Something on its way out of a hole. */
type Out = { from: number; kind: number; n: number; x: number; y: number; z: number; down: boolean };

export class HolesShown {
  private readonly all = new Map<number, Hole>();
  private out: Out[] = [];
  private toldOut = '';
  private tick = 0;
  private readonly stage: Stage;
  private readonly about: About;
  private readonly later: Later;
  /** Told of each thing as it comes up: where, and which of FINDS. */
  private readonly cameUp: (x: number, z: number, what: number) => void;
  /** What light falls on the hole being drawn, and what is coming up out of it, as rising.ts is given it. */
  private glow: Light = LAMP;
  private readonly rise: Rise;
  constructor(stage: Stage, about: About, later: Later, cameUp: (x: number, z: number, what: number) => void) {
    this.stage = stage;
    this.about = about;
    this.later = later;
    this.cameUp = cameUp;
    const lit = (on: boolean) => {
      stage.field.things.light = on ? LAMP : this.glow;
    };
    this.rise = { t: 0, real: 0, clock: 0, n: 0, soil: EARTH, lit };
  }
  /** Seconds since a hole was last dug in, or since what is in it began to come up. */
  private since(h: Hole) {
    return (this.tick - h.at) * TICK;
  }

  // ---- What the server says
  /** `first` is whether nothing was known before, so that what is there already makes no fuss. */
  read(told: readonly number[], first: boolean) {
    for (let i = 0; i < told.length; i += HOLE) {
      const [id, x, y, z, dug, at, what, yaw] = told.slice(i, i + HOLE);
      let h = this.all.get(id);
      if (!h) {
        h = this.begin(id, x, y, z);
        this.all.set(id, h);
      }
      const isDeeper = dug > h.dug;
      const isUp = what && !h.what;
      h.dug = dug;
      h.at = at;
      h.what = what;
      h.yaw = yaw / 100;
      if (first) continue;
      if (isDeeper) this.bitten(h);
      if (isUp) this.up(h);
    }
  }
  private begin(id: number, x: number, y: number, z: number): Hole {
    return {
      id,
      x,
      y,
      z,
      dug: 0,
      at: 0,
      what: 0,
      yaw: 0,
      light: this.about.lightAt(x, y, z),
      soil: this.about.soilAt(x, z),
      n: whichOf(x, z),
      flew: [],
      due: 0,
      sounds: 0,
    };
  }
  private bitten({ x, y, z, dug, at, soil, flew }: Hole) {
    flew.push(at);
    this.about.sound(bite(dug), x, y + 0.2, z, 0.5, CARRIES);
    this.later.after(0.5, () => this.about.sound(heap, x, y + 0.3, z, 0.6));
    if (this.about.far(x, y, z) < 70) this.stage.burst([x, y + 0.1, z], [0, 1, 0], soil[0], 9, 0.7, false);
  }
  private up(h: Hole) {
    const { stage, about, later } = this;
    const { x, y, z, soil } = h;
    const what = h.what - 1;
    this.cameUp(x, z, what);
    for (const [t, sound, loud = 1] of HEARD[FINDS[what].id])
      later.after(t, () => about.sound(sound, x, y + 0.6, z, loud, LOUD));
    if (what === MAIN) {
      later.after(0.75, () => stage.splash(x, y + 0.1, z, 1.2));
      later.after(RUNS - 0.6, () => about.sound(ends, x, y + 0.4, z, 0.8));
    }
    if (about.far(x, y, z) < 80)
      later.after(0.02, () => stage.burst([x, y + 0.2, z], [0, 1, 0], soil[1], 22, 1, false));
  }
  readOut(told: readonly number[], first: boolean) {
    const now = told.join();
    if (now === this.toldOut) return;
    this.toldOut = now;
    const was = this.out;
    this.out = [];
    for (let i = 0, n = 0; i < told.length; i += HEAVE, n++) {
      const [from, kind, x, y, z] = told.slice(i, i + HEAVE);
      if (!i || told[i - HEAVE] !== from) n = 0;
      const old = was.find(o => o.from === from && o.n === n);
      this.out.push(old ?? { from, kind: kind - 1, n, x, y, z, down: first });
    }
  }

  // ---- What there is there
  /** Whether there is a hole at a place, or one that something has come `up` out of. */
  isAt(x: number, z: number, up = false) {
    return [...this.all.values()].some(h => (!up || h.what) && Math.hypot(h.x - x, h.z - z) < 0.5);
  }
  /** Whether there is one that isn't all dug where `near` says. */
  canDig(near: (x: number, y: number, z: number) => boolean) {
    return [...this.all.values()].some(h => h.dug < DIGS && near(h.x, h.y, h.z));
  }

  // ---- Each frame
  /** `tick` is the one others are drawn at, part of one and all. */
  setTick(tick: number) {
    this.tick = tick;
  }
  /** What some of them go on sounding like. */
  frame(dt: number) {
    for (const h of this.all.values()) {
      const t = this.since(h);
      const what = h.what - 1;
      if ((what !== MAIN && what !== WIRELESS) || t < 0 || (h.due -= dt) > 0) continue;
      if (what === MAIN && t > 0.6 && t < RUNS - 0.8) {
        h.due = SPOUT / 2;
        this.about.sound(spout, h.x, h.y + 1, h.z, 0.42, LOUD);
        this.stage.splash(h.x + Math.random() - 0.5, h.y + 0.1, h.z + Math.random() - 0.5, 0.35);
      }
      if (what === WIRELESS && t > 1.1 && t < PLAYS - PHRASE) {
        h.due = PHRASE;
        this.about.sound(dance(h.sounds++), h.x, h.y + 0.5, h.z, 0.8);
      }
    }
  }
  draw(clock: number) {
    for (const h of this.all.values()) {
      const isMain = h.what - 1 === MAIN;
      const d = this.about.far(h.x, h.y, h.z);
      if (d < FAR && this.stage.field.inView(h.x, h.y + (isMain ? 3 : 1.6), h.z, isMain ? 6 : 4))
        this.drawHole(h, d, clock || (isMain ? 0.37 : 0));
    }
  }
  private rigAt(h: Hole) {
    return this.stage.field.things.rig.reset().move(h.x, h.y, h.z).ry(h.yaw);
  }
  private drawHole(h: Hole, d: number, now: number) {
    const { things } = this.stage.field;
    const far = roughness(d);
    const age = this.since(h);
    things.light = this.glow = h.light;
    hole(this.rigAt(h), h.soil, h.dug, h.n, far);
    if (!still()) this.drawEarth(h, age, d, far);
    if (!h.what || age < 0) return;
    const { rise } = this;
    rise.real = age;
    rise.t = still() ? Math.max(age, 60) : age;
    rise.clock = now;
    rise.n = h.n;
    rise.soil = h.soil;
    rising(this.rigAt(h), h.what - 1, rise);
    things.light = h.light;
  }
  /** The last spadeful on its way to the heap, and the dust of each. */
  private drawEarth(h: Hole, age: number, d: number, far: number) {
    if (age < 2) {
      const t = age - (FLUNG - BITE / STROKE) * STROKE * TICK;
      clods(this.rigAt(h), h.soil, t, h.n, h.dug, far);
    }
    for (const at of h.flew) {
      const t = (this.tick - at) * TICK;
      if (t > 0 && t < HANGS) dust(this.rigAt(h), h.soil, t, h.n, at, d);
    }
  }
  drawOut(now: number) {
    for (const o of this.out) this.drawOne(o, now);
  }
  /** Up in a curve and down where it will lie, growing as it comes. */
  private drawOne(o: Out, now: number) {
    const h = this.all.get(o.from);
    if (!h) return;
    const { rig } = this.stage.field.things;
    const age = this.since(h);
    let u = clamp((age - OUT - o.n * EACH) / FLIGHT, 0, 1);
    if (still()) u = age > OUT ? 1 : 0;
    if (!u) return;
    if (u >= 1) {
      if (!o.down) {
        o.down = true;
        this.about.sound(landed, o.x, o.y, o.z, 0.7);
      }
      find(rig.reset().move(o.x, o.y, o.z), KINDS[o.kind], now);
      return;
    }
    const k = 0.35 + 0.65 * u;
    const y = lerp(h.y + 0.5, o.y + 0.95 * k, u) + 6.6 * u * (1 - u);
    rig
      .reset()
      .move(lerp(h.x, o.x, u), y - 0.95 * k, lerp(h.z, o.z, u))
      .ry((1 - u) * 7)
      .scale(k);
    floating(rig, KINDS[o.kind], now);
  }
}
