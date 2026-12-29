// The pad stays put, but the rocket, its hold-downs and the boarding arm all move on a capture.
import type { Rig } from '../../../kit/three/rig.ts';
import type { CaptureScene } from '../capture-scene.ts';
import { ROUND_BREAK } from '../rules.ts';
import { frameCapture } from './capture-frame.ts';

const red = '#f33824';
const coral = '#ff7033';
const white = '#fff7eb';
const navy = '#182344';
const silver = '#90a7b5';
const brass = '#ffb22e';
const sides = [-1, 1];
const floodlights = [0.19, 0.18, 0.18, 0.71] as const;
const exhaust = [1.24, 1.06, 0.82, 0] as const;
const reflected = [0.31, 0.16, 0.09, 0.64] as const;

// A stepped cylinder. The diameter is constant along the flats.
function ring(r: Rig, y: number, h: number, d: number, c: string) {
  r.up(d, h, d * 0.61, c, 0, y)
    .up(d * 0.61, h, d, c, 0, y)
    .up(d * 0.83, h, d * 0.83, c, 0, y);
}

function booster(r: Rig, s: number) {
  r.push().move(s * 3.96, 0, 0);
  ring(r, 0.23, 0.45, 2.15, navy);
  ring(r, 0.68, 0.6, 1.68, silver);
  ring(r, 1.28, 2.12, 2.45, red);
  ring(r, 3.4, 8.7, 2.45, white);
  ring(r, 12.1, 0.75, 2.5, navy);
  for (let i = 0; i < 5; i++) ring(r, 12.85 + i * 0.54, 0.54, 2.44 - i * 0.44, i ? red : white);
  for (const y of [4.1, 10.5]) ring(r, y, 0.38, 2.5, red);
  for (let i = 0; i < 4; i++) r.up(0.48, 5.7 - i * 1.08, 0.54, red, s * (1.36 + i * 0.48), 1.25 - i * 0.22);
  for (const t of sides) r.up(0.29, 5, 0.14, silver, s * 0.48, 5, t * 1.25);
  r.pop();
}

function rocket(r: Rig) {
  ring(r, 0, 0.48, 3.85, navy);
  ring(r, 0.48, 0.62, 3.39, silver);
  ring(r, 1.1, 0.5, 3, navy);
  ring(r, 1.6, 0.84, 4.8, silver);
  ring(r, 2.44, 4.56, 5.4, red);
  ring(r, 7, 1.1, 5.4, white);
  ring(r, 8.1, 0.8, 5.46, navy);
  ring(r, 8.9, 9.3, 5.4, white);
  ring(r, 18.2, 0.5, 5.48, red);
  ring(r, 18.7, 0.42, 5.4, white);
  ring(r, 19.12, 2.2, 5.4, navy);
  ring(r, 21.32, 1.18, 5.4, white);
  for (let i = 0; i < 9; i++) ring(r, 22.5 + i * 0.63, 0.63, 5.4 - i * 0.58, i < 2 ? coral : red);
  r.up(0.25, 1.1, 0.25, navy, 0, 28.17).box(0.46, 0.46, 0.46, brass, 0, 29.28);

  for (const s of sides) {
    booster(r, s);
    // The mission patch, a gold satellite with a tilted orbit.
    r.push()
      .ry(s === 1 ? 0 : Math.PI)
      .move(0, 13.9, 2.72);
    r.box(2.13, 2.84, 0.09, navy).box(2.84, 2.13, 0.09, navy).box(1.35, 1, 0.14, brass).box(1, 1.35, 0.14, brass);
    r.push().rz(0.56).box(3.68, 0.22, 0.18, coral, 0, 0, 0.07).box(0.41, 0.41, 0.2, white, 1.08, 0, 0.08).pop();
    for (let j = -2; j <= 2; j++) r.box(0.29, 2.4, 0.25, coral, j * 0.6, -9.1);
    r.pop();
  }
  for (let i = 0; i < 4; i++) {
    r.ry(Math.PI / 2);
    for (const s of sides) {
      r.box(1.27, 1.22, 0.15, '#23b6d7', s * 0.78, 20.22, 2.72);
      r.box(1.25, 0.28, 0.17, '#a2ffff', s * 0.78, 20.63, 2.74);
    }
    for (let j = -1; j <= 1; j++) r.box(0.54, 0.7, 0.1, navy, j * 0.98, 7.68, 2.72);
  }
}

function clamps(r: Rig, open: number) {
  for (const s of sides) {
    r.push()
      .move(s * 6.33, 0.44, 0)
      .rz(-s * open * 1.31);
    r.up(0.62, 3, 1.12, brass)
      .box(1.56, 0.63, 1.16, navy, -s * 0.48, 3)
      .pop();
  }
  // The arm folds against the tower before the nose clears it.
  r.push()
    .move(8.3, 20.54, 0)
    .ry(-open * 1.54);
  r.up(5.6, 0.42, 1.45, navy, -2.8).up(1.2, 1.6, 1.78, brass, -4.98, 0.4);
  for (const s of sides) r.up(4.4, 0.35, 0.19, silver, -2.2, 0.87, s * 0.62);
  r.pop();
}

function ignition(r: Rig, t: number, up: number) {
  if (t <= 0) return;
  // Three hot cores with a longer, cooler outer trail.
  for (const x of [-3.96, 0, 3.96]) {
    const power = Math.min(1, 3 * t) * (x ? 0.62 : 1);
    for (let i = 0; i < 10; i++) {
      const width = (3.3 - 0.28 * i) * power * (1 + 0.07 * Math.sin(i + x + 32 * t));
      const length = 1.2 * power;
      r.box(width, length * 1.4, width, i < 3 ? '#fffebe' : i < 6 ? '#ffc12c' : coral, x, up - length * (i + 0.44));
    }
  }
}

// Steam hits the deck, spreads, then rolls up around the launch table.
function steam(r: Rig, t: number) {
  for (let i = 0; i < 48; i++) {
    const age = t - (i % 8) * 0.22;
    if (age <= 0) continue;
    const a = i * 2.4;
    const drift = (1 - Math.exp(-1.7 * age)) * (5 + (i % 6) * 2) + age * 1.7;
    const size = Math.min(1, 2.1 * age) * (2.9 + (i % 5) * 0.52 + age * 0.6);
    const y = age * (1.2 + (i % 5) * 0.48) - 1 - 2.4 * Math.sin(Math.min(2.7, age * 2));
    r.push()
      .move(Math.cos(a) * drift, y, Math.sin(a) * drift)
      .ry(a)
      .rz(age * 0.54)
      .box(size, size, size, i % 3 ? '#f7ebdc' : '#d0ccda')
      .box(size * 0.64, size * 0.65, size * 0.74, '#fffaf1', size * 0.17, size * 0.31)
      .pop();
  }
}

// Both the camera and the drawing follow the round clock. Reduced motion holds just after liftoff.
const ageOf = (elapsed: number, calm: boolean) => (calm ? 1.77 : Math.max(0, elapsed));
const rise = (t: number) => 4.7 * Math.max(0, t - 0.55) ** 2;

export const blastOff: CaptureScene = {
  landmark(r, _seconds, field) {
    if (field && !field.inView(0, 18, -26, 18)) return;
    clamps(r.reset().move(0, 4, -26), 0);
    if (!field) return rocket(r);
    const { things } = field;
    const air = things.light;
    things.light = floodlights;
    rocket(r);
    things.light = air;
  },
  camera(cam, _zone, view, calm, w, h) {
    const up = rise(ageOf(ROUND_BREAK - view.left, calm));
    cam.position.set(-15, 8 + 0.64 * up, 9);
    cam.lookAt(0, 17 + up, -26);
    frameCapture(cam, w, h, { across: 0.3, landscape: 0.52, portrait: 1.08 });
    return Math.hypot(15, 9 + 0.36 * up, 35);
  },
  draw({ things }, _zone, elapsed, _view, calm) {
    const t = ageOf(elapsed, calm);
    const up = rise(t);
    const air = things.light;
    const r = things.rig.reset().move(0, 4, -26);
    clamps(r, Math.min(1, t / 0.55));
    things.light = exhaust;
    ignition(r, t - 0.15, up);
    things.light = reflected;
    steam(r, t - 0.15);
    things.light = floodlights;
    rocket(r.move(0, up, 0));
    things.light = air;
  },
};
