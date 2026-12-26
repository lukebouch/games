// Someone using a jetpack or a hook, as a browser draws them: eased from how they were to how they are.
import { angle, clamp } from '../../../kit/math.ts';
import type { Frame } from '../../../kit/three/rig.ts';
import type { Field } from '../../../engine/scene.ts';
import type { Spot } from '../parts.ts';
import type { Hang } from '../screen/given.ts';

/** Where their left hand has hold of the rope, with their gun in the other, and where it is in the frame of their back. */
const GRIP = [-0.14, 1.3, -0.16] as const;
const UP_ON_IT = [GRIP[0], GRIP[1] - 0.34, GRIP[2] - 0.2] as const;
/** And at their side while the hook flies. */
const AT_SIDE = [-0.34, 0.12, -0.45] as const;
/** Where the rope leaves your own hand, from your eye, out of the corner of it: right, up and ahead. */
const MINE = [-0.72, -0.5, 0.5] as const;

export class User {
  /** The last frame they used one in, and that their back and hand were drawn in. */
  seen: number;
  drawn = -1;
  x: number;
  y: number;
  z: number;
  vx = 0;
  vy = 0;
  vz = 0;
  yaw: number;
  /** Whether their jetpack burns, how hard, 0 to 1, and when more of its noise and smoke is due. */
  jet = false;
  k = 0;
  hum = 0;
  smoke = 0;
  /** Whether their hook is out and has caught, where its end is, for how long it has been, and when more of its noise is due. */
  line = false;
  on = false;
  ex: number;
  ey: number;
  ez: number;
  out = 0;
  reel = 0;
  /** Where the middle of their back is, and their hand. */
  readonly back: Frame = new Float64Array(12);
  readonly hand: Spot;
  readonly hang: Hang;
  constructor({ x, y, z }: Spot, yaw: number, frame: number) {
    this.seen = frame;
    this.x = this.ex = x;
    this.y = y;
    this.ey = y + 1.4;
    this.z = this.ez = z;
    this.yaw = yaw;
    this.hand = { x, y: y + 1.4, z };
    this.hang = { yaw, pitch: 0, roll: 0, aims: true };
  }
  /** To where they are now, `dt` seconds on. Your own way of looking needs no easing. */
  goes(p: Spot, yaw: number, mine: boolean, dt: number) {
    if (dt > 0) {
      const e = 1 - Math.exp(-dt * 14);
      this.vx += (clamp((p.x - this.x) / dt, -40, 40) - this.vx) * e;
      this.vy += (clamp((p.y - this.y) / dt, -40, 40) - this.vy) * e;
      this.vz += (clamp((p.z - this.z) / dt, -40, 40) - this.vz) * e;
    }
    this.x = p.x;
    this.y = p.y;
    this.z = p.z;
    this.yaw = mine ? yaw : angle(this.yaw + angle(yaw - this.yaw) * (1 - Math.exp(-dt * 18)));
  }
  /** Their hand while they aren't drawn: about where it would be. */
  handUnseen(p: Spot) {
    this.hand.x = p.x;
    this.hand.y = p.y + 1.4;
    this.hand.z = p.z;
  }
  /** Your own, which is only at the edge of your sight. */
  handOfYours({ position: c, rotation: { x: px, y: ry } }: Field['cam']) {
    const cp = Math.cos(px);
    const sp = Math.sin(px);
    const cy = Math.cos(ry);
    const sy = Math.sin(ry);
    const [a, b, g] = MINE;
    this.hand.x = c.x + cy * a + sy * sp * b - sy * cp * g;
    this.hand.y = c.y + cp * b + sp * g;
    this.hand.z = c.z - sy * a + cy * sp * b - cy * cp * g;
  }
  /** They are drawn in that frame, with the middle of their back at `m`: their left hand is up on the rope, or at their side. */
  drawnAt(m: Frame, frame: number) {
    this.back.set(m);
    this.drawn = frame;
    const [x, y, z] = this.hang.grip && this.on ? UP_ON_IT : AT_SIDE;
    this.hand.x = m[9] + m[0] * x + m[3] * y + m[6] * z;
    this.hand.y = m[10] + m[1] * x + m[4] * y + m[7] * z;
    this.hand.z = m[11] + m[2] * x + m[5] * y + m[8] * z;
  }
  /** How they lean while a jetpack carries them, and how they hang from a rope. */
  leans(dt: number) {
    const k = 1 - Math.exp(-dt * 10);
    if (this.line && this.on) this.hangs(k);
    else this.flies(k);
  }
  /** Drawn out along the rope, one arm ahead of them. */
  private hangs(k: number) {
    const { hang } = this;
    const dx = this.ex - this.x;
    const dy = this.ey - this.y - 1.25;
    const dz = this.ez - this.z;
    const flat = Math.hypot(dx, dz);
    const to = flat > 0.6 ? Math.atan2(-dx, -dz) : this.yaw;
    const up = Math.atan2(flat, Math.max(0.2, dy + 1.5));
    hang.yaw = angle(hang.yaw + angle(to - hang.yaw) * k);
    hang.pitch += (-clamp(up, 0, 1.2) * 0.85 - hang.pitch) * k;
    hang.roll += (0 - hang.roll) * k;
    hang.grip = GRIP;
  }
  private flies(k: number) {
    const { hang } = this;
    const s = Math.sin(this.yaw);
    const c = Math.cos(this.yaw);
    const on = -s * this.vx - c * this.vz;
    const over = c * this.vx - s * this.vz;
    hang.yaw = this.yaw;
    hang.pitch += (-clamp(on / 13, -0.6, 1) * 0.5 - hang.pitch) * k;
    hang.roll += (clamp(over / 13, -1, 1) * 0.3 - hang.roll) * k;
    hang.grip = undefined;
  }
}
