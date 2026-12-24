// The big animals and everything with hooves. Their bodies, heads and tails; how they walk is in bones.ts.
// Each is a few big round shapes in two or three colours: one for most of it, one for what tells it from the others, and dark for its feet, nose and eyes.
import type { Rig } from '../../../kit/three/rig.ts';
import { INK, SIDES, beast, ears, egg, eyes, mix, nowAndThen, stem, type Block, type Bones, type Pose } from './bones.ts';
import { LEADER, YOUNG } from './kinds.ts';
import { DRINK } from './way.ts';

/** What coats are painted in: brown, dark brown, tan, white, and the dark of hooves and noses. */
const BROWN = '#b5763c', DARK = '#6b4226', TAN = '#efcf94', WHITE = '#fff6e6', HOOF = '#2b2b3c', BONE = '#f3e2ba';
/** Its nose, on the end of its face. */
const nose = (r: Rig, w: number, h: number, y: number, z: number, c = INK) => r.ball(w, h, w * 0.7, c, 0, y, z);

// ---- Bison
const SHAG = '#4b2f23';
const BISON: Bones = {
  hip: 0.92, fore: 0.72, hind: 0.86, out: 0.32, thick: 0.28, thin: 0.16, hoof: [0.13, 0.24], legs: [SHAG, SHAG, HOOF], haunch: [BROWN, 1.75],
  neck: { y: 0.36, z: -0.92, long: 0.52, up: -0.18, w: 0.72, h: 0.78, c: DARK }, slim: 0.8, low: 0.6, size: [3, 1.3, 2],
  // A great dark hump in front, and its back running down from that.
  skin: [egg(1.24, 1.56, 1.5, DARK, 0, 0.52, -0.5), [0.98, 0.94, 1.7, BROWN, 0, 0.34, 0.46]],
  trim: [egg(1.02, 0.9, 1, SHAG, 0, -0.02, -0.76, 1)],
  head(r, p) {
    r.ball(0.72, 0.8, 0.78, SHAG, 0, 0.04, -0.14).pill(0.46, 0.44, 0.56, DARK, 0, -0.2, -0.46);
    if (p.far < 2) { nose(r, 0.36, 0.2, -0.16, -0.7); r.push().move(0, -0.42, -0.2).rx(Math.PI + 0.12).pill(0.34, 0.6, 0.34, SHAG, 0, 0.12, 0, 0.25).pop().ball(0.72, 0.42, 0.62, DARK, 0, 0.36, -0.12); }
    for (const s of SIDES) { r.bone(s * 0.3, 0.2, -0.12, s * 0.54, 0.22, -0.14, 0.16, 0.12, BONE); if (p.far < 2) r.bone(s * 0.54, 0.22, -0.14, s * 0.54, 0.52, -0.18, 0.12, 0.03, BONE); }
    eyes(r, p, 0.66, 0.04, -0.32, 0.1); ears(r, p, 0.34, 0.06, 0.08, 0.13, 0.28, 0.08, DARK, null, 1.85);
  },
  tail(r, p) { r.move(0, 0.56, 1.26).rx(-0.25 - p.warn * 1.6 - (p.gait > 1 ? p.go * 1.2 : 0)).rz(Math.sin(p.t * 1.9 + p.n) * 0.3); r.pill(0.09, 0.62, 0.09, BROWN, 0, -0.3, 0); if (p.far < 2) r.ball(0.18, 0.34, 0.18, SHAG, 0, -0.66, 0); },
};
const PENNY = '#d3925a';
/** Calves are the colour of a new penny, with no hump and no beard. */
const CALF: Bones = {
  ...BISON, hip: 1.05, thick: 0.23, thin: 0.15, legs: [PENNY, PENNY, HOOF], haunch: [PENNY, 1.6], neck: { ...BISON.neck, y: 0.44, up: 0.25, w: 0.46, h: 0.5, c: PENNY },
  skin: [egg(0.92, 0.98, 1.3, PENNY, 0, 0.34, -0.36), egg(0.86, 0.86, 1.3, PENNY, 0, 0.32, 0.46)], trim: [egg(0.7, 0.6, 1.7, TAN, 0, 0.1, 0.06, 1)],
  head(r, p) {
    r.ball(0.6, 0.6, 0.66, PENNY, 0, 0.04, -0.14).pill(0.4, 0.34, 0.44, TAN, 0, -0.1, -0.46); if (p.far < 2) nose(r, 0.26, 0.15, -0.04, -0.67);
    for (const s of SIDES) r.ball(0.13, 0.16, 0.13, BONE, s * 0.24, 0.32, -0.08);
    eyes(r, p, 0.54, 0.08, -0.28, 0.12); ears(r, p, 0.28, 0.14, 0.02, 0.15, 0.3, 0.08, PENNY, TAN, 1.6);
  },
  tail(r, p) { r.move(0, 0.56, 1.02).rx(-0.3 - p.go * 1.4).rz(Math.sin(p.t * 3 + p.n) * 0.4).pill(0.1, 0.5, 0.1, PENNY, 0, -0.25, 0); },
};
export const bison = (r: Rig, p: Pose) => beast(r.scale(p.look === LEADER ? 1.12 : 1), p, p.look === YOUNG ? CALF : BISON);

// ---- Moose
const PALE = '#c9b08c', PALM = '#efcf94';
const MOOSE: Bones = {
  hip: 1.36, fore: 0.68, hind: 0.76, out: 0.23, thick: 0.23, thin: 0.12, hoof: [0.13, 0.22], legs: [DARK, PALE, HOOF], haunch: [DARK, 1.6],
  neck: { y: 0.4, z: -0.74, long: 0.62, up: 0.2, w: 0.46, h: 0.6, c: DARK }, slim: 0.66, low: 0.74, size: [2.6, 1.1, 2.4],
  // High at the shoulder, and away down to its tail.
  skin: [egg(0.78, 1.1, 1.6, DARK, 0, 0.36, -0.3), [0.74, 0.82, 1.5, DARK, 0, 0.3, 0.34]],
  trim: [egg(0.62, 0.66, 0.5, SHAG, 0, 0, -0.76, 1)],
  head(r, p) {
    r.ball(0.44, 0.48, 0.62, DARK, 0, 0.04, -0.12).push().move(0, -0.02, -0.3).rx(-0.32).pill(0.34, 0.38, 0.7, DARK, 0, 0, -0.24).ball(0.42, 0.46, 0.4, PALE, 0, -0.05, -0.54);
    if (!p.far) for (const s of SIDES) r.ball(0.05, 0.1, 0.12, INK, s * 0.17, 0.04, -0.66);
    // Up out of the swamp with its mouth full.
    if (p.act === DRINK && p.down < 0.8 && p.far < 2) for (let i = 0; i < 3; i++) r.pill(0.06, 0.4 + i % 2 * 0.14, 0.05, i & 1 ? '#5d9a3f' : '#7fb84c', (i - 1) * 0.13, -0.36 - i % 2 * 0.06, -0.62);
    r.pop();
    if (p.far < 2) r.push().move(0, -0.2, -0.02).rx(Math.PI + Math.sin(p.t * 1.6 + p.n) * 0.15).pill(0.15, 0.46, 0.16, SHAG, 0, 0.18, 0, 0.6).pop();
    eyes(r, p, 0.42, 0.12, -0.24, 0.085); ears(r, p, 0.18, 0.22, 0.04, 0.15, 0.34, 0.08, DARK, PALE, 1.05);
    if (p.look !== LEADER) return;
    // Two great hands of bone, held open.
    for (const s of SIDES) {
      r.push().move(s * 0.14, 0.24, 0.02).rz(s * 0.3).pill(0.4, 0.11, 0.12, PALM, s * 0.16, 0, 0).move(s * 0.32, 0, 0).rz(s * 0.32).ry(s * 0.25).ball(0.8, 0.12, 0.7, PALM, s * 0.32, 0, 0.1);
      if (p.far < 2) for (let i = 0; i < 4; i++) { const a = -1.05 + i * 0.62; r.bone(s * (0.32 + Math.cos(a) * 0.28), 0, 0.1 + Math.sin(a) * 0.26, s * (0.34 + Math.cos(a) * 0.52), 0.16, 0.08 + Math.sin(a) * 0.54, 0.13, 0.035, PALM); }
      r.pop();
    }
  },
  tail(r) { r.ball(0.14, 0.22, 0.14, SHAG, 0, 0.42, 1.06); },
};
export const moose = (r: Rig, p: Pose) => beast(r.scale(p.look === LEADER ? 1.06 : 0.96), p, MOOSE);

// ---- Bears, in three colours
const bearOf = (fur: string, dark: string, snout: string): Bones => ({
  hip: 0.7, fore: 0.6, hind: 0.62, out: 0.28, thick: 0.31, thin: 0.27, hoof: [0.14, 0.38], legs: [fur, dark, dark], haunch: [fur, 1.55],
  neck: { y: 0.36, z: -0.62, long: 0.46, up: 0.12, w: 0.56, h: 0.6, c: fur }, slim: 0.86, low: 0.66, rears: true, size: [2.3, 1.1, 1.5],
  // Humped over the shoulders, and round behind.
  skin: [egg(0.96, 1.14, 1.16, fur, 0, 0.34, -0.38), egg(1.04, 1, 1.7, fur, 0, 0.26, 0.22)],
  trim: [egg(0.8, 0.5, 1.5, dark, 0, -0.02, 0.06, 1)],
  head(r, p) {
    r.ball(0.66, 0.62, 0.62, fur, 0, 0.04, -0.12).pill(0.34, 0.29, 0.44, snout, 0, -0.08, -0.42);
    if (p.far > 1) return;
    nose(r, 0.18, 0.13, 0.01, -0.62);
    if (!p.far && p.warn > 0.3) { r.ball(0.24, 0.14, 0.3, '#7a2f35', 0, -0.24, -0.44); for (const s of SIDES) r.push().move(s * 0.09, -0.17, -0.58).rx(Math.PI).can(0.05, 0.1, 0.05, WHITE, 0, 0.03, 0, 0).pop(); }
    // Eyes on the front of a face as broad as this.
    const shut = p.lie > 0.8 && p.act === 6 || nowAndThen(p, 4.3, 0.13) > 0;
    for (const s of SIDES) {
      r.ball(0.085, shut ? 0.025 : 0.09, 0.05, INK, s * 0.16, 0.11, -0.37); if (!shut && !p.far) r.ball(0.03, 0.03, 0.03, '#ffffff', s * 0.16 + 0.015, 0.13, -0.393);
      if (p.warn > 0.4) r.push().move(s * 0.16, 0.19, -0.36).rz(s * 0.45).pill(0.18, 0.05, 0.05, INK).pop();
    }
    ears(r, p, 0.2, 0.2, -0.04, 0.19, 0.19, 0.1, fur, snout, 0.5);
  },
  tail(r) { r.ball(0.2, 0.2, 0.18, dark, 0, 0.4, 1); },
});
const BEARS = [bearOf(DARK, SHAG, TAN), bearOf(BROWN, DARK, TAN), bearOf('#33313d', '#23222c', '#b98d62')];
export const bear = (r: Rig, p: Pose) => { const b = BEARS[(p.n * 7 >> 2) % 3]; beast(r.scale(p.look === YOUNG ? 0.95 : 1), p, p.look === YOUNG ? { ...b, neck: { ...b.neck, up: 0.35 } } : b); };

// ---- Elk and deer
/** Antlers: a beam up, back and out, and round in again, with points forward along it. `k` is how big, `n` how many points. */
function antlers(r: Rig, p: Pose, x: number, y: number, z: number, k: number, n: number, c: string) {
  for (const s of SIDES) {
    r.push().move(s * x, y, z).scale(k); r.bone(0, -0.04, 0, s * 0.3, 0.42, 0.26, 0.085, 0.066, c); r.bone(s * 0.3, 0.42, 0.26, s * 0.28, 0.96, 0.08, 0.066, 0.03, c);
    // Each point from its own place on the beam, forward and up.
    if (p.far < 2) for (let i = 0; i < n; i++) { const u = i / n, a = u < 0.4 ? u / 0.4 : (u - 0.4) / 0.6, X = u < 0.4 ? 0.3 * a : 0.3, Y = u < 0.4 ? 0.42 * a + 0.08 : 0.42 + 0.44 * a, Z = u < 0.4 ? 0.26 * a : 0.26 - 0.15 * a; r.bone(s * X, Y, Z, s * (X + 0.1), Y + 0.17, Z - 0.28 + 0.1 * u, 0.055, 0.022, c); }
    r.pop();
  }
}
const elkOf = (led: boolean): Bones => ({
  hip: 1.16, fore: 0.6, hind: 0.64, out: 0.18, thick: 0.19, thin: 0.095, hoof: [0.11, 0.16], legs: [DARK, DARK, HOOF], haunch: [BROWN, 1.8],
  neck: { y: 0.36, z: -0.62, long: 0.8, up: 0.82, w: 0.36, h: 0.46, c: DARK }, slim: 0.56, low: 0.72, size: [2.2, 0.8, 2],
  skin: [egg(0.64, 0.92, 1, BROWN, 0, 0.24, -0.36), [0.58, 0.68, 1.5, BROWN, 0, 0.27, 0.16]],
  trim: [egg(0.46, 0.64, 0.5, DARK, 0, 0.16, -0.66, 1), egg(0.46, 0.5, 0.2, WHITE, 0, 0.32, 0.87)],
  head(r, p) {
    r.ball(0.32, 0.34, 0.46, DARK, 0, 0.02, -0.1); r.push().move(0, -0.02, -0.18).rx(-0.12); stem(r, 0.24, 0.26, 0.48, DARK, 0.66); r.pop(); if (p.far < 2) nose(r, 0.14, 0.12, -0.05, -0.63);
    eyes(r, p, 0.29, 0.07, -0.18, 0.08); ears(r, p, 0.13, 0.15, 0.04, 0.12, 0.3, 0.06, DARK, TAN, 1.15);
    if (led) antlers(r, p, 0.09, 0.15, 0, 1.3, 5, PALM);
  },
  tail(r, p) { r.move(0, 0.5, 0.94).rx(-0.2 - p.alert * 0.5).ball(0.14, 0.24, 0.1, WHITE, 0, -0.08, 0); },
});
const ELK = elkOf(false), BULL = elkOf(true);
export const elk = (r: Rig, p: Pose) => beast(r, p, p.look === LEADER ? BULL : ELK);

const deerOf = (led: boolean, spots: boolean): Bones => ({
  hip: 0.86, fore: 0.4, hind: 0.42, out: 0.12, thick: 0.14, thin: 0.066, hoof: [0.08, 0.12], legs: [BROWN, BROWN, HOOF], haunch: [BROWN, 1.75], bound: 0.42,
  neck: { y: 0.26, z: -0.42, long: 0.62, up: 0.95, w: 0.22, h: 0.28, c: BROWN }, slim: 0.56, low: 0.72, size: [1.6, 0.6, 1.5],
  skin: [egg(0.4, 0.5, 1.06, BROWN, 0, 0.18, 0.04), egg(0.36, 0.5, 0.52, BROWN, 0, 0.18, -0.3)],
  trim: [
    egg(0.35, 0.4, 0.86, WHITE, 0, 0.09, 0.04, 1), egg(0.2, 0.26, 0.12, WHITE, 0, 0.2, 0.54, 1),
    ...(spots ? [-0.24, -0.04, 0.16, 0.34].flatMap((z, i): Block[] => SIDES.map(s => egg(0.03, 0.07, 0.08, WHITE, s * (0.185 - Math.abs(z) * 0.06), 0.27 + i % 2 * 0.06, z, 0))) : []),
  ],
  head(r, p) {
    r.ball(0.23, 0.24, 0.34, BROWN, 0, 0.02, -0.08); r.push().move(0, -0.01, -0.16).rx(-0.1); stem(r, 0.15, 0.15, 0.3, BROWN, 0.66); r.pop(); if (p.far < 2) nose(r, 0.075, 0.065, -0.02, -0.45); if (!p.far) r.ball(0.12, 0.08, 0.2, WHITE, 0, -0.08, -0.3);
    eyes(r, p, 0.2, 0.05, -0.15, 0.075); ears(r, p, 0.09, 0.1, 0.02, 0.12, 0.28, 0.05, BROWN, WHITE, 0.95, p.gait > 1 ? 0.7 : 0);
    if (led) antlers(r, p, 0.06, 0.1, 0.02, 0.72, 4, PALM);
  },
  // Up like a flag when they run, which is what is seen of them from far off.
  tail(r, p) { const up = Math.max(p.alert * 0.4, p.gait ? p.go : 0); r.move(0, 0.32, 0.54).rx(mix(-0.25, -2.5, up)).rz(up * Math.sin(p.t * 9) * 0.25).ball(0.13 + up * 0.08, 0.28 + up * 0.08, 0.07, BROWN, 0, -0.12, 0.02).ball(0.13 + up * 0.1, 0.28 + up * 0.1, 0.07, WHITE, 0, -0.125, -0.02); },
});
const DEER = deerOf(false, false), BUCK = deerOf(true, false), FAWN = deerOf(false, true);
export const deer = (r: Rig, p: Pose) => beast(r, p, p.look === LEADER ? BUCK : p.look === YOUNG ? FAWN : DEER);

// ---- Mountain goat
const FLEECE = '#fbf5e8', FOLD = '#cfc9ba';
const GOAT: Bones = {
  hip: 0.72, fore: 0.4, hind: 0.42, out: 0.17, thick: 0.23, thin: 0.1, hoof: [0.1, 0.15], legs: [FLEECE, FLEECE, HOOF], haunch: [FLEECE, 1.6],
  neck: { y: 0.34, z: -0.42, long: 0.42, up: 0.62, w: 0.36, h: 0.42, c: FLEECE }, slim: 0.7, low: 0.64, size: [1.5, 0.7, 1.4],
  skin: [egg(0.66, 0.84, 0.92, FLEECE, 0, 0.28, -0.26), egg(0.62, 0.72, 0.94, FLEECE, 0, 0.22, 0.28)],
  // Its fleece hangs nearly to its knees.
  trim: [egg(0.56, 0.46, 1.26, FOLD, 0, -0.06, 0, 1)],
  head(r, p) {
    r.ball(0.3, 0.32, 0.42, FLEECE, 0, 0.03, -0.1); r.push().move(0, -0.02, -0.18); stem(r, 0.2, 0.2, 0.33, FLEECE, 0.72); r.pop(); if (p.far < 2) { nose(r, 0.12, 0.09, -0.01, -0.5); r.push().move(0, -0.1, -0.26).rx(Math.PI).pill(0.17, 0.26, 0.15, FOLD, 0, 0.09, 0, 0.4).pop(); }
    for (const s of SIDES) { r.bone(s * 0.075, 0.13, -0.02, s * 0.09, 0.34, 0.06, 0.08, 0.06, INK); if (p.far < 2) r.bone(s * 0.09, 0.34, 0.06, s * 0.1, 0.48, 0.2, 0.06, 0.02, INK); }
    eyes(r, p, 0.27, 0.07, -0.18, 0.07); ears(r, p, 0.12, 0.1, 0.02, 0.09, 0.22, 0.05, FLEECE, null, 1.5);
  },
  tail(r) { r.ball(0.14, 0.16, 0.2, FLEECE, 0, 0.42, 0.72); },
};
export const goat = (r: Rig, p: Pose) => beast(r, p, GOAT);

// ---- Cow
const PINK = '#f5a9a4', MUZZLE = '#f5b3aa', COLLAR = '#d9503c';
const cowOf = (hide: string, patch: string): Bones => ({
  hip: 0.86, fore: 0.68, hind: 0.7, out: 0.27, thick: 0.23, thin: 0.14, hoof: [0.12, 0.19], legs: [hide, hide, HOOF], haunch: [hide, 1.55],
  neck: { y: 0.34, z: -0.76, long: 0.54, up: 0.3, w: 0.4, h: 0.52, c: hide }, slim: 0.66, low: 0.7, size: [2.4, 1, 1.6],
  skin: [[0.86, 0.86, 1.94, hide, 0, 0.23, 0, 2, 0.9]],
  // Big patches, no two sides alike, each bulging a little out of its hide.
  trim: [egg(0.94, 0.66, 0.66, patch, 0.03, 0.34, -0.42), egg(0.95, 0.72, 0.6, patch, -0.03, 0.26, 0.4), egg(0.4, 0.34, 0.42, PINK, 0, -0.2, 0.5, 1), ...SIDES.map(s => egg(0.07, 0.13, 0.07, '#e98d8a', s * 0.1, -0.37, 0.48, 0))],
  head(r, p) {
    r.ball(0.44, 0.46, 0.54, hide, 0, 0.03, -0.12).ball(0.4, 0.32, 0.34, MUZZLE, 0, -0.09, -0.4);
    if (p.far < 2) {
      if (patch !== WHITE) r.ball(0.45, 0.4, 0.42, patch, 0.05, 0.08, -0.06); else r.ball(0.2, 0.36, 0.44, patch, 0, 0.07, -0.18);
      for (const s of SIDES) r.bone(s * 0.13, 0.2, -0.04, s * 0.25, 0.36, -0.08, 0.09, 0.04, BONE);
      r.push().move(0, -0.1, 0.12).rx(0.5).can(0.5, 0.09, 0.54, COLLAR, 0, 0, 0, 1, 0.9).pop();
    }
    if (!p.far) {
      for (const s of SIDES) r.ball(0.07, 0.06, 0.04, '#b8635f', s * 0.09, -0.05, -0.56);
      const swing = Math.sin(p.t * 2.2 + p.n) * 0.12 + Math.sin(p.s * 4) * 0.2 * p.go; r.push().move(0, -0.26, 0.02).rz(swing).can(0.22, 0.2, 0.22, '#ffcf3f', 0, -0.12, 0, 0.6).ball(0.08, 0.08, 0.08, INK, 0, -0.24, 0).pop();
      if (p.down > 0.6 || p.lie > 0.5) r.ball(0.26, 0.06, 0.13, '#7fc04a', 0.08, -0.2 + Math.sin(p.t * 5) * 0.02, -0.52);
    }
    eyes(r, p, 0.42, 0.1, -0.24, 0.1); ears(r, p, 0.2, 0.12, 0, 0.15, 0.28, 0.07, hide, MUZZLE, 1.75);
  },
  tail(r, p) { r.move(0, 0.56, 0.94).rx(-0.12).rz(Math.sin(p.t * 1.6 + p.n * 2) * 0.35 + nowAndThen(p, 5, 0.6) * 0.8).pill(0.07, 0.64, 0.07, hide, 0, -0.3, 0); if (p.far < 2) r.ball(0.14, 0.28, 0.14, patch, 0, -0.64, 0); },
});
const COWS = [cowOf(WHITE, '#33303a'), cowOf(BROWN, WHITE), cowOf(WHITE, DARK)];
export const cow = (r: Rig, p: Pose) => beast(r, p, COWS[p.n % 3]);

// ---- Fox
const foxOf = (c: string, sock: string, bib: string): Bones => ({
  hip: 0.36, fore: 0.25, hind: 0.26, out: 0.09, thick: 0.1, thin: 0.062, hoof: [0.06, 0.12], legs: [c, sock, sock], haunch: [c, 1.7], bound: 0.12,
  neck: { y: 0.13, z: -0.26, long: 0.24, up: 0.7, w: 0.19, h: 0.21, c }, slim: 0.8, low: 0.62, size: [1.1, 0.4, 0.7],
  skin: [egg(0.27, 0.32, 0.86, c, 0, 0.07, 0), egg(0.26, 0.34, 0.4, c, 0, 0.08, -0.18)], trim: [egg(0.2, 0.28, 0.26, bib, 0, 0.05, -0.3, 1), egg(0.2, 0.2, 0.56, bib, 0, 0, 0, 1)],
  head(r, p) {
    r.ball(0.31, 0.26, 0.28, c, 0, 0.03, -0.08); r.push().move(0, -0.02, -0.12); stem(r, 0.16, 0.13, 0.26, bib, 0.4); r.pop(); if (p.far < 2) nose(r, 0.065, 0.055, -0.02, -0.38);
    if (p.far < 2) { const shut = p.lie > 0.8; for (const s of SIDES) { r.ball(0.045, shut ? 0.015 : 0.055, 0.03, INK, s * 0.085, 0.055, -0.188); if (!p.far) r.ball(0.13, 0.12, 0.17, bib, s * 0.085, -0.02, -0.12); } }
    for (const s of SIDES) r.push().move(s * 0.09, 0.09, -0.04).rz(-s * (0.2 + 0.25 * nowAndThen(p, 2.9 + s, 0.2, s))).can(0.18, 0.25, 0.08, c, 0, 0.09, 0, 0.12, 0.6).can(0.07, 0.09, 0.05, sock, 0, 0.18, 0, 0.1, 0.6).pop();
  },
  // Half of a fox is its tail.
  tail(r, p) { r.move(0, 0.12, 0.36).rx(mix(-0.45, 0.06, p.gait ? p.go : 0) - p.lie * 0.2).ry(Math.sin(p.t * 1.7 + p.n) * 0.25 + p.lie * 1.5); r.pill(0.09, 0.09, 0.24, c, 0, 0, 0.04).ball(0.23, 0.22, 0.52, c, 0, 0, 0.27).ball(0.15, 0.14, 0.26, bib, 0, 0, 0.47); },
});
const SOCK = '#33303c', FOXES = [foxOf('#ee7a2c', SOCK, WHITE), foxOf('#ee7a2c', SOCK, WHITE), foxOf('#5b6474', '#2c2b33', '#dcd6c6')];
export const fox = (r: Rig, p: Pose) => {
  // Up on its toes and down nose first into the grass after something only it can hear.
  const leap = p.go < 0.05 && p.act === 0 ? nowAndThen(p, 11, 0.7) : 0;
  if (leap) r.move(0, leap * 0.55, -leap * 0.3).rx(((p.t + p.n * 7.31) % 11 / 0.7 - 0.5) * -1.7);
  beast(r, p, FOXES[(p.n * 5 >> 1) % 3]);
};
