// The engines of the others, from where they are. Only the nearest few are heard.
import * as sounds from './sounds.ts';
import { motor, parts, quiet, type Loops } from './engine.ts';
import { FAR, carried, doppler, side } from './hearing.ts';
import { tailing, type Flyer } from './tension.ts';
import type { Scene } from './ears.ts';
import { BOOSTING, SAFE, type Plane } from '../rules.ts';
import type { Drawn } from '../flying/drawn.ts';
import { effect, type Bed } from '../../../shared/client/audio.ts';
import { clamp, mod } from '../../../kit/math.ts';

const MOST = 3;
/** The bubble round somebody is heard to go from this near. */
const POPS = 120;
/** One engine, whose it is or 0, and how far off that one was and how fast they come nearer. */
type Voice = { id: number; motor: ReturnType<typeof motor>; pan: StereoPannerNode; was: number; closing: number };
type Near = { plane: Drawn; id: number; far: number };

export class Company {
  private voices: Voice[];
  private to: ReturnType<typeof parts>['to'];
  /** Who has a bubble round them. */
  private safe = new Set<number>();
  constructor(out: Bed, made: Loops) {
    this.to = parts(out).to;
    this.voices = Array.from({ length: MOST }, (_, i): Voice => {
      const one = motor(out, made, 0.4 + i * 0.7);
      const pan = out.ctx.createStereoPanner();
      one.out.connect(pan).connect(out.out);
      return { id: 0, motor: one, pan, was: 0, closing: 0 };
    });
  }
  stop() {
    for (const v of this.voices) v.motor.src.stop();
  }
  /** `own` is whose engine is already heard, or 0, and `me` whoever is watched. */
  frame(scene: Scene, own: number, me: Flyer) {
    const near = this.nearest(scene, own);
    for (const v of this.voices) {
      if (v.id && !near.some(n => n.id === v.id)) {
        v.id = 0;
        this.to(v.motor.out.gain, 0, 0.06);
      }
    }
    // Whoever is most on your tail is working at it, and is the one to hear. Only one is, or a crowd would drown
    // everything.
    let after = 0;
    let most = 0;
    if (scene.view.phase === 'play') {
      for (const { id, plane } of near) {
        const chasing = tailing(me, plane);
        if (chasing > most) {
          most = chasing;
          after = id;
        }
      }
    }
    const loud = loudness(scene);
    for (const one of near) this.sound(scene, one, one.id === after ? most : 0, loud);
  }
  private nearest({ cam, view, all }: Scene, own: number) {
    const near: Near[] = [];
    for (const p of view.players) {
      const plane = all.get(p.id);
      if (!plane?.on || p.id === own) {
        this.safe.delete(p.id);
        continue;
      }
      const far = Math.hypot(plane.x - cam.x, plane.y - cam.y, plane.z - cam.z);
      if (this.bared(p) && far < POPS && view.phase === 'play')
        effect(sounds.pop((1 - far / POPS) ** 1.5), view.clock - 0.2, side(cam, plane.x, plane.z, far));
      // They idle before the start, each from a moment of its own.
      const running = view.phase !== 'ready' || view.left < 0.7 + mod(p.id * 5, 7) * 0.17;
      if (far < FAR && running) near.push({ id: p.id, plane, far });
    }
    near.sort((a, b) => a.far - b.far);
    near.length = Math.min(near.length, MOST);
    return near;
  }
  /** Whether the bubble round somebody has just gone. */
  private bared({ id, f }: Plane) {
    if (!(f & SAFE)) return this.safe.delete(id);
    this.safe.add(id);
    return false;
  }
  /** `chasing` is how much it is on your tail, 0 to 1. */
  private sound({ dt, cam, view }: Scene, { id, plane, far }: Near, chasing: number, loud: number) {
    const { to } = this;
    const had = this.voices.find(v => v.id === id);
    const v = had ?? this.voices.find(other => !other.id);
    if (!v) return;
    if (!had || Math.abs(v.was - far) > 30) {
      v.id = id;
      v.was = far;
      v.closing = 0;
    }
    v.closing += (clamp((v.was - far) / dt, -160, 160) - v.closing) * 0.45;
    v.was = far;
    const working = plane.flags & BOOSTING ? 0.75 : 0.2 + 0.5 * clamp(plane.pitch, 0, 1);
    const hard = Math.max(working, 0.95 * chasing);
    // Nobody's is quite like anybody else's.
    const each = 0.88 + mod(id * 7, 11) * 0.026;
    const rate = each * (0.94 + 0.08 * hard - (view.phase === 'ready' ? 0.32 : 0)) * doppler(v.closing);
    v.motor.set(rate, hard, 260 + 2600 / (1 + (far / 45) ** 1.5), 0.05);
    to(v.motor.out.gain, 0.24 * (1 + 1.2 * chasing) * carried(far) * loud, had ? 0.07 : 0.15);
    to(v.pan.pan, clamp(side(cam, plane.x, plane.z, far) * 0.85, -0.85, 0.85), 0.05);
  }
}
/** They are quiet as they idle, and in the lap of honor they are only company, and fade. */
function loudness({ view, over }: Scene) {
  const hush = quiet() ? 0.4 : 1;
  if (view.phase === 'ready') return hush * 0.2;
  if (view.phase === 'over') return hush * (0.5 * Math.exp(-((over / 14) ** 2)));
  return hush;
}
