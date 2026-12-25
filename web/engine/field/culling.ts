// What of the map is worth drawing from here, and in which order.
import type { Vector3 } from 'three';
import type { Frame, Outlook } from './outlook.ts';
import { distanceTo, type Parts, show, showWithin, sortByDistance } from './parts.ts';

/** How near small trim must be to be drawn, in metres: the smallest, and the rest. */
function detailRange({ level, low }: Frame, ratio: number) {
  if (low) return [0, ratio < 0.85 ? 0 : 28];
  return level === 'Medium' ? [35, 75] : [55, 120];
}

export type View = {
  eye: Vector3;
  fov: number;
  /** Pixels to each CSS pixel, which falls as the device struggles. */
  ratio: number;
  /** Nothing past this many metres shows through the haze. */
  haze: number;
  /** The sun's shadows are drawn this frame, so all that casts them must be there. */
  shadows: boolean;
};

/** Front-to-back ordering buckets for Early-Z rejection, plus distance culling by the haze. */
export function cullLand(parts: Parts, { night, dark }: Outlook, frame: Frame, view: View) {
  const { eye, haze, shadows } = view;
  for (const m of parts.land) {
    const distance = distanceTo(m, eye);
    sortByDistance(m, distance);
    if (!shadows && haze < Infinity && parts.landInHaze.has(m)) m.visible = distance <= haze;
  }
  if (shadows) return;
  if (dark) {
    showWithin(parts.inHaze, haze, eye);
    return;
  }
  if (!frame.low || night) return;
  showWithin(parts.vistaNear, haze, eye);
  if (view.ratio < 0.85 && view.fov >= 45) show(parts.vistaMid, false);
  else showWithin(parts.vistaMid, haze, eye);
  show(parts.vistaFar, false);
  show(parts.vistaTrees, false);
  showWithin(parts.water, haze, eye);
}

/** Detail meshes never cast shadows, so cull them even on the initial shadow-bake frame. */
export function cullDetail(parts: Parts, frame: Frame, { eye, ratio, haze }: View) {
  const [near, mid] = detailRange(frame, ratio);
  for (const [all, range] of [
    [parts.detailNear, near],
    [parts.detailMid, mid],
  ] as const) {
    const limit = Math.min(haze, range);
    if (limit <= 0) {
      show(all, false);
      continue;
    }
    for (const m of all) {
      const distance = distanceTo(m, eye);
      m.visible = distance <= limit;
      if (m.visible) sortByDistance(m, distance);
    }
  }
}
