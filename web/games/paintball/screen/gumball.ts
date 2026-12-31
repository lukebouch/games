import type { Rig } from '../../../kit/three/rig.ts';
import type { CaptureScene } from '../capture-scene.ts';
import { ROUND_BREAK } from '../rules.ts';
import { frameCapture } from './capture-frame.ts';

const colours = ['#fff039', '#ff3c5c', '#44dfd0', '#ab78ff', '#ff7d28', '#e567b5', '#80d737'];

function crank(r: Rig, t: number) {
  r.reset()
    .move(0, 5.95, -16.43)
    .rz(-Math.PI * 2 * t);
  r.box(1.47, 1.47, 0.44, '#723537')
    .box(0.67, 2.81, 0.51, '#b66335', 0, 0, 0.22)
    .box(0.69, 2.8, 0.49, '#ffbb24', 0, 0.045, 0.31)
    .box(0.81, 0.47, 0.51, '#fff8c5', 0, 1.29, 0.38);
}

// Each sweet leaves the chute in a ballistic arc. Subsequent bounces retain less energy.
function spill(r: Rig, t: number) {
  for (let i = 0; i < 69; i++) {
    const age = t - 0.48 - i * 0.024;
    if (age <= 0) break;
    const v = 4.93 + 2.37 * Math.sin(3.96 * i);
    const g = 17;
    const radius = 0.4 + 0.15 * Math.cos(3.61 * i);
    const start = 2.44 - radius;
    const land = (v + Math.sqrt(v * v + 2 * g * start)) / g;
    let y = start + age * (v - (g * age) / 2);
    if (age > land) {
      let left = age - land;
      let speed = (land * g - v) * 0.67;
      while (speed > 0.2 && left > (2 * speed) / g) {
        left -= (2 * speed) / g;
        speed *= 0.67;
      }
      y = Math.max(0, left * (speed - (g * left) / 2));
    }
    const a = 1.03 * Math.sin(2.4 * i);
    const run = (9.1 + 2.22 * Math.cos(i * 1.63)) * (1 - Math.exp(-age * 1.1));
    // The nearest faces of the two wafer walls are 4.5 m either side of the chute.
    const edge = 4.5 - radius;
    const side = run * Math.sin(a);
    const x = side - Math.sign(side) * 1.68 * Math.max(0, Math.abs(side) - edge);
    const c = colours[i % colours.length];
    r.reset()
      .move(x, y + radius, -16.52 + run * Math.cos(a))
      .ry(a)
      .rx(run / radius)
      .scale(radius);
    r.box(1.98, 1.51, 1.43, c)
      .box(1.46, 2, 1.48, c)
      .box(1.38, 1.39, 1.98, c)
      .box(0.41, 0.36, 0.21, '#fffbeb', -0.31, 0.31, 0.94);
  }
}

export const jackpot: CaptureScene = {
  landmark(r, _time, field) {
    if (!field || field.inView(0, 5.95, -16.43, 1.7)) crank(r, 0);
  },
  camera(cam, zone, view, calm, w, h) {
    const t = calm ? 0.58 : (ROUND_BREAK - view.left) / ROUND_BREAK;
    const x = 8.6 - 6 * t;
    const y = 9.2 - 3.2 * t;
    const z = 3.8 - 2.75 * t;
    cam.position.set(x, y, z);
    cam.lookAt(0, 6, zone.z - 3);
    frameCapture(cam, w, h, { across: 0.54, landscape: 0.54, portrait: 1.04 });
    return Math.hypot(x, y - 6, z - zone.z + 3);
  },
  draw({ things }, _zone, elapsed, _view, calm) {
    const t = calm ? 2.26 : elapsed;
    const turn = Math.min(1, t / 0.86);
    crank(things.rig, turn * turn * (3 - 2 * turn));
    spill(things.rig, t);
  },
};
