// Boardwalk Park's flying midway, made from the same painted boards and bulbs as the fair.
import { still } from '../../../kit/canvas/motion.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import type { Spot, Stage } from '../parts.ts';
import { bang, whoosh } from '../toys/sounds/air.ts';
import { both, CREAM, GOLD, INK, PARTY, RED, TAU, word } from '../toys/craft.ts';
import { shell } from '../toys/kinds/big/fireworks.ts';
import { ease } from '../exact.ts';
import { LASTS } from './islands.ts';
import { PADS } from './midway.ts';

const MINT = '#81fff1';
const LEMON = '#ffed87';
const NIGHT = '#223254';
const SIDES = 12;

/** A fan of rockets opens the fair, with a faster volley at the end and singles in between. */
const SHOW = Array.from({ length: 38 }, (_, i) => ({
  start: i < 7 ? i * 0.84 : i < 28 ? 8 + (i - 7) * 2.6 : LASTS - 10 + (i - 28) * 0.62,
  x: 181 + Math.cos(i * 2.4) * 39,
  z: 167 + Math.sin(i * 2.4) * 35,
}));

export function rockets(s: Stage, t: number, dt: number) {
  if (t < 0 || dt > 0.4) return;
  const eye = s.field.cam.position;
  for (const q of SHOW) {
    const u = t - q.start;
    if (u < 0 || u >= 1.5 + dt) continue;
    if (u < dt) s.sound(whoosh, q.x, 8, q.z, 0.65);
    else if (u >= 1.5) {
      const far = Math.hypot(q.x - eye.x, q.z - eye.z, 71 - eye.y);
      if (far < 410) s.tell(bang(0.72), 0, 0.52 * (1 - far / 410) ** 2);
    }
  }
}

function streamers(r: Rig, x: number, z: number, length: number, a: number, t: number) {
  r.reset().move(x, 1.5, z).ry(a);
  for (const at of [0, length]) {
    r.up(0.15, 6.8, 0.15, NIGHT, at).up(0.28, 0.3, 0.28, GOLD, at, 6.8);
    for (let i = 0; i < 6; i++) r.up(0.17, 0.25, 0.17, CREAM, at, i + 0.5);
  }
  const pieces = Math.ceil(length / 1.6);
  const h = (u: number) => 6.7 - 5 * u * (1 - u);
  for (let i = 0; i < pieces; i++) {
    const u = i / pieces,
      v = (i + 1) / pieces;
    const xx = ((u + v) * length) / 2;
    const yy = h((u + v) / 2);
    r.limb(u * length, h(u), 0, v * length, h(v), 0, 0.055, NIGHT);
    r.push()
      .move(xx, yy, 0)
      .rx(Math.sin(t * 2 + i) * 0.12);
    const c = PARTY[i % 8];
    r.up(0.26, 0.25, 0.26, LEMON, -0.56, -0.25, 0)
      .box(0.85, 0.28, 0.08, c, 0, -0.18)
      .box(0.63, 0.26, 0.08, c, 0, -0.45)
      .box(0.37, 0.22, 0.08, c, 0, -0.68)
      .box(0.16, 0.15, 0.08, c, 0, -0.86)
      .pop();
  }
}

/** Both sides face the queue. The centre is left open for the car to pass through. */
function sign(r: Rig, i: number, t: number) {
  const { x, y, z, colour } = PADS[i];
  const text = i ? 'STAR DROP' : 'SKY SAUCER';
  r.reset().move(x, y, z - 2.2);
  for (const d of both) r.up(0.17, 4.8, 0.17, NIGHT, d * 2.3).up(0.22, 0.35, 0.22, colour, d * 2.3, 3.3);
  r.box(5.3, 1.35, 0.24, colour, 0, 4.3).box(5.02, 1.06, 0.27, NIGHT, 0, 4.3);
  for (const d of both) {
    r.push().ry(d === 1 ? 0 : Math.PI);
    word(r, text, 0, 4.3, 0.15, 0.11, CREAM);
    r.pop();
    for (let k = 0; k < 15; k++)
      r.box(0.15, 0.15, 0.32, (Math.floor(t * 4) + k) % 3 ? LEMON : '#fff', (k - 7) * 0.34, 4.3 + 0.58 * d, 0);
  }
}

function pad(r: Rig, i: number, lit: boolean, t: number) {
  const { x, y, z, colour } = PADS[i];
  r.reset().move(x, y, z);
  for (let j = 0; j < 4; j++) r.ry(TAU / 8).up(3.95, 0.07, 1.7, NIGHT);
  for (let j = 0; j < SIDES; j++) {
    r.ry(TAU / SIDES)
      .box(0.91, 0.04, 0.27, j % 2 ? colour : CREAM, 0, 0.08, 1.67)
      .box(0.21, 0.06, 0.16, lit && (j + Math.floor(t * 6)) % 3 === 0 ? LEMON : GOLD, 0, 0.09, 1.88);
  }
}

/** An open saucer and a red rocket with fins. Passengers aim over the rim in any direction. */
function car(r: Rig, i: number, t: number, flying: boolean) {
  if (i === 0) {
    r.box(1.65, 0.28, 1.65, INK, 0, -0.14);
    r.push().ry(t * 0.6);
    for (let j = 0; j < SIDES; j++) {
      r.ry(TAU / SIDES)
        .box(0.75, 0.27, 0.81, '#1a7285', 0, 0.04, 1.01)
        .box(0.77, 0.23, 0.67, MINT, 0, 0.23, 1.12)
        .box(0.73, 0.17, 0.3, NIGHT, 0, 0.24, 1.39)
        .box(0.29, 0.15, 0.14, j % 2 ? GOLD : '#ff8174', 0, 0.26, 1.55)
        .box(0.64, 0.17, 0.35, '#1ebac0', 0, 0.4, 0.97);
    }
    r.pop();
  } else {
    r.box(1.46, 0.28, 1.46, NIGHT, 0, -0.14)
      .box(1.4, 0.55, 1.65, RED, 0, 0.24)
      .box(1.41, 0.18, 1.68, CREAM, 0, 0.3)
      .box(0.96, 0.98, 0.18, NIGHT, 0, 0.68, -0.7)
      .box(0.98, 0.19, 0.21, GOLD, 0, 1.23, -0.7);
    for (const d of both) {
      r.box(0.34, 1.7, 0.54, CREAM, d * 0.92, 0.68, -0.14)
        .box(0.23, 0.23, 0.44, RED, d * 0.92, 1.63, -0.14)
        .box(0.14, 0.17, 0.29, GOLD, d * 0.92, 1.83, -0.14)
        .box(0.44, 0.23, 0.65, RED, d * 0.92, 0.27, -0.14)
        .box(0.46, 0.16, 0.58, INK, d * 0.92, -0.11, -0.14);
      r.push()
        .move(d * 1.18, 0.35, -0.15)
        .rz(-d * 0.5)
        .box(0.39, 0.99, 0.28, RED)
        .pop();
    }
    r.push().move(0, 0.23, 0.87).rz(0.785).box(0.35, 0.35, 0.09, GOLD).pop();
  }
  if (!flying) return;
  for (let j = 0; j < 7; j++) {
    const f = (t * 1.9 + j / 7) % 1;
    const k = (1 - f) * 0.56;
    r.box(k, k * 1.75, k, j % 2 ? LEMON : PADS[i].colour, Math.sin(j) * 0.5, -0.46 - f * 2, Math.cos(j) * 0.5);
  }
}

export function drawFair(s: Stage, age: number, riders: number[], at: (id: number) => Spot | undefined) {
  if (age < 0) return;
  const { field } = s;
  const { things, cam } = field;
  const t = s.now();
  const r = things.rig;
  things.light = [0.5, 0.46, 0.34, 1];
  if (!still())
    for (const [i, q] of SHOW.entries()) {
      const u = age - q.start;
      if (u >= 0 && u < 4.1 && field.inView(q.x, 51, q.z, 70)) shell(r.reset().move(q.x, 4, q.z), i, u);
    }
  const eye = cam.position;
  if (Math.hypot(eye.x - 186, eye.z - 172) > 185) return;
  if (field.inView(183, 6, 164, 49)) {
    streamers(r, 170, 151, 28, 0, t);
    streamers(r, 175, 187, 29, 0.05, t);
    streamers(r, 194, 154, 23, -Math.PI / 2, t);
  }
  for (const [i, q] of PADS.entries()) {
    const id = riders[i];
    if (field.inView(q.x, q.y + 2, q.z, 6)) {
      pad(r, i, !id, t);
      sign(r, i, t);
    }
    const p = (id && at(id)) || { x: q.x, y: q.y + 0.32, z: q.z };
    if (!field.inView(p.x, p.y, p.z, 4)) continue;
    const high = ease((p.y - q.y) / 3);
    car(
      r
        .reset()
        .move(p.x, p.y, p.z)
        .ry(i ? 0 : t * high),
      i,
      t,
      high > 0.5,
    );
  }
}
