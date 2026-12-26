// Water in the air and where it lands, yours at once and everyone else's as the server says.
import { fanned, stepBall } from '../../../engine/ball.ts';
import { AIR, DIM } from '../../../engine/screen/lights.ts';
import { Shots as Flying, gunOf, type Shot as Flown } from '../../../engine/screen/shots.ts';
import type { Spot } from '../../../engine/screen/eyes.ts';
import { splat } from '../../../engine/screen/gun-sounds.ts';
import { plane } from '../../../engine/splat.ts';
import { replaying } from '../../../shared/client/replay.ts';
import { saving } from '../../../kit/canvas/battery.ts';
import { still } from '../../../kit/canvas/motion.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { ARMS } from '../arms/arsenal.ts';
import { waterBalloon } from '../arms/soakers.ts';
import { ballOf, type Ball } from '../fight/guns.ts';
import type { BallView, Paint, Vec } from '../fight/messages.ts';
import { RPG, isOdd, specOf, type Gun } from '../fight/numbers.ts';
import type { Arm } from './given.ts';
import { paintColor } from './look.ts';
import type { Play } from './play.ts';
import { DROPS, Streams } from './streams.ts';

type Shot = Flown<Ball, Gun>;
/** What of a shot says where its water comes from. */
type Fired = { by: number; mine: boolean; gun: Gun; sentry?: boolean };
type Hit = { at: Vec; n: Vec };
/** How a mark is drawn: long ago, without a noise of its own, and by which gun. */
type How = { restored?: boolean; quiet?: boolean; gun?: Gun };
/** How big what a balloon launcher fires is, and across what its streak is. */
const BALLOON = 0.42;
const STREAK = 0.14;
/** How many drops it leaks, and how many while the battery is low. */
const LEAKS = 7;
const LEAKS_SAVING = 3;
/** How much of the noise and drops is each one's of many that land at once. */
const SHARE = 0.3;
/** How far just under your eye water comes from with a scope up, so that it doesn't fill the glass. */
const UNDER = 0.16;
/** How big the dab is where one bounced, and how far off the wall it is looked for from. */
const DAB = 0.13;
const OFF = 0.02;

/** What is odd about a gun, if it is an odd one. */
export const armOf = (g: Gun | undefined): Arm | undefined => (isOdd(g) ? ARMS[g] : undefined);

export class Shots extends Flying<Ball, Gun> {
  declare protected readonly play: Play;
  /** A stream cut short in the air would show, where one ball fewer doesn't. */
  protected readonly most = 400;
  private readonly streams: Streams;
  private readonly eye: Spot = { x: 0, y: 0, z: 0 };
  private readonly spout = (s: Fired) => this.spoutOf(s);
  constructor(play: Play) {
    super(play);
    this.streams = new Streams(play.match.myId, (x, y, z, r) => play.field.inView(x, y, z, r));
  }
  protected colour(id: number) {
    return this.play.colour(id);
  }
  clear() {
    super.clear();
    this.streams.clear();
  }
  protected add(s: Shot) {
    super.add(s);
    this.streams.add(s);
    return s;
  }

  /** The server says that some were fired. */
  heard(e: BallView) {
    if (!this.answered(e)) this.launch(e);
  }
  launch(e: BallView, restored = false) {
    fanned(ballOf(e.gun, ...e.at, ...e.v), e.seq).forEach((ball, n) => {
      // What hangs about was fired long before a joiner came.
      const s = this.put(e, ball, n, restored, restored && ball.as ? ball.t : undefined);
      this.comeFrom(s, e);
    });
  }
  protected fly(s: Shot, restored = false) {
    if (this.waits(s)) return;
    const { play } = this;
    const b = s.ball;
    s.px = b.x;
    s.py = b.y;
    s.pz = b.z;
    const { hops, vx, vy, vz } = b;
    const hit = stepBall(play.match.world, b, s.mine ? this.targets() : []);
    // Stopped by a boat, say. The server tells everyone where, with a mark to show for it.
    if (play.isle.blocks(s.px, s.py, s.pz, b.x - s.px, b.y - s.py, b.z - s.pz) !== null) {
      s.spent = true;
      return;
    }
    if (b.hops !== hops && !restored) this.hopped(s, vx, vy, vz);
    if (!restored && !b.as?.drift) this.passes(s);
    if (!hit) return;
    this.ends(s, hit, restored, DROPS);
    // A blast is the server's to say.
    if (hit === 'gone' || hit.on !== null || !s.mine || s.gun === RPG || b.as?.blast) return;
    s.prediction = [hit.x, hit.y, hit.z];
    const seed = s.b || s.seq * 7 + 3 + s.n;
    this.impact(seed, { at: s.prediction, n: [hit.nx, hit.ny, hit.nz] }, s.c, { restored, gun: s.gun });
  }
  /** It leaves a dab where it bounced, on the face that turned it from going at `vx`, `vy`, `vz`. */
  private hopped({ ball: b, gun, c }: Shot, vx: number, vy: number, vz: number) {
    const { keep } = b.as!.hops!;
    const turned = [b.vx / keep - vx, b.vy / keep - vy, b.vz / keep - vz];
    const l = Math.hypot(...turned) || 1;
    const at = [b.x, b.y, b.z] as const;
    this.play.field.splat(
      0,
      at.map((v, i) => v - (turned[i] / l) * OFF),
      turned.map(v => Math.round(v / l)),
      c,
      true,
      DAB,
    );
    this.play.ears.sound(armOf(gun)?.hop ?? splat, ...at, 0.7);
  }

  /** The server says that one landed. */
  marked(e: Paint & { quiet?: 1 }) {
    this.paint(e, { quiet: !!e.quiet, gun: e.gun }, this.landed(e.b));
  }
  paint(p: Paint, how: How, prediction?: Vec) {
    if (this.unmarked(p.b, p.at, prediction)) this.impact(p.b, p, paintColor(this.play.match.teams, p.c), how);
  }
  /** Predicted and confirmed hits have the same effect, though not on a replay. */
  private impact(seed: number, hit: Hit, c: string, { restored, quiet, gun }: How) {
    const { field, ears, spray } = this.play;
    const { at, n } = hit;
    const live = !restored && !replaying();
    const surface = this.wet(seed, hit, c, live, gun);
    if (restored) return;
    if (live && surface === undefined) field.startle(at, n);
    ears.strike(at);
    if (quiet || !live) return;
    if (surface !== undefined && !spray.deep(at[1], surface)) {
      spray.splash(at[0], surface, at[2], 0.38);
      return;
    }
    // What got down to something in deep water only thuds there, and hangs as a cloud.
    const share = gun !== undefined && specOf(gun).fan ? SHARE : 1;
    if (surface === undefined) ears.sound(armOf(gun)?.land ?? splat, ...at, 0.8 * share);
    else ears.sound(splat, ...at, 0.35 * share);
    spray.burst(at, n, DROPS, 12 * share);
  }
  /** Leaves the mark of a gun, and says how high the water it landed in is, if it did. */
  private wet(seed: number, { at, n }: Hit, c: string, live: boolean, gun: Gun | undefined) {
    const { field } = this.play;
    const leaves = gun === undefined ? undefined : specOf(gun).leaves?.(seed);
    if (!leaves) return field.splat(seed, at, n, c, live);
    const { u, v } = plane(n);
    let surface: number | undefined;
    for (const [x, y, size] of leaves) {
      const p = [...at];
      p[u] += x;
      p[v] += y;
      surface = field.splat(0, p, n, c, live, size) ?? surface;
    }
    return surface;
  }

  /** Draws them for a frame, with a `blur` from 0 to 1. */
  draw(now: number, dt: number, blur: number) {
    const { field, between, hands, camera, eyes } = this.play;
    const { at } = this;
    const { things } = field;
    this.blur = blur;
    for (const s of this.list) {
      if (s.spent) continue;
      // Anchor once to the rendered eye and gun, then let the ball follow its simulated path.
      if (!s.age && s.mine && !s.b && camera.handsInView) this.leave(s, hands.muzzle(s.gun));
      this.moveOn(s, dt, between.part);
      // Jets are drawn all together below, once each has moved on.
      if (Streams.jets(s.gun) || !field.inView(at.x, at.y, at.z, 0.9)) continue;
      things.light = at.y < -0.4 ? DIM : AIR;
      const arm = armOf(s.gun);
      if (arm) this.drawOdd(s, arm, dt);
      else this.drawBalloon(things.rig, s);
    }
    things.light = AIR;
    this.streams.draw(this.list, things.rig, eyes.cam, dt, between.part, now, this.spout);
  }
  private drawOdd(s: Shot, arm: Arm, dt: number) {
    const { things, streaks } = this.play.field;
    const { x, y, z } = this.at;
    const { vx, vy, vz, as } = s.ball;
    if (this.blur && s.age > dt && !as?.drift) this.streak(s, things.light, STREAK, 0, DROPS[1]);
    const yaw = Math.atan2(-vx, -vz);
    const up = Math.atan2(vy, Math.hypot(vx, vz));
    streaks.light = things.light;
    const film = streaks.rig.reset().move(x, y, z).ry(yaw).rx(up);
    arm.ball(things.rig.reset().move(x, y, z).ry(yaw).rx(up), s.c, still() ? 0 : s.age, s.seed, film);
  }
  /** A balloon tumbles, and leaks as it goes. */
  private drawBalloon(r: Rig, { ball: { vx, vy, vz }, age, seed, c }: Shot) {
    const { x, y, z } = this.at;
    r.reset()
      .move(x, y, z)
      .ry(Math.atan2(-vx, -vz))
      .rx(still() ? 0 : age * -5);
    waterBalloon(r, c, BALLOON);
    for (let i = 1; i <= (saving() ? LEAKS_SAVING : LEAKS); i++) {
      const q = 0.03 * i;
      const e = seed + i * 2.4;
      r.reset()
        .move(
          x - vx * q + Math.sin(e) * 0.1,
          y - vy * q - 3 * q * q + Math.cos(e) * 0.08,
          z - vz * q + Math.cos(e * 1.7) * 0.1,
        )
        .ry(e)
        .box(0.07, 0.07, 0.07, DROPS[i % 3]);
    }
  }
  /** Where the water of a shot comes from now: the end of the gun it left, while whoever fired it still has it up. */
  private spoutOf(s: Fired) {
    const { ahead, eyes, camera, hands, bodies } = this.play;
    if (s.sentry) return null;
    if (s.mine && ahead.me && !eyes.outside) {
      if (!camera.throughScope) return hands.muzzle(s.gun);
      this.eye.x = eyes.eye.x;
      this.eye.y = eyes.eye.y - UNDER;
      this.eye.z = eyes.eye.z;
      return this.eye;
    }
    const b = bodies.get(s.by);
    if (!b?.shown || b.out >= 0) return null;
    const gun = gunOf(b);
    gun.y += Math.sin(b.pitch) * 0.6;
    return gun;
  }
}
