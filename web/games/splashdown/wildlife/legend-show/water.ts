// What goes out from a legend over the ground and the water: the ring of its stamp, its jet, and its wake.
import { clamp01, mix } from '../bones.ts';
import { BLOWS, JET, RING, RINGS, WIND } from '../legends.ts';
import { SPRAY, type Scene } from './scene.ts';

/** Water with the sun in it. */
const WET = new Float32Array([0.85, 0.95, 1, 1]);
const RING_OF = 34;
/** How far from level a ring still goes on, in metres. */
const LEVEL = 3.4;
export function ring(c: Scene) {
  const { at, r } = c;
  const far = (c.into - WIND.stamp) * RING;
  if (far <= 0 || far > RINGS) return;
  const k = 1 - (far / RINGS) * 0.55;
  const spray = SPRAY[c.kind];
  const wide = ((far * Math.PI * 2) / RING_OF) * 1.05;
  for (let i = 0; i < RING_OF; i++) {
    const a = (i * Math.PI * 2) / RING_OF;
    const x = at.x + Math.sin(a) * far;
    const z = at.z + Math.cos(a) * far;
    const y = c.top(x, z);
    if (Math.abs(y - at.y) > LEVEL) continue;
    const high = (0.75 + ((i * 7) % 5) * 0.12) * k;
    r.reset()
      .move(x, y, z)
      .ry(a)
      .up(wide, high, 0.7, spray[i & 1])
      .up(wide * 0.7, high * 0.6, 1.5, spray[1 - (i & 1)], 0, 0, -0.3);
  }
}

const JETS = 30;
/** What it breathed in, coming out. */
export function jet(c: Scene) {
  const { act, at, r, boxes } = c;
  const u = c.into - WIND.spout;
  if (u < 0 || u > BLOWS + 0.35) return;
  boxes.light = WET;
  const all = act[5] / 10;
  const front = Math.min(all, u * JET);
  const back = Math.max(0, (u - BLOWS) * JET);
  const big = c.k.big;
  const out = 3.7 * big;
  const y0 = at.y + 4.1 * big;
  const x0 = at.x + at.dx * out;
  const z0 = at.z + at.dz * out;
  const end = c.top(at.x + (at.dx * act[5]) / 10, at.z + (at.dz * act[5]) / 10) + 0.9;
  const eye = c.field.cam.position;
  const yaw = Math.atan2(-at.dx, -at.dz);
  const now = c.s.now();
  for (let i = 0; i < JETS; i++) {
    const l = out + ((i + ((now * 9) % 1)) / JETS) * (all - out);
    if (l > front || l < back) continue;
    const f = (l - out) / Math.max(1, all - out);
    const y = mix(y0, end, f * f * 0.75 + f * 0.25);
    const wide = 0.45 + f * 1.5;
    const j = Math.sin(i * 5.3 + now * 31) * 0.12 * (1 + f);
    const x = x0 + at.dx * (l - out) - at.dz * j;
    const z = z0 + at.dz * (l - out) + at.dx * j;
    // Whoever is in the middle of it can still see out.
    if ((x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2 < (2 + wide) ** 2) continue;
    r.reset()
      .move(x, y + j * 0.5, z)
      .ry(yaw)
      .rx(-0.12 * f)
      .rz(i * 0.7 + now * 6)
      .box(wide, wide * 0.8, (all / JETS) * 1.35, i % 3 ? '#bfe6f7' : '#f2fbff');
  }
  boxes.light = c.light;
}

/** Rings on the water round it, and a V behind it when it goes anywhere. */
export function wake(c: Scene) {
  const { at, d, r } = c;
  const y = c.top(at.x, at.z) + 0.04;
  const go = clamp01(at.v / 3);
  const now = c.s.now();
  for (let i = 0; i < 12; i++) {
    if (go > 0.1) {
      const u = (now * 0.35 + i / 12) % 1;
      const side = i & 1 ? 1 : -1;
      const back = 2 + u * 13;
      r.reset()
        .move(d.x, y, d.z)
        .ry(d.yaw)
        .move(side * (1 + back * 0.36), 0, back - 2)
        .ry(side * 0.34)
        .box(0.34, 0.03, 1.9 * go * (1 - u * 0.5), i % 3 ? '#e6f6fc' : '#b5deee');
      continue;
    }
    const a = (i * Math.PI) / 6;
    const far = 2.4 + ((now * 0.8 + (i & 1) * 1.6) % 3.2);
    r.reset()
      .move(d.x + Math.sin(a) * far, y, d.z + Math.cos(a) * far * 1.2)
      .ry(a)
      .box(1.1, 0.025, 0.12, '#cfeaf5');
  }
}
