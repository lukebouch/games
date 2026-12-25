// Keeps the camera off the hoop's rim. It looks along the way the plane goes for where they would touch, settles well
// before then which way round to go, and eases over, so it never jumps.
import * as land from '../land.ts';
import type { Drawn } from '../flying/drawn.ts';
import { smooth, type Place } from './lens.ts';

/** The middle of what the hoop is made of, how far off that to stay, and how far ahead to look for it. */
const RADIUS = land.HOOP - 1.5;
const ROOM = 5.5;
const AHEAD = 30;
/** The whole rim is looked at in this many places, and once it is going round a bit of it, that in smaller steps. */
const PLACES = 48;
const NEARBY = 0.05;

export class Rim {
  /** Where on the rim it is going round, as an angle, and which way it goes, if it is. */
  private at = 0;
  private way: number[] | null = null;
  private push = 0;
  /**
   * Where it goes by nearest to the rim, or to the bit of it that it is going round: from which side, how far off, how
   * soon from 0 to 1, and where on the rim.
   */
  private near = { x: 0, y: 0, z: 0, far: 0, soon: 0, at: 0 };

  private forget() {
    this.way = null;
    this.push = 0;
  }
  /** Moves the camera, `eye`, which goes the way of a plane. */
  keepOff(eye: Place, plane: Drawn, hoop: land.Spot, dt: number, cut: boolean) {
    if (cut) this.forget();
    if (!this.way && Math.hypot(hoop.x - eye.x, hoop.y - eye.y, hoop.z - eye.z) > RADIUS + AHEAD + ROOM) return;
    this.look(eye, plane, hoop);
    const { near } = this;
    if (!this.way) {
      if (near.far >= ROOM) return;
      const { far } = near;
      this.way = far > 0.01 ? [near.x / far, near.y / far, near.z / far] : [0, 1, 0];
    }
    this.at = near.at;
    const [x, y, z] = this.way;
    const wanted = Math.max(0, ROOM - (near.x * x + near.y * y + near.z * z)) * near.soon;
    this.push += (Math.min(wanted, ROOM * 1.6) - this.push) * (1 - Math.exp(-dt * 14));
    eye.x += x * this.push;
    eye.y += y * this.push;
    eye.z += z * this.push;
    if (!near.soon && this.push < 0.05) this.forget();
  }
  private look(eye: Place, plane: Drawn, hoop: land.Spot) {
    const { near, way } = this;
    const level = Math.cos(plane.pitch);
    const ux = -Math.sin(plane.yaw) * level;
    const uy = Math.sin(plane.pitch);
    const uz = -Math.cos(plane.yaw) * level;
    near.far = way ? Infinity : ROOM;
    near.x = near.y = near.z = near.soon = 0;
    near.at = this.at;
    for (let i = -12; i < (way ? 13 : 36); i++) {
      const round = way ? this.at + i * NEARBY : (i / PLACES) * Math.PI * 2;
      const out = Math.cos(round) * RADIUS;
      const rx = hoop.x + out * Math.cos(hoop.yaw) - eye.x;
      const ry = hoop.y + Math.sin(round) * RADIUS - eye.y;
      const rz = hoop.z - out * Math.sin(hoop.yaw) - eye.z;
      const along = rx * ux + ry * uy + rz * uz;
      if (!way && (along < 0 || along > AHEAD)) continue;
      const x = ux * along - rx;
      const y = uy * along - ry;
      const z = uz * along - rz;
      const far = Math.hypot(x, y, z);
      if (far >= near.far) continue;
      near.far = far;
      near.at = round;
      near.x = x;
      near.y = y;
      near.z = z;
      near.soon = 1 - smooth(Math.abs(along) / AHEAD);
    }
  }
}
