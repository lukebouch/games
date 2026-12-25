// Whoever flies a plane, as far as they stick out of it. `color` says who they are.
import { BufferAttribute, BufferGeometry, TorusGeometry } from 'three';
import { ARM, BODY, HEAD, SCARF, type Model } from './model.ts';
import { V } from './parts.ts';

const FACES = ['#e0ac86', '#8a5a3e', '#f0c4a0', '#5e3c2a', '#d99a74', '#a8714c', '#eebd9a', '#744a33'];
const SCARVES = ['#f6ead0', '#f6c544', '#e04a38', '#f0a0b8', '#58c0b4', '#f3efe2', '#4f8fd0', '#7fcfae'];
const HAIR = ['#5b3a26', '#2f2430', '#7a4c2e'];
const COAT = '#6e4a30';
const HIP = V(0, 0.36, 0.5);
const NECK = V(0, 0.82, 0.46);

export function pilot(p: Model, color: number) {
  const wool = SCARVES[color % 8];
  coat(p, wool);
  p.hinge(NECK.x, NECK.y, NECK.z, HEAD);
  head(p, FACES[color % 8], HAIR[color % 3]);
  if (!p.rough) {
    goggles(p);
    if (color % 4 === 2) moustache(p);
    if (color % 4 === 1 || color === 7) plait(p);
  }
  for (const [end, long] of [
    [0, 2.1],
    [1, 1.55],
  ])
    scarf(p, wool, end, long);
}
/** A coat with a fur collar, arms down to the stick, and a scarf round the neck. */
function coat(p: Model, wool: string) {
  p.hinge(HIP.x, HIP.y, HIP.z, BODY);
  p.ball(0.3, COAT, { y: 0.52, z: 0.47, sx: 1.12, sy: 0.92, sz: 0.76 });
  for (const d of [-1, 1]) {
    if (d > 0) p.hinge(0.25, 0.67, 0.46, ARM);
    p.tube([V(d * 0.25, 0.67, 0.46), V(d * 0.37, 0.55, 0.32), V(d * 0.2, 0.52, 0.08)], 0.085, COAT, 5, 6);
    p.ball(0.085, '#3f2a20', { x: d * 0.18, y: 0.53, z: 0.06 }, 1);
  }
  p.hinge(HIP.x, HIP.y, HIP.z, BODY);
  const ring = (r: number, thick: number) => new TorusGeometry(r, thick, p.sides(6), p.sides(14, 14 * 0.4));
  p.add(ring(0.17, 0.07), '#d8bd92', { y: 0.76, z: 0.46, rx: Math.PI / 2 });
  p.add(ring(0.155, 0.06), wool, { y: 0.82, z: 0.46, rx: Math.PI / 2 + 0.1 });
}
/** A face, and a leather cap with flaps over the ears. */
function head(p: Model, skin: string, cap: string) {
  p.ball(0.2, skin, { y: 0.98, z: 0.42, sy: 1.12, sx: 0.96 });
  p.ball(0.045, skin, { y: 0.95, z: 0.2 }, 1);
  p.ball(0.222, cap, { y: 1.03, z: 0.462, sy: 1.06 }, 2);
  for (const d of [-1, 1]) p.ball(0.075, cap, { x: d * 0.195, y: 0.93, z: 0.44, sy: 1.5, sx: 0.55 }, 1);
}
function goggles(p: Model) {
  p.add(new TorusGeometry(0.215, 0.026, 5, 20), '#2b2024', { y: 1.05, z: 0.45, rx: Math.PI / 2 - 0.12 });
  for (const d of [-1, 1]) {
    p.cyl(0.078, 0.078, 0.05, '#c9965a', { x: d * 0.085, y: 1.02, z: 0.222, rx: Math.PI / 2, rz: d * 0.3 }, 12);
    p.cyl(0.056, 0.056, 0.06, '#a9dfe2', { x: d * 0.085, y: 1.02, z: 0.217, rx: Math.PI / 2, rz: d * 0.3 }, 12);
  }
}
function moustache(p: Model) {
  for (const d of [-1, 1])
    p.ball(0.05, '#4a2c1c', { x: d * 0.05, y: 0.895, z: 0.222, sx: 1.5, sy: 0.6, rz: d * -0.3 }, 1);
}
function plait(p: Model) {
  for (let i = 0; i < 4; i++)
    p.ball(0.062 - i * 0.007, '#7a3f22', { x: 0.03, y: 0.88 - i * 0.075, z: 0.66 + i * 0.045 }, 1);
}
/**
 * One end of a scarf, as a strip that only becomes cloth where it is drawn: each corner carries which end, which edge,
 * how long, and how far along.
 */
function scarf(p: Model, wool: string, end: number, long: number) {
  const steps = p.sides(16, 8);
  const position: number[] = [];
  const index: number[] = [];
  const joints: number[] = [];
  for (let i = 0; i <= steps; i++) {
    for (const edge of [-1, 1]) {
      position.push(NECK.x, NECK.y, NECK.z + 0.12);
      joints.push(end, edge, long, SCARF + (i / steps) * 0.98);
    }
  }
  for (let i = 0; i < steps; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  shape.setAttribute('normal', new BufferAttribute(new Float32Array(position.length).fill(1), 3));
  shape.setIndex(index);
  p.strip(shape, wool, joints);
}
