// What stands about the park to be used, out of boxes. Each is drawn at its feet, facing the way whoever uses it does, which is -z.
import type { Rig } from '../../../kit/three/rig.ts';
import { C } from '../../../engine/look.ts';
import { STEEL } from '../../../engine/look.ts';
import { DOWNWIND } from '../skies/today.ts';

const { ink, cream, yellow } = C;
const WOOD = '#a8703c', DARK = '#7a4a26', PALE = '#d8a668', BARK = '#6b4326', RED = '#f0503c', TEAL = '#1f8f94', DEEP = '#156a72', WICKER = '#d2a35c', WICKER2 = '#b07f3c', STONE = '#9aa0ab', STONE2 = '#7f8693', MOSS = '#6f9a4a', WHITE = '#fffaf0', LEMON = '#ffe14a';
const Q = Math.PI / 4;
const chance = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
/** A round one, standing with its foot at `y`. */
const round = (r: Rig, w: number, h: number, c: string, y: number, taper = 1) => r.can(w, h, w, c, 0, y + h / 2, 0, taper);
/** One lying along z, `l` long. */
const drum = (r: Rig, w: number, h: number, l: number, c: string, x = 0, y = 0, z = 0) => r.push().move(x, y, z).rx(Math.PI / 2).can(w, l, h, c).pop();

// ---- Fishing
/** How long a rod is, and how far up over the way they face it is held. */
const LONG = 2.7;
/** From where it is held, along -z, bending by `bend` toward its tip. Leaves the rig as it was, and puts where the tip is into `tip`. */
export function rod(r: Rig, c: string, bend: number, tip: { x: number; y: number; z: number }, wound = 0) {
  r.push();
  // Cork, a reel with its handle, then the rod itself in lengths, each thinner, with a ring at each joint.
  r.bone(0, 0, 0.27, 0, 0, -0.15, 0.062, 0.05, '#d9a96a').ball(0.07, 0.07, 0.07, ink, 0, 0, 0.29);
  r.box(0.03, 0.09, 0.04, ink, 0, -0.06, -0.05).push().move(0, -0.13, -0.05).rx(wound).push().rz(Math.PI / 2).can(0.15, 0.1, 0.15, STEEL).can(0.1, 0.11, 0.1, WHITE).pop().pill(0.05, 0.02, 0.1, ink, 0.07, 0, 0.03).ball(0.07, 0.045, 0.045, RED, 0.11, 0, 0.075).pop();
  r.move(0, 0, -0.18);
  for (let i = 0; i < 6; i++) {
    const l = (LONG - 0.18) / 6, k = 0.036 - i * 0.0045;
    r.rx(-bend * (0.25 + i * 0.32) * 0.35).bone(0, 0, 0, 0, 0, -l, k, k - 0.0045, c).move(0, 0, -l);
    r.ball(k + 0.018, k + 0.018, 0.035, cream);
  }
  tip.x = r.m[9]; tip.y = r.m[10]; tip.z = r.m[11];
  r.pop();
}
/** A float on the water, its middle where the water comes to. */
export function bobber(r: Rig, k = 1) {
  r.push().scale(k).ball(0.21, 0.2, 0.21, WHITE, 0, -0.02, 0).ball(0.215, 0.17, 0.215, RED, 0, 0.045, 0).can(0.05, 0.2, 0.05, yellow, 0, 0.2, 0).ball(0.075, 0.075, 0.075, ink, 0, 0.3, 0).pop();
}
/** From the tip of a rod to a float, hanging slack by `slack` metres, and `far` metres thick at that end, so that a long one can still be seen there. The rig is left at the origin of the field. */
export function line(r: Rig, a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }, slack: number, far = 0.014) {
  r.reset();
  const n = 7; let x = a.x, y = a.y, z = a.z;
  for (let i = 1; i <= n; i++) { const t = i / n, X = a.x + (b.x - a.x) * t, Y = a.y + (b.y - a.y) * t - slack * 4 * t * (1 - t), Z = a.z + (b.z - a.z) * t; r.limb(x, y, z, X, Y, Z, 0.014 + (far - 0.014) * t, WHITE); x = X; y = Y; z = Z; }
}
/** What is by a rod: a forked stick to rest it in, a creel, a bucket and a tin of bait. `free` has the rod in it. */
export function pitch(r: Rig, n: number, free: boolean, tip: { x: number; y: number; z: number }) {
  const c = RODS[n % RODS.length];
  // The stick, its fork, and a red flag on it that shows from far off.
  r.push().move(0.35, 0, -0.35).bone(0, 0, 0, 0, 0.6, 0, 0.075, 0.065, BARK).bone(0, 0.6, 0, -0.1, 0.8, 0, 0.055, 0.045, BARK).bone(0, 0.6, 0, 0.1, 0.8, 0, 0.055, 0.045, BARK);
  if (free) { r.push().move(0, 0.74, 0.02).rx(0.42).move(0, 0, 0.35); rod(r, c, 0.06, tip); r.pop(); }
  r.pop();
  // The creel: a basket with a lid, a strap and a tail hanging out.
  r.push().move(-0.62, 0, 0.12).ry(0.35).soft(0.46, 0.28, 0.33, WICKER, 0, 0.14, 0, 0.6, 1.1).soft(0.53, 0.07, 0.4, WICKER2, 0, 0.285, 0, 0.7).soft(0.06, 0.31, 0.03, DARK, 0.12, 0.17, -0.18, 0.6).soft(0.06, 0.31, 0.03, DARK, -0.12, 0.17, -0.18, 0.6);
  r.push().move(0.2, 0.27, -0.12).rz(-0.5).rx(0.2).ball(0.06, 0.24, 0.11, '#8fd0d8', 0, 0.04, 0).push().move(0, 0.13, 0).can(0.035, 0.1, 0.07, '#2f6f8f', 0, 0.03, 0, 2.6).pop().pop().pop();
  // A bucket with its handle down, and a tin with a worm looking out.
  r.push().move(-0.3, 0, 0.62); round(r, 0.31, 0.32, '#4f8fd0', 0, 1.2); round(r, 0.4, 0.05, WHITE, 0.3); round(r, 0.32, 0.012, '#2f6fa8', 0.345); r.bone(-0.19, 0.3, 0, -0.13, 0.2, -0.18, 0.024, 0.024, STEEL).bone(0.19, 0.3, 0, 0.13, 0.2, -0.18, 0.024, 0.024, STEEL).bone(-0.13, 0.2, -0.18, 0.13, 0.2, -0.18, 0.024, 0.024, STEEL).pop();
  r.push().move(0.52, 0, 0.42); round(r, 0.17, 0.13, STEEL, 0); round(r, 0.175, 0.05, RED, 0.04); r.bone(0.01, 0.1, 0, 0.02, 0.2, 0, 0.035, 0.035, '#ff9aa8').bone(0.02, 0.2, 0, 0.06, 0.22, 0, 0.035, 0.03, '#ff9aa8').pop();
}
const RODS = ['#e8543c', '#2f8fd0', '#3fae6a', '#8f5be8', '#ff9a2e'];
export const rodColour = (n: number) => RODS[n % RODS.length];

// ---- Viewfinders
/** The post and its plate, and then the head on top, turned by `yaw` and `pitch` from the way it stands. */
export function viewfinder(r: Rig, yaw: number, pitch: number, glint = 0) {
  round(r, 0.7, 0.06, STONE2, 0); round(r, 0.56, 0.07, DEEP, 0.06);
  round(r, 0.34, 0.14, TEAL, 0.13, 0.6); round(r, 0.2, 0.78, TEAL, 0.22, 0.85); round(r, 0.24, 0.05, yellow, 0.6); round(r, 0.28, 0.08, TEAL, 0.98);
  // A step for whoever is too short, and a plate that says which way to look.
  r.up(0.5, 0.12, 0.26, WOOD, 0, 0, 0.4).up(0.5, 0.02, 0.05, DARK, 0, 0.12, 0.33);
  r.push().move(0, 1.12, 0).ry(yaw);
  // The yoke it tips in.
  r.up(0.5, 0.05, 0.16, DEEP, 0, -0.06, 0); for (const s of [-1, 1]) r.soft(0.06, 0.38, 0.15, DEEP, s * 0.25, 0.12, 0, 0.7).ball(0.09, 0.14, 0.14, yellow, s * 0.285, 0.22, 0);
  r.move(0, 0.24, 0).rx(pitch);
  // Its big round head, narrower to the back, with a brow over the lenses.
  r.soft(0.44, 0.35, 0.44, TEAL, 0, 0, 0, 0.8); drum(r, 0.36, 0.26, 0.14, DEEP, 0, 0, 0.24); r.soft(0.47, 0.06, 0.18, yellow, 0, 0.14, -0.23, 0.8);
  for (const s of [-1, 1]) {
    drum(r, 0.19, 0.19, 0.12, ink, s * 0.105, 0.01, -0.24); drum(r, 0.14, 0.14, 0.014, '#37b4e0', s * 0.105, 0.01, -0.3); r.ball(0.045, 0.045, 0.012, WHITE, s * 0.105 - 0.028, 0.035, -0.307);
    drum(r, 0.115, 0.115, 0.1, ink, s * 0.08, 0.02, 0.33);
    // Grips to turn it by.
    r.pill(0.16, 0.045, 0.045, STEEL, s * 0.27, -0.09, 0.2).pill(0.06, 0.06, 0.18, ink, s * 0.34, -0.09, 0.25);
  }
  // The slot for a coin, and the coin somebody left in it.
  r.box(0.13, 0.16, 0.03, STEEL, 0, -0.1, 0.31).box(0.02, 0.07, 0.034, ink, 0.025, -0.085, 0.312).box(0.016, 0.055, 0.055, yellow, 0.025, -0.07, 0.33);
  // The sun on its glass, for whoever it looks toward.
  if (glint > 0.02) for (const s of [-1, 1]) { r.push().move(s * 0.105, 0.01, -0.34).rz(glint * 2.2); const k = glint; r.ball(1.1 * k, 0.07 * k, 0.02, '#ffffff').ball(0.07 * k, 1.1 * k, 0.02, '#ffffff').ball(0.28 * k, 0.28 * k, 0.02, '#fff6c8').pop(); }
  r.pop();
}

// ---- Campfires
/** `burning` is how long it has been lit, in seconds, or -1, and `left` 0 to 1 how much of that there is still to go. */
export function campfire(r: Rig, n: number, burning: number, left: number, t: number) {
  for (let i = 0; i < 9; i++) { const a = i * Math.PI * 2 / 9 + chance(n + i) * 0.2, k = 0.2 + chance(n * 3 + i) * 0.09; r.push().move(Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62).ry(a + i).ball(k * 1.5, k * 1.3, k * 1.25, i % 3 ? STONE : STONE2, 0, k * 0.38, 0).pop(); }
  round(r, 1.05, 0.04, '#4a4038', 0);
  const lit = burning >= 0, char = lit ? '#3a2a22' : BARK;
  // A tepee of sticks over a crossed pair, with kindling and a page of a map under it.
  for (let i = 0; i < 6; i++) { r.push().ry(i * Math.PI / 3 + 0.3).move(0, 0, 0.34).rx(-0.5).can(0.1, 0.72, 0.1, lit && burning > 8 ? char : i & 1 ? BARK : DARK, 0, 0.36, 0, 0.8).can(0.075, 0.03, 0.075, PALE, 0, 0.72, 0).pop(); }
  r.push().ry(0.5).pill(0.74, 0.12, 0.13, char, 0, 0.08, 0).pill(0.13, 0.12, 0.74, char, 0, 0.1, 0).pop();
  if (!lit) { for (let i = 0; i < 5; i++) r.push().ry(i * 1.3).up(0.24, 0.035, 0.03, PALE, 0.1, 0.12, 0).pop(); r.push().ry(0.4).rx(0.2).up(0.2, 0.09, 0.16, WHITE, 0, 0.13, 0.02).pop(); }
  // Somewhere to sit: a log either side, and a bag of marshmallows on one.
  for (const s of [-1, 1]) { r.push().move(s * 1.38, 0, 0.1).ry(s * 0.12); drum(r, 0.4, 0.36, 1.25, BARK, 0, 0.165, 0); drum(r, 0.32, 0.28, 1.27, PALE, 0, 0.165, 0); drum(r, 0.16, 0.14, 1.275, '#b8834a', 0, 0.165, 0); r.pop(); }
  r.push().move(1.36, 0.34, -0.22).ry(0.4).soft(0.21, 0.25, 0.15, '#ff8fb0', 0, 0.12, 0, 0.7).soft(0.22, 0.07, 0.16, WHITE, 0, 0.11, 0, 0.6); for (const [x, z] of [[-0.18, 0.08], [-0.2, -0.06], [0.02, 0.17]]) r.can(0.08, 0.075, 0.08, WHITE, x, 0.035, z); r.pop();
  // Sticks stuck in the ground ready.
  for (let i = 0; i < 3; i++) r.push().move(-1.02 + i * 0.09, 0, -0.78).rx(-0.12).rz(0.12 - i * 0.12).can(0.035, 0.8, 0.035, WOOD, 0, 0.4, 0).can(0.085, 0.09, 0.085, WHITE, 0, 0.82, 0).pop();
}
/** Its flames, drawn as bright as they are. */
export function flames(r: Rig, burning: number, left: number, t: number) {
  const up = Math.min(1, burning / 1.4) * Math.min(1, 0.35 + left * 3);
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4, f = 0.72 + 0.28 * Math.sin(t * (7 + i % 4) + i * 1.9), d = i < 3 ? 0 : 0.17 + (i % 3) * 0.05, h = (i < 3 ? 1.05 - i * 0.18 : 0.66 - (i % 4) * 0.09) * f * up, k = (i < 3 ? 0.26 : 0.17) * up;
    r.push().move(Math.cos(a) * d, 0.1, Math.sin(a) * d).ry(a + t * 0.6).rz(Math.sin(t * 5 + i) * 0.12).can(k * 1.35, h, k * 1.35, '#ff7a1c', 0, h / 2, 0, 0.06, 0.7); if (i < 5) r.can(k * 0.9, h * 0.66, k * 0.9, '#ffe26a', 0, h * 0.33, -k * 0.36, 0.06, 0.7); r.pop();
  }
  r.can(0.62, 0.08, 0.62, '#ff8a2e', 0, 0.09, 0);
  for (let i = 0; i < 9; i++) { const u = (t * (0.5 + chance(i) * 0.4) + chance(i * 7)) % 1, a = i * 2.1 + u * 2, k = 0.06 * (1 - u); r.push().move(Math.cos(a) * (0.12 + u * 0.35), 0.5 + u * 2.6, Math.sin(a) * (0.12 + u * 0.35)).ry(u * 9).ball(k, k, k, u < 0.5 ? '#ffd24a' : '#ff7a2e').pop(); }
}
/** Its smoke, thick and going up a long way before the wind has it, to see from right across the island. Grey enough to show against the sky as well as against trees. */
export function smoke(r: Rig, burning: number, left: number, t: number) {
  for (let i = 0; i < 24; i++) {
    const u = (i / 24 + t * 0.03) % 1, high = u * 52;
    // It has only got so far yet, and at the end what is there goes on up.
    if (high > burning * 4 || left < 0.06 && high < (0.06 - left) * 800) continue;
    const k = (0.5 + 4.8 * u) * Math.min(1, (1 - u) * 4), g = i % 3 ? '#c9ced8' : '#aeb5c2', lean = high * u * 0.42;
    r.push().move(DOWNWIND[0] * lean + Math.sin(i * 2.4 + t * 0.3) * u * 1.6, 1.5 + high, DOWNWIND[1] * lean + Math.cos(i * 1.7) * u * 1.6).ry(i * 1.3 + t * 0.15).rx(i).ball(k * 1.2, k * 1.05, k * 1.2, g).pop();
  }
}
/** A marshmallow on a stick from where it is held, along -z: `done` from 0 to 1 goes from white to golden brown. */
export function marshmallow(r: Rig, done: number) {
  const mix = (a: number[], b: number[], u: number) => `#${a.map((v, i) => Math.round(v + (b[i] - v) * u).toString(16).padStart(2, '0')).join('')}`, c = mix([255, 250, 240], [214, 138, 62], done), top = mix([255, 250, 240], [156, 84, 34], done);
  r.bone(0, 0, 0.11, 0, 0, -0.83, 0.032, 0.026, WOOD).push().move(0, 0, -0.84).rz(done * 9); drum(r, 0.155, 0.155, 0.16, c); r.ball(0.13, 0.06, 0.13, top, 0, 0.06, 0).pop();
}

// ---- Hot springs
/** A pool inside a ring of stones, with steps, towels and a bucket. */
export const POOL = 0.4;
export function spring(r: Rig, n: number, t: number) {
  // The rim: big stones shoulder to shoulder, a few with moss on.
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 + chance(n + i) * 0.1, k = 0.5 + chance(n * 5 + i) * 0.2, h = 0.42 + chance(n * 2 + i) * 0.16; r.push().move(Math.cos(a) * 1.86, 0, Math.sin(a) * 1.86).ry(-a + chance(i) * 0.3).soft(k * 1.12, h + 0.06, 0.8, i % 3 ? STONE : STONE2, 0, (h + 0.06) / 2, 0, 0.95, 0.85); if (chance(n + i * 11) > 0.62) r.ball(k * 0.75, 0.12, 0.5, MOSS, 0.02, h + 0.04, 0); r.pop(); }
  // Rings of colour, as the big springs have: rust, gold, then green to blue in the middle.
  const rings: [number, string][] = [[3.5, '#d8752e'], [3.24, '#f2b53a'], [2.96, '#8fd07a'], [2.62, '#4fd0c4'], [1.7, '#37b4e0']];
  rings.forEach(([w, c], i) => round(r, w, 0.012, c, POOL - 0.05 + i * 0.012));
  // Bubbles, and light going over it.
  for (let i = 0; i < 9; i++) { const u = (t * 0.45 + chance(i + n)) % 1, a = i * 2.4, d = 0.3 + chance(i * 3 + n) * 0.9, k = 0.05 + 0.1 * Math.sin(u * Math.PI); r.ball(k, k, k, '#d8fbff', Math.cos(a) * d, POOL + 0.012, Math.sin(a) * d); }
  // Two steps up to it, a rail with a towel on, a bucket, and a folded pair of towels.
  r.push().move(0, 0, 2.3).up(1, 0.16, 0.6, PALE).up(1.02, 0.03, 0.62, WOOD, 0, 0.15, 0).up(1, 0.32, 0.3, PALE, 0, 0, -0.2).up(1.02, 0.03, 0.34, WOOD, 0, 0.31, -0.2).pop();
  r.push().move(1.75, 0, 1.75).ry(-Q).can(0.1, 1.05, 0.1, DARK, -0.45, 0.525, 0).can(0.1, 1.05, 0.1, DARK, 0.45, 0.525, 0).pill(1.2, 0.09, 0.09, WOOD, 0, 1.02, 0).soft(0.5, 0.62, 0.14, WHITE, -0.08, 0.77, 0, 0.8).soft(0.51, 0.12, 0.15, RED, -0.08, 0.62, 0, 0.6).pop();
  r.push().move(-1.65, 0, 1.95).ry(0.5).up(0.5, 0.26, 0.36, PALE).up(0.54, 0.05, 0.4, WOOD, 0, 0.24, 0).soft(0.38, 0.1, 0.28, '#7fd0e8', 0, 0.34, 0, 0.9).soft(0.35, 0.1, 0.26, '#ffd27a', 0, 0.43, 0, 0.9).pop();
}
/** What comes off it. */
export function steam(r: Rig, n: number, t: number) {
  // Curling ribbons, as steam is drawn over a cup of tea: loose puffs look like stones, or a flock of birds.
  for (let i = 0; i < 9; i++) {
    const u = (t * 0.16 + i * 0.382 + chance(n)) % 1, a = i * 2.4 + n, d = 0.25 + chance(i * 5 + n) * 1.15, X = Math.cos(a) * d + u * 0.25, Z = Math.sin(a) * d, foot = 0.4 + u * 1.1, tall = 0.7 + chance(i + n) * 0.5;
    let x = 0, y = 0;
    for (let q = 0; q <= 7; q++) { const h = foot + tall * q / 7, w = X + Math.sin(h * 5.2 - t * 1.5 + i) * 0.1 * (0.4 + h * 0.5); if (q) r.limb(x, y, Z, w, h, Z, 0.055 * Math.sin(u * Math.PI) * Math.sin((q - 0.5) / 7 * Math.PI), '#f6fcff'); x = w; y = h; }
  }
}

// ---- Lemonade
/** A stall whoever minds it has just stepped away from: `cups` of CUPS left in the jug. */
export function stall(r: Rig, cups: number, most: number, t: number) {
  // The counter, planked, with a painted front to whoever comes up to it.
  r.push().move(0, 0, -0.75);
  r.up(1.9, 0.86, 0.6, WHITE).up(1.94, 0.08, 0.64, WOOD, 0, 0, 0).up(2.1, 0.07, 0.8, PALE, 0, 0.86, 0).up(2.12, 0.03, 0.82, WOOD, 0, 0.85, 0);
  for (let i = 0; i < 5; i++) r.up(0.2, 0.74, 0.62, LEMON, -0.76 + i * 0.38, 0.08, 0);
  // A lemon on a round board, with a leaf.
  r.push().move(0, 0.48, 0.33); drum(r, 0.62, 0.56, 0.04, WHITE); r.rz(0.45).ball(0.4, 0.28, 0.1, LEMON).ball(0.52, 0.09, 0.08, LEMON).ball(0.17, 0.09, 0.07, '#4fae4a', 0.17, 0.15, 0).pop();
  // Posts and a scalloped awning in stripes.
  for (const [x, z] of [[-0.96, -0.3], [0.96, -0.3], [-0.96, 0.3], [0.96, 0.3]]) r.can(0.09, 2.2, 0.09, WOOD, x, 1.1, z);
  r.push().move(0, 2.24, 0).rx(0.2); for (let i = 0; i < 9; i++) { const x = -0.96 + i * 0.24, c = i & 1 ? WHITE : '#ffc42e', sway = Math.sin(t * 2 + i) * 0.05; r.up(0.24, 0.06, 1.3, c, x, 0, 0.05).push().move(x, 0.03, 0.7).rx(sway).push().rx(Math.PI / 2).can(0.24, 0.035, 0.24, c, 0, 0, 0.14).pop().box(0.235, 0.15, 0.034, c, 0, -0.07, 0).pop(); } r.pop();
  // Bunting between the posts, and a big lemon on top that shows from far off.
  r.push().move(0, 2.62, -0.1).ry(Math.sin(t * 0.5) * 0.3).ball(0.68, 0.52, 0.5, LEMON).ball(0.86, 0.17, 0.17, LEMON).can(0.07, 0.16, 0.07, DARK, 0, 0.3, 0).push().move(0.14, 0.33, 0).rz(-0.4).ball(0.32, 0.07, 0.18, '#4fae4a').pop().pop();
  // The jug, as full as it is, with ice and a slice in it.
  r.push().move(-0.42, 0.93, 0.05); round(r, 0.3, 0.03, '#cfeef6', 0); const full = 0.4 * cups / most; if (cups) { round(r, 0.27, full, '#ffe768', 0.03); r.soft(0.09, 0.07, 0.09, '#f2fdff', 0.05, full + 0.03, -0.03, 0.6).can(0.14, 0.024, 0.14, LEMON, -0.03, full + 0.04, 0.04); }
  for (let i = 0; i < 4; i++) r.push().ry(i * Math.PI / 2 + Q).can(0.034, 0.46, 0.034, '#dff6fb', 0.142, 0.25, 0).pop(); r.push().move(0, 0.47, 0).ring(0.32, 0.04, 0.04, '#dff6fb').pop(); r.bone(0.14, 0.4, 0, 0.28, 0.35, 0, 0.042, 0.042, '#dff6fb').bone(0.28, 0.35, 0, 0.26, 0.14, 0, 0.042, 0.042, '#dff6fb').bone(0.26, 0.14, 0, 0.13, 0.1, 0, 0.042, 0.042, '#dff6fb'); r.pop();
  // Cups in a stack, a bowl of lemons, half of one, and a tin for coins.
  for (let i = 0; i < 4; i++) r.can(0.11, 0.1, 0.11, i & 1 ? WHITE : '#ff8a7a', 0.02, 0.98 + i * 0.055, 0.08, 1.25); r.can(0.11, 0.14, 0.11, WHITE, 0.2, 1, 0.16, 1.25);
  r.push().move(0.6, 0.93, 0); round(r, 0.34, 0.1, '#4f9fd8', 0, 1.3); round(r, 0.47, 0.03, WHITE, 0.09); for (const [x, y, z] of [[-0.08, 0.1, 0.05], [0.09, 0.1, 0.03], [0, 0.1, -0.1], [0.01, 0.2, 0]]) r.push().move(x, y + 0.06, z).ry(x * 9).ball(0.21, 0.14, 0.14, LEMON).pop(); r.pop();
  r.can(0.13, 0.055, 0.13, LEMON, 0.33, 0.955, -0.16).can(0.1, 0.014, 0.1, '#fff6b0', 0.33, 0.984, -0.16).can(0.15, 0.15, 0.15, RED, -0.76, 1.005, 0.12).box(0.08, 0.012, 0.02, ink, -0.76, 1.08, 0.12);
  r.pop();
  // Sacks of lemons and a stool round the back.
  r.push().move(1.25, 0, -0.95).ry(0.3).soft(0.46, 0.44, 0.4, '#c89a5e', 0, 0.21, 0, 0.9, 0.85); for (const [x, z] of [[-0.08, 0.05], [0.09, -0.04], [0.02, 0.1]]) r.ball(0.16, 0.13, 0.13, LEMON, x, 0.45, z); r.pop();
}
export const cup = (r: Rig, full: number) => { r.can(0.1, 0.15, 0.1, WHITE, 0, 0.075, 0, 1.25).can(0.118, 0.05, 0.118, '#ff8a7a', 0, 0.08, 0, 1.07).can(0.105, 0.012, 0.105, full > 0.1 ? '#ffe768' : '#e8e0d0', 0, 0.15, 0).push().move(0.02, 0.12, 0).rz(-0.25).can(0.02, 0.16, 0.02, RED, 0, 0.08, 0).pop(); };

// ---- Kites
const KITES: readonly (readonly [string, string, string])[] = [['#ff4f5e', '#ffcf3f', '#2f7de0'], ['#2fb8d0', '#fff6e0', '#ff7a2e'], ['#8f5be8', '#ffcf3f', '#3fc98a'], ['#ff8a1f', '#fff6e0', '#2f9f5a'], ['#3f6fe0', '#ff8fb0', '#ffe14a']];
/** The kite itself, its nose up and its face to -z: its panels, a cross of sticks, a face, and a long tail of bows. */
export function kite(r: Rig, n: number, t: number, wind: number) {
  const [a, b, c] = KITES[n % KITES.length], fold = Math.sin(t * 5) * 0.02 * wind;
  // Wide at a third of the way down, to a point at each end, with a smaller one inside it.
  r.push().move(0, 0.27, 0).rx(fold).soft(1.75, 0.81, 0.04, a, 0, 0.4, 0, 0, 0.01).rz(Math.PI).soft(1.75, 1.43, 0.04, b, 0, 0.71, 0, 0, 0.01).soft(0.95, 0.8, 0.055, c, 0, 0.4, 0, 0, 0.01).pop();
  r.pill(0.05, 2.3, 0.05, DARK, 0, -0.04, -0.035).pill(1.75, 0.05, 0.05, DARK, 0, 0.27, -0.035);
  // It smiles, being up there.
  for (const s of [-1, 1]) r.ball(0.2, 0.25, 0.05, WHITE, s * 0.22, 0.47, -0.05).ball(0.1, 0.14, 0.05, ink, s * 0.2, 0.45, -0.065).bone(0, 0, -0.06, s * 0.2, 0.09, -0.06, 0.06, 0.05, ink);
  r.push().move(0, -1.2, 0);
  for (let i = 0; i < 8; i++) { r.rx(-0.12 * wind).rz(Math.sin(t * 3.4 - i * 0.8) * 0.24).can(0.026, 0.38, 0.026, WHITE, 0, -0.18, 0).move(0, -0.34, 0); const k = i % 3 === 0 ? a : i % 3 === 1 ? b : c; for (const s of [-1, 1]) r.push().rz(-s * 1.4).can(0.06, 0.2, 0.035, k, 0, 0.1, 0, 2.6, 0.5).pop(); }
  r.pop();
}
/** Two grips with the string wound on between them. */
export const reel = (r: Rig, turn: number) => { r.pill(0.52, 0.055, 0.055, WOOD).push().rx(turn).rz(Math.PI / 2).can(0.16, 0.2, 0.16, WHITE); for (const s of [-1, 1]) r.can(0.23, 0.04, 0.23, RED, 0, s * 0.12, 0); r.pop(); };
/** Where one is kept: a post in the ground with a wind sock, which hangs toward `wind`, and the kite leaning on it if nobody is flying it. */
export function mast(r: Rig, n: number, t: number, free: boolean, wind = 0.7) {
  const [a, b] = KITES[n % KITES.length];
  r.push().move(0.75, 0, -0.45); round(r, 0.4, 0.09, STONE2, 0); r.can(0.1, 3, 0.1, WHITE, 0, 1.5, 0); for (let i = 0; i < 4; i++) r.can(0.108, 0.34, 0.108, RED, 0, 0.47 + i * 0.72, 0); r.ball(0.2, 0.18, 0.2, yellow, 0, 3.05, 0);
  r.push().move(0, 2.86, 0).ry(wind + Math.sin(t * 0.8) * 0.25); for (let i = 0; i < 6; i++) { const k = 0.34 - i * 0.035; r.rx(-0.05 + Math.sin(t * 4 - i * 0.7) * 0.07).push().move(0, 0, 0.18).rx(Math.PI / 2).can(k, 0.24, k, i & 1 ? WHITE : '#ff7a2e', 0, 0, 0, 1 - 0.03 / k).pop().move(0, 0, 0.23); } r.pop();
  if (free) { r.push().move(-0.02, 1.12, 0.34).rx(0.2).rz(0.12).scale(0.78); kite(r, n, 0, 0); r.pop().push().move(-0.5, 0.08, 0.5).ry(0.6); reel(r, 0.4); r.pop(); }
  else r.can(0.3, 0.02, 0.3, a, 0, 0.1, 0).can(0.12, 0.03, 0.12, b, 0, 0.115, 0);
  r.pop();
}
