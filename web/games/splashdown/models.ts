// The plane everyone comes in on, what lies about to be found, and the raincoat, out of boxes like everything else.
import { GUN_OF, isGold, isPocketed, type Kind } from './gear.ts';
import { BENCH, FREIGHT, HOLD_H, HOLD_L, HOLD_W, RAMP } from './flight.ts';
import { C, STEEL } from '../../engine/look.ts';
import { GOLD } from './screen/look.ts';
import { gunModel } from './screen/guns.ts';
import { sentry } from './screen/models.ts';
import { MACHINE, PISTOL, RIFLE, RPG, SNIPER } from './fight/numbers.ts';
import { BLUNDERBUSS, BOUNCER, BUBBLES, SLINGSHOT } from './arms/guns.ts';
import { lying as thing } from './arms/things.ts';
import './arms/models.ts';
import { CLEAR, GLEAM, WATER, thrownBalloon } from './arms/soakers.ts';
import { key } from './chests/model.ts';
import { hookAndLine, jetpack } from './gadgets/models.ts';
import { fin, tank } from './sea/models.ts';
import type { Rig } from '../../kit/three/rig.ts';

const { ink, cream, yellow } = C;
const RED = '#f0503c';
const BLUE = '#2f7de0';
const TEAL = '#12b5b0';
const ORANGE = '#ff8a1f';
const PURPLE = '#8f5be8';
const HIDE = '#7a4526';
const SHELL = '#f4ecd6';
const SHADE = '#d3c5a4';
const DECK = '#5b6478';
const RIB = '#8d97ab';
const GLASS = '#2b4a6b';
/** The raincoat in the light and in its seams, and the bottom of the water jug. */
const SLICK = '#ffdc6b';
const FOLD = '#e5ab1e';
const TIDE = '#1f86c4';
const Q = Math.PI / 4;

// ---- The plane

const X = HOLD_W / 2;
const Z = HOLD_L / 2;
const TOP = HOLD_H;
/** Where the engines hang under the wing, and how far forward and up the wing is. */
const ENGINES = [-11, -5.8, 5.8, 11];
const WING = -1.6;
const HIGH = TOP + 1.1;
/** The windows down each side: how far along each is, how wide, and between what heights. */
const PANES = [-7.4, -4.4, -1.4, 1.6, 4.6, 7.6];
const PANE = 0.8;
const SILL = 1.55;
const HEAD = 2.25;

function hull(r: Rig) {
  r.up(HOLD_W, 0.14, HOLD_L, DECK, 0, -0.14, 0)
    .up(HOLD_W + 0.5, 0.42, HOLD_L, RED, 0, -0.56, 0)
    .up(HOLD_W - 0.5, 0.45, HOLD_L + 0.4, SHELL, 0, -1.01, 0)
    .up(HOLD_W - 2, 0.2, HOLD_L - 1, SHADE, 0, -1.2, 0);
  // Rollers down the middle of the floor, and a painted line to keep the benches' feet behind.
  for (const x of [-0.9, 0.9]) {
    r.up(0.3, 0.02, HOLD_L - 5, RIB, x, 0, 1.6);
    for (let i = 0; i < 10; i++) r.up(0.24, 0.03, 0.1, ink, x, 0, i * 1.5 - 5);
  }
  for (const s of [-1, 1]) r.up(0.08, 0.02, HOLD_L - 1, yellow, s * (X - BENCH.w - 0.12), 0, 0.3);
  // The sides, up to the windows, between them and over them. The windows are only gaps.
  for (const s of [-1, 1]) {
    const x = s * (X + 0.125);
    r.up(0.25, SILL, HOLD_L, SHELL, x, 0, 0)
      .up(0.25, TOP - HEAD, HOLD_L, SHELL, x, HEAD, 0)
      .up(0.03, 0.5, HOLD_L, BLUE, s * (X + 0.26), 0.85, 0)
      .up(0.03, 0.12, HOLD_L, yellow, s * (X + 0.26), 0.68, 0);
    let from = -Z;
    for (const z of [...PANES, Infinity]) {
      const to = Math.min(Z, z - PANE / 2);
      r.up(0.25, HEAD - SILL, to - from, SHELL, x, SILL, (from + to) / 2);
      from = z + PANE / 2;
    }
    for (let i = 0; i < 8; i++)
      r.up(0.1, TOP, 0.16, RIB, s * (X - 0.04), 0, i * 3 - 9 + (i === 7 ? -2.15 : 0)).up(
        0.5,
        0.12,
        0.16,
        RIB,
        s * (X - 0.24),
        TOP - 0.2,
        i * 3 - 9 + (i === 7 ? -2.15 : 0),
      );
    r.up(0.06, 0.1, HOLD_L - 1, SHADE, s * (X - 0.05), 1.3, 0).up(
      0.06,
      0.1,
      HOLD_L - 1,
      SHADE,
      s * (X - 0.05),
      2.45,
      0,
    );
    bench(r, s);
  }
  // The roof, rounded off by a narrower one on top.
  r.up(HOLD_W + 0.5, 0.55, HOLD_L, SHELL, 0, TOP, 0).up(HOLD_W - 0.8, 0.45, HOLD_L, SHELL, 0, TOP + 0.55, 0);
  for (let i = 0; i < 8; i++) r.up(HOLD_W, 0.1, 0.16, RIB, 0, TOP - 0.1, i * 2.7 - 9.4);
  for (let i = 0; i < 4; i++) r.up(0.5, 0.05, 1.2, '#fff6d8', 0, TOP - 0.15, i * 5.4 - 8);
  // A cable down each side, with straps to hold.
  for (const s of [-1, 1]) {
    r.up(0.05, 0.05, HOLD_L - 0.4, STEEL, s * 1.5, TOP - 0.4, 0);
    for (let i = 0; i < 8; i++)
      r.up(0.03, 0.55, 0.06, yellow, s * 1.5, TOP - 0.93, i * 2 - 5.4).up(
        0.05,
        0.05,
        0.22,
        yellow,
        s * 1.5,
        TOP - 0.97,
        i * 2 - 5.4,
      );
  }
}
/** Red webbing on a frame, along one side. */
function bench(r: Rig, s: number) {
  const { w, h, z0, z1 } = BENCH;
  const x = s * (X - w / 2);
  const d = z1 - z0;
  const m = (z0 + z1) / 2;
  const n = 9;
  r.up(w, 0.07, d, RED, x, h - 0.07, m)
    .up(0.05, 0.09, d, STEEL, s * (X - w), h - 0.09, m)
    .up(0.05, 0.62, d, RED, s * (X - 0.08), h + 0.1, m);
  for (let i = 0; i <= n; i++) r.up(0.05, h, 0.05, STEEL, s * (X - w + 0.03), 0, z0 + 0.05 + (i * (d - 0.1)) / n);
}
/** Crates under straps, right at the front. */
function freight(r: Rig) {
  for (const [i, [x, z, w, h, d]] of FREIGHT.entries()) {
    const from = i === 2 ? FREIGHT[0][3] : 0;
    const tall = h - from;
    const c = i === 1 ? TEAL : '#c08a4f';
    const edge = i === 1 ? '#0e8f8b' : HIDE;
    r.up(w - 0.06, tall, d - 0.06, c, x, from, z)
      .up(w, 0.12, d, edge, x, from, z)
      .up(w, 0.12, d, edge, x, h - 0.12, z);
    for (const k of [-0.28, 0.28]) r.up(0.1, tall + 0.03, d + 0.03, yellow, x + k * w, from, z);
  }
}
function nose(r: Rig) {
  // A wall behind the pilots with a door in it, then the front of it narrowing in steps.
  r.up(HOLD_W, TOP, 0.16, RIB, 0, 0, -Z - 0.06).up(1, 2.1, 0.06, HIDE, 2.4, 0, -Z + 0.04);
  for (const [w, y, h, d, z, c] of [
    [6.4, -1, 5.7, 2, 1.1, SHELL],
    [5.7, -0.95, 4.7, 1.5, 2.8, SHELL],
    [4.8, -0.85, 3.2, 1.3, 4.2, SHELL],
    [3.7, -0.65, 2.4, 1, 5.3, SHELL],
    [2.4, -0.35, 1.7, 0.8, 6.2, ink],
  ] as const)
    r.up(w, h, d, c, 0, y, -Z - z);
  for (const [w, d, z] of [
    [6.44, 2.04, 1.1],
    [5.74, 1.54, 2.8],
    [4.84, 1.34, 4.2],
  ] as const)
    r.up(w, 0.42, d, RED, 0, -0.56, -Z - z).up(w, 0.5, d, BLUE, 0, 0.85, -Z - z);
  r.up(4.7, 1.05, 0.3, GLASS, 0, 2.45, -Z - 3.5)
    .up(5.76, 0.95, 1, GLASS, 0, 2.5, -Z - 2.9)
    .up(0.9, 0.55, 0.1, GLASS, 1.2, 1.55, -Z - 4.86)
    .up(0.9, 0.55, 0.1, GLASS, -1.2, 1.55, -Z - 4.86);
  for (const x of [-1.2, 0, 1.2]) r.up(0.13, 1.1, 0.34, SHELL, x, 2.43, -Z - 3.52);
}
/** Its back end rises to a point over the ramp, which is hinged at the end of the floor and shuts up against it. */
function tail(r: Rig, down: number) {
  const a = (1 - down) * 0.98;
  const tip = [Math.sin(a) * RAMP - 0.14, Z + Math.cos(a) * RAMP];
  for (const [w, y, h, d, z] of [
    [HOLD_W + 0.5, TOP, 1, RAMP, RAMP / 2],
    [5.2, TOP + 0.15, 0.8, 2.6, RAMP + 1.3],
    [3.8, TOP + 0.3, 0.6, 2.6, RAMP + 3.9],
    [2.4, TOP + 0.42, 0.44, 2.6, RAMP + 6.5],
  ] as const)
    r.up(w, h, d, SHELL, 0, y, Z + z).up(w + 0.04, 0.16, d - 0.02, BLUE, 0, y + 0.16, Z + z);
  // The sides go halfway along the ramp, then slope up over it.
  for (const s of [-1, 1]) {
    r.up(0.25, TOP, RAMP / 2, SHELL, s * (X + 0.125), 0, Z + RAMP / 4)
      .up(0.03, 0.5, RAMP / 2, BLUE, s * (X + 0.26), 0.85, Z + RAMP / 4)
      .up(0.25, 0.42, RAMP / 2, RED, s * (X + 0.125), -0.42, Z + RAMP / 4);
    r.up(0.25, 1.9, RAMP / 4, SHELL, s * (X + 0.125), TOP - 1.9, Z + (RAMP * 5) / 8).up(
      0.25,
      0.9,
      RAMP / 4,
      SHELL,
      s * (X + 0.125),
      TOP - 0.9,
      Z + (RAMP * 7) / 8,
    );
    r.limb(
      s * (X - 0.12),
      TOP - 0.3,
      Z + RAMP / 2 - 0.2,
      s * (X - 0.12),
      tip[0] * 0.8,
      Z + (tip[1] - Z) * 0.8,
      0.09,
      STEEL,
    );
  }
  r.push()
    .move(0, -0.14, Z)
    .rx(-a)
    .up(HOLD_W, 0.14, RAMP, DECK, 0, 0, RAMP / 2)
    .up(HOLD_W - 0.5, 0.2, RAMP - 0.3, SHADE, 0, -0.2, RAMP / 2);
  for (let i = 0; i < 6; i++) r.up(HOLD_W - 1, 0.02, 0.1, RIB, 0, 0.14, 0.4 + i * 0.6);
  for (let i = 0; i < 12; i++)
    r.up(HOLD_W / 12, 0.025, 0.4, i & 1 ? ink : yellow, ((i - 5.5) * HOLD_W) / 12, 0.14, RAMP - 0.2);
  r.pop();
  // The fin, with the badge on it, and the little wing under it.
  const back = Z + RAMP;
  for (const [h, d, y, z] of [
    [2, 6, TOP + 0.9, 4.4],
    [2, 4.9, TOP + 2.9, 5.1],
    [2, 3.9, TOP + 4.9, 5.7],
    [1.2, 3, TOP + 6.9, 6.2],
  ] as const)
    r.up(0.4, h, d, y > TOP + 6 ? RED : BLUE, 0, y, back + z);
  for (const s of [-1, 1])
    r.push()
      .move(s * 0.22, TOP + 4.2, back + 5.2)
      .box(0.05, 1.5, 1.8, yellow)
      .box(0.05, 2.2, 1, yellow)
      .box(0.05, 0.6, 2.6, yellow, 0, 0.1, 0)
      .box(0.05, 1.2, 0.34, yellow, 0, -1.2, 0.4)
      .box(0.08, 0.7, 0.8, RED)
      .pop();
  r.up(8, 0.32, 3, SHELL, 0, TOP + 0.9, back + 6.2);
  for (const s of [-1, 1])
    r.up(4, 0.26, 2.3, SHELL, s * 6, TOP + 0.93, back + 6.4).up(1.4, 0.24, 1.9, RED, s * 8.6, TOP + 0.94, back + 6.5);
}
function wing(r: Rig, t: number) {
  r.up(HOLD_W - 0.4, 0.75, 5.6, SHELL, 0, TOP + 0.75, WING);
  for (const s of [-1, 1]) {
    r.push()
      .move(s * 2.6, HIGH, WING)
      .rz(s * 0.025);
    r.box(8, 0.6, 4.8, SHELL, s * 4, 0, 0)
      .box(6, 0.46, 4, SHELL, s * 11, 0, -0.15)
      .box(4.4, 0.34, 3.2, SHELL, s * 16.1, 0, -0.3)
      .box(1.8, 0.3, 2.7, RED, s * 19.1, 0, -0.35)
      .box(11.4, 0.14, 0.9, SHADE, s * 6.4, -0.05, 2.2);
    r.box(0.3, 0.3, 0.5, s < 0 ? RED : '#4fd06a', s * 20, 0, -0.6).pop();
  }
  for (const [i, x] of ENGINES.entries()) {
    const y = HIGH - 0.55;
    r.box(1.3, 1.3, 4.6, SHELL, x, y, WING - 2.6)
      .box(1.34, 0.3, 4.64, BLUE, x, y, WING - 2.6)
      .box(1, 1, 0.6, ink, x, y, WING - 5.1)
      .box(0.46, 0.46, 0.8, yellow, x, y, WING - 5.6)
      .box(0.7, 0.6, 0.8, ink, x, y - 0.1, WING);
    // Turning too fast to follow, so a frame shows them anywhere round.
    r.push()
      .move(x, y, WING - 5.65)
      .rz((i & 1 ? -1 : 1) * t * 23 + i);
    for (let k = 0; k < 2; k++)
      r.push()
        .rz((k * Math.PI) / 2)
        .box(0.32, 4.3, 0.08, ink)
        .box(0.33, 0.42, 0.09, yellow, 0, 1.94, 0)
        .box(0.33, 0.42, 0.09, yellow, 0, -1.94, 0)
        .pop();
    r.pop();
  }
  // The bulges its wheels are drawn up into.
  for (const s of [-1, 1])
    r.up(0.9, 1.5, 6, SHELL, s * (X + 0.6), -1.1, 1)
      .up(0.94, 0.42, 6.04, RED, s * (X + 0.6), -0.56, 1)
      .up(0.6, 1, 1.2, SHELL, s * (X + 0.5), -0.9, -2.5)
      .up(0.6, 1, 1.2, SHELL, s * (X + 0.5), -0.9, 4.5);
}
/**
 * From the middle of its hold's floor, heading along -z. `down` is how far its ramp is let down, 0 to 1, and the lights
 * by it turn green once it is all the way.
 */
export function plane(r: Rig, t: number, down: number) {
  hull(r);
  freight(r);
  nose(r);
  tail(r, down);
  wing(r, t);
  const lit = down >= 1 ? '#6cf08a' : '#ff5a48';
  for (const s of [-1, 1])
    r.box(0.24, 0.5, 0.24, ink, s * (X - 0.16), 2.9, Z - 0.3).box(0.16, 0.34, 0.3, lit, s * (X - 0.16), 2.9, Z - 0.3);
}

// ---- What lies about

/** What marks each kind of loot from afar, on its pad and in its paint. */
export const TINTS: Record<Kind, string> = {
  rifle: BLUE,
  sniper: PURPLE,
  machine: ORANGE,
  rpg: '#e8303a',
  pistol: '#8e97aa',
  goldRifle: GOLD,
  goldSniper: GOLD,
  goldMachine: GOLD,
  goldPistol: GOLD,
  paint: GLEAM,
  grenades: TEAL,
  smock: yellow,
  sentry: '#ff5fa2',
  climbers: '#3f8f5a',
  boots: '#a8502e',
  radar: '#20283a',
  scuba: '#1fa2c9',
  fins: '#ffb01f',
  jets: '#e2483d',
  hook: '#8a6cf0',
  key: GOLD,
  blunderbuss: '#c8862a',
  bouncer: '#ff5f4a',
  bubbles: '#5fd6c0',
  slingshot: '#e0a35e',
  smoke: '#9b6cf0',
  duck: '#ffc928',
  pad: '#f03f8f',
  tent: '#ff8a1f',
  sprinkler: '#2fa8e8',
  bush: '#3f9a3a',
};
/** How big each floats, so a rocket launcher doesn't dwarf a rifle, and how far back its middle is. */
const FLOAT: Record<number, readonly [k: number, z: number]> = {
  [RIFLE]: [1.25, 0.1],
  [SNIPER]: [1.05, 0.36],
  [MACHINE]: [1.2, 0.19],
  [RPG]: [1.2, 0.2],
  [PISTOL]: [1.6, 0.15],
  [BLUNDERBUSS]: [1.35, 0.1],
  [BOUNCER]: [1.35, 0.2],
  [BUBBLES]: [1.7, 0.14],
  [SLINGSHOT]: [1.75, 0.12],
};

/**
 * The front of a yellow raincoat from the middle of its neck, looking along -z, `d` thick: done up with toggles, with a
 * flap over each pocket.
 */
function coat(r: Rig, d: number) {
  const front = -d / 2;
  r.box(0.42, 0.26, d, yellow, 0, -0.13, 0)
    .box(0.62, 0.5, d, yellow, 0, -0.49, 0)
    .box(0.64, 0.05, d + 0.02, FOLD, 0, -0.725, 0);
  r.box(0.09, 0.66, 0.02, FOLD, 0, -0.37, front - 0.004);
  for (let i = 0; i < 4; i++)
    r.box(0.13, 0.035, 0.02, cream, 0, -0.14 - i * 0.16, front - 0.016).box(
      0.04,
      0.05,
      0.02,
      ink,
      0.05,
      -0.14 - i * 0.16,
      front - 0.024,
    );
  for (const s of [-1, 1])
    r.box(0.17, 0.05, 0.03, FOLD, s * 0.19, -0.47, front - 0.008)
      .box(0.15, 0.14, 0.02, SLICK, s * 0.19, -0.56, front - 0.004)
      .push()
      .move(s * 0.1, -0.03, front - 0.01)
      .rz(s * 0.5)
      .box(0.17, 0.09, 0.03, SLICK)
      .pop();
}
/** Lying on the ground at the rig. */
export function find(r: Rig, kind: Kind, t: number) {
  const c = TINTS[kind];
  // Eight sides, from four boxes laid across each other.
  for (let i = 0; i < 4; i++)
    r.push()
      .ry(i * Q)
      .up(1.3, 0.1, 0.54, cream, 0, 0, 0)
      .up(1.06, 0.22, 0.44, c, 0, 0, 0)
      .pop();
  floating(r, kind, t);
}
/** A big jug of water, with a spout and a handle, and a drop on its label. */
function jug(r: Rig) {
  for (let i = 0; i < 2; i++)
    r.push()
      .ry(i * Q)
      .up(0.5, 0.04, 0.5, TIDE, 0, 0, 0)
      .up(0.48, 0.4, 0.48, WATER, 0, 0.04, 0)
      .up(0.484, 0.03, 0.484, GLEAM, 0, 0.42, 0)
      .up(0.476, 0.09, 0.476, CLEAR, 0, 0.45, 0)
      .up(0.3, 0.12, 0.3, CLEAR, 0, 0.54, 0)
      .up(0.24, 0.1, 0.24, ORANGE, 0, 0.66, 0)
      .pop();
  // Two ribs round it, and the handle.
  for (const y of [0.1, 0.35]) {
    for (let i = 0; i < 2; i++)
      r.push()
        .ry(i * Q)
        .up(0.505, 0.03, 0.505, CLEAR, 0, y, 0)
        .pop();
  }
  r.limb(0.2, 0.56, 0, 0.4, 0.5, 0, 0.06, cream)
    .limb(0.4, 0.52, 0, 0.4, 0.2, 0, 0.06, cream)
    .limb(0.4, 0.22, 0, 0.24, 0.16, 0, 0.06, cream);
  for (const s of [-1, 1])
    r.box(0.26, 0.2, 0.02, cream, 0, 0.24, s * 0.258)
      .box(0.1, 0.09, 0.02, BLUE, 0, 0.215, s * 0.266)
      .box(0.05, 0.06, 0.02, BLUE, 0, 0.28, s * 0.266);
}
/** A boot on a coiled spring. */
function boot(r: Rig) {
  for (let i = 0; i < 3; i++)
    r.push()
      .move(0, 0.04 + i * 0.09, 0)
      .ry(i * 0.5)
      .box(0.25, 0.045, 0.25, i & 1 ? '#8e97aa' : STEEL)
      .pop();
  r.up(0.27, 0.07, 0.5, ink, 0, 0.27, -0.06)
    .up(0.24, 0.17, 0.46, TINTS.boots, 0, 0.34, -0.06)
    .up(0.24, 0.34, 0.25, TINTS.boots, 0, 0.45, 0.045)
    .up(0.28, 0.09, 0.29, cream, 0, 0.75, 0.045);
  for (const y of [0.5, 0.6]) r.box(0.18, 0.03, 0.02, yellow, 0, y, -0.09);
}
/** A climbing boot: laced up to the ankle, with steel teeth under it and two more out in front. */
function climber(r: Rig) {
  for (const z of [-0.24, -0.08, 0.1]) for (const s of [-1, 1]) r.up(0.05, 0.11, 0.05, STEEL, s * 0.09, 0.14, z);
  for (const s of [-1, 1]) r.box(0.05, 0.05, 0.16, STEEL, s * 0.07, 0.27, -0.36);
  r.up(0.27, 0.07, 0.5, ink, 0, 0.24, -0.06)
    .up(0.24, 0.17, 0.46, TINTS.climbers, 0, 0.31, -0.06)
    .up(0.24, 0.3, 0.25, TINTS.climbers, 0, 0.42, 0.045)
    .up(0.28, 0.09, 0.29, HIDE, 0, 0.69, 0.045);
  for (const y of [0.47, 0.55, 0.63]) r.box(0.18, 0.025, 0.02, RED, 0, y, -0.09);
}
/** A box with a round green screen and a dish that turns. */
function radar(r: Rig, t: number) {
  r.up(0.5, 0.46, 0.2, TEAL, 0, 0, 0).up(0.54, 0.07, 0.24, ink, 0, 0, 0).up(0.54, 0.07, 0.24, ink, 0, 0.41, 0);
  for (const s of [-1, 1]) {
    r.push()
      .ry(s > 0 ? 0 : Math.PI)
      .box(0.3, 0.24, 0.02, '#10351f', -0.05, 0.24, -0.105)
      .box(0.24, 0.3, 0.02, '#10351f', -0.05, 0.24, -0.104);
    r.push()
      .move(-0.05, 0.24, -0.12)
      .rz(-t * 2.4)
      .box(0.02, 0.13, 0.01, '#7dff8a', 0, 0.065, 0)
      .pop()
      .box(0.045, 0.045, 0.012, '#7dff8a', 0.02, 0.3, -0.12)
      .box(0.06, 0.06, 0.03, RED, 0.18, 0.31, -0.11)
      .box(0.06, 0.06, 0.03, yellow, 0.18, 0.19, -0.11)
      .pop();
  }
  r.up(0.05, 0.2, 0.05, STEEL, 0, 0.48, 0)
    .push()
    .move(0, 0.74, 0)
    .ry(t * 1.6)
    .rx(0.35)
    .box(0.42, 0.26, 0.05, cream)
    .box(0.5, 0.14, 0.045, cream)
    .box(0.05, 0.05, 0.16, RED, 0, 0, -0.09)
    .pop();
}
/** What floats over the pad, and its marker. */
export function floating(r: Rig, kind: Kind, t: number) {
  const c = TINTS[kind];
  const bob = Math.sin(t * 2) * 0.05;
  // A marker bobs above it, to see it by over grass and from far off.
  r.push()
    .move(0, 2 - bob * 1.6, 0)
    .ry(-t)
    .box(0.3, 0.1, 0.3, c)
    .box(0.17, 0.32, 0.17, c, 0, -0.05, 0)
    .pop();
  afloat(
    r
      .push()
      .move(0, 0.95 + bob, 0)
      .ry(t * 0.8),
    kind,
    t,
  );
  r.pop();
}
/** The thing itself, from its middle, as it floats there or is drawn for the slot it is in. */
export function afloat(r: Rig, kind: Kind, t: number) {
  const c = TINTS[kind];
  const gun = GUN_OF[kind];
  if (gun !== undefined) {
    const [k, z] = FLOAT[gun];
    // Glints turn about a golden one.
    if (isGold(kind)) {
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        const s = 0.05 + 0.05 * Math.max(0, Math.sin(t * 5 + i * 1.7));
        r.box(s, s, s, '#fff3b8', Math.cos(a) * 0.55, 0.28 * Math.sin(t * 1.7 + i * 2), Math.sin(a) * 0.55);
      }
    }
    r.rx(0.12).scale(k).move(0, 0, z);
    gunModel(r, gun, c);
  } else if (kind === 'grenades') {
    for (const s of [-1, 1]) {
      r.push()
        .move(s * 0.27, -0.08 + s * 0.08, 0)
        .rz(-s * 0.22)
        .scale(1.75);
      thrownBalloon(r, c);
      r.pop();
    }
  } else if (kind === 'sentry') {
    r.move(0, -0.5, 0).scale(0.95);
    sentry(r, c, 0, 0, 0);
  } else if (kind === 'paint') jug(r.move(0, -0.3, 0).rz(0.12));
  else if (kind === 'boots' || kind === 'climbers') {
    for (const s of [-1, 1]) {
      r.push().move(s * 0.24, -0.35 + s * 0.05, 0);
      if (kind === 'boots') boot(r);
      else climber(r);
      r.pop();
    }
  } else if (kind === 'key') key(r.move(0, 0.05, 0), 0.95);
  else if (kind === 'radar') radar(r.move(0, -0.25, 0), t);
  else if (kind === 'bush' || isPocketed(kind)) thing(r, kind, c, t);
  else if (kind === 'scuba') tank(r.rz(0.14).scale(1.35));
  // Crossed, blades up, as they hang in a shop.
  else if (kind === 'fins') {
    for (const s of [-1, 1]) {
      r.push()
        .move(s * 0.17, -0.34, s * 0.07)
        .rz(-s * 0.2)
        .rx(Math.PI / 2 - 0.05)
        .scale(1.3);
      fin(r);
      r.pop();
    }
  } else if (kind === 'jets') jetpack(r.rz(0.1).scale(1.2));
  else if (kind === 'hook') {
    hookAndLine(r.move(0, 0.05, 0));
  } else {
    // Hung on a peg like washing.
    r.move(0, 0.42, 0).box(0.08, 0.16, 0.08, STEEL, 0, 0.12, 0).box(0.66, 0.07, 0.07, HIDE, 0, 0.04, 0);
    r.scale(1.15);
    coat(r, 0.12);
  }
}
/**
 * Over the front of a fighter who stands at the rig, looking along -z, with its hood down behind. Their sleeves, back
 * and head show whose side they are on.
 */
export function smock(r: Rig) {
  r.push().move(0, 1.27, -0.265);
  coat(r, 0.05);
  r.pop();
  for (const s of [-1, 1]) r.box(0.09, 0.05, 0.42, yellow, s * 0.2, 1.33, -0.07);
  r.box(0.67, 0.06, 0.42, yellow, 0, 0.82, -0.05);
  r.box(0.44, 0.1, 0.12, yellow, 0, 1.33, 0.2).box(0.34, 0.12, 0.1, SLICK, 0, 1.28, 0.24);
}
