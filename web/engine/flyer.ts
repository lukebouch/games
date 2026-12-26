// Flying over the field, for a spectator. On its own it circles the field, looking in. Steered, it goes where it's
// told, and a while after it is let go it circles again from there.
import { overlaps, type World } from './world.ts';
import { onLeave, playable } from '../kit/input/guard.ts';
import { padReader } from '../shared/client/pad.ts';
import { clamp, angle as turn } from '../kit/math.ts';
import { still } from '../kit/canvas/motion.ts';

type Spot = { x: number; y: number; z: number; yaw: number; pitch: number };
const FLY: Record<string, true> = {
  KeyW: true,
  ArrowUp: true,
  KeyS: true,
  ArrowDown: true,
  KeyA: true,
  KeyD: true,
  KeyE: true,
  KeyQ: true,
  ShiftLeft: true,
  ShiftRight: true,
};

export class Flyer {
  x = 0;
  y = 0;
  z = 0;
  yaw = 0;
  pitch = 0;
  steeredAt = -Infinity;
  on = false;
  /** A mouse or finger dragged over the field: how far, and the turning not yet taken up. */
  readonly drag = { id: -1, x: 0, y: 0, moved: 0, yaw: 0, pitch: 0 };
  private keys = new Set<string>();
  private pad = padReader();
  private spectating: boolean;
  private prefs: () => { sens: number; invert: boolean };

  /** `watching` is who the camera is behind, or 0 while it flies. */
  constructor(
    canvas: HTMLElement,
    signal: AbortSignal,
    spectating: boolean,
    prefs: () => { sens: number; invert: boolean },
    watching: () => number,
  ) {
    this.spectating = spectating;
    this.prefs = prefs;
    const flyKeys = this.keys;
    const drag = this.drag;
    if (spectating) {
      addEventListener(
        'keydown',
        e => {
          if (FLY[e.code] && playable(e)) {
            flyKeys.add(e.code);
            if (!watching() && e.code.startsWith('Arrow')) e.preventDefault();
          }
        },
        { signal },
      );
      addEventListener('keyup', e => flyKeys.delete(e.code), { signal });
      onLeave(() => flyKeys.clear(), signal);
      canvas.addEventListener(
        'pointerdown',
        e => {
          if (drag.id >= 0 || e.button) return;
          drag.id = e.pointerId;
          drag.x = e.clientX;
          drag.y = e.clientY;
          drag.moved = 0;
        },
        { signal },
      );
      canvas.addEventListener(
        'pointermove',
        e => {
          if (e.pointerId !== drag.id) return;
          const dx = e.clientX - drag.x;
          const dy = e.clientY - drag.y;
          const s = 0.005 * prefs().sens;
          drag.x = e.clientX;
          drag.y = e.clientY;
          drag.moved += Math.hypot(dx, dy);
          if (!watching() && drag.moved > 6) {
            drag.yaw -= dx * s;
            drag.pitch -= dy * s * (prefs().invert ? -1 : 1);
          }
        },
        { signal },
      );
      for (const k of ['pointerup', 'pointercancel'] as const)
        canvas.addEventListener(
          k,
          e => {
            if (e.pointerId === drag.id) drag.id = -1;
          },
          { signal },
        );
    }
  }
  /** Moves it, but not into anything. */
  private glide(w: World, dx: number, dy: number, dz: number) {
    const far = Math.max(w.w, w.d) * 0.5 + 30;
    const top = Math.max(w.w, w.d) * 0.8 + 20;
    const R = 0.3;
    const free = (x: number, y: number, z: number) => !overlaps(w, x - R, y - R, z - R, x + R, y + R, z + R);
    const stuck = !free(this.x, this.y, this.z);
    const x = clamp(this.x + dx, -far, far);
    if (stuck || free(x, this.y, this.z)) this.x = x;
    const y = clamp(this.y + dy, 0.6, top);
    if (stuck || free(this.x, y, this.z)) this.y = y;
    const z = clamp(this.z + dz, -far, far);
    if (stuck || free(this.x, this.y, z)) this.z = z;
  }
  /** Flies on, and puts the camera `c` where it is. True if it was steered just now. */
  fly(w: World, c: Spot, now: number, dt: number): boolean {
    const drag = this.drag;
    const size = Math.max(w.w, w.d);
    // From wherever the camera was.
    if (!this.on) {
      this.on = true;
      this.x = c.x;
      this.y = c.y;
      this.z = c.z;
      this.yaw = c.yaw;
      this.pitch = c.pitch;
    }
    let side = 0;
    let fwd = 0;
    let lift = 0;
    let fast = false;
    let look = 0;
    let steered = false;
    if (this.spectating) {
      const held = (...k: string[]) => k.some(x => this.keys.has(x));
      const p = this.pad();
      const prefs = this.prefs();
      side = +held('KeyD') - +held('KeyA');
      fwd = +held('KeyW', 'ArrowUp') - +held('KeyS', 'ArrowDown');
      lift = +held('KeyE') - +held('KeyQ');
      fast = held('ShiftLeft', 'ShiftRight');
      if (p) {
        if (p.left.x || p.left.y) {
          side = p.left.x;
          fwd = -p.left.y;
        }
        lift ||= +p.held('RT') - +p.held('LT');
        const s = 2.4 * prefs.sens * dt;
        drag.yaw -= p.right.x * s;
        drag.pitch -= p.right.y * s * 0.72 * (prefs.invert ? -1 : 1);
      }
      look = Math.abs(drag.yaw) + Math.abs(drag.pitch);
      this.yaw += drag.yaw;
      this.pitch = clamp(this.pitch + drag.pitch, -1.45, 1.45);
      drag.yaw = drag.pitch = 0;
    }
    if (side || fwd || lift || look) {
      this.steeredAt = now;
      steered = true;
    }
    if (now - this.steeredAt < 5) {
      const v = Math.max(9, size * 0.12) * (fast ? 3 : 1) * dt;
      const s = Math.sin(this.yaw);
      const q = Math.cos(this.yaw);
      const cp = Math.cos(this.pitch);
      const sp = Math.sin(this.pitch);
      this.glide(w, (-s * cp * fwd + q * side) * v, (sp * fwd + lift) * v, (-q * cp * fwd - s * side) * v);
    } else {
      // Toward a spot a little further round the field, high enough to see across it, and looking at the middle.
      const a = Math.atan2(this.x, this.z) + (still() ? 0 : 0.3);
      const r = size * 0.45;
      const k = Math.min(1, dt * 0.4);
      this.glide(w, (Math.sin(a) * r - this.x) * k, (size * 0.22 + 6 - this.y) * k, (Math.cos(a) * r - this.z) * k);
      const k2 = Math.min(1, dt * 0.8);
      this.yaw += turn(Math.atan2(this.x, this.z) - this.yaw) * k2;
      this.pitch += (-Math.atan2(this.y - 1, Math.hypot(this.x, this.z) + 1) - this.pitch) * k2;
    }
    c.x = this.x;
    c.y = this.y;
    c.z = this.z;
    c.yaw = this.yaw;
    c.pitch = this.pitch;
    return steered;
  }
}
