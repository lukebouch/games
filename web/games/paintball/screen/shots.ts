// Paint in the air and where it lands, yours at once and everyone else's as the server says.
import { stepBall } from '../../../engine/ball.ts';
import { DIM } from '../../../engine/screen/lights.ts';
import { Shots as Flying, type Shot as Flown } from '../../../engine/screen/shots.ts';
import { splat } from '../../../engine/screen/gun-sounds.ts';
import { replaying } from '../../../shared/client/replay.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { paintColor } from '../look.ts';
import { ballOf, type Ball } from '../physics.ts';
import type { BallView, Paint, Vec } from '../protocol.ts';
import { RPG, SNIPER, type Gun } from '../rules.ts';
import type { Play } from './play.ts';

type Shot = Flown<Ball, Gun>;
type Hit = { at: Vec; n: Vec };
/** How a mark is drawn: long ago, and without a noise of its own. */
type How = { restored?: boolean; quiet?: boolean };
/** Seconds of a rocket's flight between the puffs of smoke behind it, how many there are, and how big. */
const PUFF = 0.022;
const PUFFS = 6;
const SMALLEST = 0.13;
const BIGGER = 0.035;

export class Shots extends Flying<Ball, Gun> {
  declare protected readonly play: Play;
  protected readonly most = 220;
  protected colour(id: number) {
    return this.play.colour(id);
  }

  /** The server says that one was fired. */
  heard(e: BallView) {
    if (!this.answered(e)) this.launch(e);
  }
  launch(e: BallView, restored = false) {
    const s = this.put(e, ballOf(e.gun, ...e.at, ...e.v), 0, restored);
    // A sentry's stream has to start at the sentry, however late word of it came.
    if (!e.sentry) this.comeFrom(s, e);
  }
  protected fly(s: Shot, restored = false) {
    if (this.waits(s)) return;
    const b = s.ball;
    s.px = b.x;
    s.py = b.y;
    s.pz = b.z;
    const hit = stepBall(this.play.match.world, b, s.mine ? this.targets() : []);
    if (!restored) this.passes(s);
    if (!hit) return;
    this.ends(s, hit, restored, s.c);
    // A rocket's blast is the server's to say.
    if (hit === 'gone' || hit.on !== null || !s.mine || s.gun === RPG) return;
    s.prediction = [hit.x, hit.y, hit.z];
    this.impact(s.b || s.seq * 7 + 3, { at: s.prediction, n: [hit.nx, hit.ny, hit.nz] }, s.c, { restored });
  }

  /** The server says that one landed. */
  marked(e: Paint & { quiet?: 1 }) {
    this.paint(e, { quiet: !!e.quiet }, this.landed(e.b));
  }
  paint(p: Paint, how: How, prediction?: Vec) {
    if (this.unmarked(p.b, p.at, prediction)) this.impact(p.b, p, paintColor(this.play.match.view.mode, p.c), how);
  }
  /** Predicted and confirmed hits have the same effect. Water leaves no paint, even on a replay. */
  private impact(seed: number, { at, n }: Hit, c: string, { restored, quiet }: How) {
    const { field, ears, spray, visit } = this.play;
    // The view queue drains before the opening shot is chosen. Keep the marks on the walls, but never replay a flock
    // taking off or fruit falling.
    const live = !restored && !visit.due && !replaying();
    const surface = field.splat(seed, at, n, c, live);
    if (restored) return;
    if (live && surface === undefined) field.startle(at, n);
    ears.strike(at);
    if (quiet || !live) return;
    if (surface !== undefined && !spray.deep(at[1], surface)) {
      spray.splash(at[0], surface, at[2], 0.38);
      return;
    }
    // Paint that got down to something in deep water only thuds there, and hangs as a cloud.
    ears.sound(splat, ...at, surface === undefined ? 0.8 : 0.35);
    spray.burst(at, n, c, 12);
  }

  /** Draws them for a frame, with a `blur` from 0 to 1. */
  draw(dt: number, blur: number) {
    const { field, between, hands, camera, air } = this.play;
    const { at } = this;
    const { things } = field;
    this.blur = camera.peering ? 0 : blur;
    for (const s of this.list) {
      if (s.spent) continue;
      // Anchor once to the rendered eye and gun, then let the ball follow its simulated path.
      if (!s.age && s.mine && !s.b && camera.handsInView) this.leave(s, hands.muzzle(s.gun));
      this.moveOn(s, dt, between.part);
      if (!field.inView(at.x, at.y, at.z, 0.9)) continue;
      const light = at.y < -0.4 ? DIM : air;
      const sniper = s.gun === SNIPER;
      if (this.blur && s.age > dt) this.streak(s, light, sniper ? 0.1 : 0.14, sniper ? 0.4 : 0, s.c);
      things.light = light;
      if (s.gun === RPG) this.drawRocket(things.rig, s);
      else this.drawBall(things.rig, s, sniper);
    }
  }
  private drawBall(r: Rig, { ball: { vx, vy, vz }, age, seed, c }: Shot, sniper: boolean) {
    const { x, y, z } = this.at;
    r.reset().move(x, y, z);
    // The sniper's is drawn out along its way, or it would be gone before it was seen.
    if (sniper)
      r.ry(Math.atan2(-vx, -vz))
        .rx(Math.atan2(vy, Math.hypot(vx, vz)))
        .box(0.1, 0.1, 0.8, c);
    else
      r.ry(seed * 1.7 + age * 9)
        .rx(age * 7)
        .box(0.14, 0.14, 0.14, c);
  }
  /** A rocket points along its way, with smoke drawn out behind it. */
  private drawRocket(r: Rig, { ball: { vx, vy, vz }, seed, c }: Shot) {
    const { x, y, z } = this.at;
    const speed = Math.hypot(vx, vy, vz) || 1;
    r.reset()
      .move(x, y, z)
      .ry(Math.atan2(-vx, -vz))
      .rx(Math.atan2(vy, Math.hypot(vx, vz)))
      .box(0.16, 0.16, 0.5, c)
      .box(0.1, 0.1, 0.12, '#f4ecd6', 0, 0, -0.3)
      .box(0.34, 0.03, 0.1, '#20283a', 0, 0, 0.2)
      .box(0.03, 0.34, 0.1, '#20283a', 0, 0, 0.2);
    for (let i = 1; i <= PUFFS; i++) {
      const k = PUFF * i;
      const q = SMALLEST + BIGGER * i;
      r.reset()
        .move(x - (vx / speed) * 0.3 - vx * k, y - (vy / speed) * 0.3 - vy * k, z - (vz / speed) * 0.3 - vz * k)
        .ry(seed + i)
        .rx(i)
        .box(q, q, q, i < 2 ? '#ffcf3f' : '#d8d4cc');
    }
  }
}
