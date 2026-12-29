// A mother and two calves clear the lead behind the ship. Only the recap draws the pod.
import type { Rig } from '../../../kit/three/rig.ts';
import type { CaptureScene } from '../capture-scene.ts';
import { ROUND_BREAK } from '../rules.ts';
import { frameCapture } from './capture-frame.ts';

const sea = -0.6;
const back = '#214578';
const flank = '#397cbc';
const belly = '#ecfaff';
const ink = '#071933';
const spray = '#aefaff';
const sides = [-1, 1];
const reflected = [0.41, 0.59, 0.68, 1] as const;
const still = 1.76;

// Local +x points to the nose. The flippers sweep back as the tail curls under.
function whale(r: Rig, t: number) {
  r.box(6.4, 2.78, 3.48, back)
    .box(5, 0.62, 2.9, flank, 0, 1.43)
    .box(1.58, 2.16, 3.18, back, 3.34, 0.11)
    .box(0.82, 1.46, 2.52, back, 4, 0.08)
    .box(6.11, 0.72, 3.57, belly, 0.65, -1.38)
    .box(3.3, 0.47, 3.62, belly, 2.43, -0.91)
    .box(2.77, 0.14, 3.67, ink, 2.8, -0.64);
  r.push().move(-1.93, 1.68, 0).rz(0.47).box(1.23, 1.27, 0.51, back).box(0.63, 0.54, 0.39, back, -0.29, 0.69).pop();
  for (const s of sides) {
    r.box(0.83, 0.81, 0.18, belly, 1.98, 0.19, 1.74 * s)
      .box(0.6, 0.61, 0.2, ink, 2.06, 0.18, 1.8 * s)
      .box(0.21, 0.21, 0.22, belly, 2.14, 0.31, 1.82 * s);
    r.push()
      .move(0.59, -0.68, s * 1.58)
      .ry(s * 0.59)
      .rz(0.55 + 0.36 * Math.cos(3 * t))
      .box(2.36, 0.69, 1.18, flank, -0.89)
      .box(1.38, 0.47, 0.76, back, -2.38)
      .box(0.56, 0.34, 0.58, belly, -3.13)
      .pop();
  }
  r.move(-2.79, 0, 0)
    .rz(0.19 * Math.cos(t * 3.5))
    .box(2.34, 2.09, 2.68, back, -0.85)
    .box(1.25, 0.48, 2.19, belly, -0.95, -1.07)
    .move(-1.74, 0, 0)
    .rz(0.45 * Math.cos(3.2 * t + 0.7))
    .box(2.51, 1.23, 1.54, flank, -0.83)
    .move(-1.93, 0, 0)
    .rx(0.84);
  for (const s of sides) {
    r.push()
      .ry(-0.61 * s)
      .box(1.59, 0.52, 2.96, back, 0, 0, 1.18 * s)
      .box(0.97, 0.38, 1.15, flank, -0.29, 0, 2.95 * s)
      .pop();
  }
}

// An expanding broken ring of foam and a fan of droplets falling back into it.
function splash(r: Rig, x: number, z: number, age: number, size: number) {
  if (age <= 0 || age >= 1.4) return;
  r.reset().move(x, sea, z).scale(size);
  const f = age / 1.4;
  const radius = 1.12 + 4.5 * f;
  for (let j = 0; j < 12; j++) {
    const a = (j * Math.PI) / 6;
    r.push()
      .ry(a)
      .move(0, 0, radius + 0.19 * Math.cos(a * 4))
      .box(1.12 + 0.7 * f, (0.67 + 0.55 * Math.sin(a * 3)) * (1 - f), 0.97 * (1 - f), belly)
      .pop();
  }
  for (let i = 0; i < 23; i++) {
    const u = age / (0.72 + (i % 6) * 0.13);
    if (u >= 1) continue;
    const a = i * 2.4;
    const d = 1 + u * (1.67 + (i % 5));
    const h = 4 * u * (1 - u) * (1.68 + (i % 6) * 0.78);
    const w = (0.42 + 0.14 * (i % 4)) * (1 - u * 0.65);
    r.box(w, w * 1.76, w, i % 2 ? spray : belly, Math.cos(a) * d, h, Math.sin(a) * d);
  }
}

function breach(r: Rig, x: number, z: number, scale: number, age: number) {
  const t = age / Math.sqrt(scale);
  const dx = 5.27 * scale;
  // All three follow the same parabola under gravity, the smaller two cresting lower.
  const y = 6.31 - 4.9 * t * t;
  if (y > (t < 0 ? -5.5 : -11.5)) {
    r.reset()
      .move(x + t * dx, sea + y * scale, z)
      .ry(-0.21)
      .rz(Math.atan2(-9.8 * t, 5.27))
      .rx(-0.19 * Math.sin(t * 2))
      .scale(scale);
    whale(r, t);
  }
  splash(r, x - dx, z, t + 1.22, scale);
  splash(r, x + dx, z, t - 0.78, scale);
}

export const deepFreeze: CaptureScene = {
  camera(cam, zone, view, calm, w, h) {
    const t = calm ? still : ROUND_BREAK - view.left;
    const x = zone.x - 10 + 5.3 * t;
    const y = zone.y + 10;
    const z = zone.z - 9;
    cam.position.set(x, y, z);
    cam.lookAt(x, 3.1, z - 58);
    frameCapture(cam, w, h, { across: 0.305, landscape: 0.19, portrait: 0.37 });
    return Math.hypot(58, y - 3.1);
  },
  draw({ things }, zone, elapsed, _view, calm) {
    const t = calm ? still : elapsed;
    const air = things.light;
    things.light = reflected;
    breach(things.rig, zone.x - 12.6, zone.z - 64, 0.77, calm ? 0.58 : t - 0.93);
    breach(things.rig, zone.x, zone.z - 71, 1.08, t - 1.82);
    breach(things.rig, zone.x + 14.1, zone.z - 64, 0.69, calm ? -0.56 : t - 2.66);
    things.light = air;
  },
};
