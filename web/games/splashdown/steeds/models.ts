// What the animals people ride look like, and what is on their backs. The bison and the moose are the wild ones (wildlife/beasts.ts), and the dolphin is one of those out at sea, so that a tame one is the same animal with a blanket on. How anything on four legs walks is in wildlife/bones.ts.
import type { Frame, Rig } from '../../../kit/three/rig.ts';
import { dolphin } from '../sea/life-models.ts';
import { INK, SIDES, beast, blocks, coat, ears, egg, eyes, leg, mix, nowAndThen, rock, rocking, stem, stride, strideOf, type Block, type Bones, type Pose } from '../wildlife/bones.ts';
import { LEADER, PLAIN } from '../wildlife/kinds.ts';
import { animal } from '../wildlife/models.ts';
import { RAIL, SPEC, type Name } from './kinds.ts';

/** What a steed's model needs besides: which coat it has, how far it has drawn in or sat down, 0 to 1, whether somebody is on it, and how far it bends as it swims. */
export type Look = Pose & { tilt: number; fur: number; tucked: number; ridden: boolean; flex: number };
const LEATHER = '#7d4a26', DARK = '#54301b', BRASS = '#e8b83a', CREAM = '#f7ecd2', HOOF = '#33303a', IRON = '#a9b0bc';

/** Where the bit is on either side of its mouth, in the world, for the reins to run back from. */
const BIT: readonly [Frame, Frame] = [new Float64Array(12), new Float64Array(12)], FLAT = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
const mark = (r: Rig, i: number, x: number, y: number, z: number) => { r.push().move(x, y, z); BIT[i].set(r.m); r.pop(); };
/** A rein from each side of the bit to where a hand would have them. */
function reins(r: Rig, x: number, y: number, z: number, c: string) {
  r.push().move(x, y, z);
  const hx = r.m[9], hy = r.m[10], hz = r.m[11], k = Math.hypot(r.m[0], r.m[1], r.m[2]);
  r.m.set(FLAT);
  // They hang a little in the middle.
  for (const b of BIT) { const mx = (b[9] + hx) / 2, my = (b[10] + hy) / 2 - 0.07 * k, mz = (b[11] + hz) / 2; r.limb(b[9], b[10], b[11], mx, my, mz, 0.028 * k, c).limb(mx, my, mz, hx, hy, hz, 0.028 * k, c); }
  r.pop();
}

// ---- Horses
type Hide = { hide: string; back: string; mane: string; shin: string; nose: string; face: 'blaze' | 'star' | null; blanket: string; trim: string; spots?: string; dapple?: string };
/** Bay, palomino, dapple grey, black, chestnut and pinto. */
const HIDES: readonly Hide[] = [
  { hide: '#b0682f', back: '#b0682f', mane: '#2b2024', shin: '#352529', nose: '#5b3626', face: 'star', blanket: '#d9662f', trim: '#ffcf3f' },
  { hide: '#efc070', back: '#efc070', mane: '#fff6e0', shin: '#efc070', nose: '#c08c4c', face: 'blaze', blanket: '#2f86a9', trim: '#fff1d0' },
  { hide: '#c3c7d1', back: '#c3c7d1', mane: '#5d6373', shin: '#5d6373', nose: '#5d6373', face: null, blanket: '#7a4fb5', trim: '#ffd23f', dapple: '#eef0f5' },
  { hide: '#33313d', back: '#33313d', mane: '#1f1c25', shin: '#f4f0ea', nose: '#1f1c25', face: 'star', blanket: '#1fa58f', trim: '#fff1d0' },
  { hide: '#8a4a28', back: '#8a4a28', mane: '#e9a05a', shin: '#fff4e2', nose: '#5b2e1c', face: 'blaze', blanket: '#2f6f8f', trim: '#ffffff' },
  { hide: '#f8f1e2', back: '#f8f1e2', mane: '#6d3d25', shin: '#f8f1e2', nose: '#e8b0a0', face: null, blanket: '#3d9a4c', trim: '#ffe08a', spots: '#8a4a28' },
];
const HIP = SPEC.horse.hip;
function horseOf(h: Hide): Bones {
  // Patches that stand a little proud of its hide, on both sides at once.
  const patch: Block[] = !h.spots ? [] : [egg(0.66, 0.6, 0.62, h.spots, 0.02, 0.36, -0.68), egg(0.7, 0.62, 0.6, h.spots, -0.02, 0.36, 0.5)];
  if (h.dapple) for (let i = 0; i < 4; i++) for (const s of SIDES) patch.push(egg(0.05, 0.13 - i % 2 * 0.03, 0.15 - i % 2 * 0.04, h.dapple, s * 0.3, 0.42 - i * 5 % 4 * 0.07, 0.32 + i * 0.15, 0));
  return {
    hip: HIP, fore: 0.7, hind: 0.7, out: 0.18, thick: 0.19, thin: 0.095, hoof: [0.13, 0.19], legs: [h.hide, h.shin, HOOF], haunch: [h.back, 1.85],
    neck: { y: 0.38, z: -0.74, long: 0.8, up: 0.86, w: 0.24, h: 0.42, c: h.hide }, slim: 0.56, low: 0.7, rears: true, size: [2.6, 0.72, 2.2],
    // Deep in the chest, round behind, and flat along its back for the saddle.
    skin: [egg(0.62, 0.86, 0.9, h.hide, 0, 0.21, -0.6), [0.62, 0.68, 1.56, h.hide, 0, 0.26, 0.04], egg(0.7, 0.8, 0.94, h.hide, 0, 0.24, 0.54)],
    trim: patch,
    mane(r, long, p) {
      const flows = p.go * p.gait * 0.16;
      // Down one side of its neck, in locks that lift as it goes.
      r.ball(0.1, 0.3, long * 1.15, h.mane, 0, 0.21, -long / 2 + 0.04);
      if (p.far < 2) for (let i = 0; i < 3; i++) r.push().move(0.1, 0.27, -long * (0.12 + i * 0.3)).rz(0.12 + flows).rx(-flows * 2).ball(0.08, 0.5 - i * 0.07, long * 0.36, h.mane, 0.01, -0.15, 0).pop();
    },
    head(r, p) {
      const toss = p.act === 4 ? Math.sin(p.rest * 13) * 0.16 : 0;
      r.rx(-0.42 + p.go * p.gait * 0.13 + toss).ball(0.29, 0.38, 0.5, h.hide, 0, 0.03, -0.08).push().move(0, 0, -0.12); stem(r, 0.24, 0.29, 0.56, h.hide, 0.72); r.pop().ball(0.215, 0.22, 0.25, h.nose, 0, -0.04, -0.62);
      if (h.spots) r.ball(0.3, 0.34, 0.34, h.spots, 0, 0.07, -0.02);
      if (h.face === 'blaze') r.push().move(0, 0.13, -0.36).rx(0.12).pill(0.1, 0.06, 0.52, '#fffaf0').pop(); else if (h.face) r.ball(0.12, 0.08, 0.13, '#fffaf0', 0, 0.165, -0.24);
      if (p.far > 1) return;
      // The bridle, and the bit in its mouth.
      r.soft(0.235, 0.275, 0.05, DARK, 0, -0.02, -0.5, 0.7).push().move(0, 0.05, 0.02).rx(0.12).soft(0.3, 0.4, 0.045, DARK, 0, 0, 0, 0.9).pop();
      for (const s of SIDES) { r.ball(0.04, 0.085, 0.085, BRASS, s * 0.125, -0.06, -0.5); mark(r, s < 0 ? 0 : 1, s * 0.13, -0.08, -0.5); if (!p.far) r.ball(0.05, 0.055, 0.06, INK, s * 0.075, 0, -0.7).pill(0.03, 0.05, 0.44, DARK, s * 0.128, 0.02, -0.26); }
      r.push().move(0, 0.22, -0.1).rx(0.3).ball(0.13, 0.13, 0.36, h.mane, 0, -0.02, -0.06).pop();
      eyes(r, p, 0.262, 0.08, -0.17, 0.09); ears(r, p, 0.08, 0.17, 0, 0.09, 0.22, 0.06, h.hide, null, 0.18, p.alert > 0.5 && p.gait > 1 ? 0.9 : p.gait > 1 ? 0.4 : 0);
    },
    tail(r, p) {
      const runs = p.go * p.gait * 0.5, swish = Math.sin(p.t * 1.7 + p.n) * 0.1 + nowAndThen(p, 5.3, 0.7) * 0.6 * Math.sin(p.t * 7);
      r.move(0, 0.5, 0.9).rx(-0.3 - runs * 0.9).rz(swish * (1 - runs * 0.6)).pill(0.13, 0.44, 0.13, h.mane, 0, -0.14, 0.02).move(0, -0.3, 0.02).rx(0.12 + runs * 0.25 * Math.sin(p.t * 9)).ball(0.22, 0.78, 0.19, h.mane, 0, -0.22, 0);
    },
  };
}
const HORSES = HIDES.map(horseOf);
/** A blanket over its back: how wide, how long and how far down either side, from `y` up to its back. Striped along its edges. */
function blanket(r: Rig, p: Pose, w: number, long: number, y: number, z: number, down: number, c: string, trim: string, mid = trim) {
  // Over the top and down both sides, its edge a band of another colour.
  r.soft(w + 0.02, down + 0.05, long, c, 0, y - down / 2 + 0.025, z, 0.45);
  if (p.far > 1) return;
  r.soft(w + 0.04, 0.1, long + 0.02, trim, 0, y - down + 0.09, z, 0.3);
  if (!p.far) for (const s of SIDES) r.soft(w + 0.035, down * 0.9, 0.07, mid, 0, y - down * 0.4, z + s * long * 0.34, 0.4);
}
const saddles = (h: Hide) => (r: Rig, p: Pose) => {
  blanket(r, p, 0.68, 0.72, 0.6, 0.04, 0.4, h.blanket, h.trim);
  r.soft(0.42, 0.1, 0.5, LEATHER, 0, 0.65, 0.08, 0.7);
  if (p.far > 1) return;
  // The seat between its horn and its back, the flaps, the stirrups and the strap that holds it all on.
  r.push().move(0, 0.7, 0.3).rx(-0.3).pill(0.42, 0.22, 0.09, LEATHER, 0, 0.03, 0).pop().pill(0.28, 0.17, 0.13, LEATHER, 0, 0.7, -0.17).pill(0.07, 0.18, 0.07, DARK, 0, 0.8, -0.2).ball(0.13, 0.07, 0.13, DARK, 0, 0.88, -0.2);
  for (const s of SIDES) {
    r.soft(0.06, 0.38, 0.32, LEATHER, s * 0.36, 0.45, 0.04, 0.9);
    if (!p.far) r.pill(0.035, 0.36, 0.055, DARK, s * 0.39, 0.16, 0).soft(0.13, 0.13, 0.08, IRON, s * 0.41, 0.02, 0, 0.8);
  }
  r.soft(0.645, 0.71, 0.09, DARK, 0, 0.25, -0.2, 1);
  reins(r, 0, 0.86, -0.24, DARK);
};
const TACK = HIDES.map(saddles);

// ---- The wild ones, with something bright on
/** Woven, in one of two patterns, with a roll of bedding behind. */
const WOVEN = [['#d8432f', '#ffd23f', '#fff1d0'], ['#1f8f9e', '#ff8a3c', '#fff1d0']] as const;
const rug = (w: number, long: number, y: number, z: number, down: number, roll: number, pick: number) => (r: Rig, p: Pose) => {
  const [c, trim, mid] = WOVEN[pick];
  blanket(r, p, w, long, y, z, down, c, trim, mid);
  if (p.far > 1) return;
  r.pill(w * 0.74, 0.19, 0.19, trim, 0, y + 0.1, roll);
  if (!p.far) for (const s of SIDES) r.push().move(s * w * 0.22, y + 0.1, roll).rz(Math.PI / 2).can(0.205, 0.05, 0.205, DARK).pop();
};
const BISON_RUG = [rug(1.03, 0.74, 0.84, 0.5, 0.52, 0.98, 0), rug(1.03, 0.74, 0.84, 0.5, 0.52, 0.98, 1)], MOOSE_RUG = rug(0.8, 0.7, 0.79, 0.26, 0.5, 0.72, 1);

// ---- Ostriches
/** Him in black with white plumes, and her in brown. */
const PLUMES = [{ body: '#2f2b35', back: '#2f2b35', wing: '#2f2b35', tip: '#fffaf0', skin: '#f5a99a', bald: '#f5a99a' }, { body: '#a8784a', back: '#a8784a', wing: '#7a5232', tip: '#f3e6cc', skin: '#ecc79a', bald: '#ecc79a' }];
const LEGS = SPEC.ostrich.hip, OSTRICH_SKIN: Block[][] = PLUMES.map(q => [egg(0.82, 0.8, 1.32, q.body, 0, 0.19, 0.02), [0.6, 0.4, 0.8, q.body, 0, 0.38, 0.04]]);
function ostrich(r: Rig, p: Look) {
  const q = PLUMES[p.fur], beat = p.gait, round = p.s / strideOf(LEGS, p.v, beat) * Math.PI * 2, air = p.off > 0, runs = p.go * p.gait * 0.5, y = LEGS - p.tucked * 0.6;
  rock(p, LEGS, beat, round);
  const bob = beat > 1 ? Math.abs(Math.sin(round)) * 0.09 * p.go : rocking.y, sway = beat < 2 ? Math.sin(round) * 0.05 * p.go : 0;
  for (let i = 0; i < 2; i++) {
    const s = SIDES[i], x = s * 0.17, f = stride(p, LEGS, x, 0.02, beat > 1 ? i * 2 : i, beat, beat > 1 ? 0.52 : 0.34);
    let fy = f.y + f.up, fz = 0.02 + f.z;
    if (air) { fy = 0.34 + i * 0.16; fz = i ? 0.42 : -0.3; }
    // No further than its leg is long.
    const most = LEGS * 1.03, far = Math.hypot(y + 0.06 - fy - 0.09, fz - 0.02);
    if (far > most) { fy = y - 0.03 + (fy + 0.03 - y) * most / far; fz = 0.02 + (fz - 0.02) * most / far; }
    if (p.far > 1) { r.bone(x, y, 0, x, fy, fz, 0.18, 0.09, q.skin); continue; }
    // Thighs like drumsticks, and below them hardly anything.
    leg(r, x, y + 0.06, 0.02, fy + 0.09, fz, LEGS * 1.04, 1, 0.15, 0.07, q.skin, q.skin, 0.46, q.bald, 1.9);
    r.push().move(x, fy, fz).rx(f.up || air ? -0.6 : 0).ball(0.13, 0.1, 0.36, q.skin, -s * 0.02, 0.04, -0.1);
    if (!p.far) r.ball(0.09, 0.07, 0.2, q.skin, s * 0.06, 0.03, -0.04);
    r.pop();
  }
  r.push().move(0, y + bob, 0).rx(p.tilt - p.down * 0.12 - runs * 0.04).rz(p.lean + sway);
  blocks(r, OSTRICH_SKIN[p.fur], p.far);
  // Its tail, and the wings it throws out when it runs, jumps or has had enough.
  const flaps = p.spread > 0.3 ? Math.sin(p.t * 17 + p.n) * 0.3 * p.spread : 0;
  r.push().move(0, 0.4, 0.62).rx(0.55 + runs * 0.2 + Math.sin(p.t * 2.1 + p.n) * 0.06).ball(0.5, 0.3, 0.62, q.tip, 0, 0, 0.12); if (p.far < 2) for (const s of SIDES) r.ball(0.34, 0.22, 0.46, q.tip, s * 0.15, 0.06, 0.22); r.pop();
  for (const s of SIDES) {
    r.push().move(s * 0.35, 0.36, -0.2).rz(s * (p.spread * 1.15 + flaps)).ry(-s * p.spread * 0.35).ball(0.17, 0.6, 0.9, q.wing, s * 0.03, -0.14, 0.24);
    if (p.far < 2) r.push().move(s * 0.045, -0.31, 0.42).rx(-0.25).ball(0.17, 0.34, 0.72, q.tip).pop();
    r.pop();
  }
  if (p.coat.length) coat(r, p, OSTRICH_SKIN[p.fur], LEGS, [1.5, 0.76, 2.4]);
  // Bright padding strapped round it, with a loop to hold on by.
  const [c, trim] = p.fur ? ['#8a3fb0', '#ffd23f'] : ['#e8752f', '#fff1d0'];
  r.soft(0.64, 0.13, 0.58, c, 0, 0.59, 0.12, 0.9).soft(0.83, 0.83, 0.13, trim, 0, 0.19, -0.1, 1);
  if (p.far < 2) r.pill(0.52, 0.14, 0.14, c, 0, 0.68, 0.36).pill(0.05, 0.18, 0.05, DARK, -0.12, 0.66, -0.14).pill(0.05, 0.18, 0.05, DARK, 0.12, 0.66, -0.14).pill(0.29, 0.05, 0.05, DARK, 0, 0.74, -0.14);
  // A neck that sways the other way, so that its head goes along level whatever the rest of it does.
  const low = p.down, peers = p.alert * 0.1, up = mix(1.25 + peers - runs * 0.42, -1.02, low) - p.tilt * 0.6, crane = mix(0.32 + runs * 0.2, -0.2, low), snake = low < 0.5 ? Math.sin(p.t * 2.2 + p.n) * 0.05 + Math.sin(round * (beat > 1 ? 2 : 1)) * 0.07 * p.go : Math.sin(p.t * 5) * 0.03;
  r.move(0, 0.3 - bob * 0.5, -0.5).ry(p.turn * 0.7).rx(up - crane).ball(0.32, 0.32, 0.44, q.body, 0, 0, -0.04); r.bone(0, 0, 0, 0, 0, -0.64, 0.2, 0.14, q.skin); r.move(0, 0, -0.62).rx(crane * 1.5 + snake); r.bone(0, 0, 0, 0, 0, -0.56, 0.14, 0.11, q.skin);
  r.move(0, 0, -0.56).rx(-(up + crane * 0.5 + snake) + mix(-0.06, -1.1, low) - p.tilt * 0.4).ry(p.turn * 0.5 + nowAndThen(p, 3.7, 0.5, 2) * 0.7);
  r.ball(0.23, 0.21, 0.3, q.skin, 0, 0.04, -0.04).ball(0.16, 0.08, 0.3, '#f0a840', 0, 0.02, -0.21);
  if (p.far > 1) { r.pop(); return; }
  const gape = p.warn > 0.4 || p.alert > 0.8 ? 0.35 : 0;
  r.push().move(0, -0.015, -0.13).rx(-gape).ball(0.13, 0.05, 0.27, '#f0a840', 0, -0.02, -0.07).pop().ball(0.15, 0.13, 0.22, q.wing, 0, 0.12, 0.03);
  // Eyes bigger than its brain.
  const shut = nowAndThen(p, 3.1, 0.12) > 0;
  for (const s of SIDES) { r.ball(0.07, 0.14, 0.14, shut ? q.bald : '#fff8ea', s * 0.09, 0.07, -0.08); if (!shut) r.ball(0.045, 0.09, 0.09, INK, s * 0.112, 0.07, -0.095); if (!p.far) r.push().move(s * 0.1, 0.14, -0.08).rx(0.1).pill(0.06, 0.04, 0.17, INK).pop(); }
  r.pop();
}

// ---- Giant tortoises
const SHELLS = [{ rim: '#b5813c', plate: '#6f7f3e', seam: '#4d572f', skin: '#a9ab6e', dark: '#7d8250' }, { rim: '#5d4a3a', plate: '#a8703c', seam: '#6b4226', skin: '#a9ab6e', dark: '#7d8250' }];
const SHORT = SPEC.tortoise.hip;
const SHELL_SKIN: Block[][] = SHELLS.map(q => [egg(1.96, 1.24, 2.42, q.plate, 0, 0.18, 0.02), [1.1, 0.4, 1.4, q.plate, 0, 0.6, 0.08], egg(2.2, 0.44, 2.72, q.rim, 0, 0.04, 0.02)]);
/** The plates that stand a little proud of its shell, and its belly. */
const PLATES: Block[][] = SHELLS.map(q => {
  const all: Block[] = [egg(1.7, 0.5, 2.1, q.skin, 0, -0.08, 0.05, 1)];
  for (const s of SIDES) for (let i = 0; i < 3; i++) all.push(egg(0.36, 0.44, 0.58, q.seam, s * 0.74, 0.44, -0.62 + i * 0.63, 1));
  for (const s of SIDES) all.push(egg(0.74, 0.4, 0.4, q.seam, 0, 0.46, 0.02 + s * 0.98, 1));
  return all;
});
function tortoise(r: Rig, p: Look) {
  const q = SHELLS[p.fur], round = p.s / strideOf(SHORT, p.v, 0) * Math.PI * 2, hid = p.tucked, sink = hid * SPEC.tortoise.sinks, y = SHORT - sink, heave = Math.sin(round * 2) * 0.018 * p.go + (p.go < 0.1 ? Math.sin(p.t * 0.9 + p.n) * 0.008 : 0), roll = Math.sin(round) * 0.035 * p.go;
  if (hid < 0.95) for (let i = 0; i < 4; i++) {
    const s = i & 1 ? 1 : -1, x = s * (0.74 - hid * 0.3), z = i < 2 ? -0.8 + hid * 0.35 : 0.86 - hid * 0.35, f = stride(p, SHORT, x, z, i, 0, 0.3), fy = f.y + f.up, fz = z + f.z;
    if (p.far > 1) { r.bone(x, y, z, x, fy + 0.1, fz, 0.46, 0.38, q.skin); continue; }
    r.bone(x * 0.92, y + 0.04, z, x, fy + 0.2, fz - 0.03, 0.5, 0.42, q.skin); r.push().move(x, fy, fz).soft(0.46, 0.27, 0.5, q.skin, 0, 0.13, -0.03, 0.8);
    if (!p.far) for (let j = -1; j < 2; j++) r.ball(0.12, 0.13, 0.12, CREAM, j * 0.13, 0.06, -0.26);
    r.pop();
  }
  r.push().move(0, y + heave, 0).rx(p.tilt).rz(roll + p.lean * 0.3);
  blocks(r, SHELL_SKIN[p.fur], p.far); blocks(r, PLATES[p.fur], p.far);
  if (p.coat.length) coat(r, p, SHELL_SKIN[p.fur], SHORT, [2.7, 1.9, 1.6], 0.4);
  if (p.far < 2) r.push().move(0, -0.05, 1.18).rx(0.7).ry(Math.sin(p.t * 1.1 + p.n) * 0.3).rx(Math.PI / 2).can(0.18, 0.4, 0.16, q.skin, 0, 0.1 - hid * 0.25, 0, 0.3).pop();
  // A bench with a cushion, on a rug.
  r.soft(1.02, 0.07, 1.14, '#d9662f', 0, 0.8, 0.12, 0.6).soft(0.6, 0.26, 0.4, LEATHER, 0, 0.9, 0.2, 0.4).soft(0.66, 0.12, 0.48, '#ffcf3f', 0, 1.02, 0.2, 0.9);
  if (p.far < 2) { for (const z of [-0.36, 0.6]) r.soft(1.03, 0.08, 0.12, '#ffd97a', 0, 0.8, z, 0.4); r.push().move(0, 1.08, 0.44).rx(-0.2).soft(0.6, 0.36, 0.09, LEATHER, 0, 0.11, 0, 0.8).pop(); }
  // A neck that comes out a long way, slowly.
  if (hid < 0.9) {
    const out = (1 - hid) * (0.72 + p.alert * 0.2 + Math.sin(p.t * 0.5 + p.n) * 0.05), up = mix(mix(0.5, 0.95, p.alert), -0.42, p.down) - p.tilt * 0.6 + Math.sin(round) * 0.05 * p.go;
    r.move(0, 0.06, -1.08 + hid * 0.4).ry(p.turn * 0.7).rx(up); r.bone(0, 0, 0.12, 0, 0, -out, 0.36, 0.27, q.skin);
    r.move(0, 0, -out).rx(-up + mix(0, -0.35, p.down)).ball(0.38, 0.35, 0.5, q.skin, 0, 0.05, -0.1).ball(0.31, 0.24, 0.32, q.skin, 0, 0, -0.28);
    if (p.far < 2) {
      const chews = p.down > 0.5 || nowAndThen(p, 9, 3) > 0 ? Math.max(0, Math.sin(p.t * 4)) * 0.05 : 0;
      r.ball(0.29, 0.1, 0.32, q.dark, 0, -0.09 - chews, -0.25);
      eyes(r, p, 0.35, 0.1, -0.18, 0.085); if (!p.far) for (const s of SIDES) r.ball(0.1, 0.07, 0.18, q.dark, s * 0.14, 0.165, -0.18);
    }
  } else if (p.far < 2) { r.ball(0.56, 0.34, 0.2, INK, 0, 0.05, -1.2); for (const s of SIDES) r.ball(0.07, 0.07, 0.04, '#fff8ea', s * 0.09, 0.08, -1.295); }
  r.pop();
}

/** How much smaller the moose people ride is than the biggest of the wild ones, whose antlers it has. */
const TAME = 0.96 / 1.06;
/** How big each is drawn, beside how its model is worked out: its pose has to be told of its speed and the ground in those. */
export const SIZE: Record<Name, number> = { horse: 1, bison: 1, ostrich: 1, tortoise: 1, moose: 0.96, dolphin: 1 };
const DOLPHIN: Block[] = [egg(0.5, 0.46, 1.9, '#6f8ba6', 0, 0.02, -0.05)];

/** Draws one where the rig is, facing the way it does, its feet on the ground there. */
export function steed(r: Rig, kind: Name, p: Look) {
  if (kind === 'horse') { p.tack = TACK[p.fur]; beast(r, p, HORSES[p.fur]); }
  else if (kind === 'bison') { p.look = PLAIN; p.tack = BISON_RUG[p.fur]; animal(r, 'bison', p); }
  else if (kind === 'moose') { p.look = LEADER; p.tack = MOOSE_RUG; p.lie = p.tucked; r.scale(TAME); animal(r, 'moose', p); }
  else if (kind === 'ostrich') ostrich(r, p);
  else if (kind === 'tortoise') tortoise(r, p);
  else { r.rx(p.tilt).rz(p.lean); dolphin(r, p.t, p.flex); if (p.coat.length) coat(r, p, DOLPHIN, 0.25, [2.6, 0.68, 0.5], 0.17); }
  p.tack = undefined; p.lie = 0;
}

/** Where horses are hitched: two posts and a rail, with a trough beyond it. */
export function rail(r: Rig, far: number) {
  const { long, high } = RAIL, wood = '#6b4226', worn = '#b5763c';
  for (const s of SIDES) r.can(0.19, high + 0.12, 0.19, wood, s * (long - 0.25), high / 2 + 0.06, 0, 0.9, 0.5);
  r.pill(long * 2, 0.14, 0.14, worn, 0, high - 0.08, 0);
  if (far > 1) return;
  for (const s of SIDES) r.push().move(s * 0.95, high - 0.08, 0).rz(Math.PI / 2).can(0.18, 0.2, 0.18, '#e6c98a').pop();
  // A horseshoe, nailed up the lucky way.
  if (!far) { r.pill(0.035, 0.16, 0.03, IRON, -0.06, high - 0.2, 0.08).pill(0.035, 0.16, 0.03, IRON, 0.06, high - 0.2, 0.08).pill(0.14, 0.04, 0.03, IRON, 0, high - 0.27, 0.08); for (const s of SIDES) for (let i = 0; i < 3; i++) r.push().move(s * (long - 0.25) + (i - 1) * 0.12, 0, 0.14 - i % 2 * 0.28).rz((i - 1) * -0.3).can(0.07, 0.36, 0.05, '#8fb04e', 0, 0.16, 0, 0.1).pop(); }
}
