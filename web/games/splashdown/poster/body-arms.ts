// The water guns and all else that is held or thrown, as the posters have them: round toys with a see-through tank strapped on by yellow rings. Each is as long as its box model, with its grips, its muzzle and what moves in the same places (screen/guns.ts HELD).
import type { Rig } from '../../../kit/three/rig.ts';
import { HELD } from '../arms/held.ts';
import { C } from '../../../engine/look.ts';
import { GOLD } from '../screen/look.ts';
import { MACHINE, PISTOL, RIFLE, RPG, SNIPER, type Gun } from '../fight/numbers.ts';
import { BLUNDERBUSS, BOUNCER, BUBBLES, SLINGSHOT, type OddGun } from '../arms/guns.ts';

const { ink, cream, yellow, lens } = C, DOWN = -Math.PI / 2;
/** As arms/soakers.ts has them. */
const WATER = '#38b6f2', GLEAM = '#9fe6ff', CLEAR = '#e4f7fb', WOOD = '#b0764a', BRASS = '#d9a441', RUBBER = '#e2483d', PINK = '#ff8ab5', BARK = '#7a5232', LIME = '#c6ee3a';
type Plastic = { trim: string; dark: string };
const BRIGHT: Plastic = { trim: yellow, dark: ink }, GILT: Plastic = { trim: '#ffe48a', dark: '#9a6410' };
const plastic = (c: string) => (c === GOLD ? GILT : BRIGHT);

/** A tube along the barrel from `z0` back to `z1`, `a` across, its front `taper` as wide. */
export const pipe = (r: Rig, a: number, z0: number, z1: number, c: string, y = 0.03, x = 0, taper = 1, soft = 0.25) => r.push().move(x, y, (z0 + z1) / 2).rx(DOWN).can(a, z1 - z0, a, c, 0, 0, 0, taper, soft).pop();
/** A ring round the barrel. */
export const hoop = (r: Rig, w: number, t: number, z: number, c: string, y = 0.03, x = 0, h = w) => r.push().move(x, y, z).rx(DOWN).ring(w, t, h, c).pop();
/** A bottle lying along the top: what is empty of it, the water up to its level, a bright line where that ends, two rings that hold it down and a cap behind to fill it by. */
export function tank(r: Rig, w: number, d: number, y: number, z: number, fill: number, trim: string, x = 0) {
  const at = Math.max(0, Math.min(1, fill)) * 1.76 - 0.88;
  r.fill(w, w, d, CLEAR, x, y, z, 1);
  if (fill > 0.01) { r.fill(w * 1.016, w * 1.016, d + w * 0.016, WATER, x, y, z, at); if (!r.far) r.fill(w * 1.022, w * 1.022, d + w * 0.022, GLEAM, x, y, z, at + 0.1).fill(w * 1.03, w * 1.03, d + w * 0.03, WATER, x, y, z, at); }
  if (r.far) return;
  for (const s of [-1, 1]) hoop(r, w * 1.12, w * 0.085, z + s * (d - w) * 0.42, trim, y, x);
  pipe(r, w * 0.5, z + d / 2 - w * 0.12, z + d / 2 + w * 0.16, trim, y, x, 1, 0.6);
}
/** A dark barrel back to `back` with a yellow nozzle on its end. */
function barrel(r: Rig, gun: Gun, d: number, back: number, p: Plastic, x = 0) {
  const end = -HELD[gun].barrel;
  pipe(r, d, end + 0.05, back, p.dark, 0.03, x); pipe(r, d * 1.42, end, end + 0.1, p.trim, 0.03, x, 1.22, 0.3);
  if (!r.far) pipe(r, d * 0.95, end - 0.004, end + 0.02, p.dark, 0.03, x);
}
function grip(r: Rig, p: Plastic, c = p.dark) {
  r.bone(0, -0.06, 0.13, 0, -0.29, 0.19, 0.105, 0.095, c); if (r.far) return;
  r.push().move(0, -0.105, 0.035).rz(Math.PI / 2).ring(0.105, 0.022, 0.12, p.dark).pop().bone(0, -0.07, 0.035, 0, -0.12, 0.045, 0.024, 0.02, p.trim);
}
/** A round body from `z0` to `z1`. */
const body = (r: Rig, a: number, z0: number, z1: number, c: string, y = 0, h = a) => r.fill(a, h, z1 - z0, c, 0, y, (z0 + z1) / 2, 1);
/** One big curve from the body to the shoulder. */
const stock = (r: Rig, from: number, to: number, c: string, p: Plastic) => { r.bone(0, -0.015, from, 0, -0.085, to - 0.06, 0.12, 0.145, c); if (!r.far) r.push().move(0, -0.085, to - 0.03).rx(DOWN).can(0.13, 0.05, 0.2, p.dark, 0, 0, 0, 1, 0.8).pop(); };
/** The slide under the barrel, thrown back by a shot. */
const pump = (r: Rig, z: number, d: number, kick: number, p: Plastic, y = -0.07) => { r.fill(0.125, 0.125, d, p.trim, 0, y, z + kick * 0.07, 1); if (!r.far) for (const s of [-1, 1]) hoop(r, 0.134, 0.016, z + s * d * 0.16 + kick * 0.07, p.dark, y); };

/** A water balloon `size` across, about its middle, its knot behind it at +z. */
export function balloon(r: Rig, c: string, size: number) {
  r.bone(0, 0, size * 0.42, 0, 0, -size * 0.06, size * 0.34, size, c).ball(size * 0.2, size * 0.2, size * 0.1, c, 0, 0, size * 0.68);
  if (!r.far) r.push().move(-size * 0.22, size * 0.24, -size * 0.34).ry(0.6).rx(0.75).ball(size * 0.2, size * 0.13, size * 0.05, '#ffffff').pop();
}
type Draw = (r: Rig, c: string, fill: number, left: number, kick: number) => void;
export const GUNS: Record<number, Draw> = {
  /** The Soaker: a pump, and a bottle on top. */
  [RIFLE](r, c, fill, _left, kick) {
    const p = plastic(c); barrel(r, RIFLE, 0.078, -0.2, p); pump(r, -0.36, 0.25, kick, p); grip(r, p);
    body(r, 0.165, -0.3, 0.32, c, 0, 0.18); stock(r, 0.22, HELD[RIFLE].stock, c, p); tank(r, 0.235, 0.46, 0.185, -0.03, fill, p.trim);
  },
  /** The Long Jet: a very long barrel, its bottle on the left, clear of the spyglass on top. */
  [SNIPER](r, c, fill, _left, kick) {
    const p = plastic(c); barrel(r, SNIPER, 0.066, -0.28, p); pump(r, -0.46, 0.3, kick, p); grip(r, p);
    body(r, 0.15, -0.42, 0.32, c, 0, 0.165); stock(r, 0.22, HELD[SNIPER].stock, c, p); tank(r, 0.16, 0.46, 0.015, 0, fill, p.trim, -0.145);
    if (!r.far) { hoop(r, 0.098, 0.022, -0.86, p.trim); for (const z of [-0.12, 0.12]) r.bone(0, 0.06, z, 0, 0.17, z, 0.045, 0.045, p.dark); pipe(r, 0.082, 0.271, 0.279, lens, 0.2); }
    pipe(r, 0.088, -0.2, 0.2, p.dark, 0.2); pipe(r, 0.13, -0.29, -0.17, p.trim, 0.2, 0, 1.12, 0.3); pipe(r, 0.115, 0.17, 0.275, p.trim, 0.2);
  },
  /** The Squirter. */
  [PISTOL](r, c, fill, _left, kick) {
    const p = plastic(c); barrel(r, PISTOL, 0.066, -0.16, p); grip(r, p);
    body(r, 0.135, -0.27 + kick * 0.03, 0.22 + kick * 0.03, c, 0.01, 0.15); tank(r, 0.165, 0.27, 0.145, -0.03, fill, p.trim);
  },
  /** The Drencher: two barrels side by side and the biggest tank. */
  [MACHINE](r, c, fill) {
    const p = plastic(c), z = HELD[MACHINE].fore[2];
    for (const s of [-1, 1]) barrel(r, MACHINE, 0.076, -0.3, p, s * 0.062);
    r.bone(0, -0.05, z, 0, -0.27, z + 0.02, 0.105, 0.095, p.trim); grip(r, p); body(r, 0.225, -0.52, 0.37, c, 0, 0.2); if (!r.far) hoop(r, 0.245, 0.03, -0.44, p.trim, 0, 0, 0.215);
    stock(r, 0.28, HELD[MACHINE].stock, c, p); tank(r, 0.33, 0.58, 0.225, -0.05, fill, p.trim);
  },
  /** The balloon launcher: a drainpipe with a balloon in the end of it while it is loaded, and three more down its side. */
  [RPG](r, c, _fill, left, kick) {
    const p = plastic(c), end = -HELD[RPG].barrel, z = HELD[RPG].fore[2];
    if (left > 0) { balloon(r.push().move(0, 0.03, end + 0.14), LIME, 0.25); r.pop(); }
    pipe(r, 0.225, end + 0.24, 0.46, cream); pipe(r, 0.265, -0.26, 0.3, c, 0.03, 0, 1, 0.5); pipe(r, 0.29, end + 0.21, end + 0.32, p.trim, 0.03, 0, 1.08, 0.5); pipe(r, 0.29, 0.45 + kick * 0.03, 0.56 + kick * 0.03, p.trim, 0.03, 0, 0.85, 0.5);
    if (!r.far) pipe(r, 0.19, end + 0.205, end + 0.22, ink);
    r.bone(0, -0.07, z, 0, -0.27, z + 0.02, 0.1, 0.09, p.dark); grip(r, p);
    if (!r.far) for (let i = 0; i < 3; i++) { balloon(r.push().move(-0.185, 0.05, -0.12 + i * 0.17), [yellow, WATER, LIME][i], 0.13); r.pop(); }
  },
};

export const ODD: Record<OddGun, Draw> = {
  /** Short, fat and brass, opening out like a horn, with the next two charges of water in corked bottles on top. */
  [BLUNDERBUSS](r, c, _fill, left, kick) {
    pipe(r, 0.15, -0.62, -0.1, BRASS); pipe(r, 0.2, -0.735, -0.5, BRASS, 0.03, 0, 1.75, 0.1); hoop(r, 0.38, 0.05, -0.735, yellow);
    pipe(r, 0.3, -0.742, -0.72, ink); pipe(r, 0.175, -0.44, -0.37, c); body(r, 0.15, -0.46, 0.0, WOOD, -0.065, 0.12); body(r, 0.165, -0.14, 0.26, WOOD, 0, 0.18);
    // The lock: a hammer that falls as it fires.
    if (!r.far) { r.push().move(0.09, 0.02, 0.03).rz(DOWN).can(0.13, 0.03, 0.2, ink, 0, 0, 0, 1, 1).pop(); r.push().move(0.11, 0.03, 0.09).rx(0.5 - kick * 0.9).bone(0, 0, 0, 0, 0.12, 0, 0.034, 0.03, BRASS).bone(0, 0.12, 0, 0, 0.14, -0.06, 0.036, 0.03, BRASS).pop(); r.push().move(0, -0.11, 0.02).rz(Math.PI / 2).ring(0.1, 0.02, 0.13, BRASS).pop(); }
    for (let i = 0; i < Math.min(2, left); i++) { const z = 0.13 - i * 0.15; r.can(0.125, 0.15, 0.125, WATER, 0, 0.165, z, 0.8, 0.9); if (!r.far) r.can(0.06, 0.06, 0.06, cream, 0, 0.255, z, 1.1, 0.4); }
    r.bone(0, -0.03, 0.2, 0, -0.13, 0.36, 0.125, 0.13, WOOD).bone(0, -0.13, 0.36, 0, -0.14, 0.53, 0.13, 0.185, WOOD); if (!r.far) r.push().move(0, -0.14, 0.585).rx(DOWN).can(0.15, 0.045, 0.2, BRASS, 0, 0, 0, 1, 0.8).pop();
  },
  /** A rubber nose on a big steel spring, and balls of water showing through a basket on top. */
  [BOUNCER](r, c, fill, _left, kick) {
    const from = -0.24, to = -0.72 + kick * 0.09, turns = 5;
    pipe(r, 0.085, -0.7, -0.1, ink); for (let i = 0; i < turns; i++) r.push().move(0, 0.03, from + (to - from) * (i + 0.4) / turns).rx(DOWN + (i & 1 ? 0.2 : -0.2)).ring(0.195, 0.034, 0.195, '#c9d2e0').pop();
    pipe(r, 0.24, to - 0.09, to + 0.02, RUBBER, 0.03, 0, 0.85, 1); hoop(r, 0.17, 0.045, to - 0.09, cream); if (!r.far) pipe(r, 0.1, to - 0.125, to - 0.09, ink);
    body(r, 0.19, -0.28, 0.26, c, 0, 0.2); r.fill(0.115, 0.115, 0.16, RUBBER, 0, -0.1, -0.28, 1);
    // The basket, so that what is left can be counted.
    const n = Math.min(10, Math.ceil(fill * 10)); r.can(0.24, 0.05, 0.34, ink, 0, 0.115, 0, 1, 0.8); if (!r.far) { r.ring(0.27, 0.028, 0.37, ink, 0, 0.27, 0); for (const x of [-1, 1]) for (const z of [-1, 1]) r.bone(x * 0.085, 0.12, z * 0.12, x * 0.095, 0.27, z * 0.135, 0.022, 0.022, ink); }
    for (let i = 0; i < n; i++) { const k = i % 6, up = i < 6 ? 0 : 1; r.ball(0.088, 0.088, 0.088, [WATER, GLEAM, c][i % 3], up ? (k & 1 ? 0.04 : -0.04) : (k % 2 - 0.5) * 0.1, 0.17 + up * 0.075, up ? (Math.floor(k / 2) - 0.5) * 0.1 : (Math.floor(k / 2) - 1) * 0.095); }
    grip(r, BRIGHT, RUBBER); r.bone(0, 0, 0.24, 0, -0.01, 0.4, 0.06, 0.06, ink).ball(0.14, 0.23, 0.1, RUBBER, 0, -0.03, 0.41);
  },
  /** A toy: a round body with a fan in its back, a bottle of soapy water below, and a ring out in front with a film of it across. */
  [BUBBLES](r, c, fill, _left, kick) {
    r.ball(0.28, 0.28, 0.32, '#5fd6c0', 0, 0.03, 0.01); hoop(r, 0.27, 0.04, -0.08, cream); pipe(r, 0.055, -0.4, -0.12, PINK); hoop(r, 0.36, 0.045, -0.44, yellow);
    const out = Math.sin(kick * Math.PI) * 0.1; if (!r.far) { r.push().move(-0.06, 0.03, -0.44 - out).rz(0.4).ball(0.026, 0.22, 0.01, GLEAM).pop().push().move(0.05, 0.06, -0.44 - out * 0.7).rz(0.4).ball(0.022, 0.12, 0.01, '#ffffff').pop(); }
    // The fan behind, going round faster as it blows.
    if (!r.far) { hoop(r, 0.2, 0.03, 0.165, cream); r.push().move(0, 0.03, 0.17).rz(kick * 5); for (const a of [0, 1]) r.push().rz(a * Math.PI / 2).ball(0.16, 0.05, 0.015, PINK).pop(); r.ball(0.05, 0.05, 0.04, yellow).pop(); }
    // The bottle hangs under it, in front of the hand, and what is in it goes down.
    const h = 0.19, wet = h * Math.min(1, fill); r.can(0.1, 0.08, 0.1, cream, 0, -0.13, -0.12).can(0.17, h, 0.17, CLEAR, 0, -0.245, -0.12, 0.92, 0.6); if (wet > 0.02) r.can(0.176, wet, 0.176, WATER, 0, -0.34 + wet / 2, -0.12, 1, 0.3); r.can(0.18, 0.035, 0.18, PINK, 0, -0.345, -0.12).ball(0.1, 0.1, 0.03, c, 0, -0.25, -0.2);
    r.bone(0, -0.08, 0.1, 0, -0.31, 0.14, 0.1, 0.095, PINK); if (!r.far) r.bone(0, -0.09, 0.03, 0, -0.15, 0.035, 0.035, 0.03, yellow);
  },
  /** A forked branch held out in front, and a water balloon drawn back in its pouch, which snaps forward as it goes. */
  [SLINGSHOT](r, c, _fill, left, kick) {
    const z = -0.42, tips = 0.17; r.bone(0, -0.38, z, 0, -0.1, z, 0.085, 0.09, BARK).bone(0, -0.33, z, 0, -0.2, z, 0.102, 0.102, cream);
    for (const s of [-1, 1]) { r.bone(0, -0.1, z, s * tips, 0.03, z, 0.085, 0.072, BARK).bone(s * tips, 0.03, z, s * tips, 0.17, z, 0.072, 0.062, BARK); if (!r.far) r.ring(0.092, 0.036, 0.092, c, s * tips, 0.14, z); }
    const at = left > 0 ? 0.2 - kick * 0.75 : -0.36, y = left > 0 ? 0.02 : -0.02;
    for (const s of [-1, 1]) r.bone(s * tips, 0.14, z, s * 0.055, y, at - 0.02, 0.03, 0.026, RUBBER);
    r.ball(0.15, 0.1, 0.045, BARK, 0, y, at + 0.02); if (left > 0) { balloon(r.push().move(0, y, at - 0.07), c, 0.19); r.pop(); }
  },
};
export const isOdd = (g: Gun | OddGun): g is OddGun => g in ODD;
