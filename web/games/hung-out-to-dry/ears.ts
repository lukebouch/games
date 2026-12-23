// What else there is to hear up here: the others' engines, the place itself, and how much of the song.
import * as S from './sounds.ts';
import { loops, motor, parts, quiet, type Engine } from './engine.ts';
import { FAR, carried, doppler, side } from './hearing.ts';
import { ground, houses, spots } from './land.ts';
import { CALM, Tension, intensity, type Flyer } from './tension.ts';
import { BOOSTING, SAFE, type View } from './rules.ts';
import type { Drawn } from './drawn.ts';
import { bed, effect, setIntensity, type Bed } from '../../shared/client/audio.ts';
import { replaying } from '../../shared/client/replay.ts';
import { clamp } from '../../kit/math.ts';

type Cam = { x: number; y: number; z: number; yaw: number };
/** Only the nearest few engines are heard, and all this is looked at again this often. */
const MOST = 3, EVERY = 0.05;

type Voice = { id: number; m: ReturnType<typeof motor>; pan: StereoPannerNode; was: number; closing: number };
type Place = { b: Bed; to: ReturnType<typeof parts>['to']; voices: Voice[]; wash: GainNode; surf: BiquadFilterNode; open: GainNode; stop: () => void };
export class Ears {
  private p: Place | null = null; private signal: AbortSignal; private engine: Engine; private tension = new Tension();
  private wait = 0; private t = 0;
  /** Seconds until the next of each is due. */
  private due = { gull: 6, cows: 9, toll: 14, suds: 0 };
  /** Seconds since the match was over, and who has a bubble round them. */
  private over = 0; private safe = new Set<number>();
  /** The server's clock, which goes on after it has stopped saying what it is, so that what is heard stays in tune. */
  private clock = 0; private said = 0;
  private me: Flyer = { x: 0, y: 0, z: 0, yaw: 0, n: 0 }; private others: Flyer[] = []; private near: { id: number; d: number }[] = [];
  constructor(signal: AbortSignal, engine: Engine) {
    this.signal = signal; this.engine = engine;
    signal.addEventListener('abort', () => { this.p?.stop(); setIntensity(0); });
  }
  private start() {
    const made = loops(), b = made && bed(this.signal);
    if (!b) return;
    const { gain, pass, loop, to } = parts(b);
    const voices = Array.from({ length: MOST }, (_, i): Voice => { const m = motor(b, made, 0.4 + i * 0.7), pan = b.ctx.createStereoPanner(); m.out.connect(pan).connect(b.out); return { id: 0, m, pan, was: 0, closing: 0 }; });
    const src = loop(made.air, 2), surf = pass('bandpass', 700, 0.5), wash = gain(), wide = pass('lowpass', 420, 0.5), open = gain();
    src.connect(surf).connect(wash).connect(b.out); src.connect(wide).connect(open).connect(b.out);
    this.p = { b, to, voices, wash, surf, open, stop: () => { src.stop(); for (const v of voices) v.m.src.stop(); } };
  }
  /** Every frame. `own` is whose engine is already heard, or 0, and `watched` whose music it is. */
  frame(dt: number, cam: Cam, snap: View, all: ReadonlyMap<number, Drawn>, own: number, watched: number) {
    if ((this.wait -= dt) > 0) return;
    const step = EVERY - this.wait;
    this.wait = EVERY; this.t += step;
    const d = all.get(watched);
    if (snap.clock !== this.said) this.clock = this.said = snap.clock; else this.clock += step;
    if (snap.phase === 'over') { if (!this.over) this.due.toll = 30; this.over += step; }
    this.engine.pitch = d?.pitch ?? 0;
    this.feel(step, snap, all, watched);
    if (!this.p) this.start();
    if (!this.p) return;
    this.planes(this.p, step, cam, snap, all, own);
    this.place(this.p, step, cam, snap);
  }
  /** How much of the song. */
  private feel(dt: number, snap: View, all: ReadonlyMap<number, Drawn>, watched: number) {
    const { me, others } = this, w = all.get(watched);
    others.length = 0;
    for (const p of snap.players) { const d = all.get(p.id); if (p.id === watched) me.n = p.kinds.length; else if (d?.on) others.push({ x: d.x, y: d.y, z: d.z, yaw: d.yaw, n: p.kinds.length }); }
    if (w) { me.x = w.x; me.y = w.y; me.z = w.z; me.yaw = w.yaw; }
    const level = this.tension.toward(snap.phase === 'play' && w?.on ? intensity(me, others, spots()[snap.hoop.at], snap.left) : CALM, dt);
    if (!replaying()) setIntensity(level);
  }
  private planes({ voices, to }: Place, dt: number, cam: Cam, snap: View, all: ReadonlyMap<number, Drawn>, own: number) {
    // They idle before the start, each from a moment of its own, and in the lap of honor they are only company, and fade.
    const { near } = this, { phase } = snap, hush = (quiet() ? 0.4 : 1) * (phase === 'ready' ? 0.2 : phase === 'over' ? 0.5 * Math.exp(-(((this.over / 14) ** 2))) : 1);
    near.length = 0;
    for (const p of snap.players) {
      const o = all.get(p.id);
      if (!o?.on || p.id === own) { this.safe.delete(p.id); continue; }
      const d = Math.hypot(o.x - cam.x, o.y - cam.y, o.z - cam.z);
      if (p.f & SAFE) this.safe.add(p.id); else if (this.safe.delete(p.id) && d < 120 && phase === 'play') effect(S.pop((1 - d / 120) ** 1.5), snap.clock - 0.2, side(cam, o.x, o.z, d));
      if (d < FAR && (phase !== 'ready' || snap.left < 0.7 + ((p.id * 5) % 7 + 7) % 7 * 0.17)) near.push({ id: p.id, d });
    }
    near.sort((a, b) => a.d - b.d); near.length = Math.min(near.length, MOST);
    for (const v of voices) if (v.id && !near.some(n => n.id === v.id)) { v.id = 0; to(v.m.out.gain, 0, 0.06); }
    for (const { id, d } of near) {
      const o = all.get(id)!, had = voices.find(v => v.id === id), v = had ?? voices.find(v => !v.id);
      if (!v) continue;
      if (!had || Math.abs(v.was - d) > 30) { v.id = id; v.was = d; v.closing = 0; }
      v.closing += (clamp((v.was - d) / dt, -160, 160) - v.closing) * 0.45; v.was = d;
      // Nobody's is quite like anybody else's.
      const hard = o.f & BOOSTING ? 0.75 : 0.2 + 0.5 * clamp(o.pitch, 0, 1), each = 0.88 + (((id * 7) % 11) + 11) % 11 * 0.026;
      v.m.set(each * (0.94 + 0.08 * hard - (phase === 'ready' ? 0.32 : 0)) * doppler(v.closing), hard, 260 + 2600 / (1 + (d / 45) ** 1.5), 0.05);
      to(v.m.out.gain, 0.24 * carried(d) * hush, had ? 0.07 : 0.15); to(v.pan.pan, clamp(side(cam, o.x, o.z, d) * 0.85, -0.85, 0.85), 0.05);
    }
  }
  /** Air, the fjord when low over it, and now and then a gull, some cows or the village bell. Less of it the more there is going on. */
  private place({ wash, surf, open, to }: Place, dt: number, cam: Cam, snap: View) {
    const { t, due } = this, sea = ground(cam.x, cam.z) < 0.2, up = Math.max(0, cam.y), hush = quiet() ? 0.4 : 1, calm = 1 - 0.55 * this.tension.level;
    const low = sea ? clamp(1 - up / 42, 0, 1) ** 1.6 : 0, swell = 0.7 + 0.2 * Math.sin(t * 0.7) + 0.1 * Math.sin(t * 1.83 + 1);
    to(wash.gain, 0.14 * low * swell * hush, 0.4); to(surf.frequency, 520 + 900 * clamp(1 - up / 14, 0, 1), 0.3); to(open.gain, 0.022 * (0.8 + 0.2 * Math.sin(t * 0.31)) * hush, 0.5);
    if (snap.phase === 'ready') return;
    const say = (what: keyof typeof due, here: boolean, least: number, more: number, sound: () => void) => { if ((due[what] -= dt) > 0) return; due[what] = here ? least + more * Math.random() : 1.5; if (here) sound(); }, clock = this.clock - 0.2, any = Math.random() * 1.6 - 0.8;
    say('gull', up < 90 && cam.z > -160 && Math.abs(cam.x) < 520, 13, 19, () => effect(S.gull(some(0.16, 0.34) * calm), clock, any));
    say('cows', up < 130 && !sea && ground(cam.x, cam.z) > 14, 12, 16, () => effect(S.cows(some(0.12, 0.24) * calm), clock, any));
    // The bubbles that are let go ahead of whoever won, for as long as anyone would listen to them.
    if (this.over > 1) say('suds', this.over < 24, 1.1, 1.6, () => effect(S.bubbles(some(0.12, 0.28)), clock, any));
    const home = houses()[0], far = Math.hypot(home.x - cam.x, home.z - cam.z);
    say('toll', far < 420, 42, 34, () => effect(S.toll(clamp(0.42 - far / 1400, 0.1, 0.4) * calm), clock, side(cam, home.x, home.z, far)));
  }
}
const some = (a: number, b: number) => a + (b - a) * Math.random();
