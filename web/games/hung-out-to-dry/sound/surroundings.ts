// What the island sounds like: air, water, falls, and now and then a gull, sheep or the church bell.
import * as sounds from './sounds.ts';
import { parts, quiet, type Loops } from './engine.ts';
import { gap, side } from './hearing.ts';
import type { Cam, Scene } from './ears.ts';
import { FLOCKS } from '../scene/gulls.ts';
import { PASTURES } from '../scene/sheep.ts';
import { streams } from '../scene/grounds.ts';
import { CHURCH, beams, ground, stouts } from '../land.ts';
import { effect, type Bed } from '../../../shared/client/audio.ts';
import { clamp } from '../../../kit/math.ts';

/** The first flock follows a boat about, and is never quite where it is said to be. */
const WILD = FLOCKS.slice(1);
const some = (a: number, b: number) => a + (b - a) * Math.random();
/** Now and then, where there is somebody to say it. */
type Saying = {
  /** Whether there is. */
  here: boolean;
  /** Seconds before it is said again: this many, and up to so many more. */
  least: number;
  more: number;
  /** Seconds before looking again where there isn't, which is at once for what answers to you. */
  otherwise: number;
};
type What = 'gull' | 'scatter' | 'sheep' | 'bleat' | 'toll' | 'suds' | 'whoomp';
/** What is worked out once for all of what may be said. */
type Moment = Scene & { quietly: number; calmly: number; at: number };

export class Surroundings {
  private to: ReturnType<typeof parts>['to'];
  private air: AudioBufferSourceNode;
  /** Air low over the ground, or the fjord. */
  private wash: { gain: GainNode; pass: BiquadFilterNode };
  /** Air all round, wherever you are. */
  private open: GainNode;
  private falls: { gain: GainNode; pan: StereoPannerNode };
  /** Seconds until the next of each is due. */
  private due: Record<What, number> = { gull: 6, scatter: 0, sheep: 9, bleat: 0, toll: 14, suds: 0, whoomp: 0 };
  /** How near the camera is to anything tall, and whether it has been heard going by. */
  private near = Infinity;
  private told = true;
  private ended = false;
  constructor(bed: Bed, made: Loops) {
    const { ctx, out } = bed;
    const { gain, pass, loop, to } = parts(bed);
    this.to = to;
    this.air = loop(made.air, 2);
    this.wash = { pass: pass('bandpass', 700, 0.5), gain: gain() };
    const wide = pass('lowpass', 420, 0.5);
    this.open = gain();
    const roar = pass('bandpass', 850, 0.35);
    this.falls = { gain: gain(), pan: ctx.createStereoPanner() };
    this.air.connect(this.wash.pass).connect(this.wash.gain).connect(out);
    this.air.connect(wide).connect(this.open).connect(out);
    this.air.connect(roar).connect(this.falls.gain).connect(this.falls.pan).connect(out);
  }
  stop() {
    this.air.stop();
  }
  /** `tension` is how much is going on, from 0 to 1. The more, the less of this is heard. */
  frame(scene: Scene, tension: number) {
    const { cam, view, clock } = scene;
    if (view.phase === 'over' && !this.ended) {
      this.ended = true;
      this.due.toll = 30;
    }
    const quietly = quiet() ? 0.4 : 1;
    this.blow(scene, quietly);
    this.fall(cam, quietly);
    if (view.phase === 'ready') return;
    const now: Moment = { ...scene, quietly, calmly: 1 - 0.55 * tension, at: clock - 0.2 };
    this.creatures(now);
    this.passBy(now);
    this.afterwards(now);
    this.toll(now);
  }
  /** The fjord when low over it, or grass and trees when low over those. */
  private blow({ cam, time }: Scene, quietly: number) {
    const { to, wash } = this;
    const under = ground(cam.x, cam.z);
    const sea = under < 0.2;
    const up = Math.max(0, cam.y);
    const low = clamp(1 - (up - Math.max(0, under)) / (sea ? 42 : 30), 0, 1) ** 1.6;
    const swell = 0.7 + 0.2 * Math.sin(time * 0.7) + 0.1 * Math.sin(time * 1.83 + 1);
    to(wash.gain.gain, (sea ? 0.14 * swell : 0.13) * low * quietly, sea ? 0.4 : 0.2);
    to(wash.pass.frequency, sea ? 520 + 900 * clamp(1 - up / 14, 0, 1) : 1500 + 700 * low, 0.3);
    to(this.open.gain, 0.022 * (0.8 + 0.2 * Math.sin(time * 0.31)) * quietly, 0.5);
  }
  /** Whichever of the falls is loudest from here. */
  private fall(cam: Cam, quietly: number) {
    let loud = 0;
    let from = 0;
    for (const { x, y, z, wide } of steeps()) {
      const far = Math.hypot(x - cam.x, y - cam.y, z - cam.z);
      const vol = wide / (1 + (far / 42) ** 2);
      if (vol > loud) {
        loud = vol;
        from = side(cam, x, z, far);
      }
    }
    this.to(this.falls.gain.gain, Math.min(0.11, 0.17 * Math.max(0, loud - 0.05)) * quietly, 0.2);
    this.to(this.falls.pan.pan, clamp(from * 0.7, -0.7, 0.7), 0.15);
  }
  private say(what: What, dt: number, { here, least, more, otherwise }: Saying, sound: () => void) {
    if ((this.due[what] -= dt) > 0) return;
    this.due[what] = here ? least + more * Math.random() : otherwise;
    if (here) sound();
  }
  /** Gulls and sheep, from where they are. They have something to say to whoever comes too close. */
  private creatures({ dt, cam, quietly, calmly, at }: Moment) {
    const [gullX, gullZ, , high] = nearest(cam, WILD);
    const gull = Math.hypot(gullX - cam.x, high - cam.y, gullZ - cam.z);
    const gullSide = side(cam, gullX, gullZ, gull);
    const [sheepX, sheepZ, wide] = nearest(cam, PASTURES);
    const sheep = Math.hypot(sheepX - cam.x, sheepZ - cam.z);
    const sheepSide = side(cam, sheepX, sheepZ, sheep);
    const up = Math.max(0, cam.y);
    this.say('scatter', dt, { here: gull < 36, least: 14, more: 8, otherwise: 0 }, () => {
      this.due.gull = 12;
      effect(sounds.scatter(some(0.4, 0.5) * quietly), at, gullSide * 0.6);
    });
    const low = up < ground(cam.x, cam.z) + 40;
    this.say('bleat', dt, { here: sheep < wide + 34 && low, least: 9, more: 7, otherwise: 0 }, () => {
      this.due.sheep = 9;
      effect(sounds.bleat(some(0.42, 0.55) * quietly), at, sheepSide * 0.6);
    });
    this.say('gull', dt, { here: gull < 240, least: 11, more: 17, otherwise: 1.5 }, () =>
      effect(sounds.gull((0.12 + 0.24 * (1 - gull / 240)) * calmly), at, gullSide * 0.8),
    );
    this.say('sheep', dt, { here: sheep < 170 && up < 130, least: 9, more: 12, otherwise: 1.5 }, () =>
      effect(sounds.sheep((0.1 + 0.2 * (1 - sheep / 170)) * calmly), at, sheepSide * 0.8),
    );
  }
  /**
   * Air thrown back by the bridge, the church or the lighthouse as each is only just missed. A leap of many metres is
   * not flying, but being put somewhere else.
   */
  private passBy({ dt, cam, quietly, at }: Moment) {
    const was = this.near;
    const near = gap(cam, tall());
    const here = near > was && near < was + 12 && was < 11 && !this.told;
    this.near = near;
    if (here) this.told = true;
    else if (near < was) this.told = false;
    this.say('whoomp', dt, { here, least: 0.9, more: 0.3, otherwise: 0 }, () =>
      effect(sounds.pass(clamp(1 - was / 15, 0.25, 0.9) * quietly), at),
    );
  }
  /** Bubbles, that are let go ahead of whoever won, for as long as anyone would listen to them. */
  private afterwards({ dt, over, at }: Moment) {
    if (over <= 1) return;
    this.say('suds', dt, { here: over < 24, least: 1.1, more: 1.6, otherwise: 1.5 }, () =>
      effect(sounds.bubbles(some(0.12, 0.28)), at, some(-0.8, 0.8)),
    );
  }
  private toll({ dt, cam, calmly, at }: Moment) {
    const far = Math.hypot(CHURCH.x - cam.x, CHURCH.z - cam.z);
    this.say('toll', dt, { here: far < 460, least: 42, more: 34, otherwise: 1.5 }, () =>
      effect(sounds.toll(clamp(0.42 - far / 1500, 0.1, 0.4) * calmly), at, side(cam, CHURCH.x, CHURCH.z, far)),
    );
  }
}
function nearest<T extends readonly [x: number, z: number, ...rest: number[]]>(cam: Cam, all: readonly T[]) {
  let best = all[0];
  let least = Infinity;
  for (const one of all) {
    const far = Math.hypot(one[0] - cam.x, one[1] - cam.z);
    if (far < least) {
      least = far;
      best = one;
    }
  }
  return best;
}
let towers: Parameters<typeof gap>[1] | null = null;
const tall = () =>
  (towers ??= [
    ...beams,
    ...stouts()
      .filter(s => s.h > 8)
      .map(s => ({ x: s.x, y: s.y + s.h / 2, z: s.z, w: s.r * 2, h: s.h, d: s.r * 2 })),
  ]);
let steep: { x: number; y: number; z: number; wide: number }[] | null = null;
/** Where the streams fall rather than run. */
const steeps = () =>
  (steep ??= streams().flatMap(({ pts, wide }) =>
    pts.slice(1).flatMap(([x, z], i) => {
      const y = Math.max(0, ground(x, z));
      return ground(...pts[i]) - y > 2.5 ? [{ x, y, z, wide }] : [];
    }),
  ));
