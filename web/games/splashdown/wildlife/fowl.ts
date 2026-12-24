// Everything with wings: farmyard, pond, shore, treetop and cave.
import type { Rig } from '../../../kit/three/rig.ts';
import { GLINT, INK, SIDES, blocks, clamp01, coat, egg, mix, nowAndThen, shanks, stem, wings, type Block, type Pose, type Wing } from './bones.ts';
import { LEADER, YOUNG } from './kinds.ts';

/** What tells one bird from another. */
export type Bird = {
  /** How high its hips are, how far apart its feet, how thick its shanks, how big its feet and what colour they are. */ hip: number; out: number; shank: number; foot: number; leg: string;
  /** Its body from over the hips, and the size a ball knows it by. */ skin: readonly Block[]; trim?: readonly Block[]; size: readonly [number, number, number];
  wing: Wing;
  /** Where its neck starts, how long and thick it is, how steep it is held standing, and stretched out in the air, and its colour. */ neck: { y: number; z: number; long: number; w: number; up: number; fly: number; c: string };
  head(r: Rig, p: Pose): void; tail(r: Rig, p: Pose): void;
  /** How far its body tips up from level, standing. */ tilt?: number;
  /** Swims with its feet out of sight. */ swims?: true;
};
export function bird(r: Rig, p: Pose, b: Bird) {
  const swims = !!b.swims && p.wet > 0.12 && p.spread < 0.5, waddle = p.go * Math.sin(p.s / b.hip * 1.6), air = p.spread, peck = p.down * (0.75 + 0.25 * Math.sin(p.t * 7 + p.n)), y = swims ? 0.02 : b.hip * (1 - p.lie * 0.75) - air * b.hip * 0.3;
  if (!swims) shanks(r, p, b.hip, b.out, b.shank, b.leg, b.foot, y);
  // Now and then a duck has its tail in the air and its head under water.
  const dabble = swims && p.go < 0.1 ? clamp01(nowAndThen(p, 9, 2.2) * 2.4) : 0;
  r.push().move(0, y + (p.go < 0.05 ? Math.sin(p.t * 2 + p.n) * 0.004 : 0) - dabble * 0.05, 0).rx((b.tilt ?? 0) * (1 - air) - p.down * 0.35 * (swims ? 0 : 1) - dabble * 1.35 + p.climb * air).rz(p.lean * air + waddle * 0.13 * (1 - air));
  blocks(r, b.skin, p.far); if (b.trim) blocks(r, b.trim, p.far);
  if (p.coat.length) coat(r, p, b.skin, b.hip, b.size);
  r.push(); b.tail(r, p); r.pop();
  wings(r, p, b.wing);
  const n = b.neck, a = mix(mix(n.up + p.alert * 0.2, -1.05, peck * (swims ? 0.4 : 1)), n.fly, air), bob = p.go * (1 - air) * Math.sin(p.s / b.hip * 3.2) * 0.12;
  r.push().move(0, n.y, n.z).ry(p.turn * 0.5 * (1 - air)).rx(a + bob);
  if (n.long > 0.05) { r.push().move(0, 0, n.w * 0.5); stem(r, n.w * 1.45, n.w * 1.45, n.long + n.w, n.c, 0.62); r.pop(); }
  r.move(0, 0, -n.long).rx(-a - bob - peck * 0.7 * (1 - air) + (b.tilt ?? 0) * -(1 - air)).ry(p.turn * 0.6 * (1 - air));
  b.head(r, p);
  r.pop().pop();
}
/** Eyes on the sides of its head, `w` apart, and a ring round them if you give its colour. */
export const eye = (r: Rig, p: Pose, w: number, y: number, z: number, k: number, rim?: string) => { if (p.far > 1) return; const shut = nowAndThen(p, 3.7, 0.12) > 0; for (const s of SIDES) { if (rim && !p.far) r.ball(0.028, k * 1.6, k * 1.6, rim, s * (w / 2 - 0.006), y, z); r.ball(0.036, shut ? k * 0.2 : k, k, INK, s * w / 2, y, z); if (!p.far && !shut) r.ball(0.022, k * 0.35, k * 0.35, GLINT, s * (w / 2 + 0.011), y + k * 0.22, z - k * 0.2); } };

// ---- Hens, a cock and chicks
const COMB = '#e2352f', HACKLE = '#ffb52e', PLUME = '#1f7a5c';
const henOf = (c: string, dark: string, tail: string, cock = false): Bird => ({
  hip: cock ? 0.24 : 0.18, out: 0.065, shank: 0.035, foot: 0.1, leg: '#f2a63a', size: [0.5, 0.35, 0.6], tilt: 0.12,
  skin: [egg(0.3, 0.32, 0.44, c, 0, 0.13, -0.01)],
  wing: { at: [0.12, 0.19, -0.1], inner: 0.17, outer: 0.15, broad: 0.22, tip: 0.15, c: [dark, dark], beat: 6, glide: 0 },
  neck: { y: 0.2, z: -0.13, long: 0.17, w: 0.13, up: 1.15, fly: 0.4, c: cock ? HACKLE : c },
  head(r, p) {
    r.ball(0.17, 0.17, 0.18, cock ? HACKLE : c, 0, 0.03, -0.02).push().move(0, 0.02, -0.09); stem(r, 0.06, 0.055, 0.1, '#ffc23f', 0.3); r.pop(); if (p.far > 1) return;
    const k = cock ? 1.5 : 1; r.ball(0.04, 0.11 * k, 0.1 * k, COMB, 0, 0.105 + 0.015 * k, -0.05).ball(0.04, 0.12 * k, 0.12 * k, COMB, 0, 0.1 + 0.02 * k, 0.02).ball(0.055, 0.1 * k, 0.045, COMB, 0, -0.055 * k, -0.09);
    eye(r, p, 0.155, 0.045, -0.055, 0.04);
  },
  // Hers stands up behind her, and his is an arch of long plumes.
  tail(r, p) { r.move(0, 0.2, 0.14); if (cock) for (let i = 0; i < (p.far ? 2 : 3); i++) { const x = (i - 1) * 0.05, y = 0.24 - i * 0.05, z = 0.06 + i * 0.07; r.bone(x, 0, 0, x, y, z, 0.07, 0.085, i & 1 ? '#234a72' : PLUME); r.bone(x, y, z, x * 1.4, y - 0.02 - i * 0.02, z + 0.17, 0.085, 0.03, i & 1 ? '#234a72' : PLUME); } else r.rx(0.95).ball(0.13, 0.17, 0.27, tail, 0, 0, 0.07); },
});
const HENS = [henOf('#fff8ea', '#d8cba8', '#fff8ea'), henOf('#b5763c', '#6b4226', '#6b4226'), henOf('#5b5e6c', '#33343f', '#33343f')], COCK = henOf('#7a3a22', '#4b2a20', PLUME, true);
/** Yellow, and all fluff: what chicks, ducklings and the like are. */
export const chickOf = (c: string, bill: string, swims?: true): Bird => ({
  hip: 0.12, out: 0.055, shank: 0.03, foot: 0.09, leg: bill, size: [0.5, 0.35, 0.6], ...(swims ? { swims } : {}),
  skin: [egg(0.27, 0.25, 0.32, c, 0, 0.1, 0.01)], wing: { at: [0.12, 0.13, -0.02], inner: 0.08, outer: 0.05, broad: 0.12, tip: 0.1, c: ['#eab32c', '#eab32c'], beat: 9, glide: 0 },
  neck: { y: 0.2, z: -0.07, long: 0.05, w: 0.14, up: 1.2, fly: 0.9, c }, head(r, p) { r.ball(0.23, 0.22, 0.23, c, 0, 0.07, -0.01).ball(swims ? 0.11 : 0.07, 0.05, 0.12, bill, 0, 0.05, -0.13); eye(r, p, 0.21, 0.1, -0.06, 0.05); }, tail(r) { r.rx(0.5).ball(0.11, 0.08, 0.14, c, 0, 0.18, 0.06); },
});
const CHICK = chickOf('#ffd84a', '#f58f2c'), DUCKLING = chickOf('#ffdf5c', '#f28a2c', true);
export const hen = (r: Rig, p: Pose) => { if (p.look === YOUNG) bird(r.scale(0.9), p, CHICK); else bird(r, p, p.look === LEADER ? COCK : HENS[p.n % 3]); };

// ---- Ducks and geese
export const duckOf = (back: string, side: string, breast: string, head: string, collar: string | null, bill: string): Bird => ({
  hip: 0.13, out: 0.07, shank: 0.035, foot: 0.12, leg: '#f28a2c', size: [0.6, 0.35, 0.45], swims: true,
  skin: [egg(0.31, 0.25, 0.54, side, 0, 0.1, 0.02), egg(0.27, 0.22, 0.24, breast, 0, 0.12, -0.15)],
  trim: [egg(0.25, 0.12, 0.42, back, 0, 0.19, 0.06, 1)],
  wing: { at: [0.13, 0.17, -0.1], inner: 0.24, outer: 0.24, broad: 0.19, tip: 0.13, c: [back, back], beat: 5, glide: 0, edge: '#3f6fd6' },
  neck: { y: 0.16, z: -0.19, long: 0.14, w: 0.11, up: 1.1, fly: 0.05, c: head },
  head(r, p) { if (collar && p.far < 2) r.can(0.135, 0.035, 0.135, collar, 0, -0.075, 0.03, 1, 0.8); r.ball(0.19, 0.18, 0.22, head, 0, 0.035, -0.03).ball(0.125, 0.05, 0.2, bill, 0, 0.005, -0.17); eye(r, p, 0.17, 0.06, -0.07, 0.04); },
  tail(r, p) { r.move(0, 0.15, 0.22).rx(0.4).ry(nowAndThen(p, 4, 0.7) * Math.sin(p.t * 20) * 0.4).ball(0.17, 0.09, 0.22, side, 0, 0, 0.04); if (p.far < 2) r.ball(0.05, 0.09, 0.09, INK, 0, 0.05, 0.05); },
});
const DRAKE = duckOf('#8a5a34', '#fff3e0', '#6b3f28', '#1d7355', '#fff6e6', '#ffc93f'), DUCK = duckOf('#6b4a30', '#b98a56', '#b98a56', '#b98a56', null, '#f0a02c');
export const duck = (r: Rig, p: Pose) => { if (p.look === YOUNG) bird(r.scale(1.1), p, DUCKLING); else bird(r, p, p.look === LEADER || p.n % 3 === 1 ? DRAKE : DUCK); };
const GOOSE: Bird = {
  hip: 0.26, out: 0.1, shank: 0.05, foot: 0.17, leg: '#2f2c36', size: [0.9, 0.45, 1], swims: true, tilt: 0.08,
  skin: [egg(0.46, 0.42, 0.86, '#b58a5a', 0, 0.15, 0.03)], trim: [egg(0.4, 0.34, 0.34, '#f0dcb4', 0, 0.13, -0.26, 1), egg(0.36, 0.24, 0.4, '#fbf5e8', 0, 0.06, 0.24, 1)],
  wing: { at: [0.19, 0.25, -0.14], inner: 0.44, outer: 0.46, broad: 0.3, tip: 0.2, c: ['#6b4a30', '#4a3226'], beat: 2.6, glide: 0.2, edge: '#d9b57c', fingers: '#3a3230' },
  neck: { y: 0.24, z: -0.27, long: 0.46, w: 0.125, up: 1.25, fly: 0.1, c: '#26242e' },
  head(r, p) { r.ball(0.18, 0.18, 0.28, '#26242e', 0, 0.02, -0.05).ball(0.1, 0.075, 0.2, '#26242e', 0, -0.01, -0.2); if (p.far < 2) r.ball(0.19, 0.14, 0.11, '#fffaf0', 0, -0.02, -0.005); eye(r, p, 0.165, 0.055, -0.1, 0.045, '#fffaf0'); if (!p.far && p.alert > 0.5 && Math.sin(p.t * 5 + p.n) > 0.3) r.ball(0.08, 0.04, 0.15, '#e0676a', 0, -0.05, -0.2); },
  tail(r) { r.ball(0.28, 0.08, 0.28, '#26242e', 0, 0.2, 0.38); },
};
export const goose = (r: Rig, p: Pose) => bird(r, p, GOOSE);

// ---- Crows and pelicans
const COAL = '#2a2b3a', SHEEN = '#3f4a78';
const CROW: Bird = {
  hip: 0.15, out: 0.05, shank: 0.03, foot: 0.09, leg: '#1c1c26', size: [0.5, 0.3, 0.45], tilt: 0.3,
  skin: [egg(0.24, 0.23, 0.46, COAL, 0, 0.08, 0)],
  wing: { at: [0.1, 0.14, -0.08], inner: 0.24, outer: 0.26, broad: 0.21, tip: 0.15, c: [SHEEN, COAL], beat: 3.4, glide: 0.2, edge: COAL, fingers: COAL },
  neck: { y: 0.14, z: -0.11, long: 0.1, w: 0.13, up: 0.9, fly: 0.1, c: COAL },
  head(r, p) { r.ball(0.18, 0.17, 0.2, COAL, 0, 0.04, -0.03).push().move(0, 0.025, -0.1); stem(r, 0.07, 0.07, 0.17, '#5b6070', 0.3); r.pop(); eye(r, p, 0.165, 0.06, -0.07, 0.036, '#dfe3ee'); },
  tail(r) { r.ball(0.15, 0.05, 0.34, COAL, 0, 0.09, 0.25); },
};
export const crow = (r: Rig, p: Pose) => bird(r, p, CROW);
const PELICAN: Bird = {
  hip: 0.22, out: 0.12, shank: 0.055, foot: 0.2, leg: '#f0913a', size: [1.1, 0.5, 1.1], swims: true, tilt: 0.22,
  skin: [egg(0.5, 0.46, 0.84, '#fffaf0', 0, 0.18, 0.02)],
  wing: { at: [0.2, 0.3, -0.12], inner: 0.58, outer: 0.6, broad: 0.33, tip: 0.24, c: ['#fffaf0', '#3a3744'], beat: 1.7, glide: 0.55, edge: '#3a3744', fingers: '#3a3744' },
  neck: { y: 0.3, z: -0.26, long: 0.4, w: 0.14, up: 1.2, fly: 0.75, c: '#fffaf0' },
  head(r, p) {
    r.ball(0.22, 0.22, 0.28, '#fffaf0', 0, 0.04, -0.02); const gulp = nowAndThen(p, 7, 0.9);
    // A bill as long as its neck, with a bag hung under it.
    r.push().move(0, 0.03, -0.08).rx(-0.42 * (1 - p.spread) + gulp * 1.1); stem(r, 0.13, 0.06, 0.58, '#ffb52e', 0.5); if (p.far < 2) r.ball(0.05, 0.065, 0.07, '#f0713a', 0, -0.005, -0.57); r.ball(0.12, 0.2 + gulp * 0.06, 0.48, '#ffcb4a', 0, -0.05, -0.22).pop();
    if (p.far < 2) r.push().move(0, 0.12, 0.08).rx(-0.5).ball(0.07, 0.07, 0.2, '#ffe08a', 0, 0, 0.03).pop(); eye(r, p, 0.2, 0.07, -0.07, 0.045);
  },
  tail(r) { r.ball(0.28, 0.08, 0.28, '#fffaf0', 0, 0.24, 0.38); },
};
export const pelican = (r: Rig, p: Pose) => bird(r, p, PELICAN);

// ---- Macaws
export const macawOf = (back: string, head: string, belly: string, wing: string, tip: string, patch: string): Bird => ({
  hip: 0.1, out: 0.05, shank: 0.045, foot: 0.09, leg: '#594349', size: [0.6, 0.4, 0.7], tilt: 0.85,
  skin: [egg(0.28, 0.28, 0.48, back, 0, 0.08, 0.02)], trim: [egg(0.22, 0.2, 0.36, belly, 0, 0.02, -0.05, 1)],
  wing: { at: [0.12, 0.15, -0.08], inner: 0.28, outer: 0.3, broad: 0.23, tip: 0.17, c: [wing, tip], beat: 3.6, glide: 0.15, edge: tip },
  neck: { y: 0.1, z: -0.14, long: 0.07, w: 0.17, up: 0.5, fly: 0, c: head },
  head(r, p) { r.ball(0.24, 0.23, 0.25, head, 0, 0.04, -0.03).ball(0.1, 0.13, 0.14, '#ffe9c0', 0, 0.02, -0.15); if (p.far > 1) return; r.ball(0.07, 0.09, 0.08, INK, 0, -0.045, -0.16); for (const s of SIDES) r.ball(0.04, 0.12, 0.12, patch, s * 0.105, 0.035, -0.075); eye(r, p, 0.246, 0.05, -0.085, 0.045); if (!p.far) r.push().move(0, 0.13, 0.03 + nowAndThen(p, 5, 0.8) * 0.02).rx(0.5).ball(0.08, 0.07, 0.14, head).pop(); },
  // Longer than all the rest of it.
  tail(r, p) { r.move(0, 0.06, 0.2).rx(-0.2 * (1 - p.spread)).ball(0.14, 0.06, 0.44, back, 0, 0, 0.12).ball(0.1, 0.05, 0.56, tip, 0, -0.012, 0.32); },
});
const MACAWS = [macawOf('#f0702c', '#f0702c', '#ffb52e', '#ffc726', '#2f7f9f', '#fff1c9'), macawOf('#14808c', '#12a7a7', '#ffb52e', '#14808c', '#1f4f6a', '#fff1c9'), macawOf('#45a04a', '#6cc24a', '#ffd23f', '#2f8e52', '#f0a030', '#fff1c9')];
export const macaw = (r: Rig, p: Pose) => bird(r, p, MACAWS[p.n % 3]);

// ---- Roadrunner
const STREAK = '#7a5a3a', SAND = '#efe0c0', QUILL = '#4b3426';
const ROADRUNNER: Bird = {
  hip: 0.32, out: 0.07, shank: 0.045, foot: 0.13, leg: '#7f93a8', size: [0.8, 0.35, 0.8], tilt: 0.1,
  skin: [egg(0.27, 0.27, 0.54, STREAK, 0, 0.08, 0.01)], trim: [egg(0.23, 0.2, 0.44, SAND, 0, 0.02, -0.05, 1)],
  wing: { at: [0.12, 0.14, -0.08], inner: 0.18, outer: 0.16, broad: 0.18, tip: 0.12, c: [QUILL, QUILL], beat: 6, glide: 0, edge: SAND },
  neck: { y: 0.13, z: -0.15, long: 0.23, w: 0.11, up: 1, fly: 0.3, c: STREAK },
  head(r, p) { r.ball(0.17, 0.16, 0.24, STREAK, 0, 0.03, -0.03).push().move(0, 0.02, -0.11); stem(r, 0.06, 0.055, 0.25, '#3a343a', 0.4); r.pop(); if (p.far > 1) return; r.push().move(0, 0.09, 0).rx(0.9 - 0.8 * p.go + p.alert * 0.4).ball(0.075, 0.1, 0.26, QUILL, 0, 0, 0.06).pop(); if (!p.far) for (const s of SIDES) r.ball(0.03, 0.045, 0.12, '#4fa3e0', s * 0.074, 0.045, 0.02); eye(r, p, 0.158, 0.05, -0.07, 0.042, '#ffcf3f'); },
  tail(r, p) { r.move(0, 0.12, 0.2).rx(mix(0.75, 0.05, p.go) + nowAndThen(p, 5, 0.7) * 0.6).ball(0.12, 0.06, 0.66, QUILL, 0, 0, 0.26); if (p.far < 2) r.ball(0.08, 0.05, 0.12, SAND, 0, 0.003, 0.53); },
};
export const roadrunner = (r: Rig, p: Pose) => {
  // At full tilt it leans into it, and its legs are only a blur.
  const fast = p.gait > 1 ? p.go : 0;
  if (fast) r.move(0, -0.04 * fast, 0).rx(-0.2 * fast);
  if (fast > 0.5 && p.far < 2) { bird(r, { ...p, spread: 0, far: 2 }, ROADRUNNER); for (let i = 0; i < 6; i++) { const a = p.s * 3.1 + i * Math.PI / 3; r.limb((i & 1 ? 1 : -1) * 0.07, 0.36, 0, (i & 1 ? 1 : -1) * 0.07, 0.2 + Math.sin(a) * 0.18, Math.cos(a) * 0.22, 0.035, i & 1 ? '#7f93a8' : '#a9bacb'); } return; }
  bird(r, p, ROADRUNNER);
};

// ---- Eagle and condor
/** One that is only ever seen from below or far off, wings out. */
function glider(r: Rig, p: Pose, body: string, breast: string, w: Wing, head: (r: Rig) => void, tail: string, wedge: number) {
  r.push().rz(p.lean).rx(p.climb);
  const skin: Block[] = [egg(0.34, 0.32, 0.92, body, 0, 0, -0.04)];
  blocks(r, skin, p.far); if (p.far < 2) r.ball(0.28, 0.22, 0.6, breast, 0, -0.06, -0.12);
  if (p.coat.length) coat(r, p, skin, 0.3, [1, 0.6, 0.6]);
  wings(r, p, w);
  r.push().move(0, 0, 0.32).rx(0.05); for (const i of p.far ? [0] : [-1, 0, 1]) r.push().ry(i * wedge).ball(p.far ? 0.38 : 0.2, 0.05, 0.5, tail, 0, i ? -0.004 : 0, 0.17).pop(); r.pop();
  r.push().move(0, 0.04, -0.44).ry(Math.sin(p.t * 0.6 + p.n) * 0.5).rx(-0.25); head(r); r.pop().pop();
}
const EAGLE_W: Wing = { at: [0.14, 0.05, -0.06], inner: 0.72, outer: 0.7, broad: 0.46, tip: 0.36, c: ['#6b4226', '#6b4226'], beat: 1.1, glide: 0.82, edge: '#3a2820', fingers: '#3a2820' };
export const eagle = (r: Rig, p: Pose) => glider(r.scale(1.25), p, '#6b4226', '#4a3226', EAGLE_W, r => { r.ball(0.25, 0.23, 0.38, '#fffdf6', 0, 0, 0).push().move(0, 0, -0.14); stem(r, 0.11, 0.1, 0.17, '#ffc02e', 0.5); r.pop(); if (p.far < 2) r.ball(0.07, 0.11, 0.07, '#ffc02e', 0, -0.045, -0.28); eye(r, p, 0.225, 0.035, -0.09, 0.05); }, '#fffdf6', 0.32);
const CONDOR_W: Wing = { at: [0.15, 0.06, -0.06], inner: 0.95, outer: 0.9, broad: 0.54, tip: 0.44, c: ['#2e2b36', '#25222c'], beat: 0.7, glide: 0.94, edge: '#f1ece2', fingers: '#1c1a22' };
export const condor = (r: Rig, p: Pose) => glider(r.scale(1.3), p, '#2e2b36', '#2e2b36', CONDOR_W, r => { r.ball(0.31, 0.24, 0.2, '#fbf5e8', 0, -0.02, 0.05).ball(0.18, 0.18, 0.3, '#f08a72', 0, 0, -0.1).ball(0.075, 0.1, 0.17, '#f6e3c4', 0, -0.025, -0.25); eye(r, p, 0.168, 0.03, -0.14, 0.045); }, '#25222c', 0.24);

// ---- Bat
const FUR = '#5b4666', SKINNY = '#3d3048';
export const bat = (r: Rig, p: Pose) => {
  const open = p.spread, turn = p.t * 44 + p.n * 1.7, flap = Math.sin(turn) * 0.85, y = open < 0.5 ? -0.2 : 0;
  // Head down from the roof with its wings about it, or out and flapping.
  r.push().move(0, y, 0); if (open < 0.5) r.rx(Math.PI).rz(Math.sin(p.t * 0.8 + p.n) * 0.12); else r.rz(p.lean).rx(0.35);
  r.ball(0.2, 0.32, 0.19, FUR, 0, 0, 0).ball(0.2, 0.18, 0.18, FUR, 0, 0.18, -0.03);
  if (p.far < 2) for (const s of SIDES) { r.push().move(s * 0.055, 0.24, -0.02).rz(-s * 0.25).ball(0.09, 0.2, 0.04, FUR, 0, 0.07, 0); if (!p.far) r.ball(0.05, 0.13, 0.02, '#e59aa0', 0, 0.07, -0.016); r.pop(); r.ball(0.045, 0.045, 0.03, '#ffd94a', s * 0.045, 0.2, -0.108); }
  if (!p.far) for (const s of SIDES) r.push().move(s * 0.02, 0.135, -0.108).rx(Math.PI).can(0.018, 0.04, 0.012, GLINT, 0, 0, 0, 0).pop();
  if (p.coat.length) coat(r, p, [egg(0.2, 0.32, 0.19, FUR, 0, 0, 0)], 0.2, [0.5, 0.6, 0.4]);
  for (const s of SIDES) {
    r.push().move(s * 0.07, 0.04, 0.02);
    if (open < 0.5) r.ry(s * 0.35).ball(0.12, 0.38, 0.23, SKINNY, s * 0.03, -0.02, -0.02);
    else {
      // An arm along the top, and the skin hung from it in two scallops.
      r.rz(s * flap).ball(0.34, 0.25, 0.03, SKINNY, s * 0.13, 0, 0); r.bone(0, 0.09, 0, s * 0.27, 0.11, 0, 0.05, 0.035, FUR);
      r.move(s * 0.26, 0, 0).rz(s * flap * 0.5).ball(0.28, 0.2, 0.028, SKINNY, s * 0.09, 0.015, 0); if (!p.far) r.bone(0, 0.11, 0, s * 0.22, 0.04, 0, 0.035, 0.018, FUR);
    }
    r.pop();
  }
  r.pop();
};
