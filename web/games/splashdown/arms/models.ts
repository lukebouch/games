// How the odd guns look, in the hands, lying about and flying, built like the plain ones (soakers.ts).
import { C, IRON, STEEL, tint } from '../../../engine/look.ts';
import type { Model } from './held.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { BLUNDERBUSS, BOUNCER, BUBBLES, SLINGSHOT, type OddGun } from './guns.ts';
import { CLEAR, GLEAM, WATER } from './soakers.ts';

const { ink, cream, yellow } = C;
const wood = '#b0764a';
const dark = '#7a5232';
const brass = '#d9a441';
const glint = '#f3cf7a';
const rubber = '#e2483d';
const bark = '#8a5a34';
const cut = '#e3c08d';
const mint = '#8fe0cf';
const pink = '#ffa9c9';
const sky = '#a9ddff';
const Q = Math.PI / 4;
/** Four bars round a square hole, `w` across outside and `t` thick, looking along z. */
function hoop(r: Rig, w: number, t: number, d: number, c: string, x = 0, y = 0, z = 0) {
  const e = (w - t) / 2;
  r.box(w, t, d, c, x, y + e, z)
    .box(w, t, d, c, x, y - e, z)
    .box(t, w - 2 * t, d, c, x - e, y, z)
    .box(t, w - 2 * t, d, c, x + e, y, z);
}
/** Eight-sided, from two boxes laid across each other. */
function drum(r: Rig, w: number, d: number, c: string, y: number, z: number) {
  for (let i = 0; i < 2; i++)
    r.push()
      .move(0, y, z)
      .rz(i * Q)
      .box(w, w * 0.414, d, c)
      .box(w * 0.414, w, d, c)
      .pop();
}
function trigger(r: Rig) {
  r.box(0.03, 0.03, 0.16, brass, 0, -0.15, 0.02)
    .box(0.03, 0.08, 0.03, brass, 0, -0.11, -0.05)
    .box(0.025, 0.06, 0.03, IRON, 0, -0.1, 0.03);
}

/**
 * Short, fat and brass, opening out like a horn, with a flintlock on its side and the next two charges of water, in
 * corked bottles, in a rack on top.
 */
function blunderbuss(r: Rig, c: string, _fill: number, left: number, kick: number) {
  // The horn: each step wider than the last, with the dark of the bore inside its lip.
  [
    [0.15, 0.24, -0.33, brass],
    [0.19, 0.12, -0.5, brass],
    [0.25, 0.09, -0.6, brass],
    [0.33, 0.07, -0.68, glint],
  ].forEach(([w, d, z, k]) => {
    drum(r, w as number, d as number, k as string, 0.03, z as number);
  });
  hoop(r, 0.4, 0.06, 0.05, brass, 0, 0.03, -0.735);
  r.box(0.27, 0.27, 0.01, ink, 0, 0.03, -0.72).box(0.19, 0.19, 0.012, '#171a26', 0, 0.03, -0.722);
  // Bands round the barrel, one in their colour.
  r.box(0.18, 0.18, 0.05, c, 0, 0.03, -0.4).box(0.17, 0.17, 0.03, IRON, 0, 0.03, -0.25);
  r.box(0.13, 0.1, 0.42, wood, 0, -0.07, -0.24).box(0.14, 0.05, 0.08, brass, 0, -0.11, -0.44);
  r.box(0.15, 0.17, 0.36, dark, 0, 0, 0.05).box(0.16, 0.05, 0.3, brass, 0, 0.1, 0.05);
  // The lock: a plate, a pan, and a hammer that falls as it fires.
  r.box(0.02, 0.11, 0.24, STEEL, 0.085, 0.01, 0.03).box(0.05, 0.03, 0.08, brass, 0.1, 0.06, -0.05);
  r.push()
    .move(0.11, 0.03, 0.09)
    .rx(0.5 - kick * 0.9)
    .box(0.03, 0.14, 0.04, STEEL, 0, 0.07, 0)
    .box(0.03, 0.04, 0.09, STEEL, 0, 0.14, -0.03)
    .pop();
  for (let i = 0; i < Math.min(2, left); i++) {
    const z = 0.12 - i * 0.14;
    r.up(0.11, 0.08, 0.11, WATER, 0, 0.125, z)
      .up(0.106, 0.025, 0.106, CLEAR, 0, 0.205, z)
      .up(0.05, 0.04, 0.05, cut, 0, 0.23, z);
  }
  trigger(r);
  // A curved stock that drops to a brass butt.
  r.push().move(0, -0.02, 0.2).rx(-0.32).box(0.11, 0.13, 0.2, wood, 0, -0.02, 0.09).pop();
  r.push()
    .move(0, -0.1, 0.37)
    .rx(-0.12)
    .box(0.12, 0.2, 0.2, wood, 0, -0.02, 0.07)
    .box(0.13, 0.23, 0.05, brass, 0, -0.02, 0.19)
    .pop();
}

/** A rubber nose on a big steel spring, and balls of water showing through the bars of a hopper on top. */
function bouncer(r: Rig, c: string, fill: number, _left: number, kick: number) {
  const back = kick * 0.09;
  // The spring squashes up as it fires. Every other turn leans the other way.
  const from = -0.24;
  const to = -0.72 + back;
  const turns = 4;
  r.box(0.09, 0.09, 0.62, IRON, 0, 0.03, -0.4);
  for (let i = 0; i < turns; i++) {
    const z = from + ((to - from) * (i + 0.5)) / turns;
    r.push()
      .move(0, 0.03, z)
      .rz(i & 1 ? Q : 0)
      .rx(i & 1 ? 0.16 : -0.16);
    hoop(r, i & 1 ? 0.17 : 0.2, 0.035, 0.035, '#c9d2e0');
    r.pop();
  }
  drum(r, 0.24, 0.08, rubber, 0.03, to - 0.04);
  r.box(0.17, 0.17, 0.05, cream, 0, 0.03, to - 0.1).box(0.1, 0.1, 0.012, ink, 0, 0.03, to - 0.13);
  r.box(0.17, 0.18, 0.44, c, 0, 0, 0)
    .box(0.18, 0.05, 0.45, cream, 0, 0, 0)
    .box(0.12, 0.09, 0.1, rubber, 0, -0.1, -0.28);
  // The hopper: a wire basket, so what is left can be counted.
  r.up(0.24, 0.03, 0.34, ink, 0, 0.095, 0);
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) r.up(0.022, 0.2, 0.022, ink, x * 0.11, 0.12, z * 0.16);
  }
  hoopFlat(r, 0.24, 0.34, 0.022, ink, 0.31);
  const n = Math.min(10, Math.ceil(fill * 10));
  for (let i = 0; i < n; i++) {
    const k = i % 6;
    const up = i < 6 ? 0 : 1;
    r.push()
      .move(
        up ? (k & 1 ? 0.04 : -0.04) : ((k % 2) - 0.5) * 0.11,
        0.16 + up * 0.08,
        up ? (Math.floor(k / 2) - 0.5) * 0.11 : (Math.floor(k / 2) - 1) * 0.105,
      )
      .ry(i * 1.3)
      .box(0.078, 0.078, 0.078, [WATER, GLEAM, c][i % 3])
      .pop();
  }
  trigger(r);
  r.push()
    .move(0, -0.055, 0.15)
    .rx(-0.23)
    .box(0.1, 0.26, 0.12, rubber, 0, -0.13)
    .box(0.11, 0.03, 0.13, cream, 0, -0.2)
    .pop();
  // A rubber heel on a short rod, for the shoulder.
  r.box(0.06, 0.06, 0.2, IRON, 0, 0, 0.3).box(0.13, 0.2, 0.07, rubber, 0, -0.03, 0.42);
}
/** Four bars round a square hole lying flat. */
function hoopFlat(r: Rig, w: number, d: number, t: number, c: string, y: number) {
  for (const s of [-1, 1]) r.box(w, t, t, c, 0, y, (s * (d - t)) / 2).box(t, t, d, c, (s * (w - t)) / 2, y, 0);
}

/**
 * A toy: a round body with a fan in its back, a bottle of soapy water below, and a ring out in front with a film of it
 * across.
 */
function bubbles(r: Rig, c: string, fill: number, _left: number, kick: number) {
  drum(r, 0.26, 0.24, mint, 0.03, 0.02);
  drum(r, 0.28, 0.05, cream, 0.03, -0.1);
  drum(r, 0.21, 0.08, cream, 0.03, -0.17);
  r.box(0.05, 0.05, 0.2, pink, 0, 0.03, -0.3);
  // The ring, wide enough to see through, and the film that swells as a bubble leaves it.
  r.push().move(0, 0.03, -0.44);
  for (let i = 0; i < 8; i++)
    r.push()
      .rz(i * Q)
      .box(0.135, 0.045, 0.05, i & 1 ? yellow : pink, 0, 0.142, 0)
      .pop();
  const out = Math.sin(kick * Math.PI) * 0.1;
  r.push()
    .rz(Q / 2)
    .box(0.02, 0.24, 0.008, sky, -0.06, 0, -out)
    .box(0.02, 0.12, 0.008, '#fff', 0.05, 0.04, -out * 0.7)
    .pop();
  r.pop();
  // The fan behind, going round faster as it blows.
  hoop(r, 0.2, 0.03, 0.03, cream, 0, 0.03, 0.16);
  r.push()
    .move(0, 0.03, 0.155)
    .rz(kick * 5)
    .box(0.15, 0.04, 0.012, pink)
    .box(0.04, 0.15, 0.012, pink)
    .box(0.05, 0.05, 0.03, yellow)
    .pop();
  // The bottle hangs under it, in front of the hand, and what is in it goes down.
  const h = 0.17;
  const wet = h * Math.min(1, fill);
  r.up(0.1, 0.05, 0.1, cream, 0, -0.16, -0.12);
  if (wet > 0)
    r.up(0.17, wet, 0.17, WATER, 0, -0.33, -0.12).up(
      0.174,
      Math.min(0.02, wet),
      0.174,
      '#fff',
      0,
      -0.33 + wet - Math.min(0.02, wet),
      -0.12,
    );
  if (wet < h) r.up(0.166, h - wet, 0.166, '#e6f6f4', 0, -0.33 + wet, -0.12);
  r.up(0.18, 0.03, 0.18, pink, 0, -0.355, -0.12)
    .box(0.1, 0.09, 0.008, cream, 0, -0.25, -0.208)
    .box(0.05, 0.05, 0.01, c, 0, -0.25, -0.21);
  r.push()
    .move(0, -0.08, 0.1)
    .rx(-0.2)
    .box(0.1, 0.27, 0.11, pink, 0, -0.12)
    .box(0.108, 0.03, 0.12, cream, 0, -0.22)
    .pop();
  r.box(0.03, 0.07, 0.04, yellow, 0, -0.13, 0.03);
}

/** A forked branch held out in front, and a water balloon drawn back in its pouch, which snaps forward as it goes. */
function slingshot(r: Rig, c: string, _fill: number, left: number, kick: number) {
  const z0 = -0.42;
  const tips = 0.17;
  const top = 0.17;
  r.box(0.08, 0.3, 0.08, bark, 0, -0.24, z0)
    .box(0.09, 0.14, 0.09, cream, 0, -0.27, z0)
    .box(0.092, 0.03, 0.092, rubber, 0, -0.23, z0)
    .box(0.092, 0.03, 0.092, rubber, 0, -0.31, z0)
    .box(0.07, 0.02, 0.07, cut, 0, -0.395, z0);
  for (const s of [-1, 1]) {
    r.push()
      .move(s * 0.03, -0.1, z0)
      .rz(-s * 0.72)
      .box(0.07, 0.19, 0.07, bark, 0, 0.07)
      .pop();
    r.box(0.065, 0.17, 0.065, bark, s * tips, 0.1, z0)
      .box(0.05, 0.02, 0.05, cut, s * tips, 0.19, z0)
      .box(0.078, 0.04, 0.078, c, s * tips, 0.14, z0);
  }
  // A twig and a leaf nobody took off.
  r.push()
    .move(0.05, -0.12, z0)
    .rz(-1.1)
    .box(0.03, 0.08, 0.03, bark, 0, 0.05)
    .box(0.09, 0.07, 0.02, '#6db83f', 0.01, 0.12)
    .pop();
  const at = left > 0 ? 0.2 - kick * 0.75 : -0.36;
  const y = left > 0 ? 0.02 : -0.02;
  for (const s of [-1, 1]) r.limb(s * tips, top - 0.03, z0, s * 0.055, y, at - 0.02, 0.026, '#c9803a');
  r.box(0.13, 0.09, 0.03, dark, 0, y, at + 0.02);
  if (left > 0) balloon(r.push().move(0, y, at - 0.07), c).pop();
}
/** A water balloon, its knot behind. */
function balloon(r: Rig, c: string) {
  return r
    .box(0.15, 0.15, 0.15, c)
    .box(0.18, 0.1, 0.1, c)
    .box(0.1, 0.18, 0.1, c)
    .box(0.1, 0.1, 0.19, c)
    .box(0.04, 0.04, 0.05, tint(c, 0.7), 0, 0, 0.11)
    .box(0.05, 0.03, 0.02, '#fff', -0.04, 0.06, -0.08);
}

export const ODD_MODELS: Record<OddGun, Model> = {
  [BLUNDERBUSS]: blunderbuss,
  [BOUNCER]: bouncer,
  [BUBBLES]: bubbles,
  [SLINGSHOT]: slingshot,
};

/** One of each gun's in the air, from its middle, with -z the way it is going. `age` is in seconds. */
export const FLYING: Record<OddGun, (r: Rig, c: string, age: number, seed: number, film: Rig) => void> = {
  [BLUNDERBUSS]: (r, _c, _age, seed) => {
    const s = 0.075 + (seed % 4) * 0.012;
    r.box(s, s, s * 2.2, seed % 3 ? WATER : GLEAM);
  },
  [BOUNCER]: (r, c, age, seed) => {
    r.rx(-age * 13)
      .rz(seed)
      .box(0.2, 0.14, 0.14, WATER)
      .box(0.14, 0.2, 0.14, WATER)
      .box(0.14, 0.14, 0.2, WATER)
      .box(0.215, 0.05, 0.05, c)
      .box(0.05, 0.215, 0.05, c)
      .box(0.05, 0.05, 0.215, c);
  },
  [BUBBLES]: bubble,
  [SLINGSHOT]: (r, c, age) => {
    const w = Math.sin(age * 26) * 0.1;
    r.rx(-age * 2);
    balloon(r.push().scale(1.35 + w * 0.3), c).pop();
  },
};
/**
 * Eighteen panes of film, six square and twelve between them, that wobble as it goes, with a shine on top. It grows as
 * it leaves the ring.
 */
function bubble(r: Rig, _c: string, age: number, seed: number, film: Rig) {
  const k = Math.min(1, 0.35 + age * 3.2);
  const wob = Math.sin(age * 5 + seed) * 0.035;
  const a = 0.34;
  const w = 0.3;
  const n = 0.21;
  const c = WATER;
  const soap = GLEAM;
  for (const q of [r, film])
    q.ry(seed * 1.3 + age * 0.5)
      .rz(0.2 + wob * 3)
      .scale(k);
  for (let i = 0; i < 4; i++) {
    film
      .push()
      .ry((i * Math.PI) / 2)
      .box(w, w, 0.03, c, 0, 0, -a + (i & 1 ? wob : -wob));
    film.push().ry(Q).box(n, w, 0.03, [pink, sky, yellow, sky][i], 0, 0, -a).pop();
    film.push().rx(Q).box(w, n, 0.03, soap, 0, 0, -a).pop();
    film.push().rx(-Q).box(w, n, 0.03, [sky, c, pink, c][i], 0, 0, -a).pop();
    film.pop();
  }
  for (const s of [-1, 1])
    film
      .push()
      .rx((s * Math.PI) / 2)
      .box(w, w, 0.03, s > 0 ? soap : c, 0, 0, -a - wob)
      .pop();
  r.push()
    .rx(Q)
    .box(0.17, 0.045, 0.02, '#fff', -0.03, 0.04, -a - 0.02)
    .box(0.045, 0.1, 0.02, '#fff', -0.1, 0, -a - 0.02)
    .box(0.05, 0.05, 0.02, '#fff', 0.1, -0.05, -a - 0.02)
    .pop();
  r.push()
    .rx(-Q)
    .box(0.09, 0.035, 0.02, '#fff', 0.06, -0.03, -a - 0.02)
    .pop();
}
