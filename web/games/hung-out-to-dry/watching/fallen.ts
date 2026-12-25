// Down with a crash: back and up from it, to watch the pilot come down, from the nearest side they can be seen from.
import * as land from '../land.ts';
import { open } from './footing.ts';
import { FOV, type Lens, type Place } from './lens.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { clamp, lerp } from '../../../kit/math.ts';

/** How much higher, and how far round, it might go to see past a rock or a house, nearest first. */
const HIGHER = [0, 9, 20];
const ROUND = [0, 0.5, -0.5, 1, -1, 1.6, -1.6];
/** How often a second it looks whether something is in the way, as they drift. */
const LOOKS = 4;

export class Fallen {
  private lens: Lens;
  /** Seconds since the crash, or 0 for none. */
  private time = 0;
  /** How far round it is going, and how much higher, to see them. */
  private round = 0;
  private over = 0;
  constructor(lens: Lens) {
    this.lens = lens;
  }
  /** They are up again. */
  end() {
    this.time = 0;
  }
  frame(dt: number, pilot: Place) {
    const { lens } = this;
    const { at, cam } = lens;
    if (!this.time) this.begin();
    this.time += dt;
    lens.cut();
    at.lean *= Math.exp(-dt * 4);
    if (!still()) this.move(dt, pilot);
    at.fov += (FOV - 5 - at.fov) * (1 - Math.exp(-dt * 3));
    const { lean } = at;
    lens.aim(dt, { x: pilot.x, y: pilot.y - 3.4, z: pilot.z }, false, 3.6 * Math.min(1, this.time * 4));
    cam.rotation.z = lean;
  }
  /** From just as it was looking. */
  private begin() {
    const { at, cam } = this.lens;
    this.time = 1e-4;
    this.round = 0;
    this.over = 0;
    at.pitch = cam.rotation.x;
    at.yaw = cam.rotation.y;
    at.lean = cam.rotation.z;
  }
  private move(dt: number, pilot: Place) {
    const { at } = this.lens;
    const from = Math.atan2(at.x - pilot.x, at.z - pilot.z);
    if (Math.floor(this.time * LOOKS) !== Math.floor((this.time - dt) * LOOKS)) this.find(pilot, from);
    const to = this.stand(pilot, from + clamp(this.round, -0.6, 0.6), this.over);
    const part = 1 - Math.exp(-dt * 2.4 * Math.min(1, this.time * 3));
    const next = { x: lerp(at.x, to.x, part), y: lerp(at.y, to.y, part), z: lerp(at.z, to.z, part) };
    // Along whatever it comes up against, not stopped by it.
    if (land.blocked(next.x, next.y, next.z, 1.5)) next.y = at.y;
    if (!land.blocked(next.x, next.y, next.z, 1.5)) this.lens.move(next);
    at.y = Math.max(at.y, land.surface(at.x, at.z) + 2);
  }
  private stand(pilot: Place, round: number, up: number): Place {
    const off = 20 / clamp(this.lens.aspect / 1.5, 0.55, 1);
    const sin = Math.sin(round);
    const cos = Math.cos(round);
    const x = pilot.x + sin * off;
    const z = pilot.z + cos * off;
    return { x, z, y: Math.max(pilot.y - 1, land.highest(x, z, -sin, -cos, off * 0.7, 4) + 4) + up };
  }
  /** If something stands in the way, a little further round, or higher. */
  private find(pilot: Place, from: number) {
    this.round = this.over = 0;
    for (const up of HIGHER) {
      const turn = ROUND.find(turn => open(this.stand(pilot, from + turn, up), pilot));
      if (turn === undefined) continue;
      this.round = turn;
      this.over = up;
      return;
    }
  }
}
