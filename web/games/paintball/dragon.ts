// Ashwing and her hatchling. The model faces +Z. Only the mother is in the settings picture.
import type { PerspectiveCamera } from 'three';
import type { Rig } from '../../kit/three/rig.ts';
import type { Field } from '../../engine/scene.ts';
import type { Zone } from '../../engine/world.ts';
import type { View } from './protocol.ts';
import { CAPTURE_SECONDS, OVER, ROUND_BREAK } from './rules.ts';

export const KEEP = 'Dragon’s Keep';
const sides = [-1, 1];
const membrane = [5.5, 5.4, 4.2, 4.6, 3, 2.6, 1.25];
const horn = '#fff0b5';
const amber = '#ffac26';
const eye = '#1e1734';
const turquoise = '#32ffdc';
const shell = '#0abbbf';
const shine = '#cdfff8';

function dragon(r: Rig, beat: number, baby = false) {
  const scale = baby ? '#129baf' : '#e13132';
  const dark = baby ? '#19547e' : '#882044';
  const web = baby ? turquoise : '#ff7823';
  r.box(2.75, 2.48, 5.1, scale).box(2.1, 0.63, 4.7, amber, 0, -1.08);
  // Neck, hinged head and a pair of horns swept back over the ears.
  r.push()
    .move(0, 0.3, 2)
    .rx(-0.45)
    .box(1.9, 1.83, 2.98, scale, 0, 0, 1.26)
    .box(1.34, 0.45, 2.87, amber, 0, -0.8, 1.3)
    .move(0, 0.09, 2.89)
    .rx(0.6 + 0.08 * Math.sin(beat))
    .scale(baby ? 1.37 : 1);
  r.box(2.64, 2.34, 2.55, scale)
    .box(2.24, 1.09, 2.1, scale, 0, -0.32, 1.69)
    .box(2.06, 0.38, 1.98, amber, 0, -1.15, 1.54);
  for (const s of sides) {
    r.box(0.34, 0.18, 0.43, dark, s * 0.68, 0.22, 2.27)
      .box(0.32, 0.28, 0.36, horn, s * 0.78, -0.94, 2.33)
      .box(0.34, 0.89, 0.96, horn, s * 1.25, 0.18, 0.52)
      .box(0.19, 0.68, 0.56, eye, s * 1.39, 0.14, 0.65)
      .box(0.13, 0.22, 0.19, shine, s * 1.48, 0.36, 0.73);
    r.limb(s * 1.1, 0.68, -0.45, s * 1.85, 1.13, -1.82, 0.58, dark);
    r.limb(s * 0.83, 0.91, -0.5, s * 1.25, 1.77, -1.38, 0.58, amber);
    r.limb(s * 1.25, 1.77, -1.38, s * 1.37, 2.05, -2.32, 0.34, horn);
  }
  r.pop();
  for (const s of sides) {
    for (const z of [-1.65, 1.5]) {
      r.limb(s * 0.95, -0.6, z, s * 1.35, -1.81, z - 0.46, 0.85, scale);
      r.box(0.79, 0.69, 1.11, dark, s * 1.35, -1.91, z - 0.87);
      for (const t of sides) r.box(0.24, 0.31, 0.55, horn, s * 1.35 + t * 0.21, -2.12, z - 1.49);
    }
    // The wrist trails the shoulder. The scalloped membrane folds with it.
    const flap = Math.sin(beat);
    r.push()
      .move(1.03 * s, 0.85, 0.72)
      .rz(s * (0.45 + 0.61 * flap));
    r.limb(0, 0, 0, s * 3.5, 0, 1.54, 0.6, dark);
    for (let i = 0; i < 4; i++) {
      const front = 0.44 * i;
      const depth = 4.1 + front;
      r.box(0.96, 0.28, depth, i % 2 ? web : amber, s * (i + 0.5) * 0.88, 0, front - depth / 2);
    }
    r.move(s * 3.5, 0, 1.54).rz(s * (-0.38 + 0.44 * Math.sin(beat - 0.86)));
    for (let i = 0; i < membrane.length; i++) {
      const front = -i * 0.65;
      const depth = membrane[i];
      r.box(0.91, 0.27, depth, i % 2 ? web : amber, s * (i + 0.5) * 0.83, 0, front - depth / 2);
    }
    r.limb(0, 0, 0, s * 5.8, 0, -4.54, 0.48, dark);
    r.limb(0, 0, 0, s * 3, 0, -6.23, 0.28, scale);
    r.limb(0, 0, 0, 0, 0, -5.7, 0.27, scale);
    r.limb(0, 0, 0, s * 0.48, 0, 1, 0.28, horn).pop();
  }
  // A travelling bend runs down the tail, ending in a gold barb.
  r.push().move(0, 0, -2.14);
  for (let i = 0; i < 7; i++) {
    const w = 1.95 - 0.23 * i;
    r.ry(0.12 + 0.14 * Math.sin(beat * 0.45 - i * 0.57))
      .rx(0.13 * Math.cos(beat * 0.5 + i * 0.56))
      .box(w, w, 1.64, i % 2 ? dark : scale, 0, 0, -0.67)
      .box(0.29, 0.52, 0.54, amber, 0, w / 2, -0.67)
      .move(0, 0, -1.29);
  }
  r.ry(Math.PI / 4)
    .box(1.42, 0.33, 1.42, amber)
    .pop();
}

export function circling(r: Rig, t: number, field?: Field) {
  // A low pass above the bridge. Gain height around the cliffs before crossing the tall central spire.
  const a = 0.225 * t - 0.62;
  const u = Math.sin(a),
    v = Math.cos(a);
  const beat = 3.3 * t + 1.34;
  const x = 46 * u,
    y = 18 + 33 * (1 - v) + 9 * u * u - 0.54 * Math.sin(beat),
    z = -18 + 42 * v;
  if (field && !field.inView(x, y, z, 14)) return;
  r.reset()
    .move(x, y, z)
    .ry(Math.atan2(46 * v, -42 * u))
    .rx(-0.48 * u)
    .rz(0.29);
  dragon(r, beat);
}

const profile = [
  [-1, 0.94],
  [-0.74, 1.42],
  [-0.48, 1.68],
  [-0.22, 1.72],
  [0.04, 1.6],
  [0.3, 1.4],
  [0.56, 1.12],
  [0.82, 0.72],
];

function egg(r: Rig, t: number, held: number) {
  r.push()
    .ry(0.53 * t)
    .rz(held * 0.095 * Math.sin(15 * t));
  // Faceted jade shell, with a gold star and spreading seams as the hold nears seven seconds.
  for (const [y, w] of profile) {
    r.box(w, 0.27, w * 0.69, shell, 0, y).box(w * 0.69, 0.27, w, turquoise, 0, y);
  }
  for (let i = 0; i < 4; i++) {
    r.ry(Math.PI / 2);
    r.box(0.68, 0.19, 0.16, amber, 0, -0.17, 0.825)
      .box(0.2, 0.68, 0.16, amber, 0, -0.17, 0.825)
      .box(0.19, 0.23, 0.18, shine, 0, -0.17, 0.85);
    for (let j = 0; j < 6 * held; j++)
      r.box(0.16, 0.25, 0.17, shine, 0.23 + (j % 2) * 0.1, 0.06 + j * 0.17, 0.79 - j * 0.078);
  }
  r.pop();
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + t;
    const y = (i / 7 + t * 0.37) % 1;
    r.box(0.09, 0.14, 0.09, i % 2 ? amber : shine, 1.16 * Math.cos(a), 2.9 * y - 1.4, 1.16 * Math.sin(a));
  }
}

type State = Pick<View, 'phase' | 'round' | 'left'>;

// Hold just above the inlay while the shell opens, then fly straight up through the oculus.
function flight(view: State, calm: boolean) {
  const elapsed = (view.phase === 'over' ? OVER : ROUND_BREAK) - view.left;
  const age = calm ? 0 : Math.max(0, elapsed - 0.33);
  const lift = Math.max(0, age - 0.42);
  const away = Math.max(0, lift - 1.97);
  return { elapsed, age, away, y: 3.7 * lift * lift - 3 * away * away, z: 11 * away * away };
}

export function hatchShot(camera: PerspectiveCamera, zone: Zone, v: State, calm: boolean, w: number, h: number) {
  const { y, z, away } = flight(v, calm);
  const x = zone.x,
    up = zone.y + 3.14 + y;
  const narrow = h > w;
  // Track the hatchling from below as the roof goes by. Pull back once clear of the spires.
  const rise = Math.min(1, y / 9);
  const out = Math.max(0, away - 0.25);
  camera.position.set(
    x + 1.15 - rise + 3 * out,
    up - 0.36 - 3.65 * rise + 4 * out,
    zone.z + z + 5.2 - 2.9 * rise + 2 * out,
  );
  camera.lookAt(x, up, zone.z + z);
  // Leave room for both wingtips in the part of the view beside or above the tally.
  const wide = (Math.atan(((narrow ? 0.46 : 0.8) * h) / w) * 360) / Math.PI;
  camera.fov = Math.max(narrow ? 81 : 51, wide);
  camera.setViewOffset(w, h, narrow ? 0 : w * 0.21, narrow ? h * 0.23 : 0, w, h);
  return Math.hypot(camera.position.x - x, camera.position.y - up, camera.position.z - zone.z - z);
}
export function nest(r: Rig, zone: Zone, t: number, view: State, calm: boolean) {
  const { round } = view;
  const captured = round?.result?.reason === 'capture';
  const { elapsed, age, away, y, z } = flight(view, calm);
  r.reset().move(zone.x, zone.y + 3.14, zone.z);
  if (!captured || elapsed < 0.33) {
    egg(r.move(0, 0.11 * Math.sin(2 * t), 0), t, calm ? 0 : (round?.capture ?? 0) / CAPTURE_SECONDS);
    return;
  }
  if (!calm && age < 1) {
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4;
      const w = 0.39 * (1 - age);
      r.push()
        .ry(a)
        .move(0, age * ((i % 4) + 2 - 5 * age), 0.65 + age * 2.6)
        .rx(5 * age)
        .box(w, w, w, i % 2 ? turquoise : shine)
        .pop();
    }
  }
  r.move(0, y, z)
    .ry(0.27)
    .rx(-0.7 + Math.min(0.65, away))
    .scale(0.175);
  dragon(r, age * 11, true);
}

const innerLight = [0.68, 0.77, 0.8, 0] as const;
export function drawDragons(field: Field, zone: Zone, t: number, view: State, calm: boolean) {
  const now = calm ? 0 : t;
  const { things } = field;
  circling(things.rig, now, field);
  if (!view.round?.result && !field.inView(zone.x, zone.y + 3, zone.z, 2)) return;
  const air = things.light;
  things.light = innerLight;
  nest(things.rig, zone, now, view, calm);
  things.light = air;
}
