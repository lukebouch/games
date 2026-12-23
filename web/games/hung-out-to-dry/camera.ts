// Where it is all seen from: behind a plane, or beside the hoop as a full line comes in.
import type { PerspectiveCamera } from 'three';
import * as L from './land.ts';
import * as P from './physics.ts';
import type { Drawn } from './drawn.ts';
import { still } from '../../kit/canvas/motion.ts';
import { angle, clamp, lerp } from '../../kit/math.ts';

/** Where the camera is from the plane, how quickly it follows, how much of the plane's lean and pitch it shares, and how far down it looks. */
const BACK = 23, UP = 5.4, FOLLOW = 7, TILT = 0.07, NOD = 0.42, DOWN = 0.14, FOV = 57, FOV_BOOST = 8;
/** Pushes the camera off the hoop's rim, so it never goes through it. */
function clearOfHoop(c: { x: number; y: number; z: number }, h: L.Spot) {
  const s = Math.sin(h.yaw), q = Math.cos(h.yaw), dx = c.x - h.x, dz = c.z - h.z, y = c.y - h.y, x = dx * q - dz * s, z = dx * s + dz * q, r = Math.hypot(x, y) || 1e-3, R = L.HOOP - 1.5, off = Math.hypot(r - R, z), room = 5.5;
  if (off >= room) return;
  // Toward the middle or outward, whichever it is nearer.
  const k = r < R ? -1 : 1, to = Math.sqrt(Math.max(0, room * room - z * z)), n = R + k * to;
  c.x = h.x + x / r * n * q + z * s; c.y = h.y + y / r * n; c.z = h.z - x / r * n * s + z * q;
}
/** What there is to look at this frame. `d` is who is watched, if they are up, `fast` whether they are boosting, `hoopShot` to watch the hoop as they come to it, and `over` once the match is. */
export type Sight = { who: number; d: Drawn | undefined; fast: boolean; hoop: L.Spot; hoopShot: boolean; over: boolean };
export class Eye {
  /** Where it is and which way it looks. `seen` is who it last followed, and `room` how much of the way back there is room for. */
  readonly at = { x: 0, y: 90, z: 620, yaw: 0, pitch: -0.1, lean: 0, fov: FOV, seen: 0, room: 1 };
  /** How hard it is knocked about, 0 to 1, which wears off. */
  shake = 0;
  /** Where to look from instead of where the camera would be: x, y, z, yaw, pitch and how wide. */
  from: number[] | null = null;
  private orbit = 0;
  private cam: PerspectiveCamera;
  constructor(cam: PerspectiveCamera) { this.cam = cam; }
  /** Somebody new, or somewhere new: go there at once. */
  cut() { this.at.seen = 0; }

  look(dt: number, { who, d, fast, hoop, hoopShot, over }: Sight) {
    if (hoopShot && !over) { this.beside(hoop, d); return; }
    const c = this.at;
    if (d?.on) {
      const cut = c.seen !== who + 0.5 || !dt, k = cut ? 1 : 1 - Math.exp(-dt * FOLLOW);
      c.seen = who + 0.5;
      if (over && !still()) this.orbit += dt * 0.25; else this.orbit = 0;
      c.yaw += angle(d.yaw + this.orbit - c.yaw) * (cut ? 1 : 1 - Math.exp(-dt * (FOLLOW * 0.75)));
      c.pitch += (d.pitch * NOD - c.pitch) * k; c.lean += ((still() ? 0 : d.w / P.TURN * TILT) - c.lean) * k;
      // Tall screens see less to the sides, so they stand further off.
      const wide = clamp(this.cam.aspect / 1.5, 0.55, 1), back = BACK / Math.sqrt(wide), s = Math.sin(c.yaw), q = Math.cos(c.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
      // Closer in, if the ground or something built is in the way of it.
      const right = clamp(1 - this.cam.aspect, 0, 0.5) * 6;
      let want = 1;
      const at = (f: number) => { c.x = d.x + (s * (cp * back + sp * UP) + q * right) * f; c.z = d.z + (q * (cp * back + sp * UP) - s * right) * f; c.y = d.y + (-sp * back + cp * UP) * f; };
      for (; want > 0.25; want -= 0.08) { at(want); if (c.y > L.surface(c.x, c.z) + 2 && !L.blocked(c.x, c.y, c.z, 1.2)) { const m = want * 0.6; if (d.y + (c.y - d.y) * 0.6 > L.surface(d.x + (c.x - d.x) * 0.6, d.z + (c.z - d.z) * 0.6) + 0.8 || m < 0.2) break; } }
      c.room = cut || want < c.room ? want : Math.min(want, c.room + dt * 0.8);
      at(c.room);
      c.y = Math.max(c.y, L.surface(c.x, c.z) + 1.6);
      clearOfHoop(c, hoop);
      c.fov += (FOV + (fast && !still() ? FOV_BOOST : 0) - c.fov) * (1 - Math.exp(-dt * 5));
      const look = this.cam;
      look.fov = c.fov; look.position.set(c.x, c.y, c.z); look.rotation.order = 'YXZ';
      look.rotation.set(c.pitch - DOWN, c.yaw, c.lean);
    }
    if (this.shake > 0 && !still()) { this.shake = Math.max(0, this.shake - dt * 2); this.cam.position.x += Math.sin(this.shake * 60) * this.shake * 0.5; this.cam.position.y += Math.cos(this.shake * 47) * this.shake * 0.5; }
    if (this.from) { const [x, y, z, yaw = 0, pitch = 0, fov = FOV] = this.from; Object.assign(c, { x, y, z, yaw, pitch }); this.cam.fov = fov; this.cam.position.set(x, y, z); this.cam.rotation.set(pitch, yaw, 0, 'YXZ'); }
    this.cam.updateMatrixWorld();
  }
  private beside(hoop: L.Spot, d: Drawn | undefined) {
    // From a little above, across the way they come.
    const c = this.at, look = this.cam, a = hoop.yaw + 0.9;
    c.seen = 0; c.x = hoop.x + Math.sin(a) * 62; c.z = hoop.z + Math.cos(a) * 62; c.y = Math.max(hoop.y + 12, L.highest(c.x, c.z, -Math.sin(a), -Math.cos(a), 30, 6) + 6);
    look.fov = c.fov = 54; look.position.set(c.x, c.y, c.z);
    const to = d?.on ? { x: lerp(hoop.x, d.x, 0.4), y: lerp(hoop.y, d.y, 0.4), z: lerp(hoop.z, d.z, 0.4) } : hoop;
    look.rotation.order = 'YXZ'; c.yaw = Math.atan2(c.x - to.x, c.z - to.z); c.pitch = Math.atan2(to.y - c.y, Math.hypot(to.x - c.x, to.z - c.z)); look.rotation.set(c.pitch, c.yaw, 0); look.updateMatrixWorld();
  }
}
