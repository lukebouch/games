// What the browser draws, plays and says of the twister.
import { Color, type Fog } from 'three';
import { saving } from '../../../kit/canvas/battery.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { clamp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import { groundColour } from '../../../engine/land.ts';
import { cast, type World } from '../../../engine/world.ts';
import type { Mine, Show, Shown, Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import type { Hang } from '../screen/given.ts';
import type { Pin } from '../screen/minimap.ts';
import { chartOf } from '../chart.ts';
import { nearest } from '../finale/trip.ts';
import { ridesOf } from '../rides/lines.ts';
import { DAYS } from '../skies/days.ts';
import { want } from '../sound/moments.ts';
import { seaOf } from '../wave/bed.ts';
import { moo } from '../wildlife/sounds.ts';
import { sideOf } from './ears.ts';
import { Funnel, grown, type Flash } from './funnel.ts';
import { gloom } from './gloom.ts';
import { halt, haltsOf } from './halts.ts';
import { Litter } from './litter.ts';
import { Puffs } from './puffs.ts';
import { PIECE, far, gathers, inside, roars, whoosh } from './sounds.ts';
import { stuff } from './stuff.ts';
import { Track, grows } from './track.ts';
import { whirling } from './whirled.ts';
import { drawWindblown } from './windblown-show.ts';
import {
  CORE,
  FAILS,
  LASTS,
  REACHES,
  TOUCHES,
  WIDENS,
  bends,
  ease,
  leanAt,
  newFoot,
  numbers,
  twisterOf,
  type Foot,
  type Twister,
} from './wind.ts';

/** What it throws up over water, and over whatever grows. */
const SPRAY = new Color('#cfdde4');
const EARTH = new Color('#7a6248');
/** Seconds in that the radio speaks of it. Anyone who gets here later than so many isn't told. */
const TOLD = 2.5;
const NEWS = 30;
/** Seconds after it touches that it finds a cow. */
const COW = 7;
/** Seconds in that the whole sky has gathered over it, which is before the funnel is more than a point. */
const GATHERED = 13;
/**
 * How far from its middle its cloud darkens the day as much as it does, and how much further that takes to wear off, in
 * metres.
 */
const SHADES = 80;
const FADES = 240;
/** How far off it is heard as well as can be, and how far off it is felt, by the music, in metres. */
const HEARD = 42;
const FEARED = 135;
/** Seconds the music takes to calm down once it is over. */
const CALMS = 8;
/** How near it is before whoever is out in the open is warned of it, and before whoever is under a roof is, in metres. */
const WARNS = 52;
const WARNS_INDOORS = 30;
/** Seconds between two flashes in its cloud, if it has both. */
const BEAT = 1.7;
/** A wind that may bring one on a day with no thunder: as in twister.ts. */
const BLOWY = 1.3;

/** Whether there can be one on a day at all, for whatever is worth getting ready. */
function mayCome(day: number) {
  const { white, look, turns } = DAYS[day] ?? DAYS[0];
  return !white && !!(look.bolts || turns?.look.bolts || (look.wind ?? 1) >= BLOWY);
}

export const showTwister: Show = stage => new TwisterShow(stage);

class TwisterShow implements Shown {
  private readonly stage: Stage;
  private island: World | null = null;
  /** Kept from one twister to the next, once there may be one at all. */
  private funnel: Funnel | null = null;
  /** The funnel in blocks, where nothing can draw the other. */
  private puffs: Puffs | null = null;
  private litter: Litter | null = null;
  private track: Track | null = null;
  /** Which one it is, or 0, and how many seconds in, or -1. */
  private id = 0;
  private s = -1;
  /** Whether the radio has spoken of it. */
  private told = false;
  /** When the cable cars stop, as last told. */
  private halts = '';
  /** Seconds since the start, for what is seen and for what is heard, and when the next piece of its sound is due. */
  private time = 0;
  private next = 0;
  /** How much of a threat it is, for the music. */
  private fear = 0;
  private readonly foot = newFoot();
  /** Where it will be in a moment. */
  private readonly ahead = newFoot();
  private readonly skirt = new Color();
  private readonly under = new Color();
  private readonly flash: Flash = { x: 0, y: 0, z: 0, w: 0 };
  private readonly cow = { x: 0, y: 0, z: 0, a: 0 };
  private readonly sees: (x: number, y: number, z: number, r: number) => boolean;

  constructor(stage: Stage) {
    this.stage = stage;
    this.sees = (x, y, z, r) => stage.field.inView(x, y, z, r);
  }

  frame(dt: number, tick: number, part: number) {
    const { stage } = this;
    const v = stage.view();
    const w = stage.world();
    this.time += dt;
    if (!v || !w) return;
    if (w !== this.island) this.enter(w);
    if (!v.twister.length && !mayCome(v.sky[0])) return;
    const funnel = this.ready();
    if (!funnel) return;
    this.stopCars(w, v.halts);
    if (!v.twister.length) {
      if (this.litter) this.end(w);
      return;
    }
    const [id, start] = v.twister;
    const gale = stage.me()?.gale;
    const t = Math.max(0, gale ? gale.t - 1 + part : tick + part - start);
    if (id !== this.id) this.begin(w, id, t);
    this.s = t * TICK;
    if (this.s > LASTS) {
      this.vanish();
      return;
    }
    const twister = twisterOf(w, id);
    twister.at(t, this.foot);
    this.dust(w, dt);
    this.flicker();
    this.darken();
    this.show(w, funnel, dt);
    this.track?.go(w, twister, t);
    if (v.phase === 'play') this.speak(twister, t);
  }

  /** Another field: whatever was on the last one is gone from it. */
  private enter(w: World) {
    this.end(null);
    this.forget();
    this.island = w;
    if (this.funnel) {
      this.funnel = null;
      this.stage.field.veiled(null);
    }
    this.halts = '';
  }

  /** The funnel, once there is anything to draw it with. */
  private ready() {
    if (this.funnel) return this.funnel;
    const noise = stuff();
    if (!noise) return null;
    this.funnel = new Funnel(noise);
    this.skirt.copy(EARTH);
    this.stage.field.veiled(this.funnel);
    return this.funnel;
  }

  /** The cable cars hang still by the clock, here as there. */
  private stopCars(w: World, told: View['halts']) {
    const key = told.join();
    if (key === this.halts) return;
    this.halts = key;
    ridesOf(w).cables.forEach((cable, line) => halt(cable, haltsOf(told, line)));
  }

  private begin(w: World, id: number, late: number) {
    this.end(w);
    this.forget();
    this.id = id;
    this.told = late * TICK > NEWS;
    this.litter = new Litter();
    this.track = new Track();
    this.stage.field.stage.add(this.litter.mesh, this.track.mesh);
    w.gale = ball => bends(this.foot, ball);
  }

  /** It has blown over. What it did to the grass stays. */
  private end(w: World | null) {
    if (this.funnel) this.funnel.on = false;
    gloom.value = gloom.gathers = 0;
    this.litter?.dispose();
    this.litter = null;
    this.puffs?.dispose();
    this.puffs = null;
    this.s = -1;
    this.fear = 0;
    if (w) w.gale = undefined;
  }

  /** Its track goes too, once the match is done with or there is another. */
  private forget() {
    this.track?.dispose();
    this.track = null;
    this.id = 0;
  }

  /** There is nothing left of it to see, though the match hasn't done with it yet. */
  private vanish() {
    if (this.funnel) this.funnel.on = false;
    gloom.value = gloom.gathers = 0;
    if (this.puffs) this.puffs.mesh.visible = false;
  }

  /** Eases the colour of what it throws up to that of what is under it now. */
  private dust(w: World, dt: number) {
    const cap = this.foot.wet ? null : capUnder(w, this.foot);
    if (cap === null) {
      this.under.copy(SPRAY);
    } else if (grows(cap)) {
      this.under.copy(EARTH);
    } else {
      const [r, g, b] = groundColour(cap, w.backdrop.ground);
      this.under.setRGB(r, g, b).lerp(EARTH, 0.25);
    }
    this.skirt.lerp(this.under, 1 - Math.exp(-dt * 1.6));
  }

  /** It flickers inside now and then, by numbers of its own. */
  private flicker() {
    const { flash, foot, s, id } = this;
    const beat = Math.floor(s / BEAT);
    const rnd = numbers(id + beat * 7919);
    const hit = rnd() < 0.42;
    const after = s - beat * BEAT - rnd() * 0.8;
    flash.w = hit && after >= 0 ? brightness(after) : 0;
    flash.x = foot.x + foot.lx + (rnd() - 0.5) * 90;
    flash.z = foot.z + foot.lz + (rnd() - 0.5) * 90;
    flash.y = 140 + rnd() * 25;
  }

  private darken() {
    const { foot, s } = this;
    const eye = this.stage.field.cam.position;
    const off = Math.hypot(foot.x + foot.lx - eye.x, foot.z + foot.lz - eye.z);
    gloom.gathers = ease(s, 0, GATHERED) * (1 - ease(s, FAILS + 2, LASTS));
    gloom.value = grown(s) * Math.min(1, Math.max(0, 1 - (off - SHADES) / FADES));
  }

  private show(w: World, funnel: Funnel, dt: number) {
    const { foot, skirt, s, sees } = this;
    const { field } = this.stage;
    funnel.show(s, foot, skirt, this.flash, field.stage.fog as Fog);
    if (field.veils) {
      if (this.puffs) this.puffs.mesh.visible = false;
    } else {
      if (!this.puffs) field.stage.add((this.puffs = new Puffs()).mesh);
      this.puffs.mesh.visible = true;
      this.puffs.twister(s, foot, grown(s), skirt, sees);
    }
    const much = still() ? 0.3 : saving() ? 0.5 : 1;
    this.litter?.draw(w, { s, foot, sinceCow: s - TOUCHES - COW }, Math.min(dt, 0.1), much, field.cam.position, sees);
  }

  private speak(twister: Twister, t: number) {
    if (!this.told && this.s > TOLD) {
      this.told = true;
      this.announce();
    }
    if (this.time > this.next) {
      this.next = this.time + PIECE / 2;
      this.noises();
      this.fear = Math.max(this.threat(twister, t), this.fear - PIECE / 2 / CALMS);
    }
    if (this.fear > 0.06) want('twister', this.fear);
  }

  private announce() {
    const { foot, stage } = this;
    const { cam } = stage.field;
    stage.tell(gathers, sideOf(cam, foot.x - cam.position.x, foot.z - cam.position.z) * 0.6, 0.85);
    stage.news(
      `The cloud over ${nearest(foot.x + foot.lx, foot.z + foot.lz, chartOf(this.stage.world()).places)} has started to turn. If a twister comes your way, get indoors or get off to one side.`,
      true,
    );
  }

  /** What it is heard as from here, once a piece. */
  private noises() {
    const { foot, s, stage } = this;
    const { field, tell } = stage;
    if (field.under) return;
    const eye = field.cam.position;
    const up = clamp(eye.y - foot.y, 0, 90);
    const lean = leanAt(up);
    const x = foot.x + foot.lx * lean - eye.x;
    const z = foot.z + foot.lz * lean - eye.z;
    const d = Math.max(0, Math.hypot(x, z) - (CORE + WIDENS * up) * foot.wide);
    const pan = sideOf(field.cam, x, z) * Math.min(1, d / 14) * 0.8;
    const there = Math.max(foot.force, 0.35 * grown(s));
    const near = 1 / (1 + (d / HEARD) ** 2);
    const low = there * Math.max(0, 1 - d / 700) ** 1.6;
    if (low > 0.03) tell(far, pan * 0.6, 0.2 + 0.65 * low);
    if (near * foot.force > 0.05) tell(roars(near), pan, 1.05 * Math.sqrt(near) * foot.force);
    if (this.taken()) {
      tell(inside, 0, 0.9);
      if (Math.random() < 0.6) tell(whoosh, Math.random() * 1.6 - 0.8, 0.8);
    }
    const { cow } = this;
    const sinceCow = s - TOUCHES - COW;
    if (sinceCow > 0 && Math.random() < 0.3 && this.litter?.cow(foot, sinceCow, cow))
      stage.sound(moo, cow.x, cow.y, cow.z, 1.7);
  }

  /**
   * How much of a threat it is to whoever is at the camera, 0 to 1: more the nearer it is, and the more it is coming
   * this way.
   */
  private threat(twister: Twister, t: number) {
    const { foot, ahead, s } = this;
    const eye = this.stage.field.cam.position;
    twister.at(t + 6 / TICK, ahead);
    const soon = Math.min(
      Math.hypot(foot.x - eye.x, foot.z - eye.z),
      Math.hypot(ahead.x - eye.x, ahead.z - eye.z) + 10,
    );
    const comesDown = s > REACHES - 4 && s < TOUCHES;
    return Math.max(foot.force, comesDown ? 0.4 : 0) * Math.min(1, Math.max(0, (FEARED - soon) / (FEARED - 22)));
  }

  /** You, while it has you. */
  private taken(): Mine | null {
    const m = this.stage.me();
    return m && whirling(m) ? m : null;
  }

  air() {
    if (!this.taken()) return null;
    return { yaw: 0, roll: still() ? 0 : Math.sin(this.time * 2.1) * 0.2, up: 1.4, back: 6.5 };
  }

  hang(who: number): Hang | null {
    const { stage, time } = this;
    const has = who === stage.myId ? this.taken() : stage.view()?.whirled.includes(who);
    if (!has) return null;
    if (still()) return { yaw: who, pitch: -1.2, roll: 0 };
    return {
      yaw: time * 3 + who * 1.7,
      pitch: -1.35 + Math.sin(time * 2.7 + who) * 0.6,
      roll: Math.sin(time * 1.9 + who * 2) * 0.9,
      hands: [
        [-0.6, 1 + 0.25 * Math.sin(time * 11 + who), -0.15],
        [0.6, 1 + 0.25 * Math.cos(time * 10 + who), -0.15],
      ],
    };
  }

  draw(now: number) {
    const { stage, s, foot } = this;
    const v = stage.view();
    if (v?.windblown.length && s >= 0) drawWindblown(stage.field, v.windblown, v.twister[1] + s / TICK, foot, now);
  }

  pins(): Pin[] {
    const { foot } = this;
    if (this.s <= REACHES || foot.force <= 0.05) return [];
    return [{ x: foot.x, z: foot.z, c: '#d9d2e6', kind: 'spot', name: 'Twister' }];
  }

  warn() {
    const { stage, s, foot, ahead } = this;
    const m = stage.me();
    if (!m || s < 0 || m.aboard) return null;
    if (whirling(m)) return 'Look the way you want to be thrown';
    if (m.air || m.drive || s < TOUCHES - 5 || s > FAILS + 4) return null;
    const d = Math.hypot(foot.x - m.x, foot.z - m.z);
    if (Math.min(d, Math.hypot(ahead.x - m.x, ahead.z - m.z)) > WARNS) return null;
    if (!isRoofed(stage.world(), m)) return 'The twister is coming: get under a roof, or off to one side';
    return d < WARNS_INDOORS ? 'You are safe under this roof' : null;
  }
}

const isRoofed = (w: World | null, m: Mine) => !!w && !!cast(w, m.x, m.y + 1, m.z, 0, 1, 0, 7);

/** The colour of the ground under a foot, or null over the sea or off the edge of the field. */
function capUnder(w: World, foot: Foot): string | null {
  const x = Math.floor(foot.x + w.w / 2);
  const z = Math.floor(foot.z + w.d / 2);
  if (x < 0 || z < 0 || x >= w.w || z >= w.d) return null;
  const c = z * w.w + x;
  return w.terrain.h[c] < seaOf(w) ? null : w.terrain.cap[c];
}

/** How bright a flash is, so many seconds after it: it goes out for a moment and comes back, unless less motion is wanted. */
function brightness(after: number) {
  if (still()) return 0.25 * Math.max(0, 1 - Math.abs(after - 0.5) * 2);
  return Math.exp(-after * 7) * (after > 0.13 && after < 0.2 ? 0.3 : 1) * 1.5;
}
