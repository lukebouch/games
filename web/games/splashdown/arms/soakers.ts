// The five plain water guns, in the hands, lying about and in the slots: bright plastic, with a see-through tank whose water goes down as it is fired. The odd ones are in models.ts.
import { C } from '../../../engine/look.ts';
import { GOLD } from '../screen/look.ts';
import { HELD, type Model } from './held.ts';
import { MACHINE, PISTOL, RIFLE, RPG, SNIPER, type Gun } from '../fight/numbers.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { GUNS, balloon } from '../poster/body-arms.ts';

const { ink, lens } = C;
/** Water, water where the light catches it, and the empty part of whatever it is in. The second is the engine's lens blue, which hand-finish.ts polishes. */
export const WATER = '#38b6f2', GLEAM = lens, CLEAR = '#e4f7fb';
const TIP = '#ff8a1f', LIME = '#c6ee3a', WHITE = '#f7fbff', DEEP = '#26365e';

/** The plastic round the body: what sticks out, the trim, the pale parts and the dark ones. */
type Plastic = { tip: string; trim: string; pale: string; deep: string };
const BRIGHT: Plastic = { tip: TIP, trim: LIME, pale: WHITE, deep: DEEP }, GILT: Plastic = { tip: '#f09a12', trim: '#ffe48a', pale: '#fff0bd', deep: '#9a6410' };
/** A gold gun is gold all over, but for its water. */
const plastic = (c: string) => (c === GOLD ? GILT : BRIGHT);

/** A pale barrel back to `back`, with a stepped orange nozzle on its end and a band of the player's colour behind that. */
function barrel(r: Rig, gun: Gun, d: number, back: number, c: string, p: Plastic) {
  const end = -HELD[gun].barrel;
  r.box(d * 1.35, d * 1.35, 0.06, p.tip, 0, 0.03, end + 0.03).box(d * 1.9, d * 1.9, 0.09, p.tip, 0, 0.03, end + 0.1).box(d * 0.7, d * 0.7, 0.01, ink, 0, 0.03, end - 0.002)
    .box(d * 1.15, d * 1.15, back - end - 0.14, p.pale, 0, 0.03, (back + end + 0.14) / 2)
    .box(d * 1.5, d * 1.5, 0.05, c, 0, 0.03, end + 0.27);
}
function grip(r: Rig, c: string, p: Plastic) {
  r.box(0.035, 0.03, 0.17, c, 0, -0.16, 0.01).box(0.035, 0.09, 0.03, c, 0, -0.115, -0.06).box(0.03, 0.06, 0.03, p.tip, 0, -0.1, 0.03);
  r.push().move(0, -0.055, 0.136).rx(-0.23).box(0.1, 0.27, 0.12, p.deep, 0, -0.14).pop();
}
/** Two bars back to a butt plate, open between them. */
function stock(r: Rig, from: number, to: number, c: string, p: Plastic) {
  r.box(0.09, 0.07, to - from, c, 0, 0.02, (from + to) / 2).box(0.09, 0.06, to - from - 0.08, c, 0, -0.13, (from + to) / 2 + 0.03).box(0.12, 0.25, 0.06, p.trim, 0, -0.05, to - 0.03);
}
/** A see-through bottle lying along the top: the water, the air over it, two ribs, a gauge down its side and a cap behind to fill it by. */
function tank(r: Rig, w: number, h: number, d: number, y: number, z: number, fill: number, p: Plastic) {
  const wet = h * Math.min(1, fill), top = Math.min(0.018, wet);
  if (wet > 0) r.up(w, wet, d, WATER, 0, y, z).up(w + 0.004, top, d + 0.004, GLEAM, 0, y + wet - top, z);
  if (wet < h) r.up(w - 0.004, h - wet, d - 0.004, CLEAR, 0, y + wet, z);
  r.up(w * 0.72, 0.03, d * 0.86, CLEAR, 0, y + h, z);
  for (const s of [-1, 1]) r.up(w + 0.022, h + 0.012, 0.022, p.pale, 0, y - 0.004, z + s * d * 0.27);
  r.box(w * 0.5, h * 0.5, 0.06, p.tip, 0, y + h * 0.5, z + d / 2 + 0.03).box(0.02, h * 0.5, 0.05, p.pale, -w / 2 - 0.003, y + h * 0.55, z);
}
/** The slide under the barrel, thrown back by a shot. */
function pump(r: Rig, z: number, d: number, kick: number, c: string, p: Plastic) {
  r.box(0.05, 0.05, d + 0.16, p.deep, 0, -0.07, z).box(0.13, 0.1, d, c, 0, -0.09, z + kick * 0.07);
  for (let i = -1; i < 2; i++) r.box(0.138, 0.108, 0.025, p.pale, 0, -0.09, z + i * d * 0.3 + kick * 0.07);
}

/** A water balloon `size` across, about its middle, its knot behind it at +z. */
export function waterBalloon(r: Rig, c: string, size: number) {
  if (r.smooth) { balloon(r, c, size); return; }
  const s = size;
  r.box(s, s * 0.7, s * 0.7, c).box(s * 0.7, s, s * 0.7, c).box(s * 0.7, s * 0.7, s * 1.1, c).box(s * 0.2, s * 0.2, s * 0.25, DEEP, 0, 0, s * 0.62)
    .box(s * 0.25, s * 0.16, s * 0.1, WHITE, -s * 0.2, s * 0.3, -s * 0.36).box(s * 0.12, s * 0.02, s * 0.2, WHITE, -s * 0.18, s * 0.5, -s * 0.1);
}

/** One in the hand or in the air: its knot on top, with a band round it that shows better than its colour does in flight. */
export function thrownBalloon(r: Rig, c: string) { waterBalloon(r.push().rx(-Math.PI / 2), c, 0.24); r.pop(); if (r.smooth) return; r.box(0.06, 0.02, 0.05, WHITE, -0.05, 0.128, 0.04).box(0.245, 0.035, 0.175, GLEAM).box(0.175, 0.035, 0.245, GLEAM); }

type Plain = typeof RIFLE | typeof SNIPER | typeof PISTOL | typeof MACHINE | typeof RPG;
const BOXES: Record<Plain, Model> = {
  /** The Soaker: a pump, and a bottle on top. */
  [RIFLE](r, c, fill, _left, kick) {
    const p = plastic(c);
    barrel(r, RIFLE, 0.07, -0.2, c, p); pump(r, -0.36, 0.24, kick, p.trim, p); grip(r, c, p);
    r.box(0.14, 0.15, 0.46, c, 0, 0, 0.01).box(0.148, 0.04, 0.34, p.trim, 0, -0.01, 0.01);
    tank(r, 0.2, 0.17, 0.32, 0.085, -0.03, fill, p); stock(r, 0.24, HELD[RIFLE].stock, c, p);
  },
  /** The Long Jet: a very long barrel, its bottle on the left, clear of the spyglass on top. */
  [SNIPER](r, c, fill, _left, kick) {
    const p = plastic(c);
    barrel(r, SNIPER, 0.055, -0.2, c, p); pump(r, -0.46, 0.3, kick, c, p); grip(r, c, p);
    r.box(0.13, 0.15, 0.44, c, 0, 0, 0.02).box(0.138, 0.04, 0.3, p.tip, 0, -0.01, 0.02);
    tank(r.push().move(-0.13, -0.05, 0), 0.11, 0.13, 0.4, 0, 0, fill, p); r.pop();
    for (const z of [-0.12, 0.12]) r.box(0.05, 0.08, 0.05, p.pale, 0, 0.12, z);
    r.box(0.13, 0.13, 0.08, p.trim, 0, 0.2, -0.24).box(0.09, 0.09, 0.4, p.deep, 0, 0.2, -0.02).box(0.12, 0.12, 0.08, p.trim, 0, 0.2, 0.22).box(0.08, 0.08, 0.01, lens, 0, 0.2, 0.265);
    stock(r, 0.24, HELD[SNIPER].stock, c, p);
  },
  /** The Squirter. */
  [PISTOL](r, c, fill, _left, kick) {
    const p = plastic(c);
    barrel(r, PISTOL, 0.055, -0.18, c, p); grip(r, c, p);
    r.box(0.11, 0.12, 0.42, c, 0, 0.01, kick * 0.03).box(0.118, 0.03, 0.3, p.trim, 0, 0, 0);
    tank(r, 0.13, 0.11, 0.2, 0.07, -0.03, fill, p);
  },
  /** The Drencher: two barrels side by side and the biggest tank. */
  [MACHINE](r, c, fill) {
    const p = plastic(c), z = HELD[MACHINE].fore[2];
    for (const s of [-1, 1]) { barrel(r.push().move(s * 0.06, 0, 0), MACHINE, 0.06, -0.3, c, p); r.pop(); }
    r.box(0.1, 0.24, 0.1, p.deep, 0, -0.17, z).box(0.2, 0.15, 0.24, p.trim, 0, 0, -0.42); grip(r, c, p);
    r.box(0.2, 0.18, 0.58, c, 0, 0, 0.01).box(0.208, 0.04, 0.44, p.tip, 0, -0.01, 0.01);
    tank(r, 0.3, 0.22, 0.44, 0.095, -0.04, fill, p); stock(r, 0.3, HELD[MACHINE].stock, c, p);
  },
  /** The balloon launcher: a drainpipe with a balloon in the end of it while it is loaded, and three more down its side. */
  [RPG](r, c, _fill, left, kick) {
    const p = plastic(c), end = -HELD[RPG].barrel, z = HELD[RPG].fore[2];
    if (left > 0) { waterBalloon(r.push().move(0, 0.03, end + 0.135), LIME, 0.24); r.pop(); }
    r.box(0.27, 0.27, 0.09, p.tip, 0, 0.03, end + 0.27).box(0.2, 0.2, 1.1, p.pale, 0, 0.03, -0.12).box(0.12, 0.12, 0.01, ink, 0, 0.03, end + 0.224).box(0.23, 0.23, 0.5, c, 0, 0.03, 0.02).box(0.24, 0.05, 0.42, p.trim, 0, 0.03, 0.02);
    r.box(0.1, 0.22, 0.1, p.deep, 0, -0.15, z); grip(r, c, p);
    for (let i = 0; i < 3; i++) { waterBalloon(r.push().move(-0.17, 0.05, -0.1 + i * 0.16), [TIP, WATER, LIME][i], 0.13); r.pop(); }
    r.box(0.27, 0.27, 0.1, p.tip, 0, 0.03, 0.5 + kick * 0.03);
  },
};
const either = (g: Plain): Model => (r, c, ...how) => (r.smooth ? GUNS : BOXES)[g]!(r, c, ...how);
/** Each as round as its poster has it wherever smooth shapes are drawn, and out of boxes everywhere else. */
export const SOAKERS: Record<Plain, Model> = { [RIFLE]: either(RIFLE), [SNIPER]: either(SNIPER), [PISTOL]: either(PISTOL), [MACHINE]: either(MACHINE), [RPG]: either(RPG) };
