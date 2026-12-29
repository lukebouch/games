// The tide is scenery, drawn in the existing batch of moving boxes. It never touches
// water levels, collisions or paint, and doesn't outlive the round result.
import type { Rig } from '../../../kit/three/rig.ts';
import type { CaptureScene } from '../capture-scene.ts';
import { ROUND_BREAK } from '../rules.ts';

export const SANDCASTLE = 'Operation Sandcastle';
const foam = '#e8fffa';

export const highTide: CaptureScene = {
  // Look across the wave so the castle is visible both as it breaks and as it recedes.
  camera(cam, zone, _view, _calm, w, h) {
    const narrow = h > w;
    const x = zone.x,
      y = zone.y + 4,
      z = zone.z + 8;
    cam.position.set(x + 39, y + 28, z + 42);
    cam.lookAt(x, y, z);
    const visibleWidth = narrow ? w : w * 0.58;
    const slope = Math.max(narrow ? 0.72 : 0.46, (0.49 * h) / visibleWidth);
    cam.fov = (Math.atan(slope) * 360) / Math.PI;
    cam.setViewOffset(w, h, narrow ? 0 : w * 0.21, narrow ? h * 0.23 : 0, w, h);
    return Math.hypot(39, 28, 42);
  },
  draw({ things }, _zone, elapsed, _view, calm) {
    if (!calm) breaker(things.rig, elapsed);
  },
};

function breaker(r: Rig, elapsed: number) {
  const t = elapsed / ROUND_BREAK;
  if (t <= 0 || t >= 1) return;
  const swell = Math.sin(Math.PI * t);
  for (let i = -11; i <= 11; i++) {
    const x = i * 3;
    const z = 51 - 114 * t + 1.25 * Math.sin(i * 0.69 + 8 * t);
    const h = swell * (12 + 1.2 * Math.cos(i * 0.76 - 13 * t));
    // The crest curls out ahead of the darker foot and sheds a fan of spindrift.
    r.reset()
      .move(x, -1, z)
      .up(3.08, h * 0.62, 5, '#057bb7', 0, 0, 1.8)
      .up(3.1, h * 0.46, 4.3, '#0ec9d4', 0, h * 0.52, 0.9)
      .up(3.16, h * 0.21, 4.1, '#65eee1', 0, h * 0.86, -0.64)
      .up(3.13, h * 0.14, 3.1, foam, 0, h, -1.94)
      .up(3.09, h * 0.14, 1.4, foam, 0, h * 0.91, -3.32);
    for (let j = 0; j < 3; j++) {
      const f = (t * 6 + i * 0.51 + j * 0.34 + 6) % 1;
      const size = (0.65 - 0.48 * f) * swell;
      r.box(size, size, size, foam, j - 1, h * (1.05 + f * (1 - f)), -3 - 5 * f);
    }
  }
}

export function crab(r: Rig, time: number) {
  const run = Math.sin(time * 1.34);
  const pace = Math.sin(time * 19) * Math.cos(time * 1.34);
  r.move(run * 1.65, 0.13 + 0.025 * Math.abs(pace), 0)
    .box(0.48, 0.19, 0.34, '#fa4529')
    .box(0.34, 0.08, 0.3, '#ff7645', 0, 0.12);
  for (const s of [-1, 1]) {
    r.box(0.096, 0.15, 0.09, foam, s * 0.111, 0.2, 0.09).box(0.052, 0.07, 0.04, '#1b213c', s * 0.111, 0.228, 0.14);
    for (let j = -1; j <= 1; j++) {
      const lift = s * pace * (j ? 1 : -1);
      r.box(0.21, 0.07, 0.067, '#d22a25', s * 0.29 + lift * 0.04, -0.1 + lift * 0.027, j * 0.11);
    }
    r.push()
      .move(s * 0.32, 0.075 + s * pace * 0.045, 0.22)
      .rz(s * 0.35)
      .box(0.18, 0.14, 0.14, '#ff3525')
      .box(0.07, 0.09, 0.09, '#ff6c32', s * 0.06, 0.105)
      .box(0.06, 0.06, 0.09, '#ff6c32', -s * 0.05, 0.09)
      .pop();
  }
}
