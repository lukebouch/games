// The show is all light. The screen is visible above the point throughout
// play, but the sweep across the lawn and paper cannons wait for the tally.
import type { Rig } from '../../../kit/three/rig.ts';
import type { CaptureScene } from '../capture-scene.ts';
import { ROUND_BREAK } from '../rules.ts';
import { frameCapture } from './capture-frame.ts';

const hot = [1.45, 1.45, 1.45, 0] as const;
const colours = ['#23fdd8', '#ff2979', '#ffbf20', '#edfaff', '#9975ff'];

function meters(r: Rig, t: number, bloom: number) {
  // The two arrays line up with the pixel tracks on the stage's rear wall.
  r.reset().move(-13.64, 6.55, -14);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const beat = Math.sin(2.4 * t + i * 1.43) + 0.6 * Math.sin(3.8 * t + i * 0.7 + s);
      const z = s * (5.35 + i * 0.73);
      const h = 3.3 + beat * 1.44 + bloom * (2.2 - beat);
      const c = colours[s > 0 ? 1 : 0];
      r.up(0.09, h, 0.49, c, 0, 0, z);
      r.up(0.1, 0.26, 0.49, '#fff889', 0, h + 0.32, z);
    }
  }
}

function encore(r: Rig, t: number) {
  const swell = Math.sin((Math.PI * t) / ROUND_BREAK);
  meters(r, t, swell);
  if (t <= 0 || t >= ROUND_BREAK) return;
  r.reset().move(4.1, 1.6, -14);
  for (const s of [-1, 1]) {
    // Fan the beams out past the guitars, away from the face on the screen.
    for (let i = 0; i < 4; i++) {
      const a = 0.15 + 0.18 * i + 0.27 * Math.sin(1.9 * t + s + i * 0.28);
      const l = 21 * swell;
      const z = s * (6 + 1.65 * i);
      r.limb(0, 0, z, 3.5 * swell, l * Math.cos(a), z + s * l * Math.sin(a), 0.1 + 0.12 * swell, colours[i]);
    }
    // Each strip of paper has its own launch delay, spin and hang time.
    // The same arcs are seen by everyone, including viewers joining late.
    for (let i = 0; i < 72; i++) {
      const delay = (i % 13) * 0.085 + 0.12;
      const flight = (t - delay) / (2.28 + 0.54 * Math.sin(4 * i));
      if (flight < 0 || flight > 1) continue;
      const rise = 4 * flight * (1 - flight);
      const x = 0.48 + (4.3 + 3.7 * Math.cos(i * 1.47)) * flight;
      const y = (12.9 + 5.8 * Math.sin(2.3 * i)) * rise;
      const z = s * (8.6 + 12 * flight * Math.sin(1.73 * i) + 0.9 * Math.sin(5 * t + i));
      r.push()
        .move(x, y, z)
        .rx(i + 6 * t)
        .ry(4 * t + s * i)
        .box(0.17, 0.38, 0.08, colours[i % colours.length])
        .pop();
    }
  }
}

export const soundcheck: CaptureScene = {
  landmark(r, seconds, field) {
    if (!field) return meters(r, seconds, 0);
    if (!field.inView(-13.64, 10, -14, 11.1)) return;
    const { things } = field;
    const air = things.light;
    things.light = hot;
    meters(r, seconds, 0);
    things.light = air;
  },
  camera(cam, zone, view, calm, w, h) {
    const { x, z } = zone;
    // Ease over the nearest speaker stack as the lights sweep out.
    const t = calm ? 0 : Math.cos((Math.PI * view.left) / ROUND_BREAK);
    const distance = 38 - 1.6 * t;
    const offset = 2.5 - 2 * t;
    cam.position.set(x + distance, 12.7, z + offset);
    cam.lookAt(x, 9, z);
    frameCapture(cam, w, h, { across: 0.72, landscape: 0.4, portrait: 0.79 });
    return Math.hypot(distance, 3.7, offset);
  },
  draw({ things }, _zone, elapsed, _view, calm) {
    const air = things.light;
    things.light = hot;
    encore(things.rig, calm ? 1.53 : elapsed);
    things.light = air;
  },
};
