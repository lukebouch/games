// What else there is to hear up here: the others' engines, the place itself, and how much of the song.
import * as sounds from './sounds.ts';
import { loops, motor, parts, quiet, type Engine } from './engine.ts';
import { FAR, carried, doppler, gap, side } from './hearing.ts';
import { FLOCKS } from '../scene/gulls.ts';
import { PASTURES } from '../scene/sheep.ts';
import { streams } from '../scene/grounds.ts';
import { CHURCH, beams, ground, spots, stouts } from '../land.ts';
import { CALM, OPENING, Tension, intensity, tailing, type Flyer } from './tension.ts';
import { BOOSTING, SAFE, type View } from '../rules.ts';
import type { Drawn } from '../flying/drawn.ts';
import { bed, effect, setIntensity, type Bed } from '../../../shared/client/audio.ts';
import { replaying } from '../../../shared/client/replay.ts';
import { clamp } from '../../../kit/math.ts';

type Cam = { x: number; y: number; z: number; yaw: number };
/** Only the nearest few engines are heard, and all this is looked at again this often. */
const MOST = 3;
const EVERY = 0.05;

type Voice = { id: number; m: ReturnType<typeof motor>; pan: StereoPannerNode; was: number; closing: number };
type Place = {
  b: Bed;
  to: ReturnType<typeof parts>['to'];
  voices: Voice[];
  wash: GainNode;
  surf: BiquadFilterNode;
  open: GainNode;
  falls: GainNode;
  from: StereoPannerNode;
  stop: () => void;
};
export class Ears {
  private p: Place | null = null;
  private signal: AbortSignal;
  private engine: Engine;
  private tension = new Tension();
  private wait = 0;
  private t = 0;
  /** Seconds until the next of each is due. */
  private due = { gull: 6, scatter: 0, sheep: 9, bleat: 0, toll: 14, suds: 0, whoomp: 0 };
  /** How near the camera is to anything tall, and whether it has been heard going by. */
  private near = Infinity;
  private told = true;
  /** Seconds since the match was over, and who has a bubble round them. */
  private over = 0;
  private safe = new Set<number>();
  /** The server's clock, which goes on after it has stopped saying what it is, so that what is heard stays in tune. */
  private clock = 0;
  private said = 0;
  private me: Flyer = { x: 0, y: 0, z: 0, yaw: 0, n: 0 };
  private others: Flyer[] = [];
  private flying: { id: number; d: number }[] = [];
  constructor(signal: AbortSignal, engine: Engine) {
    this.signal = signal;
    this.engine = engine;
    signal.addEventListener('abort', () => {
      this.p?.stop();
      setIntensity(0);
    });
  }
  private start() {
    const made = loops();
    const b = made && bed(this.signal);
    if (!b) return;
    const { gain, pass, loop, to } = parts(b);
    const voices = Array.from({ length: MOST }, (_, i): Voice => {
      const m = motor(b, made, 0.4 + i * 0.7);
      const pan = b.ctx.createStereoPanner();
      m.out.connect(pan).connect(b.out);
      return { id: 0, m, pan, was: 0, closing: 0 };
    });
    const src = loop(made.air, 2);
    const surf = pass('bandpass', 700, 0.5);
    const wash = gain();
    const wide = pass('lowpass', 420, 0.5);
    const open = gain();
    const roar = pass('bandpass', 850, 0.35);
    const falls = gain();
    const from = b.ctx.createStereoPanner();
    src.connect(surf).connect(wash).connect(b.out);
    src.connect(wide).connect(open).connect(b.out);
    src.connect(roar).connect(falls).connect(from).connect(b.out);
    this.p = {
      b,
      to,
      voices,
      wash,
      surf,
      open,
      falls,
      from,
      stop: () => {
        src.stop();
        for (const v of voices) v.m.src.stop();
      },
    };
  }
  /** Every frame. `own` is whose engine is already heard, or 0, and `watched` whose music it is. */
  frame(dt: number, cam: Cam, snap: View, all: ReadonlyMap<number, Drawn>, own: number, watched: number) {
    if ((this.wait -= dt) > 0) return;
    const step = EVERY - this.wait;
    this.wait = EVERY;
    this.t += step;
    const d = all.get(watched);
    if (snap.clock !== this.said) this.clock = this.said = snap.clock;
    else this.clock += step;
    if (snap.phase === 'over') {
      if (!this.over) this.due.toll = 30;
      this.over += step;
    }
    this.engine.pitch = d?.pitch ?? 0;
    this.feel(step, snap, all, watched);
    if (!this.p) this.start();
    if (!this.p) return;
    this.planes(this.p, step, cam, snap, all, own);
    this.place(this.p, step, cam, snap);
  }
  /** How much of the song. */
  private feel(dt: number, snap: View, all: ReadonlyMap<number, Drawn>, watched: number) {
    const { me, others } = this;
    const w = all.get(watched);
    others.length = 0;
    for (const p of snap.players) {
      const d = all.get(p.id);
      if (p.id === watched) me.n = p.kinds.length;
      else if (d?.on) others.push({ x: d.x, y: d.y, z: d.z, yaw: d.yaw, n: p.kinds.length });
    }
    if (w) {
      me.x = w.x;
      me.y = w.y;
      me.z = w.z;
      me.yaw = w.yaw;
    }
    const level =
      snap.phase === 'ready'
        ? (this.tension.level = OPENING)
        : this.tension.toward(
            snap.phase === 'play' && w?.on ? intensity(me, others, spots()[snap.hoop.at], snap.left) : CALM,
            dt,
          );
    if (!replaying()) setIntensity(level);
  }
  private planes(
    { voices, to }: Place,
    dt: number,
    cam: Cam,
    snap: View,
    all: ReadonlyMap<number, Drawn>,
    own: number,
  ) {
    // They idle before the start, each from a moment of its own, and in the lap of honor they are only company, and
    // fade.
    const near = this.flying;
    const { phase } = snap;
    const hush =
      (quiet() ? 0.4 : 1) * (phase === 'ready' ? 0.2 : phase === 'over' ? 0.5 * Math.exp(-((this.over / 14) ** 2)) : 1);
    near.length = 0;
    for (const p of snap.players) {
      const o = all.get(p.id);
      if (!o?.on || p.id === own) {
        this.safe.delete(p.id);
        continue;
      }
      const d = Math.hypot(o.x - cam.x, o.y - cam.y, o.z - cam.z);
      if (p.f & SAFE) this.safe.add(p.id);
      else if (this.safe.delete(p.id) && d < 120 && phase === 'play')
        effect(sounds.pop((1 - d / 120) ** 1.5), snap.clock - 0.2, side(cam, o.x, o.z, d));
      if (d < FAR && (phase !== 'ready' || snap.left < 0.7 + ((((p.id * 5) % 7) + 7) % 7) * 0.17))
        near.push({ id: p.id, d });
    }
    near.sort((a, b) => a.d - b.d);
    near.length = Math.min(near.length, MOST);
    for (const v of voices) {
      if (v.id && !near.some(n => n.id === v.id)) {
        v.id = 0;
        to(v.m.out.gain, 0, 0.06);
      }
    }
    // Whoever is most on your tail is working at it, and is the one to hear. Only one is, or a crowd would drown
    // everything.
    let after = 0;
    let most = 0;
    if (phase === 'play') {
      for (const { id } of near) {
        const n = tailing(this.me, all.get(id)!);
        if (n > most) {
          most = n;
          after = id;
        }
      }
    }
    for (const { id, d } of near) {
      const o = all.get(id)!;
      const had = voices.find(v => v.id === id);
      const v = had ?? voices.find(v => !v.id);
      if (!v) continue;
      if (!had || Math.abs(v.was - d) > 30) {
        v.id = id;
        v.was = d;
        v.closing = 0;
      }
      v.closing += (clamp((v.was - d) / dt, -160, 160) - v.closing) * 0.45;
      v.was = d;
      // Nobody's is quite like anybody else's.
      const on = id === after ? most : 0;
      const hard = Math.max(o.flags & BOOSTING ? 0.75 : 0.2 + 0.5 * clamp(o.pitch, 0, 1), 0.95 * on);
      const each = 0.88 + ((((id * 7) % 11) + 11) % 11) * 0.026;
      v.m.set(
        each * (0.94 + 0.08 * hard - (phase === 'ready' ? 0.32 : 0)) * doppler(v.closing),
        hard,
        260 + 2600 / (1 + (d / 45) ** 1.5),
        0.05,
      );
      to(v.m.out.gain, 0.24 * (1 + 1.2 * on) * carried(d) * hush, had ? 0.07 : 0.15);
      to(v.pan.pan, clamp(side(cam, o.x, o.z, d) * 0.85, -0.85, 0.85), 0.05);
    }
  }
  /**
   * Air, the fjord when low over it or grass and trees when low over those, and falls when near them. Now and then a
   * gull, sheep or the church bell, from where they are, and gulls and sheep have something to say to whoever comes too
   * close. Less of it the more there is going on.
   */
  private place({ wash, surf, open, falls, from, to }: Place, dt: number, cam: Cam, snap: View) {
    const { t, due } = this;
    const over = ground(cam.x, cam.z);
    const sea = over < 0.2;
    const up = Math.max(0, cam.y);
    const hush = quiet() ? 0.4 : 1;
    const calm = 1 - 0.55 * this.tension.level;
    const low = clamp(1 - (up - Math.max(0, over)) / (sea ? 42 : 30), 0, 1) ** 1.6;
    const swell = 0.7 + 0.2 * Math.sin(t * 0.7) + 0.1 * Math.sin(t * 1.83 + 1);
    to(wash.gain, (sea ? 0.14 * swell : 0.13) * low * hush, sea ? 0.4 : 0.2);
    to(surf.frequency, sea ? 520 + 900 * clamp(1 - up / 14, 0, 1) : 1500 + 700 * low, 0.3);
    to(open.gain, 0.022 * (0.8 + 0.2 * Math.sin(t * 0.31)) * hush, 0.5);
    let loud = 0;
    let at = 0;
    for (const f of spray()) {
      const d = Math.hypot(f.x - cam.x, f.y - cam.y, f.z - cam.z);
      const v = f.wide / (1 + (d / 42) ** 2);
      if (v > loud) {
        loud = v;
        at = side(cam, f.x, f.z, d);
      }
    }
    to(falls.gain, Math.min(0.11, 0.17 * Math.max(0, loud - 0.05)) * hush, 0.2);
    to(from.pan, clamp(at * 0.7, -0.7, 0.7), 0.15);
    if (snap.phase === 'ready') return;
    const clock = this.clock - 0.2;
    // Said now and then where there is somebody to say it, and looked for again after `otherwise` seconds where there
    // isn't, which is at once for what answers to you.
    const say = (
      what: keyof typeof due,
      here: boolean,
      least: number,
      more: number,
      otherwise: number,
      sound: () => void,
    ) => {
      if ((due[what] -= dt) > 0) return;
      due[what] = here ? least + more * Math.random() : otherwise;
      if (here) sound();
    };
    const [gx, gz, , high] = nearest(cam, FLOCKS, 1);
    const g = Math.hypot(gx - cam.x, high - cam.y, gz - cam.z);
    const [sx, sz, wide] = nearest(cam, PASTURES);
    const s = Math.hypot(sx - cam.x, sz - cam.z);
    say('scatter', g < 36, 14, 8, 0, () => {
      due.gull = 12;
      effect(sounds.scatter(some(0.4, 0.5) * hush), clock, side(cam, gx, gz, g) * 0.6);
    });
    say('bleat', s < wide + 34 && up < over + 40, 9, 7, 0, () => {
      due.sheep = 9;
      effect(sounds.bleat(some(0.42, 0.55) * hush), clock, side(cam, sx, sz, s) * 0.6);
    });
    say('gull', g < 240, 11, 17, 1.5, () =>
      effect(sounds.gull((0.12 + 0.24 * (1 - g / 240)) * calm), clock, side(cam, gx, gz, g) * 0.8),
    );
    say('sheep', s < 170 && up < 130, 9, 12, 1.5, () =>
      effect(sounds.sheep((0.1 + 0.2 * (1 - s / 170)) * calm), clock, side(cam, sx, sz, s) * 0.8),
    );
    // Air thrown back by the bridge, the church or the lighthouse as each is only just missed. A leap of many metres is
    // not flying, but being put somewhere else.
    const miss = gap(cam, tall());
    const was = this.near;
    const by = miss > was && miss < was + 12 && was < 11 && !this.told;
    this.near = miss;
    if (by) this.told = true;
    else if (miss < was) this.told = false;
    say('whoomp', by, 0.9, 0.3, 0, () => effect(sounds.pass(clamp(1 - was / 15, 0.25, 0.9) * hush), clock));
    // The bubbles that are let go ahead of whoever won, for as long as anyone would listen to them.
    if (this.over > 1)
      say('suds', this.over < 24, 1.1, 1.6, 1.5, () =>
        effect(sounds.bubbles(some(0.12, 0.28)), clock, some(-0.8, 0.8)),
      );
    const far = Math.hypot(CHURCH.x - cam.x, CHURCH.z - cam.z);
    say('toll', far < 460, 42, 34, 1.5, () =>
      effect(sounds.toll(clamp(0.42 - far / 1500, 0.1, 0.4) * calm), clock, side(cam, CHURCH.x, CHURCH.z, far)),
    );
  }
}
type Spot = readonly [x: number, z: number, ...rest: number[]];
/** The nearest of some places, from the `first` of them on: the first gulls follow a boat about. */
function nearest<T extends Spot>(cam: Cam, all: readonly T[], first = 0) {
  let best = all[first];
  let least = Infinity;
  for (let i = first; i < all.length; i++) {
    const d = Math.hypot(all[i][0] - cam.x, all[i][1] - cam.z);
    if (d < least) {
      least = d;
      best = all[i];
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
const spray = () =>
  (steep ??= streams().flatMap(({ pts, wide }) =>
    pts.slice(1).flatMap(([x, z], i) => {
      const y = Math.max(0, ground(x, z));
      return ground(...pts[i]) - y > 2.5 ? [{ x, y, z, wide }] : [];
    }),
  ));
const some = (a: number, b: number) => a + (b - a) * Math.random();
