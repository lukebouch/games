// What comes up out of the sea bed: air from the vents, and black smoke from the chimneys.
import { hash } from '../../../engine/kit.ts';
import type { World } from '../../../engine/world.ts';
import { TAU, type Now } from './life-dwellers.ts';
import type { Place } from './life-homes.ts';
import { depthAt } from './life-paths.ts';

const { sin, cos, min, floor } = Math;
/** `top` is how high the surface is over it. */
export type Vent = { x: number; y: number; z: number; top: number };
/** How far off each is seen, in metres, and over how much of the water where a vent comes out. */
const AIR = 52;
const SMOKE = 44;
const OVER = 14;
/** How many there are at once of each: bubbles on their way up, rings where they break, and puffs of smoke. */
const BUBBLES = 100;
const BOILS = 16;
const PUFFS = 20;
/** The light on the smoke, which is all daylight. */
const DAY = new Float32Array([0, 0, 0, 1]);

export function ventsIn(w: World): Vent[] {
  const all: Vent[] = [];
  const top = { y: 0 };
  for (const m of w.marks ?? []) {
    if (m.kind === 'vent' && depthAt(w, m.x, m.z, top) > 1) all.push({ x: m.x, y: m.y, z: m.z, top: top.y });
  }
  return all;
}

/**
 * Air on its way up from a vent, spreading and growing, and shining a little so that it is known from far off. From
 * above, unless you are `under` water too, it is where the sea boils.
 */
export function drawVent(n: Now, v: Vent, under: boolean) {
  const high = v.top - v.y;
  if (Math.hypot(v.x - n.x, v.z - n.z) > AIR || !n.inView(v.x, v.y + high / 2, v.z, high / 2 + 2)) return;
  if (under) drawColumn(n, v, high);
  else if (n.y < v.top + OVER) drawBoil(n, v);
}
function drawColumn(n: Now, v: Vent, high: number) {
  const { t } = n;
  for (let i = 0; i < BUBBLES; i++) {
    const a = hash(i, 1, 421);
    const b = hash(i, 2, 421);
    const u = ((t * (1.5 + 0.7 * a)) / high + b) % 1;
    const wide = 0.25 + 0.75 * u;
    const size = (0.1 + 0.26 * a * a + 0.16 * u) * min(1, u * high * 2, (1 - u) * high * 3 + 0.3);
    const k = a * TAU + 0.5 * sin(t * 1.1 + i);
    const x = v.x + cos(k) * wide * (0.3 + 0.7 * b) + 0.1 * sin(t * 4 + i * 2);
    const z = v.z + sin(k) * wide * (0.3 + 0.7 * b);
    n.motes.add(x, v.y + u * high, z, size * 1.12, size, 0.8, 0.97, 1, 0.34, 0.8);
  }
}
function drawBoil(n: Now, v: Vent) {
  const { t } = n;
  for (let i = 0; i < BOILS; i++) {
    const a = hash(i, 3, 421);
    const u = (t * (0.5 + 0.4 * a) + a * 7) % 1;
    const k = i * 2.4 + floor(t * (0.5 + 0.4 * a) + a * 7);
    const r = 0.25 + 0.75 * hash(i, 4, 421);
    const size = 0.42 * sin(u * Math.PI);
    n.motes.add(v.x + cos(k) * r, v.top + 0.02, v.z + sin(k) * r, size, size * 0.5, 0.92, 1, 1, 0.12, 1);
  }
}

/** What comes out of the chimneys: black, thick at the bottom, and carried off a little as it goes up. */
export function drawSmoke(n: Now, q: Place, level: number) {
  const { t, soft } = n;
  if (Math.hypot(q.x - n.x, q.y - n.y, q.z - n.z) > SMOKE || !n.inView(q.x, q.y + 2.5, q.z, 4)) return;
  const high = min(5, level - 0.2 - q.y);
  if (high <= 0) return;
  soft.light = DAY;
  for (let i = 0; i < PUFFS; i++) {
    const u = (t * 0.2 + i / PUFFS + Math.abs(q.x) * 0.37) % 1;
    const a = i * 2.4 + t * 0.3;
    const s = (0.45 + 1.6 * u) * q.r * 2.2 * min(1, u * 8) * (1 - u) ** 0.6;
    const x = q.x + 0.5 * u * sin(t * 0.5 + i * 2.4) + 1.1 * u * u;
    const z = q.z + 0.5 * u * cos(t * 0.4 + i * 2.4);
    soft.rig
      .reset()
      .move(x, q.y + u * high, z)
      .ry(a)
      .rx(a * 0.6)
      .box(s, s, s, i % 3 ? '#17141d' : '#2b2633');
  }
}
