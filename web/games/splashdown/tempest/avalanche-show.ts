// What the browser draws, plays and says of the snow on the mountains, and of an avalanche.
import type { Fog } from 'three';
import { saving } from '../../../kit/canvas/battery.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { World } from '../../../engine/world.ts';
import type { Mine, Show, Shown, Stage } from '../parts.ts';
import type { Hang } from '../screen/given.ts';
import { chartOf } from '../chart.ts';
import { nearest } from '../finale/trip.ts';
import { want } from '../sound/moments.ts';
import { Lumps } from '../wave/spray.ts';
import { sideOf } from './ears.ts';
import { Powder } from './powder.ts';
import { Puffs } from './puffs.ts';
import { CRACK, EVERY, LASTS, STEPS, sample, stepAt, type Still } from './slide.ts';
import { buried, sliding } from './snowed.ts';
import { Snowpack } from './snowpack.ts';
import { PIECE, cracks, digs, runs, sets, under } from './sounds.ts';
import { stuff } from './stuff.ts';

/** Milliseconds a frame may spend catching up, for whoever gets here while it runs. */
const SPARE = 7;
/** Seconds of play before the radio mentions the snow, and the most into it that it still does. */
const WARNS = 38;
const LATE = 90;
/** Seconds after the crack that anyone is still told of it, and is warned if they are in its way. */
const NEWS = 14;
/**
 * How far off the crack is heard as well as can be, and the running snow, and how far off it is felt by the music, in
 * metres.
 */
const HEARD = 110;
const NEAR = 48;
const FEARED = 95;
/** Seconds after the crack that the music is over it, and that it takes to calm down. */
const FELT = 27;
const CALMS = 5;
/** How far eyes are above feet. */
const EYES = 1.6;
/** How much of the light of the sea's foam its lumps are lit by. */
const LIGHT = 0.75;

export const showAvalanche: Show = stage => new AvalancheShow(stage);

class AvalancheShow implements Shown {
  private readonly stage: Stage;
  private island: World | null = null;
  private pack: Snowpack | null = null;
  /** Whether it has been told of, whether it had cracked by the time they came, and whether it has been heard to set. */
  private told = false;
  private cracked = false;
  private set = false;
  /** Whether the radio has mentioned the snow, before anything comes of it. */
  private warned = false;
  /** The cloud of it, kept from one avalanche to the next, or in blocks, where nothing can draw the other. */
  private powder: Powder | null = null;
  private puffs: Puffs | null = null;
  /** What flies off its front. */
  private lumps: Lumps | null = null;
  /** Seconds since the start, and when the next piece of its sound and of digging may be heard. */
  private time = 0;
  private next = 0;
  private nextDig = 0;
  private wasBuried = false;
  /** How much of a threat it is, for the music. */
  private fear = 0;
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
    if (!v.slide.length) {
      if (this.pack) this.end();
      return;
    }
    const [id, face, start] = v.slide;
    const pack = this.pack?.id === id && this.pack.face === face ? this.pack : this.begin(w, id, face, start);
    this.gather(pack);
    const slip = stage.me()?.slip;
    // Below 0 while it holds.
    const t = start ? Math.max(0, slip ? slip.t - 1 + part : tick + part - start) : -1;
    const step = stepAt(t);
    const ready = pack.slide.reach(Math.min(STEPS, step + 1), SPARE);
    const now = pack.slide.after(step);
    if (start && t < LASTS) pack.lookAhead();
    if (!ready || !now) return;
    pack.follow(step);
    if (start && t >= LASTS) pack.plough(start, t);
    pack.draw(dt, t, step, Math.min(1, Math.max(0, (t - CRACK) / EVERY - step)), still());
    this.drawPowder(dt, t, step < STEPS ? now : null);
    this.drawLumps(pack, dt, t, now);
    if (v.phase !== 'play') return;
    if (start) this.speak(pack, t, step);
    else this.warnOfSnow(pack, tick);
  }

  /** Another field: whatever was on the last one is gone from it. */
  private enter(w: World) {
    this.end();
    if (this.powder) {
      this.stage.field.veiled(null);
      this.powder.dispose();
      this.powder = null;
    }
    this.island = w;
    this.warned = false;
  }

  private begin(w: World, id: number, face: number, start: number) {
    this.end();
    const pack = new Snowpack(w, id, face);
    this.pack = pack;
    this.told = false;
    this.cracked = this.set = start > 0;
    this.stage.field.stage.add(pack.drift.mesh);
    this.powder?.start(pack.slide);
    return pack;
  }

  private end() {
    this.pack?.dispose();
    this.pack = null;
    this.fear = 0;
    if (this.powder) this.powder.on = this.powder.alive = false;
    this.lumps?.dispose();
    this.lumps = null;
    this.puffs?.dispose();
    this.puffs = null;
  }

  /** Makes its cloud, once there is anything to draw that with. */
  private gather(pack: Snowpack) {
    const noise = stuff();
    if (this.powder || !noise) return;
    this.powder = new Powder(noise);
    this.powder.start(pack.slide);
    this.stage.field.veiled(this.powder);
  }

  /** `moving` is the snow under it, or null once that has all set. */
  private drawPowder(dt: number, t: number, moving: Still | null) {
    const { powder, stage, sees } = this;
    const { field } = stage;
    if (!powder) return;
    if (t >= CRACK || powder.alive) powder.go(Math.min(dt, 0.1), t >= CRACK ? moving : null);
    if (field.veils) {
      const { near, far } = field.stage.fog as Fog;
      powder.show(near, far, field.veils === 'WebGPU');
      if (this.puffs) this.puffs.mesh.visible = false;
      return;
    }
    if (!this.puffs) field.stage.add((this.puffs = new Puffs()).mesh);
    this.puffs.mesh.visible = powder.alive;
    if (powder.alive) powder.puff(this.puffs, sees);
  }

  private drawLumps(pack: Snowpack, dt: number, t: number, now: Still) {
    const { field } = this.stage;
    if (t < CRACK || t >= LASTS) {
      this.lumps?.dispose();
      this.lumps = null;
      return;
    }
    if (!this.lumps) field.stage.add((this.lumps = new Lumps()).mesh);
    this.lumps.by(LIGHT);
    this.lumps.move(
      dt,
      pack.drift.breaks,
      field.cam.position,
      this.sees,
      (x, z) => sample(pack.slide, now, x, z)?.y ?? null,
      still() ? 0.15 : saving() ? 0.4 : 0.8,
    );
  }

  /** While it still holds, the radio mentions it once. */
  private warnOfSnow(pack: Snowpack, tick: number) {
    const played = tick * TICK;
    if (this.warned || this.stage.left() <= 0 || played <= WARNS) return;
    this.warned = true;
    if (played < WARNS + LATE)
      this.stage.news(
        `There is a great deal of snow lying above ${placeBelow(this.stage, pack)}. No loud noises up there, if you please.`,
      );
  }

  private speak(pack: Snowpack, t: number, step: number) {
    const s = t * TICK;
    const late = s >= NEWS;
    if (!this.cracked || (!this.told && !late)) {
      if (!this.told && !late) this.announce(pack);
      this.told = this.cracked = true;
      this.set = false;
    }
    const { heart } = pack.drift;
    if (!this.set && step > 200 && heart.v < 1.6) {
      this.set = true;
      if (heart.much > 0) this.stage.sound(sets, heart.x, heart.y + 1, heart.z, 1.6);
    }
    if (this.time > this.next) {
      this.next = this.time + PIECE / 2;
      if (t < LASTS) {
        this.noises(pack);
        this.fear = Math.max(this.threat(pack, s), this.fear - PIECE / 2 / CALMS);
      } else {
        this.fear = Math.max(0, this.fear - 0.2);
      }
    }
    if (this.fear > 0.06) want('avalanche', this.fear);
    this.hearDigging();
  }

  private announce(pack: Snowpack) {
    const { field, news, tell } = this.stage;
    const { face } = pack.slide;
    news(`Avalanche above ${placeBelow(this.stage, pack)}! Get off to one side of it, or get higher.`, true);
    const x = face.x - field.cam.position.x;
    const z = face.z - field.cam.position.z;
    const near = 1 / (1 + (Math.hypot(x, z) / HEARD) ** 2);
    tell(cracks(near), sideOf(field.cam, x, z) * 0.7, 0.5 + 0.5 * near);
  }

  /** What it is heard as from here, once a piece. */
  private noises(pack: Snowpack) {
    const { field, tell, me } = this.stage;
    const { heart } = pack.drift;
    if (heart.much > 0 && !field.under) {
      const eye = field.cam.position;
      const x = heart.x - eye.x;
      const z = heart.z - eye.z;
      const d = Math.max(0, Math.hypot(x, z, heart.y - eye.y) - 12);
      const near = 1 / (1 + (d / NEAR) ** 2);
      const much = Math.min(1, heart.much / 900) * Math.min(1, heart.v / 6);
      const low = much * Math.max(0, 1 - d / 420) ** 1.5;
      const side = sideOf(field.cam, x, z) * Math.min(1, d / 16) * 0.8;
      if (low > 0.03) tell(runs(near), side, 0.25 * low + 0.85 * Math.sqrt(near) * much);
    }
    const m = me();
    if (m && sliding(m)) tell(under, 0, 0.95);
  }

  /**
   * How much of a threat it is to whoever is at the camera, `s` seconds after the crack: it is felt by whoever is
   * anywhere near its way, from when it cracks until it has gone by.
   */
  private threat({ ahead, drift: { heart }, slide }: Snowpack, s: number) {
    const eye = this.stage.field.cam.position;
    const there = ahead.reaches(eye.x, eye.z, 3);
    const by = Math.min(there, ahead.reaches(eye.x, eye.z, 14));
    if (by === Infinity || s > FELT) return 0;
    const far = heart.much > 0 ? Math.hypot(heart.x - eye.x, heart.z - eye.z) : 0;
    const up = Math.max(0, 1 - Math.max(0, eye.y - EYES - (slide.face.y + 4)) / 30);
    return (
      (there < Infinity ? 1 : 0.55) *
      up *
      Math.max(0.25, 1 - Math.max(0, by - s) / 14) *
      Math.max(0.2, 1 - Math.max(0, far - 30) / FEARED)
    );
  }

  /** An armful at a time. */
  private hearDigging() {
    const m = this.mine();
    const deep = !!m && buried(m);
    if (deep && this.wasBuried && m.snow?.since === 0 && this.time > this.nextDig) {
      this.nextDig = this.time + 0.12;
      this.stage.tell(digs, Math.random() * 0.6 - 0.3, 0.8);
    }
    this.wasBuried = deep;
  }

  /** You, while it has you. */
  private mine(): Mine | null {
    const m = this.stage.me();
    return m?.snow ? m : null;
  }

  air() {
    const m = this.mine();
    const { pack } = this;
    if (!m || !pack || !this.stage.world() || !sliding(m)) return null;
    const now = pack.slide.after(stepAt(m.slip?.t ?? 0));
    const snow = now && sample(pack.slide, now, m.x, m.z);
    const eye = m.y + EYES;
    return {
      yaw: 0,
      roll: still() ? 0 : Math.sin(this.time * 3.3) * 0.14,
      up: Math.max(0.7, (snow?.y ?? eye) + 1.3 - eye),
      back: 4.6,
    };
  }

  hang(who: number): Hang | null {
    if (!this.swept(who)) return null;
    if (still()) return { yaw: who, pitch: -0.9, roll: 0 };
    const { time } = this;
    return {
      yaw: time * 1.8 + who,
      pitch: -0.8 + Math.sin(time * 3.7 + who) * 0.7,
      roll: Math.sin(time * 4.3 + who * 2) * 0.8,
      hands: [
        [-0.6, 1 + 0.35 * Math.sin(time * 10), -0.3],
        [0.6, 1 + 0.35 * Math.cos(time * 9), -0.3],
      ],
    };
  }

  /** Whether somebody is being swept along by it. */
  private swept(who: number) {
    if (who === this.stage.myId) {
      const m = this.mine();
      return !!m && sliding(m);
    }
    const told = this.stage.view()?.snowed ?? [];
    let is = false;
    for (let i = 0; i < told.length; i += 2) {
      if (told[i] === who) is = told[i + 1] === 0;
    }
    return is;
  }

  warn() {
    const { pack, stage } = this;
    const m = stage.me();
    if (!pack || !m || m.aboard || !stage.view()?.slide[2]) return null;
    if (m.snow) return buried(m) ? `${press()} to dig yourself out` : `${hold()} to stay on top of it`;
    if (!m.slip || m.air || m.slip.t * TICK > NEWS) return null;
    // Whoever is in its way.
    const s = pack.ahead.reaches(m.x, m.z) - m.slip.t * TICK;
    if (s <= -0.5 || s === Infinity) return null;
    return s > 0.5 ? `Avalanche, here in ${Math.ceil(s)}: run to one side` : 'Avalanche: run to one side';
  }

  flood() {
    const running = !!this.stage.view()?.slide[2] && !this.set;
    return running ? (this.pack?.map ?? null) : null;
  }
}

/** What the place a little way down the hill from a face is called. */
const placeBelow = (stage: Stage, { slide: { face } }: Snowpack) =>
  nearest(face.x + face.dx * 60, face.z + face.dz * 60, chartOf(stage.world()).places);
const press = () => forDevice({ keys: 'Press Space', pad: 'Press A', touch: 'Tap Jump' });
const hold = () => forDevice({ keys: 'Hold Space', pad: 'Hold A', touch: 'Hold Jump' });
