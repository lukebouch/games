// The plane everyone comes in on, what lies about to be found, and the smock, out of boxes like the rest of Paintball.
import { GUN_OF, isGold, type Kind } from './gear.ts';
import { HOLD_L, HOLD_W } from './flight.ts';
import { C, GOLD } from '../paintball/look.ts';
import { STEEL, gunModel } from '../paintball/guns.ts';
import { grenade, sentry } from '../paintball/models.ts';
import { MACHINE, PISTOL, RIFLE, RPG, SNIPER, type Gun } from '../paintball/rules.ts';
import type { Rig } from '../../kit/three/rig.ts';

const { ink, cream, yellow } = C;
const RED = '#f0503c', BLUE = '#2f7de0', TEAL = '#12b5b0', ORANGE = '#ff8a1f', PURPLE = '#8f5be8';
const HIDE = '#7a4526', SHELL = '#f4ecd6', SHADE = '#d3c5a4', DECK = '#5b6478', RIB = '#8d97ab', GLASS = '#2b4a6b';
const Q = Math.PI / 4;

// ---- The plane

const X = HOLD_W / 2, Z = HOLD_L / 2, TOP = 2.75;
/** Where the engines hang under the wing. */
const ENGINES = [-5.6, 5.6];

function hull(r: Rig) {
  // The belly, under a floor people stand on, with a painted edge to mind.
  r.up(HOLD_W, 0.14, HOLD_L, DECK, 0, -0.14, 0).up(HOLD_W + 0.24, 0.3, HOLD_L, RED, 0, -0.44, 0).up(HOLD_W - 0.7, 0.45, HOLD_L + 1, SHELL, 0, -0.86, 0).up(HOLD_W - 2, 0.2, HOLD_L, SHADE, 0, -1.04, 0);
  for (let i = 0; i < 12; i++) for (const s of [-1, 1]) r.up(0.2, 0.03, HOLD_L / 12, i & 1 ? ink : yellow, s * (X - 0.1), 0, (i + 0.5) * HOLD_L / 12 - Z);
  for (let i = -2; i <= 2; i++) r.up(0.05, 0.02, HOLD_L - 0.6, RIB, i * 0.7, 0, 0);
  // The roof, and the ribs that hold it up beside the open sides.
  r.up(HOLD_W + 0.24, 0.42, HOLD_L, SHELL, 0, TOP, 0).up(HOLD_W - 0.6, 0.3, HOLD_L, SHELL, 0, TOP + 0.42, 0).up(HOLD_W + 0.28, 0.14, HOLD_L, BLUE, 0, TOP + 0.05, 0);
  for (const s of [-1, 1]) for (const z of [-Z + 0.12, -Z / 3, Z / 3, Z - 0.12]) r.up(0.2, TOP, 0.24, SHELL, s * (X + 0.02), 0, z).up(0.08, TOP, 0.3, RIB, s * (X - 0.1), 0, z);
  for (let i = 0; i < 5; i++) r.up(HOLD_W, 0.1, 0.12, RIB, 0, TOP - 0.1, (i - 2) * 2.4);
  // A cable down the middle with straps to hold.
  r.up(0.05, 0.05, HOLD_L, STEEL, 0, TOP - 0.3, 0);
  for (let i = 0; i < 9; i++) r.up(0.06, 0.34, 0.03, yellow, 0, TOP - 0.62, (i - 4) * 1.3).up(0.2, 0.05, 0.05, yellow, 0, TOP - 0.66, (i - 4) * 1.3);
}
function nose(r: Rig) {
  // A wall behind the pilots, then the front of it narrowing in steps.
  r.up(HOLD_W, TOP, 0.16, RIB, 0, 0, -Z - 0.06).up(1, 2, 0.06, HIDE, 0, 0, -Z + 0.04);
  for (const [w, y, h, d, z, c] of [[5.1, -0.8, 4, 1.7, 0.95, SHELL], [4.5, -0.7, 3.4, 1.3, 2.4, SHELL], [3.7, -0.6, 2.4, 1.1, 3.55, SHELL], [2.7, -0.45, 1.8, 0.8, 4.45, SHELL], [1.6, -0.2, 1.1, 0.5, 5.05, RED]] as const) r.up(w, h, d, c, 0, y, -Z - z);
  r.up(4.54, 0.3, 1.34, RED, 0, -0.1, -Z - 2.4).up(5.14, 0.3, 1.74, RED, 0, -0.1, -Z - 0.95).up(3.74, 0.3, 1.14, RED, 0, -0.1, -Z - 3.55);
  r.up(3.9, 0.85, 0.2, GLASS, 0, 1.7, -Z - 3.02).up(4.56, 0.8, 0.8, GLASS, 0, 1.72, -Z - 2.45).up(0.14, 0.9, 0.24, SHELL, 0, 1.68, -Z - 3.03);
}
function tail(r: Rig) {
  // It rises to a point over the ramp, which is let down behind.
  for (const [w, y, h, d, z] of [[4.9, 2.55, 1.05, 2.4, 1.2], [4, 2.7, 1.05, 2.4, 3.6], [3, 2.9, 0.95, 2.2, 5.9], [1.9, 3.1, 0.8, 2, 8]] as const) r.up(w, h, d, SHELL, 0, y, Z + z).up(w + 0.04, 0.14, d, BLUE, 0, y + 0.18, Z + z);
  for (const s of [-1, 1]) r.push().move(s * (X - 0.1), 1.6, Z + 1).rx(-0.5).box(0.16, 1.7, 2.5, SHELL).pop();
  r.push().move(0, -0.14, Z).rx(-0.42).box(HOLD_W - 0.8, 0.16, 3.4, DECK, 0, 0, 1.7);
  for (let i = 0; i < 5; i++) r.box(HOLD_W - 1.2, 0.04, 0.1, i & 1 ? ink : yellow, 0, 0.1, 0.5 + i * 0.6);
  r.pop();
  // The fin, with the badge on it, and the little wing on top.
  for (const [h, d, y, z] of [[1.6, 3.6, 3.7, 7.4], [1.6, 3, 5.3, 8], [1.4, 2.4, 6.9, 8.6]] as const) r.up(0.3, h, d, BLUE, 0, y, Z + z);
  for (const s of [-1, 1]) r.push().move(s * 0.17, 5.5, Z + 7.8).box(0.05, 1.1, 1.3, yellow).box(0.05, 1.6, 0.7, yellow).box(0.05, 0.4, 1.9, yellow, 0, 0.1, 0).box(0.05, 0.9, 0.24, yellow, 0, -0.9, 0.3).box(0.08, 0.5, 0.6, RED).pop();
  r.up(9.6, 0.24, 1.9, SHELL, 0, 8.3, Z + 8.9).up(9.64, 0.26, 0.4, RED, 0, 8.29, Z + 8.1);
}
function wing(r: Rig, t: number) {
  r.up(5, 0.5, 4.4, SHELL, 0, TOP + 0.6, -1.6);
  for (const s of [-1, 1]) {
    r.push().move(s * 2.4, TOP + 0.85, -1.6).rz(s * 0.035);
    r.box(6, 0.42, 3.8, SHELL, s * 3, 0, 0).box(5, 0.32, 3.1, SHELL, s * 8.4, 0, -0.1).box(3, 0.24, 2.5, RED, s * 12.3, 0, -0.2).box(8, 0.12, 0.7, SHADE, s * 5.4, -0.04, 1.75);
    r.box(0.24, 0.24, 0.4, s < 0 ? RED : '#4fd06a', s * 13.9, 0, -0.4).pop();
  }
  for (const [i, x] of ENGINES.entries()) {
    r.up(1.2, 1.15, 3.4, SHELL, x, TOP + 0.05, -3.2).up(1.24, 0.26, 3.44, BLUE, x, TOP + 0.5, -3.2).up(0.9, 0.85, 0.5, ink, x, TOP + 0.2, -5.1).box(0.42, 0.42, 0.6, yellow, x, TOP + 0.62, -5.5);
    // Turning too fast to follow, so a frame shows them anywhere round.
    r.push().move(x, TOP + 0.62, -5.55).rz((i ? -1 : 1) * t * 23);
    for (let k = 0; k < 2; k++) r.push().rz(k * Math.PI / 2).box(0.26, 4.1, 0.07, ink).box(0.27, 0.4, 0.08, yellow, 0, 1.86, 0).box(0.27, 0.4, 0.08, yellow, 0, -1.86, 0).pop();
    r.pop();
  }
  // Wheels, which stay out.
  for (const s of [-1, 1]) r.up(0.8, 0.9, 2.8, SHELL, s * (X + 0.1), -1.2, 1.2).box(0.34, 1, 1, ink, s * (X + 0.2), -1.4, 0.7).box(0.34, 1, 1, ink, s * (X + 0.2), -1.4, 1.8);
  r.box(0.3, 0.8, 0.8, ink, 0, -1.4, -Z - 2.2);
}
/** From the middle of its hold's floor, heading along -z. `go` is whether the light by each way out is green. */
export function plane(r: Rig, t: number, go: boolean) {
  hull(r); nose(r); tail(r); wing(r, t);
  for (const s of [-1, 1]) r.box(0.16, 0.34, 0.2, ink, s * (X - 0.2), 2.3, -Z / 3).box(0.08, 0.22, 0.12, go ? '#6cf08a' : '#ff5a48', s * (X - 0.3), 2.3, -Z / 3);
  r.box(0.4, 0.2, 0.14, ink, 0, 2.5, Z - 0.1).box(0.26, 0.12, 0.08, go ? '#6cf08a' : '#ff5a48', 0, 2.5, Z - 0.2);
}

// ---- What lies about

/** What marks each kind of loot from afar, on its pad and in its paint. */
export const TINTS: Record<Kind, string> = { rifle: BLUE, sniper: PURPLE, machine: ORANGE, rpg: '#e8303a', pistol: '#8e97aa', goldRifle: GOLD, goldSniper: GOLD, goldMachine: GOLD, goldPistol: GOLD, paint: '#4fbf4a', grenades: TEAL, smock: yellow, sentry: '#ff5fa2', wings: '#f4ecd6', boots: '#a8502e', radar: '#20283a', scuba: '#1fa2c9', fins: '#ffb01f', jets: '#e2483d', hook: '#8a6cf0', key: GOLD };
/** How big each floats, so a rocket launcher doesn't dwarf a rifle, and how far back its middle is. */
const FLOAT: Record<Gun, readonly [k: number, z: number]> = { [RIFLE]: [1.25, 0.1], [SNIPER]: [1.05, 0.36], [MACHINE]: [1.2, 0.19], [RPG]: [1.2, 0.2], [PISTOL]: [1.6, 0.15] };

/** The front of the smock from the middle of its neck, looking along -z, `d` thick. */
function apron(r: Rig, d: number) {
  r.box(0.42, 0.26, d, yellow, 0, -0.13, 0).box(0.62, 0.5, d, yellow, 0, -0.49, 0);
  r.box(0.3, 0.17, 0.02, cream, 0.04, -0.57, -d / 2 - 0.006);
  r.box(0.15, 0.13, 0.02, RED, -0.1, -0.13, -d / 2 - 0.008).box(0.05, 0.2, 0.02, RED, -0.13, -0.22, -d / 2 - 0.006).box(0.17, 0.15, 0.02, BLUE, 0.2, -0.36, -d / 2 - 0.008).box(0.16, 0.16, 0.02, TEAL, -0.2, -0.6, -d / 2 - 0.008);
}
/** Lying on the ground at the rig. */
export function find(r: Rig, kind: Kind, t: number) {
  const c = TINTS[kind];
  // Eight sides, from four boxes laid across each other.
  for (let i = 0; i < 4; i++) r.push().ry(i * Q).up(1.3, 0.1, 0.54, cream, 0, 0, 0).up(1.06, 0.22, 0.44, c, 0, 0, 0).pop();
  floating(r, kind, t);
}
/** A tin of paint with a dripping lip and its handle up. */
function tin(r: Rig) {
  for (let i = 0; i < 2; i++) r.push().ry(i * Q).up(0.5, 0.58, 0.5, STEEL, 0, 0, 0).up(0.505, 0.26, 0.505, cream, 0, 0.14, 0).up(0.56, 0.06, 0.56, '#8e97aa', 0, 0.55, 0).up(0.46, 0.04, 0.46, TINTS.paint, 0, 0.59, 0).pop();
  r.box(0.2, 0.18, 0.02, RED, -0.05, 0.27, -0.27).box(0.12, 0.12, 0.02, BLUE, 0.1, 0.32, -0.275).box(0.1, 0.09, 0.02, yellow, 0.06, 0.2, -0.275);
  r.box(0.1, 0.3, 0.03, TINTS.paint, 0.14, 0.48, -0.29).box(0.08, 0.17, 0.03, TINTS.paint, -0.16, 0.53, -0.29);
  r.limb(-0.29, 0.52, 0, -0.17, 0.86, 0, 0.035, ink).limb(0.29, 0.52, 0, 0.17, 0.86, 0, 0.035, ink).box(0.36, 0.06, 0.06, HIDE, 0, 0.86, 0);
}
/** A pair of folded wings with their straps. */
function pack(r: Rig) {
  r.box(0.24, 0.42, 0.14, HIDE).box(0.26, 0.06, 0.16, yellow, 0, 0.1, 0).box(0.26, 0.06, 0.16, yellow, 0, -0.12, 0);
  for (const s of [-1, 1]) {
    r.push().move(s * 0.13, 0.16, 0).rz(s * 0.32);
    [[0.2, 0.72, cream], [0.18, 0.58, RED], [0.17, 0.44, cream], [0.15, 0.3, BLUE]].forEach(([w, h, c], i) => { r.box(w as number, h as number, 0.05, c as string, s * (0.09 + i * 0.14), 0.12 - (h as number) / 2, i * 0.012); });
    r.box(0.62, 0.07, 0.08, SHADE, s * 0.3, 0.13, 0).pop();
  }
}
/** A boot on a coiled spring. */
function boot(r: Rig) {
  for (let i = 0; i < 3; i++) r.push().move(0, 0.04 + i * 0.09, 0).ry(i * 0.5).box(0.25, 0.045, 0.25, i & 1 ? '#8e97aa' : STEEL).pop();
  r.up(0.27, 0.07, 0.5, ink, 0, 0.27, -0.06).up(0.24, 0.17, 0.46, TINTS.boots, 0, 0.34, -0.06).up(0.24, 0.34, 0.25, TINTS.boots, 0, 0.45, 0.045).up(0.28, 0.09, 0.29, cream, 0, 0.75, 0.045);
  for (const y of [0.5, 0.6]) r.box(0.18, 0.03, 0.02, yellow, 0, y, -0.09);
}
/** A box with a round green screen and a dish that turns. */
function radar(r: Rig, t: number) {
  r.up(0.5, 0.46, 0.2, TEAL, 0, 0, 0).up(0.54, 0.07, 0.24, ink, 0, 0, 0).up(0.54, 0.07, 0.24, ink, 0, 0.41, 0);
  for (const s of [-1, 1]) {
    r.push().ry(s > 0 ? 0 : Math.PI).box(0.3, 0.24, 0.02, '#10351f', -0.05, 0.24, -0.105).box(0.24, 0.3, 0.02, '#10351f', -0.05, 0.24, -0.104);
    r.push().move(-0.05, 0.24, -0.12).rz(-t * 2.4).box(0.02, 0.13, 0.01, '#7dff8a', 0, 0.065, 0).pop().box(0.045, 0.045, 0.012, '#7dff8a', 0.02, 0.3, -0.12).box(0.06, 0.06, 0.03, RED, 0.18, 0.31, -0.11).box(0.06, 0.06, 0.03, yellow, 0.18, 0.19, -0.11).pop();
  }
  r.up(0.05, 0.2, 0.05, STEEL, 0, 0.48, 0).push().move(0, 0.74, 0).ry(t * 1.6).rx(0.35).box(0.42, 0.26, 0.05, cream).box(0.5, 0.14, 0.045, cream).box(0.05, 0.05, 0.16, RED, 0, 0, -0.09).pop();
}
/** What floats over the pad, and its marker. */
export function floating(r: Rig, kind: Kind, t: number) {
  const c = TINTS[kind], gun = GUN_OF[kind], bob = Math.sin(t * 2) * 0.05;
  // A marker bobs above it, to see it by over grass and from far off.
  r.push().move(0, 2 - bob * 1.6, 0).ry(-t).box(0.3, 0.1, 0.3, c).box(0.17, 0.32, 0.17, c, 0, -0.05, 0).pop();
  r.push().move(0, 0.95 + bob, 0).ry(t * 0.8);
  if (gun !== undefined) {
    const [k, z] = FLOAT[gun];
    // Glints turn about a golden one.
    if (isGold(kind)) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, s = 0.05 + 0.05 * Math.max(0, Math.sin(t * 5 + i * 1.7)); r.box(s, s, s, '#fff3b8', Math.cos(a) * 0.55, 0.28 * Math.sin(t * 1.7 + i * 2), Math.sin(a) * 0.55); }
    r.rx(0.12).scale(k).move(0, 0, z); gunModel(r, gun, c);
  } else if (kind === 'grenades') {
    for (const s of [-1, 1]) { r.push().move(s * 0.27, -0.08 + s * 0.08, 0).rz(-s * 0.22).scale(1.75); grenade(r, c); r.pop(); }
  } else if (kind === 'sentry') {
    r.move(0, -0.5, 0).scale(0.95); sentry(r, c, 0, 0, 0);
  } else if (kind === 'paint') tin(r.move(0, -0.3, 0).rz(0.12));
  else if (kind === 'wings') pack(r);
  else if (kind === 'boots') { for (const s of [-1, 1]) { r.push().move(s * 0.24, -0.35 + s * 0.05, 0); boot(r); r.pop(); } }
  else if (kind === 'radar') radar(r.move(0, -0.25, 0), t);
  else {
    // Hung on a peg like washing.
    r.move(0, 0.42, 0).box(0.08, 0.16, 0.08, STEEL, 0, 0.12, 0).box(0.66, 0.07, 0.07, HIDE, 0, 0.04, 0);
    r.scale(1.15); apron(r, 0.12);
  }
  r.pop();
}
/** Over the front of a fighter who stands at the rig, looking along -z. Their sleeves, back and head show whose side they are on. */
export function smock(r: Rig) {
  r.push().move(0, 1.27, -0.265); apron(r, 0.05); r.pop();
  for (const s of [-1, 1]) r.box(0.09, 0.05, 0.42, yellow, s * 0.2, 1.33, -0.07);
  r.box(0.67, 0.06, 0.42, yellow, 0, 0.82, -0.05);
}
