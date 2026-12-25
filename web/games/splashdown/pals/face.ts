// What the heads of small animals on four legs are made of: eyes that blink, a mouth that opens, and ears that prick up,
// lie back, turn to whatever they hear, or fly about. And how a tail wags.
import { angle, clamp } from '../../../kit/math.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { GLINT, INK, SIDES } from '../wildlife/bones.ts';
import type { Look } from './body.ts';
import { sometimes, type Moves } from './moves.ts';

/** Eyes `size` big at the corners of a face `w` wide, `y` up and `z` behind the middle of the head. */
export type Eyes = { w: number; y: number; z: number; size: number; c?: string };
/** They are seen from in front and from the side, blink, and look sorry. */
export function eyes(r: Rig, m: Moves, q: Look, { w, y, z, size: k, c = INK }: Eyes) {
  if (q.far > 1) return;
  const shut = m.shut > 0.5 || sometimes(q, 3.9, 0.14) > 0;
  for (const s of SIDES) {
    const x = s * (w / 2 - k * 0.42);
    if (shut) {
      r.box(k * 1.08, k * 0.22, k * 0.96, INK, x, y - k * 0.1, z);
      continue;
    }
    r.box(k * 1.06, k * 1.16, k * 0.98, c, x, y, z);
    if (q.far) continue;
    // The middle of it, and the light in it, go round the corner of its face with the rest.
    if (c !== INK) r.box(k * 0.74, k * 0.8, k * 0.76, INK, x + s * k * 0.2, y - k * 0.04, z - k * 0.16);
    r.box(k * 0.42, k * 0.38, k * 0.48, GLINT, x + s * k * 0.39, y + k * 0.24, z - k * 0.34);
    if (m.sad > 0.2)
      r.push()
        .move(x, y + k * 0.62, z)
        .rz(-s * 0.5 * m.sad)
        .box(k * 1.5, k * 0.4 * m.sad, k * 1.1, INK)
        .pop();
  }
}

/** A lower jaw, `w` wide and `long`, from the back of its mouth, and the tongue on it. */
export type Mouth = { w: number; long: number; y: number; z: number; c: string };
const TONGUE = '#f0808c';
export function mouth(r: Rig, m: Moves, q: Look, { w, long: l, y, z, c }: Mouth) {
  if (q.far > 1) return;
  const open = m.mouth * (0.62 + 0.38 * Math.abs(Math.sin(q.t * 9 + q.n)));
  r.push()
    .move(0, y, z)
    .rx(-0.5 * open)
    .box(w * 0.86, l * 0.24, l * 0.92, c, 0, -l * 0.1, -l * 0.44);
  if (open > 0.1 && !q.far)
    r.box(w * 0.52, l * 0.12, l * 0.86, TONGUE, 0, l * 0.06, -l * 0.52)
      .push()
      .move(0, l * 0.06, -l * 0.92)
      .rx(-0.9 * m.mouth)
      .box(w * 0.5, l * 0.11, l * 0.5, TONGUE, 0, 0, -l * 0.2)
      .pop();
  r.pop();
}

/** An ear: where it joins on, `x` to either side, how big it is, and its colour. */
type Ear = { x: number; y: number; z: number; w: number; h: number; d: number; c: string };
/** One that stands up: the colour inside it and of its tip, and how far out it leans, in radians. */
export type Pricked = Ear & { inner?: string; tip?: string; out?: number };
/** Which way each ear is turned: to the sides, unless there is something it hears. */
const listens = (m: Moves, q: Look, s: number) =>
  q.hark === null ? -s * 0.35 * sometimes(q, 3.1 + s * 0.7, 0.5, s) : clamp(angle(q.hark - m.turn), -1.7, 1.7);
/** Both of them. Laid back as it runs, or is sorry. */
export function pricked(r: Rig, m: Moves, q: Look, { x, y, z, w, h, d, c, inner, tip = c, out = 0.16 }: Pricked) {
  if (q.far > 1) return;
  const back = m.prick < 0;
  for (const s of SIDES) {
    r.push()
      .move(s * x, y, z)
      .ry(listens(m, q, s))
      .rz(-s * (out + (back ? -m.prick * 0.7 : 0)))
      .rx(back ? -m.prick * 0.9 : 0)
      .up(w, h * 0.62, d, c)
      .up(w * 0.62, h * 0.42, d * 0.9, tip, 0, h * 0.58, 0);
    if (inner && !q.far) r.up(w * 0.56, h * 0.62, 0.02, inner, 0, h * 0.06, -d / 2);
    r.pop();
  }
}
/** One that hangs, and flies about, and the colour of the end of it. */
export type Floppy = Ear & { end?: string };
export function floppy(r: Rig, m: Moves, q: Look, { x, y, z, w, h, d, c, end = c }: Floppy) {
  if (q.far > 1) return;
  for (const s of SIDES) {
    const up = m.flap * 0.9 + m.shake * Math.sin(q.t * 36 + s) * 1.1 + 0.12 + Math.max(0, m.prick) * 0.14;
    r.push()
      .move(s * x, y, z)
      .rz(s * clamp(up + 0.1, 0.05, 1.9))
      .rx(0.12)
      .box(w, h * 0.62, d, c, 0, -h * 0.28, 0)
      .rz(s * clamp(up * 0.5, -0.3, 0.8))
      .box(w * 0.94, h * 0.5, d * 1.08, end, 0, -h * 0.68, 0)
      .pop();
  }
}

/** How its tail swings from side to side now, `along` from 0 at its root. */
export const wags = (m: Moves, along: number) => Math.sin(m.beat - along * 1.3) * 0.75 * m.wag * (0.5 + along);
