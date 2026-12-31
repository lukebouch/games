import type { Museum, Vec } from './map.ts';
import { maps } from './maps/index.ts';
import { RANGE } from './rules.ts';
import type { Snap } from './snap.ts';
import { still } from '../../kit/canvas/motion.ts';
import { Camera, View, fitWorld, within } from '../../kit/canvas/view.ts';
import type { Covered } from '../../shared/client/overlays.ts';

/** The guard needs the whole floor during a scan. A posing raccoon stays on its plinth. */
export function focusOn({ v, own }: Snap, id: number, me: Vec | null) {
  if (v.phase !== 'play') return null;
  if (own.role === 'guard') return v.guard.camera || v.guard.bot ? null : me;
  if (own.me?.status !== 'free') return null;
  if (!own.me.posed) return me;
  const posing = own.posed?.find(p => p.id === id);
  return posing ? maps[v.map].plinths[posing.plinth] : null;
}

const ROOM = 0.2;
export class MuseumCamera {
  private readonly camera = new Camera();

  frame(m: Museum, size: { w: number; h: number }, px: Covered, focus: Vec | null, dt: number) {
    const all = fitWorld(size, { x: 0, y: 0, w: m.W, h: m.H }, { room: ROOM, px });
    if (!focus) {
      this.camera.cut();
      return all;
    }
    const w = size.w - px.left - px.right;
    const h = size.h - px.top - px.bottom;
    // Leave enough room for the flashlight whichever way the guard turns.
    const k = Math.max(all.k, Math.min(all.k * 2.25, Math.min(w, h) / (2 * RANGE + 1)));
    if (still()) this.camera.cut();
    this.camera.follow(focus, dt, { rate: 14, jump: 2 });
    const at = within(this.camera, { w, h }, k, { x: -ROOM, y: -ROOM, w: m.W + 2 * ROOM, h: m.H + 2 * ROOM });
    return new View(k, px.left + w / 2 - at.x * k, px.top + h / 2 - at.y * k);
  }
}
