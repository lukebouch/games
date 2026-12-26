// The parachute: over someone coming down, and in a heap on the ground where they landed.
import type { Rig } from '../../kit/three/rig.ts';
import { clamp, lerp } from '../../kit/math.ts';
import { C, tint } from '../../engine/look.ts';
import type { World } from '../../engine/world.ts';
import { cast, overlaps, wadeDepth } from '../../engine/world.ts';
import type { Air } from './canopy.ts';
import type { Chute } from './protocol.ts';

/** How it is held, as canopy.ts has it. */
export type Shape = Pick<Air, 'open' | 'head' | 'nose' | 'bank' | 'left' | 'right'>;
/**
 * Cells side by side, how far over the jumper's chest they are, how far round from one end to the other, and how deep
 * each is from nose to tail.
 */
const CELLS = 9;
const LINES = 6.2;
const ROUND = 1.2;
const STEP = ROUND / CELLS;
const DEEP = 2.7;
const WIDE = STEP * LINES;
const ROPE = '#efe6cf';
const STRAP = '#2d3142';
/** What one is sewn from: CELLS strips side by side, each with a front, a middle and a back. */
export type Cloth = {
  /** The colour of the strip `i` from the left at its front, middle or back, 0 to 2. */
  patch(i: number, j: number, c: string): string;
  /** How much longer its back is than most. */ tail?(i: number): number;
  /** Whatever is sewn onto it, `w` wide, from its middle. See canopies.ts for how high it has to be to show from below as well. */ sewn?(
    r: Rig,
    i: number,
    w: number,
    c: string,
  ): void;
  /** Whatever trails from the end of its back. */ hem?(r: Rig, i: number, w: number, c: string, now: number): void;
};
/** Whose it is shows from any side: their colour, with cream between. */
export const PLAIN: Cloth = { patch: (i, _, c) => (i === 2 || i === 6 ? C.cream : i === 4 ? C.yellow : c) };
const smooth = (u: number) => u * u * (3 - 2 * u);
const chance = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

/** Turns a rig at the ground to a jumper's chest, leaning as they do. */
export const hung = (r: Rig, x: number, y: number, z: number, a: Shape) =>
  r.reset().move(x, y, z).ry(a.head).rx(a.nose).rz(-a.bank);

/** From the jumper's chest, `now` for how it flaps as it fills. */
export function canopy(r: Rig, a: Shape, c: string, now: number, cloth = PLAIN) {
  const o = a.open;
  const wide = 0.12 + 0.88 * smooth(clamp((o - 0.15) / 0.85, 0, 1));
  const up = LINES * smooth(clamp(o * 3.2, 0.1, 1));
  const flap = 1 - smooth(o);
  const dark = tint(c, 0.45);
  for (let i = 0; i < CELLS; i++) {
    const at = (i - (CELLS - 1) / 2) * STEP * wide;
    const w = WIDE * wide + 0.03;
    const pulled = i < 4 ? a.left : i > 4 ? a.right : Math.min(a.left, a.right);
    const end = cloth.patch(i, 2, c);
    const long = DEEP * 0.27 * (cloth.tail?.(i) ?? 1);
    const odd = (i & 1) * 0.03;
    r.push().rz(-at).move(0, up, 0);
    if (flap > 0.02) r.rx(Math.sin(now * 37 + i * 2.1) * 0.35 * flap).rz(Math.sin(now * 29 + i * 1.3) * 0.2 * flap);
    // An open mouth at the front, thick behind that and thin at the back, where the brakes pull it down.
    r.box(w * 0.9, 0.3, 0.1, dark, 0, 0.02, -DEEP * 0.46);
    r.box(w, 0.44 - odd, DEEP * 0.4, cloth.patch(i, 0, c), 0, 0.05, -DEEP * 0.26).box(
      w,
      0.32 - odd,
      DEEP * 0.32,
      cloth.patch(i, 1, c),
      0,
      0.02,
      DEEP * 0.1,
    );
    if (wide > 0.5) cloth.sewn?.(r, i, w, c);
    r.push()
      .move(0, 0, DEEP * 0.25)
      .rx(-0.05 - 0.75 * pulled)
      .box(w, 0.17 - odd * 0.5, long, end === c ? tint(c, 0.82) : end, 0, 0, long / 2 - DEEP * 0.015);
    if (cloth.hem && wide > 0.5) cloth.hem(r.move(0, 0, long - DEEP * 0.015), i, w, c, now);
    r.pop();
    if (i === 0 || i === CELLS - 1)
      r.box(0.05, 0.75, DEEP * 0.55, tint(c, 0.7), ((i ? 1 : -1) * w) / 2, -0.35, -DEEP * 0.12);
    r.pop();
  }
  lines(r, a, wide, up, Math.sin(now * 3) * 0.02);
  // The slider, which rides down the lines as it fills.
  r.box(0.72 * (1.4 - 0.4 * o), 0.03, 0.3, c, 0, lerp(up * 0.85, 1.75, smooth(o)), 0);
}
/**
 * Four straps from the shoulders, lines from those to every other cell, and one to each end of the back for the brakes.
 * The wing is `up` over the shoulders and `wide` of its full width.
 */
function lines(r: Rig, a: Shape, wide: number, up: number, sway: number) {
  for (const s of [-1, 1]) {
    const x = s * 0.27;
    const top = Math.min(1.1, up * 0.5);
    for (const z of [-0.1, 0.12]) r.limb(x, 0.1, z * 0.6, x * 1.15, top, z, 0.022, STRAP);
    for (let k = 0; k < 3; k++) {
      const at = s * (k * 2 + (k ? 0 : 0.6)) * STEP * wide;
      const lx = Math.sin(at) * up;
      const ly = Math.cos(at) * up - 0.18;
      for (const z of [-1, 1]) r.limb(x * 1.15, top, z * 0.11, lx, ly, z * DEEP * (z < 0 ? 0.34 : 0.2), 0.016, ROPE);
    }
    const end = s * 3.6 * STEP * wide;
    const pulled = s < 0 ? a.left : a.right;
    if (a.open > 0.3)
      r.limb(
        s * 0.42,
        0.62 - 0.75 * pulled,
        -0.1,
        Math.sin(end) * up + sway,
        Math.cos(end) * up - 0.2 - pulled * 0.5,
        DEEP * 0.42,
        0.016,
        C.yellow,
      );
  }
}

/** A piece of one lying on the ground: where it came from over the jumper, and where and how it lies. */
type Scrap = {
  cell: number;
  along: number;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  yaw: number;
  tip: number;
  roll: number;
};
export type Heap = {
  by: number;
  x: number;
  y: number;
  z: number;
  from: Shape;
  scraps: Scrap[];
  lines: [x: number, y: number, z: number][];
};

/** The ground, a floor or the top of the water there, near how high `y` is. */
function floorAt(w: World, x: number, y: number, z: number) {
  const h = cast(w, x, y + 1.6, z, 0, -1, 0, 60);
  const g = h ? h.y : y;
  return g + wadeDepth(w, x, g, z);
}
/** Works out how it lies: a little ahead of where they landed, over whatever is there, and up against any wall. */
export function heap(w: World, { by, p: [x, y, z], yaw }: Chute, from: Shape | null): Heap {
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  const scraps: Scrap[] = [];
  for (let i = 0; i < CELLS; i++) {
    for (let j = 0; j < 3; j++) {
      const n = by * 31 + i * 3 + j;
      const side = (i - 4) * 0.68 + (chance(n) - 0.5) * 0.35;
      const ahead = 4.6 + (1 - j) * 0.8 + Math.cos((i - 4) * 0.5) * 0.7 + (chance(n + 0.3) - 0.5) * 0.4;
      // As far that way as there is room for it.
      const dx = c * side - s * ahead;
      const dz = -s * side - c * ahead;
      const l = Math.hypot(dx, dz);
      const hit = cast(w, x, y + 1.5, z, dx / l, 0, dz / l, l + 0.3);
      let k = hit ? Math.max(0, hit.dist - 0.4) / l : 1;
      while (
        k > 0 &&
        overlaps(w, x + dx * k - 0.1, y + 1.4, z + dz * k - 0.1, x + dx * k + 0.1, y + 1.6, z + dz * k + 0.1)
      )
        k = Math.max(0, k - 0.1);
      const fold = chance(n + 0.6);
      const h = 0.07 + 0.2 * fold * fold;
      const px = x + dx * k;
      const pz = z + dz * k;
      // Close by where it bunches up.
      scraps.push({
        cell: i,
        along: j,
        x: px,
        z: pz,
        y: floorAt(w, px, y, pz) + h / 2 + 0.012 * (n % 7) + (1 - k) * 0.25 * fold,
        w: 0.8 + 0.12 * fold,
        h,
        d: 0.98,
        yaw: yaw + (chance(n + 0.1) - 0.5) * 0.5,
        tip: (chance(n + 0.2) - 0.5) * 0.14,
        roll: (chance(n + 0.4) - 0.5) * 0.18,
      });
    }
  }
  const lines = [0, 2, 4, 6, 8].map(i => {
    const q = scraps[i * 3 + 2];
    return [q.x, q.y, q.z] as [number, number, number];
  });
  return { by, x, y, z, from: from ?? { open: 1, head: yaw, nose: 0, bank: 0, left: 1, right: 1 }, scraps, lines };
}
/** Seconds from landing until it is all down. */
export const SETTLE = 2.2;
/** `t` seconds after they landed. The air goes out of it, and it comes down ahead of them from the front. */
export function lying(r: Rig, q: Heap, c: string, t: number, cloth = PLAIN) {
  const { head, bank } = q.from;
  const sh = Math.sin(head);
  const ch = Math.cos(head);
  for (const [n, p] of q.scraps.entries()) {
    const late = 0.1 * p.along + 0.05 * Math.abs(p.cell - 4);
    const u = clamp((t - late) / (SETTLE - 0.45), 0, 1);
    const s = cloth.patch(p.cell, p.along, c);
    const shown = n % 5 === 3 && s === c ? tint(c, 0.86) : s;
    if (u >= 1) {
      r.reset().move(p.x, p.y, p.z).ry(p.yaw).rx(p.tip).rz(p.roll).box(p.w, p.h, p.d, shown);
      continue;
    }
    const at = (p.cell - (CELLS - 1) / 2) * STEP + bank * (1 - u);
    const side = Math.sin(at) * LINES;
    const up = Math.cos(at) * LINES + 1.25;
    const along = ((p.along - 1) * DEEP) / 3;
    // Forward at once and down slowly, then faster as it empties.
    const f = smooth(Math.min(1, u * 1.25));
    const down = u * u * (1.6 - 0.6 * u);
    const billow = Math.sin(u * Math.PI) * 0.3;
    const x = lerp(q.x + ch * side + sh * along, p.x, f);
    const z = lerp(q.z - sh * side + ch * along, p.z, f);
    r.reset()
      .move(x, lerp(q.y + up, p.y, down) + billow * Math.sin(t * 6 + p.cell * 0.7), z)
      .ry(head + (p.yaw - head) * u)
      .rx(p.tip * u - billow * 0.7 * Math.sin(t * 5 + p.cell * 0.5 + p.along))
      .rz(-at * (1 - u) + p.roll * u + billow * 0.5 * Math.sin(t * 5 + p.cell * 0.7));
    r.box(
      lerp(WIDE + 0.03, p.w, u) + billow * 0.5,
      lerp(0.36, p.h, u) - billow * 0.5,
      lerp(DEEP / 3 + 0.04, p.d, u) + billow * 0.6,
      shown,
    );
  }
  if (t < SETTLE) return;
  for (const [x, y, z] of q.lines) {
    if (Math.abs(y - q.y) < 0.8) r.reset().limb(q.x, q.y + 0.05, q.z, x, y, z, 0.02, ROPE);
  }
  // The harness, stepped out of.
  r.reset()
    .move(q.x, q.y + 0.07, q.z)
    .ry(head + 0.4)
    .box(0.5, 0.14, 0.34, STRAP)
    .box(0.34, 0.12, 0.2, c, 0, 0.1, 0);
}
