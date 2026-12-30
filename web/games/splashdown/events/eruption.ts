// The lava follows the same metre squares that rise across the roads. Only the shower
// over the summit and the tops of the geysers need to be seen from the far shore.
import { still } from '../../../kit/canvas/motion.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { groundAt, type World } from '../../../engine/world.ts';
import { ease } from '../exact.ts';
import type { Spot, Stage } from '../parts.ts';
import * as sounds from '../rides/sounds.ts';
import { hash } from '../toys/craft.ts';
import { CLOSING, LASTS } from './islands.ts';
import { CRATER, crustAt, type Channel, type Eruption } from './peak.ts';

const FIRE = ['#ff9324', '#ff511f', '#ffc239', '#ff7420'];
const ASH = ['#5b505c', '#6c5861', '#827077', '#443e4e'];
const ROCK = ['#412b38', '#65353b', '#522e34', '#85392d'];
const TURN = 2.39996;

export function rumble(s: Stage, t: number, dt: number) {
  if (t < -4 || t >= LASTS - CLOSING) return;
  const { x, y, z } = CRATER;
  if (t >= 0 && t < dt) s.tell(sounds.boom, 0, 0.7);
  if (t > 6 && t % 9 < dt) s.sound(sounds.boom, x, y + 45, z, 0.85);
  if (t < 7 && Math.floor(t * 3) !== Math.floor((t - dt) * 3))
    s.tell(sounds.rumble(ease(1 + t / 4)), 0, t < 0 ? 0.4 : 0.23);
}

export function drawPeak(s: Stage, w: World, lava: Eruption, age: number) {
  const { field } = s;
  const { things } = field;
  const { x, y, z } = CRATER;
  const fade = ease((LASTS - age) / CLOSING);
  const t = s.now();
  if (field.inView(x, y + 57, z, 79)) summit(s, t, age, fade);
  for (const q of lava.channels) {
    if (age < q.at + 1) warning(s, w, q, t);
    const first = q.cells[0];
    if (age < 0 || !field.inView((first.x + q.x) / 2, 48, (first.z + q.z) / 2, 84)) continue;
    const eye = field.cam.position;
    const detail = field.lighting === 'Low' ? 38 : 70;
    things.light = [0.16, 0.045, 0.015, 1];
    const r = things.rig.reset();
    for (const tile of q.cells) {
      const { x, z, c, when, edge } = tile;
      if (age < when) continue;
      const far = (x - eye.x) ** 2 + (z - eye.z) ** 2;
      if (far > 260 * 260) continue;
      const up = crustAt(tile, age);
      const top = groundAt(w, x, z);
      const head = ease((age - when) * 2) * fade;
      const h = up + 0.15 * head;
      const hot = fade > 0.38 && (age < when + 2 || (!edge && c % 5 !== 1));
      const colour = hot ? FIRE[c % 4] : ROCK[c % 4];
      const drop = Math.max(0.55, tile.drop * head);
      r.up(1.004, h + drop, 1.004, colour, x, top - up - drop, z);
      if (far > detail * detail || !field.inView(x, top, z, 4)) continue;
      const cycle = (c % 53) / 53;
      const f = (cycle + t * 0.57) % 1;
      const cut = 0.56 + cycle * 0.42;
      r.push()
        .move(x, top + 0.155 * head, z)
        .ry(((c % 3) - 1) * 0.18)
        .box(cut, 0.05 * head, cut * 0.72, hot ? ROCK[c % 4] : '#46333c')
        .pop();
      // Fractured basalt, with thin seams of the still-molten interior running between the blocks.
      if (up > 0.2 && (edge || c % 3)) {
        const n = 1 + Math.floor(up / 1.1);
        for (let i = 0; i < n; i++) {
          const chip = hash(c, i);
          const y = top - ((i + 0.48) * up) / n;
          const tall = (up / n) * (0.64 + chip * 0.34);
          r.push()
            .move(x, y, z)
            .ry(chip * 0.36 - 0.18)
            .rz((chip - 0.5) * 0.18)
            .box(1.06, tall, 1.13, ROCK[(i + c) % 4])
            .pop();
          if (edge && chip > 0.23 && fade > 0.38) r.box(1.01, tall + 0.11, 1.01, FIRE[i % 4], x, y, z);
        }
      }
      if (still() || (!hot && up < 0.2) || c % 6 || f > 0.82) continue;
      const k = (1 - f) * 0.25 * head;
      r.push()
        .move(x + 0.4 * f, top + 3.8 * f * (1 - f), z)
        .rx(f * 5)
        .rz(f * 4)
        .box(k, k * 1.4, k, '#ffe56d')
        .pop();
    }
  }
}

/** Marker lights on both verges leave the road clear until the flow actually gets there. */
function warning(s: Stage, w: World, q: Channel, t: number) {
  const { field } = s;
  if (!field.inView(q.x, groundAt(w, q.x, q.z), q.z, 12)) return;
  const r = field.things.rig;
  field.things.light = [0.35, 0.2, 0.1, 1];
  for (const side of [-1, 1])
    for (const d of [-1, 1]) {
      const x = q.x + side * 4.4;
      const z = q.z + d * 6;
      r.reset()
        .move(x, groundAt(w, x, z), z)
        .ry(d < 0 ? Math.PI : 0)
        .up(0.17, 1.9, 0.17, '#492c37')
        .move(0, 1.65, 0)
        .rz(Math.PI / 4)
        .box(1.16, 1.16, 0.17, '#452939')
        .box(1, 1, 0.2, '#ffbb37')
        .rz(-Math.PI / 4)
        .box(0.15, 0.52, 0.26, '#452939', 0, 0.12)
        .box(0.16, 0.15, 0.26, '#452939', 0, -0.32)
        .box(0.22, 0.24, 0.22, Math.sin(t * 4) > 0 ? '#ff4b23' : '#ffb439', 0, 0.94, 0);
    }
}

function summit(s: Stage, t: number, age: number, fade: number) {
  const { things } = s.field;
  const r = things.rig;
  const { x, y, z } = CRATER;
  const eye = s.field.cam.position;
  const strength = ease((age + 4) / 6) * fade;
  const top = ease((age + 4) / 9) * fade;
  things.light = [0.06, 0.035, 0.04, 1];
  for (let i = 0; i < 38; i++) {
    const f = (i / 38 + t * 0.085) % 1;
    const a = i * TURN + f * 2;
    const width = (4 + f * 13) * strength * (0.9 + hash(i) * 0.6) * Math.min(1, (1 - f) * 6);
    const radius = 3 + f * f * 18;
    const px = x + radius * Math.sin(a) + f * f * 27;
    const py = y + f * (43 + 67 * top);
    const pz = z + Math.cos(a) * radius;
    // A giant geyser can take the player right through the plume. Thin it out smoothly nearby.
    const distance = Math.hypot(eye.x - px, eye.y - py, eye.z - pz);
    const size = Math.min(width, (distance - 6) * 0.16);
    if (size <= 0) continue;
    r.reset()
      .move(px, py, pz)
      .ry(i)
      .rz(a * 0.6)
      .box(size, size * 1.25, size, ASH[i % 4]);
  }
  if (age < 0) return;
  things.light = [0.75, 0.33, 0.1, 1];
  const up = ease(age / 1.25) * fade;
  const near = ease((Math.hypot(x - eye.x, z - eye.z) - 4) / 26);
  for (let i = 0; i < 10; i++) {
    const a = i * TURN;
    const h = up * (24 + hash(i, 6) * 23 + Math.sin(i + t * 3) * 5);
    r.reset()
      .move(x + 3.6 * Math.sin(a), y - 1, z + 3.6 * Math.cos(a))
      .ry(a)
      .rx(0.18)
      .up(2.6 * near, h, 2.6 * near, FIRE[i % 4]);
  }
  if (still()) return;
  ejecta(r, age, fade, eye);
}

/** A ballistic arc, with short tails instead of a particle system. */
function ejecta(r: Rig, age: number, fade: number, eye: Spot) {
  const { x, y, z } = CRATER;
  for (let i = 0; i < 52; i++) {
    const a = i * TURN;
    const life = 4 + hash(i, 7) * 2.1;
    const u = age - i * 0.084;
    if (u < 0) continue;
    const t = u % life;
    const v = 8 + hash(i, 12) * 9;
    for (let j = 0; j < 3; j++) {
      const p = t - 0.065 * j;
      if (p < 0) continue;
      const px = x + Math.sin(a) * p * v,
        py = y + 9.8 * p * (life - p),
        pz = z + Math.cos(a) * p * v;
      const distance = Math.hypot(eye.x - px, eye.y - py, eye.z - pz);
      if (distance < 1) continue;
      const k = Math.min(2.4 - j * 0.62, (distance - 1) * 0.12) * fade;
      r.reset()
        .move(px, py, pz)
        .ry(i + p)
        .rx(p * 2)
        .box(k, k, k, j ? FIRE[(i + j) % 4] : '#71322d');
    }
  }
}
