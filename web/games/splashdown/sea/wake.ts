// What swimmers leave about them, to see and to hear: splashes as they go in and out, their strokes, bubbles as they
// breathe, foam, and the water that runs off them afterwards.
import { clamp, lerp } from '../../../kit/math.ts';
import { still } from '../../../kit/canvas/motion.ts';
import type { Sound } from '../../../engine/sounds.ts';
import type { Spot, Stage } from '../parts.ts';
import { bubbler } from './bubbles.ts';
import { Flecks } from './flecks.ts';
import { bubbles, gasp, plunge, regulator, stroke, surface } from './sounds.ts';
import { seaAt } from './surface.ts';
import { BREATH } from './swim.ts';
import type { Swimmer } from './swimmer.ts';

const BUBBLES = 220;
/** How far off any of it is drawn, in metres. */
const SEEN = 55;
/** Somewhere up to `n` to either side. */
const off = (n: number) => (Math.random() - 0.5) * 2 * n;

export class Wake {
  private readonly stage: Stage;
  private readonly air: ReturnType<typeof bubbler>;
  private readonly flecks: Flecks;

  constructor(stage: Stage) {
    this.stage = stage;
    this.air = bubbler(stage, BUBBLES);
    this.flecks = new Flecks(stage.field);
  }

  draw(dt: number) {
    this.flecks.draw(dt);
    this.air.draw(dt);
  }

  /** How high the sea stands there for you, or null where there is none. */
  surfaceAt(x: number, z: number): number | null {
    const w = this.stage.world();
    return w?.deeps ? (seaAt(w, x, z, this.stage.me()?.tide)?.y ?? null) : null;
  }
  private isNear(x: number, y: number, z: number) {
    const c = this.stage.field.cam.position;
    return Math.hypot(x - c.x, y - c.y, z - c.z) < SEEN;
  }
  /** Someone else is heard where they are, and you in your own ears. */
  private hear(id: number, s: Sound, q: Spot, loud: number) {
    if (id === this.stage.myId) this.stage.tell(s, 0, loud);
    else this.stage.sound(s, q.x, q.y + 1, q.z, loud * 0.8);
  }
  /** `n` bubbles, up to `wide` metres from there, that go up as far as `top`. */
  private puff(x: number, y: number, z: number, n: number, wide: number, top: number) {
    if (!this.isNear(x, y, z)) return;
    for (let i = 0; i < n; i++)
      this.air.add(
        x + off(wide),
        y + off(wide),
        z + off(wide),
        off(0.5),
        0.6 + Math.random() * 0.7,
        off(0.5),
        0.045 + Math.random() ** 2 * 0.12,
        top,
      );
  }

  /** Into the water, falling at `vy`. */
  enter(id: number, p: Spot, vy: number) {
    const top = this.surfaceAt(p.x, p.z);
    if (top === null) return;
    const hard = clamp(-vy / 16, 0.15, 1);
    this.stage.splash(p.x, top, p.z, 0.35 + hard * 0.75);
    this.hear(id, plunge(hard), p, 0.55 + 0.45 * hard);
    this.puff(p.x, top - 0.7, p.z, Math.round(6 + 22 * hard), 0.35 + 0.3 * hard, top);
  }
  /** Under it, from the top. */
  dive(p: Spot) {
    const top = this.surfaceAt(p.x, p.z);
    if (top === null) return;
    this.stage.splash(p.x, top, p.z, 0.3);
    this.puff(p.x, p.y + 0.9, p.z, 7, 0.25, top);
  }
  /** Back up to the top. */
  comeUp(id: number, p: Spot) {
    const top = this.surfaceAt(p.x, p.z);
    if (top === null) return;
    const { stage } = this;
    stage.splash(p.x, top, p.z, 0.28);
    const short = id === stage.myId && (stage.me()?.breath ?? BREATH) < BREATH * 0.5;
    this.hear(id, short ? gasp : surface, p, 0.6);
  }

  /** What one leaves as they swim, for a frame. */
  leave(id: number, q: Swimmer, p: Spot, yaw: number, tanked: boolean, dt: number) {
    const top = this.surfaceAt(p.x, p.z) ?? p.y + 1.3;
    this.beat(id, q, p, dt);
    if (q.under) {
      this.breathe(id, q, p, { yaw, tanked, top }, dt);
      this.trail(q, p, top, dt);
    } else if (q.across > 0.8 && !still() && this.isNear(p.x, top, p.z)) {
      this.foam(q, p, top, dt);
    }
  }
  /** Each stroke is heard, and at the top it throws up a little water. */
  private beat(id: number, q: Swimmer, p: Spot, dt: number) {
    q.beat -= dt * 0.5 * q.pace;
    if (q.beat >= 0) return;
    q.beat += Math.PI;
    if (q.fast <= 0.45) return;
    this.hear(id, stroke(q.under), p, 0.5);
    if (!q.under && this.isNear(p.x, p.y, p.z)) this.stage.field.ripples.add(p.x, p.z, 0.26);
  }
  /** Out past one ear or the other and up behind them, clear of their own sight. */
  private breathe(
    id: number,
    q: Swimmer,
    p: Spot,
    { yaw, tanked, top }: { yaw: number; tanked: boolean; top: number },
    dt: number,
  ) {
    q.breath -= dt;
    if (q.breath >= 0) return;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const e = q.beat > 1.5 ? 0.42 : -0.42;
    q.breath = tanked ? 3.4 : 2.6 + Math.random() * 1.6;
    this.puff(p.x + c * e + s * 0.25, p.y + 0.85, p.z - s * e + c * 0.25, tanked ? 9 : 5, 0.1, top);
    this.hear(id, tanked ? regulator : bubbles, p, tanked ? 0.5 : 0.35);
  }
  /** More bubbles the faster they go: a whole trail behind a dive from high up. */
  private trail(q: Swimmer, p: Spot, top: number, dt: number) {
    const { speed } = q;
    if (speed > 2 && Math.random() < dt * speed * speed * 0.35)
      this.puff(p.x - q.vx * 0.12, p.y + 0.55 - q.vy * 0.12, p.z - q.vz * 0.12, speed > 7 ? 2 : 1, 0.26, top);
  }
  /** Foam behind them, wider the faster they go, and now and then a drip. */
  private foam(q: Swimmer, p: Spot, top: number, dt: number) {
    const { vx, vz, across } = q;
    q.foam -= dt * across;
    if (q.foam >= 0) return;
    q.foam += 0.2;
    const b = 0.75 * q.flat;
    this.flecks.add({
      kind: 'foam',
      x: p.x - (vx / across) * b + off(0.22),
      y: top + 0.015,
      z: p.z - (vz / across) * b + off(0.22),
      vx: (vz / across) * off(0.35),
      vy: 0,
      vz: (-vx / across) * off(0.35),
      s: 0.07 + Math.random() * 0.09,
      life: 0.9 + Math.random() * 0.7,
    });
    if (Math.random() >= 0.3) return;
    this.flecks.add({
      kind: 'drip',
      x: p.x - (vx / across) * b + off(0.15),
      y: top + 0.06,
      z: p.z - (vz / across) * b + off(0.15),
      vx: off(0.7),
      vy: 1.4 + Math.random() * 1.3,
      vz: off(0.7),
      s: 0.05 + Math.random() * 0.05,
      life: 0.7,
      top,
    });
  }

  /**
   * Water runs off someone who has got out, `wet` of it left, 1 as they do to 0. Gives the seconds until the next drip,
   * or null if they are too far off to see any.
   */
  drip(p: Spot, wet: number): number | null {
    if (!this.isNear(p.x, p.y, p.z)) return null;
    this.flecks.add({
      kind: 'drip',
      x: p.x + off(0.3),
      y: p.y + 0.4 + Math.random() * 1.2,
      z: p.z + off(0.3),
      vx: off(0.2),
      vy: 0,
      vz: off(0.2),
      s: 0.03 + Math.random() * 0.035,
      life: 0.55,
      top: p.y + 0.02,
    });
    return lerp(0.2, 0.03, wet);
  }
}
