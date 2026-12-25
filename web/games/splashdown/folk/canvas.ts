// What Ottoline is painting: whatever really is in front of her, seen from where she stands, a dab at a time and in
// about as much detail as she can be bothered with.
import type { Rig } from '../../../kit/three/rig.ts';
import { cast, waterAt, type World } from '../../../engine/world.ts';
import type { Place } from './homes.ts';
import { EASEL } from './props/easel.ts';

/**
 * Dabs across and down, and how much of what is in front of her fits on it: the tangent of half of it, side to side.
 */
export const ACROSS = 22;
export const DOWN = 16;
const WIDE = 0.68;
const HIGH = (WIDE * DOWN) / ACROSS;
const FAR = 130;
/** How high her eyes are, in metres. */
const EYE = 1.62;
const BARE = '#f4eddc';
const SKIN = '#f0c9a0';
/** How dark each side of a thing is painted: its top, then those that face east or west, then north or south. */
const TOP = 1;
const EAST = 0.74;
const NORTH = 0.86;
/** Every dab once, in an order that has no order to it. This has no factor in common with how many there are. */
const STEP = 97;
const ALL = ACROSS * DOWN;
/** Somebody in front of her, by their feet. */
export type Sitter = { x: number; y: number; z: number; c: string };

const part = (c: string, i: number) => parseInt(c.length === 4 ? c[i] + c[i] : c.slice(1 + i * 2, 3 + i * 2), 16);
/**
 * Out of the tubes she has, so that there are only so many colours, `shade` dark and `far` of the way to the colour of
 * the air.
 */
function mix(c: string, shade: number, air: string, far: number) {
  let out = '#';
  for (let i = 0; i < 3; i++) {
    const a = part(c, i) * shade;
    const n = a + (part(air, i) * shade - a) * far;
    out += Math.max(0, Math.min(255, Math.round(n / 17) * 17))
      .toString(16)
      .padStart(2, '0');
  }
  return out;
}

/** The way one dab looks, across and up from straight ahead, how long that makes it, and how far there is to be seen. */
const glance = { u: 0, v: 0, l: 1, far: FAR };
type Hit = NonNullable<ReturnType<typeof cast>>;
const skyAt = ({ palette: { sky, fog } }: World, light: number, v: number) =>
  mix(sky, light, fog, 1 - Math.min(1, Math.max(0, v / HIGH) * 1.3));
/** What of the island is there, no two dabs of it quite the same. */
function landscape(w: World, hit: Hit, light: number, i: number): string {
  const { fog, shallow } = w.palette;
  const isWet = waterAt(w, hit.x, hit.y + 0.02, hit.z) !== undefined;
  const shade = isWet ? TOP : shadeOf(hit);
  const color = isWet ? shallow : colorOf(w, hit);
  return mix(color, light * shade * (1 + (((i * 31) % 7) - 3) * 0.022), fog, Math.min(0.75, hit.dist / FAR));
}
function shadeOf({ nx, ny }: Hit): number {
  if (ny) return TOP;
  return nx ? EAST : NORTH;
}
function colorOf(w: World, hit: Hit): string {
  const row = Math.max(0, Math.min(w.d - 1, Math.floor(hit.z + w.d / 2 - hit.nz * 0.1)));
  const col = Math.max(0, Math.min(w.w - 1, Math.floor(hit.x + w.w / 2 - hit.nx * 0.1)));
  const ground = w.terrain.cap[row * w.w + col];
  return (hit.box >= 0 ? (w.boxes[hit.box]?.c ?? ground) : ground) ?? '#8fcb57';
}
/** The nearest of those in front of her who is there, if anybody is. */
function portrait(w: World, at: Place, sitters: readonly Sitter[], light: number): string | null {
  const { u, v, l, far } = glance;
  const s = Math.sin(at.yaw);
  const c = Math.cos(at.yaw);
  let near = far;
  let paint: string | null = null;
  for (const p of sitters) {
    const x = p.x - at.x;
    const z = p.z - at.z;
    const d = -s * x - c * z;
    const side = c * x - s * z;
    if (d < 1 || d > near * (1 / l) + 0.5) continue;
    // Never thinner than a dab, or she would miss them out.
    const across = Math.abs(side / d - u) * d;
    const y = at.y + EYE + v * d - p.y;
    const thin = Math.max(0.36, (WIDE / ACROSS) * d * 1.05);
    if (across > thin || y < -0.05 || y > Math.max(2.05, (WIDE / ACROSS) * d * 3)) continue;
    near = d * l;
    paint = mix(wears(p, y), light * (side / d > u ? 1 : 0.9), w.palette.fog, Math.min(0.4, d / FAR));
  }
  return paint;
}
/** What colour somebody is, that high up. */
function wears({ c }: Sitter, y: number): string {
  if (y > 1.72) return c;
  if (y > 1.42) return SKIN;
  return y > 0.7 ? c : '#3a4256';
}

export class Canvas {
  readonly dabs: string[] = Array.from({ length: ALL }, () => BARE);
  private next = 0;
  /** `n` more dabs, `light` being how light a day it is. */
  paint(w: World, at: Place, sitters: readonly Sitter[], light: number, n: number) {
    const s = Math.sin(at.yaw);
    const c = Math.cos(at.yaw);
    for (let k = 0; k < n; k++) {
      const i = (this.next = (this.next + STEP) % ALL);
      const col = i % ACROSS;
      const row = Math.floor(i / ACROSS);
      const u = (((col + 0.5) / ACROSS) * 2 - 1) * WIDE;
      const v = (1 - ((row + 0.5) / DOWN) * 2) * HIGH - 0.06;
      const l = Math.sqrt(1 + u * u + v * v);
      // Ahead is (-sin, -cos), and to her right (cos, -sin).
      const hit = cast(w, at.x, at.y + EYE, at.z, (-s + c * u) / l, v / l, (-c - s * u) / l, FAR);
      const behind = hit ? landscape(w, hit, light, i) : skyAt(w, light, v);
      glance.u = u;
      glance.v = v;
      glance.l = l;
      glance.far = hit ? hit.dist : FAR;
      this.dabs[i] = portrait(w, at, sitters, light) ?? behind;
    }
  }
  /** On its easel, with the rig at its middle (props/easel.ts). `n` dabs become one from a way off. */
  draw(r: Rig, n: number) {
    const { w, h } = EASEL;
    const a = w / ACROSS;
    const b = h / DOWN;
    r.box(w + 0.03, h + 0.03, 0.045, BARE);
    for (let y = 0; y < DOWN; y += n) {
      for (let x = 0; x < ACROSS;) {
        const mid = Math.min(DOWN - 1, y + (n >> 1)) * ACROSS;
        const c = this.dabs[mid + Math.min(ACROSS - 1, x + (n >> 1))];
        let to = x + n;
        while (to < ACROSS && this.dabs[mid + Math.min(ACROSS - 1, to + (n >> 1))] === c) to += n;
        const end = Math.min(ACROSS, to);
        const high = Math.min(DOWN, y + n) - y;
        r.box((end - x) * a, high * b, 0.02, c, ((x + end) / 2) * a - w / 2, h / 2 - (y + high / 2) * b, 0.03);
        x = end;
      }
    }
  }
}
