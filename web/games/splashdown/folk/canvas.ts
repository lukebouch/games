// What Ottoline is painting: whatever really is in front of her, seen from where she stands, a dab at a time and in about as much detail as she can be bothered with.
import type { Rig } from '../../../kit/three/rig.ts';
import { cast, waterAt, type World } from '../../paintball/world.ts';
import { EASEL } from './props.ts';

/** Dabs across and down, and how much of what is in front of her fits on it: the tangent of half of it, side to side. */
export const ACROSS = 22, DOWN = 16;
const WIDE = 0.68, HIGH = WIDE * DOWN / ACROSS, FAR = 130, BARE = '#f4eddc', SKIN = '#f0c9a0';
/** How dark each side of a thing is painted: its top, then those that face east or west, then north or south. */
const TOP = 1, EAST = 0.74, NORTH = 0.86;
/** Every dab once, in an order that has no order to it. This has no factor in common with how many there are. */
const STEP = 97, ALL = ACROSS * DOWN;
/** Somebody in front of her, by their feet. */
export type Sitter = { x: number; y: number; z: number; c: string };

const part = (c: string, i: number) => parseInt(c.length === 4 ? c[i] + c[i] : c.slice(1 + i * 2, 3 + i * 2), 16);
/** Out of the tubes she has, so that there are only so many colours, `shade` dark and `far` of the way to the colour of the air. */
function mix(c: string, shade: number, air: string, far: number) {
  let out = '#';
  for (let i = 0; i < 3; i++) { const a = part(c, i) * shade, n = a + (part(air, i) * shade - a) * far; out += Math.max(0, Math.min(255, Math.round(n / 17) * 17)).toString(16).padStart(2, '0'); }
  return out;
}

export class Canvas {
  readonly dabs: string[] = Array.from({ length: ALL }, () => BARE);
  private next = 0;
  /** `n` more dabs, `light` being how light a day it is. */
  paint(w: World, at: { x: number; y: number; z: number; yaw: number }, sitters: readonly Sitter[], light: number, n: number) {
    const s = Math.sin(at.yaw), c = Math.cos(at.yaw), ey = at.y + 1.62, { sky, fog, shallow } = w.palette;
    for (let q = 0; q < n; q++) {
      const i = this.next = (this.next + STEP) % ALL, col = i % ACROSS, row = Math.floor(i / ACROSS);
      const u = ((col + 0.5) / ACROSS * 2 - 1) * WIDE, v = (1 - (row + 0.5) / DOWN * 2) * HIGH - 0.06, l = Math.sqrt(1 + u * u + v * v);
      // Ahead is (-sin, -cos), and to her right (cos, -sin).
      const dx = (-s + c * u) / l, dy = v / l, dz = (-c - s * u) / l, h = cast(w, at.x, ey, at.z, dx, dy, dz, FAR);
      let far = h ? h.dist : FAR, paint: string;
      if (!h) paint = mix(sky, light, fog, 1 - Math.min(1, Math.max(0, v / HIGH) * 1.3));
      else {
        const wet = waterAt(w, h.x, h.y + 0.02, h.z), cap = w.terrain.cap[Math.max(0, Math.min(w.d - 1, Math.floor(h.z + w.d / 2 - h.nz * 0.1))) * w.w + Math.max(0, Math.min(w.w - 1, Math.floor(h.x + w.w / 2 - h.nx * 0.1)))];
        paint = mix(wet !== undefined ? shallow : h.box >= 0 ? w.boxes[h.box]?.c ?? cap : cap ?? '#8fcb57', light * (wet !== undefined || h.ny ? TOP : h.nx ? EAST : NORTH) * (1 + ((i * 31 % 7) - 3) * 0.022), fog, Math.min(0.75, h.dist / FAR));
      }
      for (const p of sitters) {
        const x = p.x - at.x, z = p.z - at.z, d = -s * x - c * z, side = c * x - s * z;
        if (d < 1 || d > far * (1 / l) + 0.5) continue;
        // Never thinner than a dab, or she would miss them out.
        const across = Math.abs(side / d - u) * d, y = ey + v * d - p.y, thin = Math.max(0.36, WIDE / ACROSS * d * 1.05);
        if (across > thin || y < -0.05 || y > Math.max(2.05, WIDE / ACROSS * d * 3)) continue;
        far = d * l;
        paint = mix(y > 1.72 ? p.c : y > 1.42 ? SKIN : y > 0.7 ? p.c : '#3a4256', light * (side / d > u ? 1 : 0.9), fog, Math.min(0.4, d / FAR));
      }
      this.dabs[i] = paint;
    }
  }
  /** On its easel, with the rig at its middle (props.ts onEasel). `n` dabs become one from a way off. */
  draw(r: Rig, n: number) {
    const { w, h } = EASEL, a = w / ACROSS, b = h / DOWN;
    r.box(w + 0.03, h + 0.03, 0.045, BARE);
    for (let y = 0; y < DOWN; y += n) for (let x = 0; x < ACROSS;) {
      const mid = Math.min(DOWN - 1, y + (n >> 1)) * ACROSS, c = this.dabs[mid + Math.min(ACROSS - 1, x + (n >> 1))];
      let to = x + n;
      while (to < ACROSS && this.dabs[mid + Math.min(ACROSS - 1, to + (n >> 1))] === c) to += n;
      const end = Math.min(ACROSS, to), high = Math.min(DOWN, y + n) - y;
      r.box((end - x) * a, high * b, 0.02, c, (x + end) / 2 * a - w / 2, h / 2 - (y + high / 2) * b, 0.03);
      x = end;
    }
  }
}
