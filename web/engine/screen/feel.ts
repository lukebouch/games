// What your own body and gun do to your view: the jolt and rise of a shot, stairs, landing, walking and crouching.
import { EYE, EYE_LOW } from '../numbers.ts';
import { MAX_PITCH } from '../control.ts';
import { Climb } from '../../kit/three/climb.ts';
import { still } from '../../kit/canvas/motion.ts';
import { clamp } from '../../kit/math.ts';

/** What firing a gun feels like, in part: how much `rise` lifts the aim, and how much of that comes back, how fast. */
export type Kick = { shake: number; rise: number; settle: number; recover: number };
type Walker = { y: number; vx: number; vz: number; crouch: boolean; ground: boolean; ride?: unknown };

/** Metres a step has to be for the eye to be carried over it, and more than which it isn't one. */
const STEP = 0.12;
const LEAP = 0.7;
/** How fast a fall has to be for the knees to give, in metres a second, how much they do for each, and the most. */
const HARD = -5;
const GIVE = 0.012;
const DEEPEST = 0.16;
/** How far through a stride each metre goes. */
const STRIDE = 1.55;

export class Feel {
  readonly climb = new Climb();
  /** 1 as a shot goes off, for the gun in hand, and how hard it shook the view. */
  kick = 0;
  shake = 0;
  /** 1 while the gun has yet to be brought up. */
  draw = 0;
  /** How far the knees have given, in metres, and how high the eyes are over the feet. */
  dip = 0;
  eyeY = EYE;
  /** How far they have walked, for the gun to sway by. */
  bob = 0;
  /** They were told that there is nothing to fire, and haven't let go since. */
  private dry = false;
  /** How much more the aim is still to be lifted by the last shot, and how much of it is still to come back down. */
  private lift = 0;
  private owed = 0;
  private recover = 0;
  private gun: number | null = null;
  private onGround = true;
  private falling = 0;

  /** Somebody new, or back again. */
  arrive({ crouch }: { crouch: boolean }) {
    this.eyeY = crouch ? EYE_LOW : EYE;
    this.climb.reset();
    this.dip = 0;
    this.lift = this.owed = 0;
    this.onGround = true;
    this.drawn();
  }
  /** What gun they have now, or null. True if it is another than they had. */
  takes(gun: number | null) {
    const other = gun !== null && this.gun !== null && this.gun !== gun;
    this.gun = gun;
    if (other) this.drawn();
    return other;
  }
  /** What is in hand is brought up afresh. */
  drawn() {
    this.draw = 1;
    this.kick = 0;
  }
  fired({ shake, rise, settle, recover }: Kick) {
    this.kick = 1;
    if (!still()) this.shake = Math.max(this.shake, shake);
    const r = rise * (0.85 + 0.3 * Math.random());
    this.lift += r;
    this.owed += r * settle;
    this.recover = recover;
  }
  /** Whether to say that there is nothing to fire: once for each time the trigger is held. */
  clicks(firing: boolean, empty: boolean) {
    const now = firing && empty;
    const says = now && !this.dry;
    this.dry = now;
    return says;
  }
  /** One tick has moved them, from feet at height `y` going up at `vy`. `steps` is that they may be on stairs. */
  moved(m: Walker, y: number, vy: number, steps = true) {
    // Steps are climbed smoothly.
    const rise = Math.abs(m.y - y);
    if (!m.ride && m.ground && this.onGround && rise > STEP && rise < LEAP && steps) this.climb.tick(m.y - y);
    if (!this.onGround && m.ground && this.falling < HARD && !still())
      this.dip -= Math.min(DEEPEST, -this.falling * GIVE);
    if (!m.ground) this.falling = vy;
    this.onGround = m.ground;
  }

  /** The aim is thrown up at once, then eases part of the way back down. `held` is that there is a gun to aim. */
  settle(dt: number, aim: { pitch: number }, held: boolean) {
    if (this.lift <= 0 && this.owed <= 0) return;
    const up = this.lift * Math.min(1, dt * 40);
    const down = this.owed * (1 - Math.exp(-dt * this.recover)) * (this.lift > 0.001 ? 0.3 : 1);
    this.lift -= up;
    this.owed -= down;
    if (held) aim.pitch = clamp(aim.pitch + up - down, -MAX_PITCH, MAX_PITCH);
    else this.lift = this.owed = 0;
    if (this.owed < 1e-5) this.owed = 0;
    if (this.lift < 1e-5) this.lift = 0;
  }
  fade(dt: number) {
    this.climb.fade(dt);
    this.dip *= Math.exp(-dt * 13);
    this.kick = Math.max(0, this.kick - dt * 8);
    this.shake *= Math.exp(-dt * 14);
    this.draw = Math.max(0, this.draw - dt * 3.2);
  }
  /** The eyes follow their crouching, and they walk on at `v` metres a second. */
  walk(dt: number, crouch: boolean, v: number) {
    this.eyeY += ((crouch ? EYE_LOW : EYE) - this.eyeY) * Math.min(1, dt * 16);
    this.bob += v * dt * STRIDE;
  }
}
