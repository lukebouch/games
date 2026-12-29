import type { PerspectiveCamera } from 'three';

// The space next to the tally in .pb-recap, or above it on a phone.
const LEFT = 0.58;
const TOP = 0.54;

/**
 * At a metre from the lens, `across` is the half-width of the subject.
 * `landscape` and `portrait` set the minimum half-height of the full frame.
 */
export function frameCapture(
  camera: PerspectiveCamera,
  w: number,
  h: number,
  { across, landscape, portrait }: { across: number; landscape: number; portrait: number },
) {
  const narrow = h > w;
  const visibleWidth = narrow ? w : LEFT * w;
  const slope = Math.max(narrow ? portrait : landscape, (across * h) / visibleWidth);
  camera.fov = (Math.atan(slope) * 360) / Math.PI;
  camera.setViewOffset(w, h, narrow ? 0 : (w - visibleWidth) / 2, narrow ? (h * (1 - TOP)) / 2 : 0, w, h);
}
