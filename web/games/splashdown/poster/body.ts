// People as the posters have them, out of the smooth shapes of a Rig (kit/three/shapes.ts): bent limbs that thin towards their ends, hands with fingers, a neck and a face.
// They move by the very same Pose as Paintball's box figures (paintball/models.ts), whose place these take wherever a rig is smooth, and stand as tall. Clothes are drawn with the parts here too (wardrobe/).
import type { Rig } from '../../../kit/three/rig.ts';
import { shapes } from '../../../kit/three/shapes-on.ts';
import { C, GOLD } from '../../paintball/look.ts';
import { HELD, gunModel, skinned } from '../../paintball/guns.ts';
import { BACK, BEACON, BEACON_RANK, FEET, HEAD, LAMP, OUT_FOR, UNDER, badge, binoculars, grenade, holdGun, round, sentry, torch, type Hold, type Outfit, type Pose, type Sleeve } from '../../paintball/models.ts';
import { GRENADE, RIFLE, SENTRY, THERMAL, isBring, specOf } from '../../paintball/rules.ts';
import { isGun } from '../../paintball/physics.ts';

const { ink, cream, yellow, skin } = C;
export const HAIR = '#5a3b28', SOLE = '#f4ecd6', KHAKI = '#b99a63', LIPS = '#7a4526';
/** Paintball's own steel would be printed in the blue of one of the sides. */
export const STEEL = '#9aa6b8';

/** How thick the line round them is at eight metres, how far off they do with fewer shapes, and how small a thing may be to be drawn at all from there. */
const EDGE = 0.024, FAR = 38, LEAST = 0.0036;
/** How far down the knee is from the hip and the ankle from the knee, for whoever stands on their own legs, and for whoever is held just so on something that was built to the box figures. */
const LONG = [0.36, 0.33] as const, SHORT = [0.32, 0.3] as const;
/** How high the ankle is over the sole. The frame of a foot (FEET) is this far over the sole, up the shin. */
const ANKLE = 0.1, FOOT = 0.39;
/** The legs being drawn now, for whoever dresses them. */
export const leg = { thigh: LONG[0] as number, shin: LONG[1] as number };
/** From the belt: how high the shoulders are and how far out, and where the head starts and how big it is next to a box one. Hats and faces are drawn to the size of the box one. */
const SY = 0.585, SX = 0.24, NECK = 0.755, BIG = 0.84, ARM = 0.34;

// ---- Parts of a body, for clothes to be drawn with

/** How wide the trunk is `y` up from the belt, and how deep next to that. */
export const broad = (y: number) => 0.405 + 0.125 * Math.max(0, Math.min(1, y / 0.66));
export const DEEP = 0.66;
/** The trunk from the belt to the shoulders, which it rounds off itself. `fat` is how much of a coat it is. */
export function trunk(r: Rig, c: string, fat = 0, low = 0.02) {
  const w = broad(low) + fat; r.can(w, 0.69 - low, w * DEEP, c, 0, (0.69 + low) / 2, 0, (broad(0.66) + fat) / w, 1);
}
/** What goes round the trunk at a height, `h` high, such as a belt, a hem or a stripe. `out` is how far it stands out. */
export function round_(r: Rig, y: number, h: number, c: string, out = 0.014, soft = 0.4) { const w = broad(y) + out; r.can(w, h, w * DEEP, c, 0, y, 0, 1 + 0.19 * h / w, soft); }
/** The hips, in what the legs wear. */
export const hips = (r: Rig, c: string) => r.ball(0.4, 0.27, 0.29, c, 0, 0.03, 0);
/** Where the front of the trunk is at a height, off to one side. */
export const front = (y: number, x = 0, fat = 0) => { const w = (broad(y) + fat) / 2; return -DEEP * Math.sqrt(Math.max(0.05, w * w - x * x)); };
export const collar = (r: Rig, c: string) => r.ring(0.27, 0.085, 0.24, c, 0, 0.67, 0);
/** A scarf round the neck, as every ranger has. */
export function kerchief(r: Rig, c: string, knot = c) {
  collar(r, c); if (r.far) return;
  r.push().move(0, 0.625, -0.135).rx(0.18).rz(Math.PI).can(0.17, 0.13, 0.045, c, 0, 0.04, 0, 0.1).pop().ball(0.055, 0.05, 0.05, knot, 0, 0.645, -0.15);
}
/** Shorts to over the knee, or trousers all the way. */
export function thigh(r: Rig, cloth: string, bare: string | null, t = 0.2) {
  const { thigh: l } = leg;
  if (bare === null) { r.bone(0, 0.02, 0, 0, -l, 0, t, t * 0.8, cloth); return; }
  r.bone(0, 0.02, 0, 0, -l * 0.8, 0, t, t * 0.93, cloth); if (!r.far) r.bone(0, -l * 0.7, 0, 0, -l, 0, 0.128, 0.122, bare);
}
export const shin = (r: Rig, c: string, a = 0.125, b = 0.095) => r.bone(0, 0, 0, 0, -leg.shin, 0, a, b, c);
/** A sock or the leg of a boot, from `from` to `to` of the way down the shin. */
export const sock = (r: Rig, c: string, from: number, to: number, a = 0.14, b = a * 0.94) => r.bone(0, -leg.shin * from, 0, 0, -leg.shin * to, 0, a, b, c);
/** A boot with a turned-down sock and a pale sole, the sole at -0.39. */
export function boot(r: Rig, c: string, cuff: string | null = cream, sole = SOLE) {
  r.bone(0, -0.335, 0.035, 0, -0.33, -0.12, 0.15, 0.138, c); if (r.far) return;
  r.bone(0, -0.2, 0.005, 0, -0.31, 0.02, 0.145, 0.15, c).pill(0.16, 0.05, 0.33, sole, 0, -0.367, -0.045);
  if (cuff) r.ring(0.165, 0.045, 0.165, cuff, 0, -0.205, 0.005);
}
export function trainer(r: Rig, c: string, sole = SOLE) {
  r.bone(0, -0.335, 0.035, 0, -0.34, -0.12, 0.14, 0.128, c); if (r.far) return;
  r.pill(0.155, 0.055, 0.33, sole, 0, -0.367, -0.045).ball(0.12, 0.1, 0.13, c, 0, -0.29, 0.02).ball(0.08, 0.03, 0.09, sole, 0, -0.277, -0.09);
}
/** A head of box size, from the bottom of its neck: its face is at -0.21, its brow at 0.33 and its crown at 0.44. */
export function skull(r: Rig, c: string) {
  r.can(0.17, 0.26, 0.17, c, 0, -0.03, 0.02, 0.9, 0.3).ball(0.4, 0.43, 0.42, c, 0, 0.225, 0);
  if (r.far) return;
  r.ball(0.29, 0.24, 0.3, c, 0, 0.115, -0.05).ball(0.062, 0.085, 0.08, c, 0, 0.19, -0.215);
  for (const s of [-1, 1]) r.ball(0.06, 0.11, 0.08, c, s * 0.2, 0.2, 0.01);
}
/** Short hair, close to the head, as low as the ears behind. */
export const crop = (r: Rig, c: string) => r.ball(0.43, 0.4, 0.42, c, 0, 0.26, 0.032);
export function smile(r: Rig, c = LIPS, w = 0.1, y = 0.1) {
  if (r.far) return;
  r.bone(-w / 2, y + 0.016, -0.18, 0, y, -0.192, 0.016, 0.02, c).bone(w / 2, y + 0.016, -0.18, 0, y, -0.192, 0.016, 0.02, c);
}
/** Round dark glasses, so that a face reads from far off. */
export function shades(r: Rig, rim: string, glass = rim) {
  for (const s of [-1, 1]) {
    r.push().move(s * 0.08, 0.245, -0.2).ry(s * -0.24).rx(Math.PI / 2).can(0.125, 0.03, 0.125, rim, 0, 0, 0, 1, 0.5); if (glass !== rim) r.can(0.095, 0.034, 0.095, glass, 0, 0, 0, 1, 0.5); r.pop();
    if (!r.far) r.bone(s * 0.135, 0.255, -0.185, s * 0.205, 0.25, 0, 0.018, 0.018, rim);
  }
  r.pill(0.07, 0.02, 0.02, rim, 0, 0.255, -0.214);
}
/** Eyes with a brow over each. */
export function eyes(r: Rig, mane: string) { for (const s of [-1, 1]) r.ball(0.05, 0.075, 0.03, ink, s * 0.082, 0.235, -0.197).bone(s * 0.05, 0.31, -0.2, s * 0.12, 0.305, -0.183, 0.024, 0.018, mane); }
/** A pack with a pocket in their colour and a mat rolled up on top, on a back that is at the rig. */
export function rucksack(r: Rig, c: string, bag = ink, mat = cream) {
  r.soft(0.33, 0.42, 0.18, bag, 0, 0.35, 0.075, 0.9).ball(0.21, 0.18, 0.13, c, 0, 0.27, 0.15);
  r.bone(-0.17, 0.61, 0.08, 0.17, 0.61, 0.08, 0.13, 0.13, mat); if (r.far) return;
  for (const s of [-1, 1]) r.push().move(s * 0.1, 0.61, 0.08).rz(Math.PI / 2).ring(0.152, 0.026, 0.152, bag).pop();
}
/** The straps of whatever is on their back, over each shoulder. */
export function straps(r: Rig, c: string, fat = 0) {
  if (r.far) return;
  for (const s of [-1, 1]) { const x = s * 0.13, z = front(0.5, x, fat) - 0.008; r.bone(x, 0.33, front(0.33, x, fat) - 0.006, x, 0.58, z, 0.035, 0.035, c, 0.6).bone(x, 0.58, z, x * 0.95, 0.69 + fat / 4, -0.03, 0.035, 0.035, c).bone(x * 0.95, 0.69 + fat / 4, -0.03, x, 0.6, -z, 0.035, 0.035, c); }
}

// ---- Arms and hands

/** A hand at the rig, whose arm comes to it from below (-y) and whose palm looks along -z. `s` is -1 for the left, and `shut` how far its fingers are round something. */
function hand(r: Rig, c: string, s: number, shut: number, fine = false) {
  r.ball(0.092, 0.115, 0.075, c, 0, 0.012, 0); if (r.far) return;
  const y = 0.055, f = shut * 1.5;
  if (!fine) { r.push().move(0, y, -0.004).rx(-f).soft(0.084, 0.085, 0.045, c, 0, 0.032, 0, 0.95).pop(); r.bone(-s * 0.035, 0, -0.02, -s * 0.045, 0.045, -0.055, 0.036, 0.028, c); return; }
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.0235, l = i === 0 || i === 3 ? 0.038 : 0.045; r.push().move(x, y - Math.abs(i - 1.5) * 0.004, -0.004).rx(-f * 0.75).bone(0, -0.01, 0, 0, l, 0, 0.026, 0.025, c).move(0, l, 0).rx(-f * 0.8).bone(0, 0, 0, 0, l * 0.85, 0, 0.025, 0.021, c).pop(); }
  r.bone(-s * 0.032, -0.015, -0.012, -s * 0.052, 0.022, -0.045, 0.034, 0.03, c).bone(-s * 0.052, 0.022, -0.045, -s * 0.04, 0.05, -0.065, 0.03, 0.024, c);
}
/** Turns the rig to a place, its y along the way there from another. */
function along(r: Rig, ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
  const x = bx - ax, y = by - ay, z = bz - az, l = Math.hypot(x, y, z) || 1e-6;
  return r.move(bx, by, bz).ry(Math.atan2(-x, -z)).rx(Math.asin(y / l) - Math.PI / 2);
}
/** Rank shows as bands round the arms: round the upper arms from rank 2, and the forearms too from rank 3. */
const BAND = yellow;
/** A shoulder to a hand, bent at the elbow, which hangs down and out. The hand is where it is said to be, however far that is. */
function arm(r: Rig, sx: number, sy: number, sz: number, hx: number, hy: number, hz: number, s: number, a: Sleeve, bands: number, shut = 0.8) {
  const dx = hx - sx, dy = hy - sy, dz = hz - sz, d = Math.hypot(dx, dy, dz) || 1, half = Math.min(d, ARM * 2 - 0.01) / 2, out = Math.sqrt(ARM * ARM - half * half);
  let bx = s * 0.7, by = -1, bz = 0.3;
  const on = (bx * dx + by * dy + bz * dz) / (d * d);
  bx -= on * dx; by -= on * dy; bz -= on * dz;
  const l = Math.hypot(bx, by, bz) || 1, ex = sx + dx / 2 + bx / l * out, ey = sy + dy / 2 + by / l * out, ez = sz + dz / 2 + bz / l * out;
  const t = a.t * 0.95, bare = a.fore === a.glove && a.up !== a.fore, el = bare ? 0.105 : t * 0.84, fl = Math.hypot(hx - ex, hy - ey, hz - ez) || 1, w = Math.max(0.2, 1 - 0.055 / fl), wx = ex + (hx - ex) * w, wy = ey + (hy - ey) * w, wz = ez + (hz - ez) * w;
  if (bare) r.bone(sx, sy, sz, sx + (ex - sx) * 0.72, sy + (ey - sy) * 0.72, sz + (ez - sz) * 0.72, t, t * 0.95, a.up).bone(sx + (ex - sx) * 0.6, sy + (ey - sy) * 0.6, sz + (ez - sz) * 0.6, ex, ey, ez, 0.11, el, a.fore).bone(ex, ey, ez, wx, wy, wz, el, 0.078, a.fore);
  else r.bone(sx, sy, sz, ex, ey, ez, t, el, a.up).bone(ex, ey, ez, wx, wy, wz, el, t * 0.66, a.fore);
  for (let i = 0; i < bands; i++) { const [ax, ay, az, cx, cy, cz] = i ? [ex, ey, ez, wx, wy, wz] : [sx, sy, sz, ex, ey, ez], f = i ? 0.3 : 0.42, g = f + 0.14; r.bone(ax + (cx - ax) * f, ay + (cy - ay) * f, az + (cz - az) * f, ax + (cx - ax) * g, ay + (cy - ay) * g, az + (cz - az) * g, t * (i ? 1.02 : 1.16), t * (i ? 0.98 : 1.12), BAND); }
  along(r.push(), ex, ey, ez, hx, hy, hz);
  if (a.pad && !r.far) r.ring(t * 0.86, 0.045, t * 0.86, a.pad, 0, -0.06, 0);
  hand(r, a.glove, s, shut); r.pop();
}

// ---- Whole people

/** Whoever has no clothes of their own: a jumper and a scarf, shorts, boots, a pack, dark glasses, and a hat by their rank. */
const RANGER: Outfit = {
  eyes: 0.245, chest: -0.17, face: -0.21,
  thigh: r => thigh(r, KHAKI, skin), shin: r => shin(r, skin), foot: r => boot(r, ink),
  torso(r, c, team) {
    hips(r, KHAKI); trunk(r, c); round_(r, 0.075, 0.055, ink); if (!r.far) r.ball(0.055, 0.05, 0.03, GOLD, 0, 0.075, front(0.075) - 0.012); kerchief(r, cream);
    badge(r, team, 0.15, 0, 0.42, front(0.42) + 0.002); straps(r, ink); r.push().move(0, 0, 0.155); rucksack(r, c); badge(r, team, 0.13, 0, 0.44, 0.165); r.pop();
  },
  sleeve: c => ({ t: 0.165, up: c, fore: c, glove: skin }),
  head(r, c) { skull(r, skin); crop(r, HAIR); shades(r, ink); smile(r); cap(r, c); },
};
/** A cap from the bottom of the head, its peak in front. */
function cap(r: Rig, c: string) {
  r.dome(0.47, 0.2, 0.48, c, 0, 0.29, 0.01).push().move(0, 0.305, -0.2).rx(0.12).can(0.36, 0.028, 0.36, c, 0, 0, 0, 1, 1).pop().ball(0.045, 0.03, 0.045, cream, 0, 0.49, 0.01);
  if (!r.far) r.push().move(0, 0.405, -0.183).rx(0.7).ball(0.13, 0.11, 0.03, cream).pop();
}

/** A burst of water or paint where they were hit: a big blot, others about it and a run down. */
function blot(r: Rig, c: string, x: number, y: number, z: number, k: number) {
  for (const [dx, dy, w, h] of [[0, 0, 0.34, 0.3], [0.17, 0.13, 0.15, 0.14], [-0.2, 0.05, 0.13, 0.12], [-0.13, -0.15, 0.1, 0.11], [0.09, -0.19, 0.1, 0.22], [0.05, 0.2, 0.09, 0.1]]) r.ball(w * k, h * k, 0.09, c, x + dx * k, y + dy * k, z);
  r.ball(0.1 * k, 0.05 * k, 0.03, '#ffffff', x - 0.07 * k, y + 0.07 * k, z - 0.045);
}
/** Two panels with striped tips, folded down the back between jumps. */
function elytra(r: Rig, c: string, open: boolean) {
  for (const s of [-1, 1]) {
    r.push().move(s * 0.1, 0.56, 0.24).rz(s * (open ? 1.45 : 0.1)).ry(s * (open ? 1.2 : 0));
    const span = open ? 1.12 : 0.62;
    r.bone(0, -0.02, 0, 0, -span + 0.1, 0, 0.17, 0.25, ink, 0.3).bone(0, -0.03, 0, 0, -span * 0.75, 0, 0.13, 0.2, c, 0.44).bone(-0.07, -span * 0.84, 0, 0.07, -span * 0.84, 0, 0.09, 0.09, yellow, 1.05);
    if (open) r.bone(-s * 0.12, -0.12, 0.01, -s * 0.22, -0.82, 0.01, 0.16, 0.22, c, 0.22);
    r.pop();
  }
}

/** Feet at the rig, looking along -z, as paintball/models.ts `fighter`, whose way of moving this keeps. */
function person(r: Rig, p: Pose) {
  const { c, swim } = p, { eye } = shapes, away = Math.hypot(r.m[9] - eye.x, r.m[10] - eye.y, r.m[11] - eye.z), was = r.edge;
  r.edge = EDGE; r.far = away > FAR; r.least = Math.max(0.026, Math.min(r.far ? 0.17 : 0.086, away * LEAST));
  const crouch = swim ? 0 : p.crouch, o = p.wear ?? RANGER, dead = p.out >= 0, fall = dead ? Math.min(1, p.out / 0.35) : 0, a = o.sleeve(c), paint = skinned()?.filling ?? p.paint, rank = p.rank ?? 1, bands = rank >= 3 ? 2 : rank >= 2 ? 1 : 0;
  r.push().scale(0.94);
  if (dead) {
    // Thrown back onto the grass, then gone.
    const gone = Math.max(0, Math.min(1, (p.out - OUT_FOR + 0.3) / 0.3));
    r.move(0, Math.sin(Math.min(1, p.out / 0.5) * Math.PI) * 0.35 + 0.17 * fall, 0.5 * fall).scale(Math.max(1e-3, 1 - gone)).rx(fall * fall * 1.42);
  }
  // Whoever sits stays in their seat, and only bends low.
  const sit = !!p.sit && !dead, wide = sit && typeof p.sit === 'number' ? p.sit : 0, squat = sit ? 0 : crouch, lean = crouch * (sit ? 0.85 : 0.58) + (p.pace > 0.6 ? 0.1 : 0.02);
  [leg.thigh, leg.shin] = sit || p.legs || p.hands || p.grip ? SHORT : LONG;
  const { thigh: L1, shin: L2 } = leg, high = L1 + L2 + ANKLE, loose = !dead && !sit && !swim && !p.climb && !p.air && !p.legs;
  let hip = high - squat * 0.34, low = 0;
  const bend = (s: number): readonly [thigh: number, knee: number] => {
    const at = p.stride + (s > 0 ? 0 : Math.PI), go = Math.sin(at), held = dead ? undefined : p.legs?.[s < 0 ? 0 : 1];
    if (held) return held;
    if (swim && !dead) { const k = swim.stroke + (s > 0 ? 0 : Math.PI), kick = Math.sin(k), late = Math.max(0, -Math.cos(k)); return [(0.6 + kick * 0.4) * (1 - swim.flat) + kick * 0.5 * swim.hard * swim.flat, -(0.95 - kick * 0.4) * (1 - swim.flat) - (0.16 + late * 0.6 * swim.hard) * swim.flat]; }
    if (dead) return [-s * 0.25, -0.12]; if (sit) return wide ? [0.95, -1.05] : [1.42, -1.4]; if (p.climb) return [0.5 + go * 0.5, -0.9]; if (p.air) return [0.12 + s * 0.42, -0.75 + s * 0.15];
    // Down on their heels, the left knee lower than the right, and otherwise a stride whose knee comes up behind.
    return [go * 0.8 * p.pace * (1 - squat * 0.4) + 0.1 * p.pace + squat * (s < 0 ? 1.25 : 1.55), -Math.max(0, -Math.cos(at)) * 1.25 * p.pace * (1 - squat * 0.6) - 0.16 * p.pace - squat * (s < 0 ? 2.32 : 2.2)];
  };
  const left = bend(-1), right = bend(1);
  // One foot or the other is always on the ground.
  if (loose) { for (const [t, k] of [left, right]) low = Math.max(low, L1 * Math.cos(t) + L2 * Math.cos(t + k)); hip = low + ANKLE; r.move(0, 0, 0.13 * squat); }
  for (const s of [-1, 1]) {
    const [up, knee] = s < 0 ? left : right;
    r.push().move(s * 0.108, hip, 0);
    if (wide) r.rz(s * wide); else r.rz(s * (0.035 + squat * 0.16));
    r.rx(up);
    o.thigh(r, c, s);
    r.move(0, -L1, 0);
    // Down past the flanks of whatever is between them.
    if (wide) r.rx(-up).rz(-s * wide * 0.9).rx(up);
    r.rx(knee);
    o.shin(r, c, s);
    // A swimmer's toes point, and where a leg is held just so its foot goes with it.
    r.move(0, -L2, 0).rx(swim && !dead ? -0.5 - 0.7 * swim.flat : -(up + knee) * (dead || p.legs ? 0 : p.pace > 0.3 && loose ? 0.62 : 0.85)).move(0, FOOT - ANKLE, 0);
    FEET[s < 0 ? 0 : 1].set(r.m);
    o.foot(r, c, s);
    r.pop();
  }
  r.push().move(0, hip - 0.05, 0);
  if (p.twist) r.ry(p.twist);
  r.rx(-lean);
  // Their shoulders go round against their legs.
  const roll = loose && !p.bare ? 0 : loose ? Math.sin(p.stride) * 0.12 * p.pace : 0;
  if (roll) r.ry(roll);
  o.torso(r, c, p.team);
  if (p.wings && !dead) elytra(r, c, p.air);
  r.push().move(0, 0.36, 0.165); BACK.set(r.m); r.pop();
  if (dead) blot(r, paint, 0, 0.42, (o.chest ?? -0.2) - 0.005, 1);
  r.push().move(0, 0.5, -0.2); LAMP.set(r.m); r.pop();
  if (rank >= BEACON_RANK && !dead) { r.bone(0.12, 0.5, 0.2, 0.12, 1.33, 0.22, 0.035, 0.03, STEEL).push().move(0.12, 1.38, 0.22); BEACON.set(r.m); r.pop(); }
  if (dead) for (const s of [-1, 1]) arm(r, s * SX, SY, 0, s * 0.62, 0.92, -0.12, s, a, bands, 0.2);
  else if (p.climb) for (const s of [-1, 1]) arm(r, s * SX, SY, 0, s * 0.24, 0.9 + Math.sin(p.stride + (s > 0 ? Math.PI : 0)) * 0.2, -0.34, s, a, bands);
  else if (p.peer) for (const s of [-1, 1]) arm(r, s * SX, SY, 0, s * 0.17, NECK + o.eyes * BIG - 0.02, -0.33, s, a, bands);
  else if (p.hands) for (const s of [-1, 1]) { const [x, y, z] = p.hands[s < 0 ? 0 : 1]; arm(r, s * SX, SY, 0, x, y, z, s, a, bands); }
  // Running empty-handed, each arm swings against its leg.
  else if (p.bare) for (const s of [-1, 1]) { const go = Math.sin(p.stride + (s > 0 ? Math.PI : 0)) * (p.air ? 0.3 : p.pace); arm(r, s * SX, SY, 0, s * (0.33 - 0.06 * p.pace), 0.02 + p.pace * 0.13 + Math.abs(go) * 0.1, -0.05 - go * 0.34, s, a, bands, 0.5); }
  else {
    // The butt at the right shoulder, and the muzzle ahead of the middle of them, where what it fires is seen to leave from.
    const re = p.reload >= 0 ? Math.sin(Math.min(1, p.reload) * Math.PI) : 0, g = HELD[p.gun], G = 0.68, gx = 0.11, gy = -0.05, gz = -0.33, turn = 0.115, co = Math.cos(turn), si = Math.sin(turn);
    const at = (q: readonly [number, number, number]) => [gx + (q[0] * co + q[2] * si) * G, gy + q[1] * G, gz + (q[2] * co - q[0] * si) * G] as const;
    r.push().move(0, 0.55, 0).rx(p.pitch + lean - re * 0.35).move(0, 0, p.kick * 0.06);
    if (!p.grip) { const [x, y, z] = at([g.fore[0], g.fore[1] - 0.05, Math.max(-0.42, g.fore[2])]); arm(r, -SX, SY - 0.55, 0, x - 0.015, y + re * 0.3, z + re * 0.14, -1, a, bands); }
    r.push().move(gx, gy, gz).ry(turn).scale(G); gunModel(r, p.gun, c, undefined, p.kick); r.move(...UNDER); LAMP.set(r.m); r.pop();
    const [x, y, z] = at(g.grip); arm(r, SX, SY - 0.55, 0, x + 0.012, y, z, 1, a, bands);
    if (re > 0.2) r.can(0.1, 0.2, 0.1, skinned()?.filling ?? c, x - 0.05, gy + 0.36 + (1 - re) * 0.2, gz + 0.02, 0.7, 0.8);
    r.pop();
    if (p.grip) arm(r, -SX, SY, 0, p.grip[0], p.grip[1], p.grip[2], -1, a, bands);
  }
  // Head: a little of the pitch.
  r.move(0, NECK, 0);
  if (roll) r.ry(-roll);
  if (p.turn && !dead) r.ry(p.turn);
  r.rx(lean + (dead ? 0.3 : Math.max(-0.5, Math.min(0.6, p.pitch * 0.6))) - (dead ? 0 : p.nod ?? 0)).scale(BIG);
  HEAD.set(r.m);
  o.head(r, c, p.team);
  if (p.peer) { r.push().move(0, o.eyes, -0.38); binoculars(r, c); r.pop(); }
  if (dead) blot(r, paint, -0.05, o.eyes, (o.face ?? -0.24) + 0.02, 0.6);
  r.pop();
  r.pop();
  r.edge = was; r.far = false; r.least = 0;
}

// ---- Your own hands

/** A sleeve and a hand round something: from an elbow out of sight to a wrist, then the hand with its fingers over whatever is at the rig. */
function mine(r: Rig, a: Sleeve, s: number, ex: number, ey: number, ez: number, x: number, y: number, z: number, roll: number, shut = 0.9) {
  const l = Math.hypot(x - ex, y - ey, z - ez), k = 1 - 0.085 / l, wx = ex + (x - ex) * k, wy = ey + (y - ey) * k, wz = ez + (z - ez) * k;
  r.bone(ex, ey, ez, wx, wy, wz, 0.235, a.fore === a.glove ? 0.115 : 0.15, a.fore);
  along(r.push(), ex, ey, ez, x, y, z).ry(roll);
  if (a.fore !== a.glove) r.ring(0.185, 0.055, 0.185, a.pad ?? cream, 0, -0.085, 0);
  hand(r.scale(1.62), a.glove, s, shut, true); r.pop();
}
function hands(r: Rig, h: Hold) {
  const { c } = h, u = h.reload, a = (h.wear ?? RANGER).sleeve(c);
  r.edge = EDGE / 2; draw(r, h, c, u, a); r.edge = 0;
}
function draw(r: Rig, h: Hold, c: string, u: number, a: Sleeve) {
  holdGun(r, h);
  if (h.item === THERMAL) {
    r.move(-0.1, 0.1 + h.aim * 0.3, 0.05);
    for (const s of [-1, 1]) mine(r, a, s, s * 0.62, -0.5, 0.8, s * 0.31, -0.04, 0.02, s * -1.2);
    binoculars(r.push().scale(1.7), c); r.pop(); r.pop();
    return;
  }
  if (h.item === GRENADE || h.item === SENTRY || isBring(h.item)) {
    if (isBring(h.item)) { r.push().move(0, 0.02, -0.1); h.thing?.(r, c); }
    else if (h.item === GRENADE) grenade(r.push().move(0, 0.08, -0.1).scale(1.7), c); else sentry(r.push().move(0, -0.1, -0.2).scale(0.4), c, 0, 0, 0);
    r.pop();
    mine(r, a, 1, 0.24, -0.5, 0.85, 0, -0.16, 0, 0, 0.35); r.pop();
    return;
  }
  const gun = isGun(h.item) ? h.item : RIFLE, g = HELD[gun];
  if (u < 0 && !h.one) mine(r, a, -1, -0.62, -0.62, 0.42, g.fore[0] - 0.03, g.fore[1] - 0.045, g.fore[2] + 0.02, 0.75);
  if (h.torch) torch(r.push().move(...UNDER)).pop();
  gunModel(r, gun, h.gold ? GOLD : c, u < 0 ? h.ammo : Math.max(h.ammo, Math.floor(Math.max(0, (u - 0.3) / 0.5) * specOf(gun).hopper)), h.kick);
  if (u >= 0) {
    // The left hand tips a bottle of whatever the guns hold over the tank.
    const fluid = skinned()?.filling ?? c, tip = Math.min(1, Math.max(0, (u - 0.16) / 0.14)) * Math.min(1, (1 - u) / 0.2), x = -0.17 - (1 - tip) * 0.35, y = 0.5 - (1 - tip) * 0.5;
    r.push().move(x, y, 0).rz(-2 * tip).can(0.17, 0.32, 0.17, fluid, 0, 0, 0, 1, 0.8).can(0.09, 0.08, 0.09, yellow, 0, 0.18, 0, 1, 0.5).ring(0.182, 0.03, 0.182, cream, 0, 0.06, 0).pop();
    mine(r, a, -1, -0.95, -0.42, 0.25, x - 0.07, y - 0.06, 0.03, -0.9);
    if (tip > 0.8) for (let i = 0; i < 3; i++) { const f = (u * 9 + i / 3) % 1; r.ball(0.055, 0.08, 0.055, fluid, 0.02 + i * 0.012, 0.46 - f * 0.2, -0.04 + i * 0.07); }
  }
  mine(r, a, 1, 0.3, -0.62, 0.85, g.grip[0] + 0.01, g.grip[1] - 0.01, g.grip[2] + 0.02, -0.3);
  r.pop();
}
Object.assign(round, { fighter: person, hands });
