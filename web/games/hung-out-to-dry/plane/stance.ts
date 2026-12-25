// What a plane's controls, its pilot and their scarf are doing, worked out from how it flies, so it looks the same for
// everybody's.
import { Vector4 } from 'three';
import type { Drawn } from '../flying/drawn.ts';
import * as physics from '../physics.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { clamp, lerp } from '../../../kit/math.ts';

/** Seconds a fist is in the air for a delivery. */
const JOY = 1.7;
/** How far round a pilot looks over a shoulder, as an angle. */
const SHOULDER = 2.45;
/** The scarf's clock starts again here, after a whole number of turns. */
const WRAPS = 628.32;
/** How much of the way there something gets in a moment, at so many times a second. */
const part = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);

/** What the pilot knows of. */
type Known = {
  fast: boolean;
  /** How many pieces they have, and what they have delivered. */
  n: number;
  score: number;
  /** Which side somebody is close behind them on: -1, 1, or 0 for nobody. */
  chased: number;
};
export class Stance {
  /** The ailerons, elevator, rudder and how far the wings bend. */
  readonly stick = new Vector4();
  /** How they lean, turn their head, nod and hold up an arm. */
  readonly pilot = new Vector4();
  /** How far the scarf is into a flap, how hard, and which way it is thrown. */
  readonly wind = new Vector4();
  /** Its own clock, so that no two shake together. */
  time: number;
  /** How it turned and pitched last, and how quickly that changes. */
  private turned = 0;
  private pitched = 0;
  private turning = 0;
  private pitching = 0;
  /** Seconds until they look round or back, how far round they look now, and to which side. */
  private glance = 0;
  private look = 0;
  private side = 1;
  private joy = 0;
  private score = 0;
  private n = 0;
  constructor(id: number) {
    this.time = (id * 7) % 50;
  }
  /** Has them look ahead for a while before they first look round. */
  settle() {
    this.glance = 4 + Math.random() * 6;
  }
  /** Every frame. `fresh` if it wasn't seen in the last one. */
  update(plane: Drawn, known: Known, dt: number, fresh: boolean) {
    this.follow(plane, dt, fresh);
    // How the stick must be held for it to fly as it does.
    const over = physics.rolling(plane) ? plane.side : 0;
    const x = clamp(over * 1.2 - (plane.w + this.turning / physics.TURN_IN) / physics.TURN, -1.2, 1.2);
    const y = clamp((plane.pitch + this.pitching / physics.PITCH_IN) / physics.PITCH, -1, 1);
    const turn = plane.w / physics.TURN;
    this.hold(x, y, turn, known.fast, dt, fresh);
    this.notice(known, dt, fresh);
    this.lookAbout(known, dt);
    const busy = Math.abs(turn) > 0.7 || over ? 0 : this.look;
    const { pilot } = this;
    const to = lerp(turn * 0.75, this.side * SHOULDER, this.joy ? 0 : busy);
    const soon = fresh ? 1 : part(dt, 8);
    pilot.x += (turn * 0.24 - pilot.x) * part(dt, 7);
    pilot.y += (to - pilot.y) * soon;
    pilot.z += (clamp(y * 0.3 + (known.fast ? -0.16 : 0), -0.4, 0.4) * (1 - busy) - pilot.z) * soon;
    this.stream(plane, turn, over, dt, soon);
  }
  private follow({ w, pitch }: Drawn, dt: number, fresh: boolean) {
    if (fresh) {
      this.turned = w;
      this.pitched = pitch;
      this.turning = this.pitching = 0;
    }
    this.time = (this.time + dt) % 600;
    if (dt > 0) {
      const soon = part(dt, 14);
      this.turning += (clamp((w - this.turned) / dt, -9, 9) - this.turning) * soon;
      this.pitching += (clamp((pitch - this.pitched) / dt, -3, 3) - this.pitching) * soon;
    }
    this.turned = w;
    this.pitched = pitch;
  }
  /** What moves on the wings and the tail. */
  private hold(x: number, y: number, turn: number, fast: boolean, dt: number, fresh: boolean) {
    const { stick } = this;
    const soon = fresh ? 1 : part(dt, 16);
    stick.x += (x * 0.46 - stick.x) * soon;
    stick.y += (-y * 0.5 - stick.y) * soon;
    stick.z += (clamp(x, -1, 1) * 0.42 - stick.z) * soon;
    const shake = still() ? 0 : Math.sin(this.time * 11) * (fast ? 0.012 : 0.004);
    const bent = 0.03 + 0.13 * Math.abs(turn) + clamp(this.pitching * 0.09, -0.08, 0.12) + shake;
    stick.w += (bent - stick.w) * part(dt, 9);
  }
  /** A fist in the air for a delivery, and a look back at once if some of it is suddenly gone. */
  private notice({ score, n }: Known, dt: number, fresh: boolean) {
    const { pilot } = this;
    if (!fresh && score > this.score) this.joy = JOY;
    else if (!fresh && n < this.n && !this.look) this.glance = 0;
    this.score = score;
    this.n = n;
    this.joy = Math.max(0, this.joy - dt);
    const wave = still() ? 0 : Math.sin(this.joy * 15) * 0.35;
    pilot.w += ((this.joy > 0.35 ? 2 + wave : 0) - pilot.w) * part(dt, 13);
  }
  /**
   * They look where they are going, over a shoulder at whoever is close behind, and now and then at their washing.
   */
  private lookAbout({ chased, n }: Known, dt: number) {
    this.glance -= dt;
    if (this.glance >= 0) {
      if (chased && !this.look && this.glance > 2.4) this.glance = 0.15;
      return;
    }
    if (this.look) {
      this.look = 0;
      this.glance = chased ? 1.1 + Math.random() * 1.2 : 5 + Math.random() * 8;
      return;
    }
    if (chased) this.side = chased;
    else if (n) this.side = -1;
    else this.side = Math.random() < 0.5 ? -1 : 1;
    this.look = chased || n ? 1 : 0.5;
    this.glance = 0.8 + Math.random() * 0.7;
  }
  /** The scarf streams in the wind, and is thrown out in turns. */
  private stream(plane: Drawn, turn: number, over: number, dt: number, soon: number) {
    const { wind } = this;
    const calm = still();
    const air = clamp(plane.v / physics.CRUISE, 0.3, 1.7);
    wind.x = (wind.x + dt * (calm ? 0.3 : 1) * (7 + 6.5 * air * air)) % WRAPS;
    wind.y += ((0.55 + 0.55 * air) * (calm ? 0.45 : 1) - wind.y) * soon;
    wind.z += (turn * -0.55 - over * 0.5 - wind.z) * part(dt, 5);
    wind.w += (clamp(0.45 - 0.3 * air + plane.pitch * 0.4, -0.2, 0.5) - wind.w) * part(dt, 4);
  }
}
