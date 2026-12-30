// Who is on which ride, as the browser draws them: others between what the server tells, you by your own controls.
import { still } from '../../../kit/canvas/motion.ts';
import { clamp, lerp } from '../../../kit/math.ts';
import type { Boxes } from '../../../kit/three/boxes.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Mine, Shown, Spot } from '../parts.ts';
import type { View } from '../protocol.ts';
import type { Hang } from '../screen/given.ts';
import type { BounceShow } from './bounce-show.ts';
import type { CableShow } from './cable-show.ts';
import type { CannonShow } from './cannon-show.ts';
import type { GeyserShow } from './geyser-show.ts';
import type { Scene } from './scene.ts';
import * as S from './sounds.ts';
import type { Rail } from './step.ts';
import { EACH, ON, placeOn } from './told.ts';
import type { ZipShow } from './zip-show.ts';

/** Every ride of one world. */
export type Sights = {
  zips: ZipShow;
  cables: CableShow;
  cannons: CannonShow;
  bounces: BounceShow;
  geysers: GeyserShow;
};
/** The tick someone was told of, then `along` and `across`. */
type Word = readonly [tick: number, along: number, across: number];
/** Someone on something. */
export type Rider = {
  on: Rail['on'];
  /** Which one, and where on it at the moment they are drawn, both as in told.ts. */ n: number;
  along: number;
  across: number;
  /** When they got on. */ since: number;
  /** The view being read has them on it. */ told: boolean;
  /** The last two they were told of. */ was: Word;
  is: Word;
  /** Metres a second along a zip line. */ v: number;
  /** How they swing under it, back and over to the right, and how fast each changes. */ pitch: number;
  roll: number;
  pitching: number;
  rolling: number;
  /** Where their feet are, on a zip line or in a car. */ x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  /** When the next piece of its noise, or of the smoke behind them, is due. */ due: number;
};
const newRider = (on: Rail['on'], n: number, word: Word, time: number): Rider => ({
  on,
  n,
  along: word[1],
  across: word[2],
  since: time,
  told: false,
  was: word,
  is: word,
  v: 0,
  pitch: 0,
  roll: 0,
  pitching: 0,
  rolling: 0,
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vz: 0,
  due: 0,
});
const YAW = 3;
/** Ticks into a flight that it still counts as just begun, for whoever is first told of it then. */
const JUST = 20;

export class Riders {
  private readonly all = new Map<number, Rider>();
  private readonly scene: Scene;
  private sights!: Sights;
  private lastView = -1;
  /** The light on you, and when it is next looked up. */
  private readonly ownLight = new Float32Array([0, 0, 0, 1]);
  private ownLit = 0;
  constructor(scene: Scene) {
    this.scene = scene;
  }
  /** Before anything else, and again for another world: nobody has been told to be on anything in it. */
  enter(sights: Sights) {
    this.sights = sights;
    this.all.clear();
  }
  each() {
    return this.all.values();
  }
  private get myId() {
    return this.scene.stage.myId;
  }

  /** Whoever has that id, as someone who is on that ride, and starts again if it is another one than before. */
  private rider(id: number, on: Rail['on'], n: number, word: Word): Rider {
    const last = this.all.get(id);
    const again = last && on !== 'zip' && on !== 'car' && word[1] < last.is[1] - 2;
    if (last && last.on === on && last.n === n && !again) {
      last.told = false;
      return last;
    }
    const r = newRider(on, n, word, this.scene.time);
    this.all.set(id, r);
    this.starts(id, r, last);
    return r;
  }
  private placeOf(id: number): Spot | null {
    const { myId, me, view } = this.scene.stage;
    if (id === myId) return me();
    const at = view()?.players.find(p => p.id === id)?.p;
    return at ? { x: at[0], y: at[1], z: at[2] } : null;
  }
  /** They have just got onto something, or been thrown. */
  private starts(id: number, r: Rider, from?: Rider) {
    const { zips, cannons, bounces } = this.sights;
    const own = id === this.myId;
    switch (r.on) {
      case 'zip':
        zips.grabbed(r);
        break;
      case 'barrel':
        cannons.climbedIn(r);
        break;
      case 'shot':
        if (from?.on === 'barrel' || r.along < JUST) cannons.fire(r.n, own);
        break;
      case 'flung':
        if (r.along < JUST) bounces.threw(r.n, () => this.placeOf(id));
        if (from?.on === 'zip') zips.letGo(from, own);
        break;
      case 'car':
      case 'fair':
      case 'balloon':
    }
  }
  /** They are off it, on their feet or not. */
  private ends(id: number, r: Rider) {
    this.all.delete(id);
    const own = id === this.myId;
    if (r.on === 'zip') this.sights.zips.left(r, own);
    if (r.on !== 'shot' || r.along <= 30) return;
    const at = this.placeOf(id);
    const gliding = own && this.scene.stage.me()?.air;
    if (at && !gliding) this.sights.cannons.landed(at, own);
  }

  view(v: View) {
    if (v.tick === this.lastView) return;
    this.lastView = v.tick;
    const { myId } = this;
    const playing = !!this.scene.stage.me();
    for (let i = 0; i < v.riders.length; i += EACH) {
      const [id, kind, n, along, across] = v.riders.slice(i, i + EACH);
      if (id === myId && playing) continue;
      const word: Word = [v.tick, along, across];
      const r = this.rider(id, ON[kind], n, word);
      r.was = r.is;
      r.is = word;
      r.told = true;
    }
    for (const [id, r] of this.all) {
      if (id === myId && playing) continue;
      if (!r.told) this.ends(id, r);
      else if (id !== myId) r.told = false;
    }
  }
  /** You, by your own controls, `back` ticks before where they will have you. */
  own(me: Mine, tick: number, back: number) {
    const { myId } = this;
    const { rail } = me;
    if (!rail) {
      const r = this.all.get(myId);
      if (r) this.ends(myId, r);
      return;
    }
    const { n, along, across } = placeOn(rail);
    const r = this.rider(myId, rail.on, n, [tick, along, across]);
    r.is = r.was = [tick, rail.on === 'zip' || rail.on === 'car' ? 0 : rail.t, 0];
    if (rail.on === 'zip') {
      this.sights.zips.carryOwn(r, rail, back);
    } else if (rail.on === 'car') {
      r.along = rail.f - rail.vf * TICK * back;
      r.across = rail.g - rail.vg * TICK * back;
    } else {
      r.along = rail.t - back;
    }
  }
  step(dt: number, tick: number) {
    const { stage } = this.scene;
    for (const [id, r] of this.all) {
      const byOwnControls = id === this.myId && !!stage.me();
      if (!byOwnControls) this.glide(r, dt, tick);
      if (r.on === 'zip' && dt) {
        this.sights.zips.swing(id, r, dt);
        this.whirr(r, dt, byOwnControls);
      } else if (r.on === 'shot' && !still()) {
        const at = this.placeOf(id);
        if (at) this.sights.cannons.trail(r, at, dt);
      }
    }
  }
  /** To where they were at a tick, between the last two they were told of or a little on from them. */
  private glide(r: Rider, dt: number, tick: number) {
    const [t0, along0, across0] = r.was;
    const [t1, along1, across1] = r.is;
    const u = t1 > t0 ? clamp((tick - t0) / (t1 - t0), 0, 1.5) : 1;
    const before = r.along;
    r.along = lerp(along0, along1, u);
    r.across = lerp(across0, across1, u);
    if (r.on === 'zip') this.sights.zips.carry(r, before, dt);
  }
  private whirr(r: Rider, dt: number, own: boolean) {
    if ((r.due -= dt) > 0) return;
    r.due = S.PIECE / 2;
    const sound = S.whirr(r.v);
    if (own) this.scene.stage.tell(sound, 0, 0.55);
    else this.scene.hear(sound, { x: r.x, y: r.y + 2, z: r.z }, { loud: 0.9, reach: 46, follow: () => r });
  }
  lightOwn(me: Mine) {
    if (this.scene.time <= this.ownLit) return;
    this.ownLit = this.scene.time + 0.15;
    this.scene.stage.field.light(me.x, me.y + 1.4, me.z, this.ownLight);
  }
  /** What those on a zip line hold on to. */
  drawHandles(boxes: Boxes) {
    for (const [id, r] of this.all) {
      if (r.on === 'zip') this.sights.zips.drawHandle(boxes, r, id === this.myId ? this.ownLight : null);
    }
  }

  /** Where someone is, if a ride carries them. */
  seat(id: number): ReturnType<NonNullable<Shown['seat']>> {
    const r = this.all.get(id);
    if (r?.on === 'zip') return r;
    const car = r?.on === 'car' && this.sights.cables.car(r.n);
    if (!r || !car) return null;
    r.x = car.x + car.dx * r.along - car.dz * r.across;
    r.y = car.y;
    r.z = car.z + car.dz * r.along + car.dx * r.across;
    return r;
  }
  hang(id: number): Hang | null {
    const r = this.all.get(id);
    if (r?.on === 'zip') return this.sights.zips.hang(r, this.yawOf(id));
    if (r?.on === 'fair') return { yaw: 0, pitch: 0, roll: 0, sit: true };
    if (r?.on === 'barrel') return this.sights.cannons.hangInside(r);
    if (r?.on === 'shot') return this.sights.cannons.hangShot(r);
    return null;
  }
  /** Which way someone looks. */
  private yawOf(id: number) {
    const { myId, me, view } = this.scene.stage;
    if (id === myId && me()) return this.scene.cam.rotation.y;
    return view()?.players.find(p => p.id === id)?.p?.[YAW] ?? 0;
  }
}
