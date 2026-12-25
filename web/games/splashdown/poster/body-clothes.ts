// What people wear under their hats, out of smooth shapes: the same tops, legs, packs and faces as wardrobe/clothes.ts has out of boxes, in the same order, on the body in body.ts.
// Shades of someone's own colour would be printed in another ink than it, so there is one flat colour of theirs, and trims are cream, ink, leather or yellow.
import type { Rig } from '../../../kit/three/rig.ts';
import { C } from '../../../engine/look.ts';
import { GOLD } from '../screen/look.ts';
import { badge, type Sleeve } from '../screen/models.ts';
import type { Look, State } from '../wardrobe/clothes.ts';
import { DEEP, STEEL, boot, broad, collar, crop, eyes, front, hips, kerchief, leg, round_ as round, rucksack, shades, shin, skull, smile, sock, straps, thigh, trainer, trunk } from './build.ts';

const { ink, cream, yellow, lens } = C;
const TEAL = '#12b5b0', ORANGE = '#ff8a1f', PINK = '#ff8ab5', HIDE = '#7a4526', TAN = '#b98a52', KHAKI = '#c9ad76', POCKET = '#a5834a', WHITE = '#fffaf0', FUR = '#a8703f', WICKER = '#c99a55', LEAF = '#4fae52', MANE = '#2b2430';
const up = Math.PI / 2;

/** To the front of the trunk at a height and off to one side, looking out from it, or to its back. */
const at = (r: Rig, x: number, y: number, fat = 0, back = false) => { const w = (broad(y) + fat) / 2, z = front(y, x, fat), s = back ? -1 : 1; return r.push().move(x, y, z * s).ry((back ? Math.PI : 0) - Math.atan2(x / (w * w), -z / (DEEP * DEEP * w * w)) * s); };
/** A flat piece sewn on there. */
const patch = (r: Rig, x: number, y: number, w: number, h: number, c: string, fat = 0, back = false, t = 0.03, soft = 0.5) => at(r, x, y, fat, back).soft(w, h, t, c, 0, 0, 0, soft).pop();
/** A flat round thing looking along -z. */
export const disc = (r: Rig, k: number, t: number, c: string, x = 0, y = 0, z = 0) => r.push().move(x, y, z).rx(up).can(k, t, k, c, 0, 0, 0, 1, 0.5).pop();
/** A ring looking along -z. */
export const hoop = (r: Rig, k: number, t: number, c: string, x = 0, y = 0, z = 0, h = k) => r.push().move(x, y, z).rx(up).ring(k, t, h, c).pop();
/** A flower looking along -z. */
export function bloom(r: Rig, k: number, petals: string, heart = yellow) { for (const a of [0.3, 1.35, 2.4]) r.push().rz(a).ball(k, k * 0.42, k * 0.22, petals).pop(); if (!r.far) r.ball(k * 0.36, k * 0.36, k * 0.34, heart); return r; }
const buttons = (r: Rig, c: string, fat = 0, n = 4) => { if (!r.far) for (let i = 0; i < n; i++) at(r, 0, 0.18 + i * 0.12, fat).ball(0.034, 0.034, 0.025, c).pop(); };
/** A belt with a buckle. */
const belt = (r: Rig, c: string, y = 0.075, fat = 0) => { round(r, y, 0.055, c, 0.016 + fat); if (!r.far) disc(r, 0.06, 0.03, GOLD, 0, y, front(y, 0, fat) - 0.014); };
const shirt = (r: Rig, c: string, l: Cloth, fat = 0) => { hips(r, l.cloth); trunk(r, c, fat); };
/** Something without sleeves over it, open down the middle. */
function vest(r: Rig, c: string) { for (const s of [-1, 1]) { patch(r, s * 0.155, 0.36, 0.17, 0.5, c, 0.015, false, 0.05, 0.7); r.bone(s * 0.16, 0.6, front(0.6, 0.16), s * 0.15, 0.68, 0, 0.09, 0.08, c, 0.5).bone(s * 0.15, 0.68, 0, s * 0.14, 0.6, -front(0.6, 0.14), 0.08, 0.09, c, 0.5); } patch(r, 0, 0.37, 0.38, 0.5, c, 0.015, true, 0.08, 0.7); }
/** What hangs down past the belt. */
const skirt = (r: Rig, c: string, low: number) => r.can(0.53, 0.2 - low, 0.38, c, 0, (0.2 + low) / 2, 0, 0.84, 0.3);
const hood = (r: Rig, c: string) => r.ball(0.36, 0.2, 0.22, c, 0, 0.65, 0.12);

type Cloth = { cloth: string; skin: string; bag: string; mane: string };
type Top = { badge?: number; /** How much bigger than their trunk it is. */ fat?: number; sleeve?: Partial<Sleeve>; draw(r: Rig, c: string, l: Cloth): void };
const TOPS: readonly Top[] = [
  // A hoodie.
  { fat: 0.03, sleeve: { t: 0.175 }, draw(r, c, l) { shirt(r, c, l, 0.03); round(r, 0.06, 0.08, c, 0.05, 1); patch(r, 0, 0.22, 0.27, 0.13, c, 0.03, false, 0.06, 0.6); hood(r, c); collar(r, c); if (!r.far) for (const s of [-1, 1]) r.bone(s * 0.05, 0.64, -0.15, s * 0.055, 0.5, front(0.5, 0.05, 0.03) - 0.005, 0.022, 0.024, cream); } },
  // A fishing vest.
  { fat: 0.05, badge: 0.55, draw(r, c, l) { shirt(r, c, l); vest(r, KHAKI); belt(r, ink); collar(r, c); if (!r.far) for (const s of [-1, 1]) { for (const y of [0.22, 0.42]) patch(r, s * 0.155, y, 0.11, 0.12, POCKET, 0.05, false, 0.04); at(r, s * 0.16, 0.56, 0.05).ball(0.06, 0.03, 0.03, s < 0 ? ORANGE : TEAL).pop(); } } },
  // A poncho.
  { fat: 0.09, badge: 0.55, draw(r, c, l) {
    hips(r, l.cloth); r.can(0.72, 0.5, 0.52, c, 0, 0.42, 0, 0.62, 0.35);
    const wide = (y: number) => 0.72 * (1 - 0.38 * (y - 0.17) / 0.5) + 0.012; for (const [y, h, s] of [[0.22, 0.045, cream], [0.31, 0.035, yellow], [0.385, 0.03, cream]] as const) { const w = wide(y - h / 2); r.can(w, h, w * 0.725, s, 0, y, 0, wide(y + h / 2) / w, 0.2); }
    collar(r, c);
  } },
  // A flowered shirt.
  { sleeve: { t: 0.16 }, draw(r, c, l) { shirt(r, c, l, 0.02); patch(r, 0, 0.63, 0.12, 0.1, l.skin, 0, false, 0.035, 1); for (const s of [-1, 1]) r.bone(s * 0.11, 0.69, -0.07, s * 0.045, 0.6, -0.155, 0.05, 0.035, c, 0.6); for (const [x, y, k, i] of [[-0.16, 0.52, 0.12, 0], [0.16, 0.3, 0.13, 1], [-0.14, 0.18, 0.11, 1], [0.17, 0.56, 0.1, 0]]) for (const b of [false, true]) { bloom(at(r, x, y, 0.025, b), k, i ? yellow : WHITE, i ? ORANGE : yellow); r.pop(); } } },
  // Dungarees over a striped shirt.
  { badge: 0.44, sleeve: { up: cream }, draw(r, c) {
    hips(r, c); trunk(r, cream); for (const y of [0.42, 0.52, 0.62]) round(r, y, 0.035, c, 0.008); r.can(broad(0.02) + 0.03, 0.3, (broad(0.02) + 0.03) * DEEP, c, 0, 0.15, 0, 1.13, 0.4); for (const b of [false, true]) patch(r, 0, 0.42, 0.27, 0.26, c, 0.012, b, 0.035, 0.4);
    for (const s of [-1, 1]) { const x = s * 0.1; r.bone(x, 0.52, front(0.52, x) - 0.01, x * 1.15, 0.69, -0.02, 0.055, 0.055, c, 0.6).bone(x * 1.15, 0.69, -0.02, x, 0.52, 0.01 - front(0.52, x), 0.055, 0.055, c, 0.6); if (!r.far) at(r, x, 0.52, 0.04).ball(0.045, 0.045, 0.03, GOLD).pop(); }
  } },
  // A ranger's shirt, with a tie.
  { badge: 0.3, draw(r, c, l) { shirt(r, c, l); belt(r, HIDE); collar(r, c); if (r.far) return; r.bone(0, 0.62, front(0.62) - 0.008, 0, 0.42, front(0.42) - 0.012, 0.045, 0.065, HIDE, 0.4).ball(0.05, 0.05, 0.04, HIDE, 0, 0.64, -0.165); for (const s of [-1, 1]) { patch(r, s * 0.14, 0.42, 0.13, 0.13, c, 0.01, false, 0.045); at(r, s * 0.14, 0.45, 0.05).ball(0.025, 0.025, 0.02, GOLD).pop(); } at(r, -0.14, 0.56, 0.02); disc(r, 0.075, 0.025, GOLD); r.pop(); } },
  // A puffer jacket.
  { fat: 0.08, badge: 0.42, sleeve: { t: 0.2, pad: ink }, draw(r, c, l) { shirt(r, ink, l, 0.03); for (let i = 0; i < 4; i++) round(r, 0.115 + i * 0.147, 0.155, c, 0.09, 1); r.ring(0.33, 0.13, 0.3, c, 0, 0.68, 0); if (!r.far) r.bone(0, 0.08, front(0.08, 0, 0.09), 0, 0.62, front(0.62, 0, 0.09), 0.025, 0.025, cream).ball(0.045, 0.06, 0.04, yellow, 0, 0.6, front(0.6, 0, 0.11)); } },
  // A striped jumper.
  { sleeve: { pad: cream }, draw(r, c, l) { shirt(r, c, l, 0.02); round(r, 0.05, 0.06, c, 0.035, 1); for (const y of [0.2, 0.34, 0.48]) round(r, y, 0.06, cream, 0.028); collar(r, cream); } },
  // A raincoat.
  { fat: 0.04, badge: 0.5, sleeve: { t: 0.18, pad: cream }, draw(r, c, l) { hips(r, l.cloth); skirt(r, c, -0.1); trunk(r, c, 0.04, 0.1); hood(r, c); collar(r, c); if (r.far) return; r.bone(0.03, -0.06, -0.185, 0.03, 0.62, front(0.62, 0, 0.045), 0.016, 0.016, ink); for (const y of [0.18, 0.31, 0.44]) r.bone(-0.035, y, front(y, 0, 0.06), 0.045, y, front(y, 0, 0.06), 0.03, 0.03, cream).ball(0.035, 0.05, 0.035, HIDE, -0.045, y, front(y, 0, 0.07)); } },
  // A checked shirt.
  { badge: 0.44, sleeve: { pad: ink }, draw(r, c, l) { shirt(r, c, l, 0.01); belt(r, HIDE); for (const y of [0.2, 0.36, 0.52]) round(r, y, 0.032, ink, 0.016); if (!r.far) for (const b of [false, true]) for (const x of [-0.14, 0.14]) r.bone(x, 0.12, front(0.12, x, 0.012) * (b ? -1 : 1), x * 1.08, 0.63, front(0.63, x * 1.08, 0.012) * (b ? -1 : 1), 0.032, 0.032, ink, 0.5); collar(r, c); buttons(r, cream, 0.01); } },
  // A waistcoat.
  { fat: 0.05, badge: 0.55, draw(r, c, l) { shirt(r, c, l); vest(r, HIDE); belt(r, ink); collar(r, c); if (!r.far) { r.bone(0.12, 0.34, front(0.34, 0.12, 0.08), 0.19, 0.3, front(0.3, 0.19, 0.08), 0.018, 0.018, GOLD); at(r, 0.17, 0.5, 0.07); disc(r, 0.075, 0.025, GOLD); r.pop(); } } },
  // A patterned jumper.
  { badge: 0.55, sleeve: { t: 0.175, pad: cream }, draw(r, c, l) { shirt(r, c, l, 0.02); round(r, 0.05, 0.06, c, 0.035, 1); round(r, 0.32, 0.15, ink, 0.028); for (const y of [0.235, 0.405]) round(r, y, 0.025, cream, 0.032); if (!r.far) for (const b of [false, true]) for (const x of [-0.15, 0, 0.15]) { at(r, x, 0.32, 0.034, b); for (const a of [0, 1.05, 2.1]) r.push().rz(a).ball(0.09, 0.022, 0.02, cream).pop(); r.pop(); } collar(r, cream); } },
  // A team jacket, with a letter's worth of yellow on it.
  { badge: 0.42, sleeve: { up: cream, fore: cream }, draw(r, c, l) { shirt(r, c, l, 0.03); round(r, 0.06, 0.07, cream, 0.04, 0.8); collar(r, cream); buttons(r, cream, 0.03); if (!r.far) { at(r, -0.15, 0.48, 0.03); hoop(r, 0.1, 0.035, yellow); r.pop(); } } },
  // A life jacket.
  { fat: 0.13, badge: 0.42, draw(r, c, l) {
    shirt(r, cream, l); for (const s of [-1, 1]) at(r, s * 0.115, 0.36, 0.04).pill(0.2, 0.48, 0.12, c).pop(); at(r, 0, 0.36, 0.03, true).soft(0.4, 0.48, 0.12, c, 0, 0, 0, 1).pop();
    for (const s of [-1, 1]) r.bone(s * 0.14, 0.58, -0.15, s * 0.15, 0.69, 0, 0.11, 0.1, c, 0.7).bone(s * 0.15, 0.69, 0, s * 0.14, 0.58, 0.15, 0.1, 0.11, c, 0.7);
    for (const y of [0.22, 0.42]) { r.can(broad(y) + 0.09, 0.035, broad(y) * DEEP + 0.165, ink, 0, y, 0, 1.02, 0.3); if (!r.far) r.soft(0.09, 0.06, 0.03, yellow, 0, y, -(broad(y) * DEEP + 0.165) / 2 - 0.005, 0.5); }
  } },
  // An explorer's jacket, with a map in one of its pockets.
  { badge: 0.42, sleeve: { t: 0.17, pad: HIDE }, draw(r, c, l) { hips(r, l.cloth); skirt(r, c, -0.05); trunk(r, c, 0.02, 0.1); belt(r, HIDE, 0.18, 0.02); collar(r, cream); if (r.far) return; for (const s of [-1, 1]) patch(r, s * 0.145, 0.44, 0.13, 0.13, c, 0.03, false, 0.045); at(r, 0.145, 0.54, 0.03).rz(-0.2).soft(0.08, 0.1, 0.025, cream, 0, 0, 0, 0.3).pop(); for (const s of [-1, 1]) at(r, s * 0.145, 0.46, 0.06).ball(0.028, 0.028, 0.02, GOLD).pop(); } },
  // A football shirt, with an eight on it front and back.
  { badge: 0.62, sleeve: { t: 0.16 }, draw(r, c, l) { shirt(r, c, l, 0.02); collar(r, cream); for (const s of [-1, 1]) r.bone(s * 0.215, 0.1, 0, s * 0.265, 0.5, 0, 0.05, 0.05, cream, 1.4); for (const b of [false, true]) { at(r, 0, 0.35, 0.022, b); hoop(r, 0.15, 0.04, cream, 0, 0.055, 0.008, 0.13); hoop(r, 0.17, 0.04, cream, 0, -0.06, 0.008, 0.15); r.pop(); } } },
  // A scout's shirt, with badges down a sash.
  { badge: 0.24, draw(r, c, l) {
    shirt(r, c, l); belt(r, HIDE); for (const b of [-1, 1]) { r.bone(-0.17, 0.62, front(0.62, 0.17) * -b * 0.9, 0, 0.36, (front(0.36) - 0.012) * -b, 0.12, 0.12, cream, 0.3).bone(0, 0.36, (front(0.36) - 0.012) * -b, 0.17, 0.11, front(0.11, 0.17) * -b * 1.05, 0.12, 0.12, cream, 0.3); }
    if (!r.far) for (const [i, s] of [ORANGE, TEAL, yellow, PINK].entries()) { const u = i / 3, y = 0.55 - u * 0.36, x = -0.125 + u * 0.24; at(r, x, y, 0.05); disc(r, 0.075, 0.03, s); r.pop(); }
    kerchief(r, yellow, HIDE);
  } },
];
/** What is on the arms with one of them. */
export function sleeveOf(top: number, c: string, skin: string): Sleeve { const bare = top === 3 || top === 4 || top === 15; return { t: 0.165, up: c, fore: bare ? skin : c, glove: skin, ...TOPS[top].sleeve }; }

// ---- Legs

const cuff = (r: Rig, c: string, at_: number, k = 0.17, h = 0.05) => { if (!r.far) r.ring(k, h, k, c, 0, -leg.shin * at_, 0); };
type Legs = { thigh(r: Rig, c: string, l: Cloth, s: number): void; shin(r: Rig, c: string, l: Cloth): void; foot(r: Rig, c: string, l: Cloth): void };
const LEGS: readonly Legs[] = [
  // Shorts, socks and trainers.
  { thigh: (r, _c, l) => { thigh(r, l.cloth, l.skin); }, shin: (r, _c, l) => { shin(r, l.skin); sock(r, cream, 0.66, 1, 0.122); }, foot: (r, c) => trainer(r, c) },
  // Trousers with a stripe, turned up over boots.
  { thigh: (r, c, l, s) => { thigh(r, l.cloth, null); if (!r.far) r.bone(s * 0.082, -0.04, 0, s * 0.066, -leg.thigh, 0, 0.055, 0.055, c); }, shin: (r, c, l) => { shin(r, l.cloth, 0.16, 0.14); cuff(r, c, 0.86, 0.19, 0.075); }, foot: (r, c) => boot(r, c, null) },
  // Hiking socks up to the knee, and boots.
  { thigh: (r, _c, l) => { thigh(r, l.cloth, l.skin); }, shin: (r, c, l) => { shin(r, l.skin); sock(r, c, 0.3, 1, 0.142, 0.125); cuff(r, cream, 0.24, 0.17, 0.045); }, foot: r => boot(r, ink, null) },
  // Wellies.
  { thigh: (r, _c, l) => { thigh(r, l.cloth, l.skin); }, shin: (r, c, l) => { shin(r, l.skin); sock(r, c, 0.5, 1, 0.175, 0.155); cuff(r, cream, 0.36, 0.2, 0.05); }, foot: (r, c) => boot(r, c, null, cream) },
  // The legs of the dungarees, rolled up.
  { thigh: (r, c) => { thigh(r, c, null, 0.205); }, shin: (r, c, l) => { shin(r, l.skin); r.bone(0, 0, 0, 0, -leg.shin * 0.34, 0, 0.165, 0.155, c); cuff(r, cream, 0.5, 0.185, 0.07); }, foot: r => boot(r, HIDE) },
  // Joggers with a stripe.
  { thigh: (r, c, _l, s) => { thigh(r, c, null); if (!r.far) r.bone(s * 0.09, -0.04, 0, s * 0.07, -leg.thigh, 0, 0.035, 0.035, cream); }, shin: (r, c) => { shin(r, c, 0.16, 0.12); }, foot: r => trainer(r, cream, ink) },
  // Rolled up over bare feet, in sandals.
  { thigh: (r, _c, l) => { thigh(r, l.cloth, null); }, shin: (r, c, l) => { shin(r, l.skin); r.bone(0, 0, 0, 0, -leg.shin * 0.18, 0, 0.16, 0.155, l.cloth); cuff(r, c, 0.38, 0.185, 0.06); }, foot: (r, c, l) => {
    r.bone(0, -0.25, 0.01, 0, -0.33, 0.04, 0.095, 0.11, l.skin).bone(0, -0.335, 0.035, 0, -0.345, -0.13, 0.115, 0.125, l.skin); if (r.far) return;
    r.pill(0.16, 0.05, 0.34, HIDE, 0, -0.367, -0.045).bone(-0.07, -0.34, -0.1, 0.07, -0.34, -0.1, 0.07, 0.07, c, 1.5).ring(0.14, 0.04, 0.15, c, 0, -0.27, 0.02);
  } },
];

// ---- On their backs, with the rig at the back of what they have on

type Back = { /** Held on by a strap over each shoulder, or one across the chest. */ straps: 2 | 1 | 0; /** Where the badge goes on it. */ at: readonly [y: number, z: number]; draw(r: Rig, c: string, l: Cloth): void };
/** A bag of one colour with a pocket of another. */
const bag = (r: Rig, c: string, pocket: string) => r.soft(0.34, 0.42, 0.18, c, 0, 0.33, 0.07, 0.9).soft(0.24, 0.16, 0.12, pocket, 0, 0.23, 0.14, 0.9);
/** A strap across them from the left shoulder, front and back. */
const sash = (r: Rig, c: string, fat: number, t = 0.05) => { for (const b of [-1, 1]) r.bone(-0.16, 0.65, front(0.65, 0.16, fat) * b * 0.8, 0, 0.4, (front(0.4, 0, fat) - 0.014) * b, t, t, c, 0.6).bone(0, 0.4, (front(0.4, 0, fat) - 0.014) * b, 0.2, 0.1, front(0.1, 0.2, fat + 0.04) * b, t, t, c, 0.6); };
const BACKS: readonly Back[] = [
  { straps: 2, at: [0.42, 0.158], draw(r, c, l) { rucksack(r, c, l.bag); } },
  { straps: 2, at: [0.41, 0.158], draw(r, c, l) { bag(r, c, l.bag); r.bone(-0.2, 0.61, 0.08, 0.2, 0.61, 0.08, 0.17, 0.17, cream); if (!r.far) for (const s of [-1, 1]) r.push().move(s * 0.12, 0.61, 0.08).rz(up).ring(0.195, 0.035, 0.195, HIDE).pop(); } },
  // A camp kitchen, with a frying pan behind and a mug at one side.
  { straps: 2, at: [0.5, 0.158], draw(r, c, l) {
    r.soft(0.34, 0.52, 0.18, c, 0, 0.38, 0.07, 0.9); if (!r.far) for (const s of [-1, 1]) r.bone(s * 0.17, 0.1, 0.02, s * 0.17, 0.72, 0.02, 0.03, 0.03, STEEL); r.bone(-0.17, 0.72, 0.02, 0.17, 0.72, 0.02, 0.03, 0.03, STEEL);
    r.push().move(0.02, 0.27, 0.175).rx(up).can(0.24, 0.045, 0.24, ink, 0, 0, 0, 1, 0.6).pop().bone(0.02, 0.38, 0.18, 0.02, 0.53, 0.18, 0.035, 0.04, HIDE).can(0.09, 0.1, 0.09, yellow, -0.21, 0.26, 0.09); void l;
  } },
  { straps: 1, at: [0.42, 0.0], draw(r, c) { r.push().move(0.24, 0.05, -0.12).rz(0.08).soft(0.12, 0.22, 0.26, TAN, 0, 0, 0, 0.6).soft(0.135, 0.12, 0.27, HIDE, 0, 0.06, 0, 0.7); if (!r.far) r.ball(0.03, 0.05, 0.05, GOLD, 0.07, 0, 0).soft(0.14, 0.03, 0.28, c, 0, 0.0, 0, 0.6); r.pop(); } },
  // A picnic basket, with a loaf and a bottle looking out.
  { straps: 2, at: [0.31, 0.175], draw(r, c) {
    r.soft(0.38, 0.32, 0.2, WICKER, 0, 0.32, 0.075, 0.5).soft(0.4, 0.085, 0.22, c, 0, 0.47, 0.075, 0.8); if (r.far) return; for (const y of [0.23, 0.39]) r.soft(0.39, 0.03, 0.21, HIDE, 0, y, 0.075, 0.6);
    r.bone(0.08, 0.48, 0.08, 0.14, 0.72, 0.08, 0.09, 0.08, '#dfa355').can(0.08, 0.15, 0.08, LEAF, -0.1, 0.57, 0.08, 0.9, 0.5).can(0.035, 0.08, 0.035, LEAF, -0.1, 0.67, 0.08);
  } },
  // A teddy, who looks out of the top the way they have come.
  { straps: 2, at: [0.38, 0.158], draw(r, c, l) { bag(r, c, l.bag); r.push().move(0, 0.62, 0.09).ball(0.22, 0.21, 0.19, FUR); for (const s of [-1, 1]) r.ball(0.085, 0.085, 0.05, FUR, s * 0.085, 0.095, 0); if (!r.far) { r.ball(0.1, 0.08, 0.07, '#e6c79a', 0, -0.03, 0.08).ball(0.04, 0.03, 0.03, ink, 0, -0.01, 0.112); for (const s of [-1, 1]) r.ball(0.026, 0.032, 0.02, ink, s * 0.05, 0.035, 0.085).ball(0.07, 0.08, 0.07, FUR, s * 0.12, -0.08, 0.07); } r.pop(); } },
  // A coil of rope, slung from one shoulder.
  { straps: 1, at: [0.62, -0.02], draw(r, c) { for (const [k, z] of [[0.42, 0.04], [0.39, 0.09]]) r.push().move(0.02, 0.33, z).rx(up).rz(0.1).ring(k, 0.075, k, z > 0.06 ? cream : '#e6d3a0').pop(); r.ball(0.1, 0.13, 0.16, c, 0.02, 0.51, 0.06); } },
  { straps: 1, at: [0.54, 0.0], draw(r, c) {
    const w = '#c67a34', flat = (k: number, y: number) => r.push().move(0, y, 0).rx(up).can(k, 0.09, k * 0.88, w, 0, 0, 0, 1, 0.5).pop(); r.push().move(0.02, 0.27, 0.06).rz(-0.55); flat(0.29, -0.08); flat(0.22, 0.08);
    r.bone(0, 0.14, 0.015, 0, 0.47, 0.015, 0.055, 0.05, HIDE, 0.8).soft(0.09, 0.12, 0.05, c, 0, 0.51, 0.01, 0.6); if (!r.far) disc(r, 0.085, 0.02, ink, 0, 0.02, 0.045).bone(-0.05, -0.12, 0.05, 0.05, -0.12, 0.05, 0.025, 0.025, HIDE); r.pop();
  } },
  // A tube of maps.
  { straps: 1, at: [0.24, 0.05], draw(r, c) { r.push().move(0.02, 0.28, 0.07).rz(-0.35).can(0.19, 0.4, 0.17, HIDE, 0, 0, 0, 1.05, 0.3).can(0.21, 0.05, 0.19, c, 0, 0.17, 0).can(0.205, 0.05, 0.185, GOLD, 0, -0.13, 0); for (const [x, h, z] of [[-0.045, 0.24, 0.01], [0.045, 0.31, -0.015]]) { r.can(0.075, h, 0.075, cream, x, 0.2 + h / 2, z); if (!r.far) r.can(0.082, 0.025, 0.082, x > 0 ? ORANGE : TEAL, x, 0.28, z); } r.pop(); } },
  // A sunflower in a pot.
  { straps: 2, at: [0.31, 0.16], draw(r, c) {
    r.can(0.27, 0.3, 0.21, '#cf6f42', 0, 0.31, 0.08, 1.25, 0.3).can(0.37, 0.07, 0.28, '#cf6f42', 0, 0.47, 0.08, 1, 0.5).can(0.325, 0.04, 0.25, c, 0, 0.36, 0.08).bone(0, 0.5, 0.1, 0.08, 0.78, 0.12, 0.035, 0.03, LEAF); if (!r.far) r.push().move(-0.05, 0.62, 0.11).rz(-0.4).ball(0.14, 0.03, 0.07, LEAF).pop();
    r.push().move(0.09, 0.82, 0.15).rx(-0.2); for (const a of [0, 0.79, 1.57, 2.36]) r.push().rz(a).ball(0.27, 0.085, 0.035, yellow).pop(); r.ball(0.11, 0.11, 0.06, HIDE, 0, 0, 0.01).pop();
  } },
  { straps: 2, at: [0.62, 0.02], draw(r, c) {
    r.soft(0.5, 0.28, 0.16, c, 0, 0.36, 0.07, 0.6); for (const s of [-1, 1]) { disc(r, 0.18, 0.03, cream, s * 0.14, 0.34, 0.15); if (!r.far) disc(r, 0.08, 0.04, ink, s * 0.14, 0.34, 0.155).bone(s * 0.14, 0.5, 0.07, s * 0.14, 0.57, 0.07, 0.03, 0.03, STEEL); }
    r.bone(-0.14, 0.57, 0.07, 0.14, 0.57, 0.07, 0.035, 0.035, STEEL).bone(0.2, 0.48, 0.06, 0.28, 0.84, 0.1, 0.022, 0.018, STEEL); if (!r.far) r.ball(0.035, 0.035, 0.035, yellow, 0.28, 0.85, 0.1).soft(0.1, 0.03, 0.02, yellow, 0, 0.46, 0.15, 0.8);
  } },
];

// ---- Round their necks and middles

/** A strap round the neck, down to something hanging at `y`. */
const hung = (r: Rig, y: number, c: string, fat: number) => { for (const s of [-1, 1]) r.bone(s * 0.12, 0.69, -0.06, s * 0.05, y, front(y, 0, fat) - 0.03, 0.022, 0.022, c); return r.push().move(0, y - 0.04, front(y - 0.04, 0, fat) - 0.05); };
type Front = (r: Rig, c: string, fat: number) => void;
const FRONTS: readonly Front[] = [
  () => {},
  (r, c, fat) => { hung(r, 0.32, HIDE, fat); for (const s of [-1, 1]) { r.can(0.085, 0.15, 0.085, ink, s * 0.052, 0, 0, 0.75, 0.4); if (!r.far) r.ring(0.105, 0.03, 0.105, c, s * 0.052, -0.055, 0); } r.pop(); },
  (r, c, fat) => { hung(r, 0.32, c, fat).soft(0.2, 0.13, 0.085, ink, 0, 0, 0, 0.5); disc(r, 0.11, 0.07, STEEL, 0.01, -0.005, -0.055); if (!r.far) disc(r, 0.075, 0.02, lens, 0.01, -0.005, -0.09).soft(0.06, 0.04, 0.06, yellow, -0.06, 0.075, 0, 0.5); r.pop(); },
  (r, _c, fat) => { hung(r, 0.46, yellow, fat); disc(r, 0.065, 0.05, STEEL).soft(0.09, 0.03, 0.045, STEEL, 0.045, 0.018, 0, 0.5).pop(); },
  (r, _c, fat) => { r.push().scale(1 + fat / 2); kerchief(r, cream, ORANGE); r.pop(); },
  // A rubber ring in stripes, with a duck's head at the front of it.
  (r, c, fat) => {
    const w = 0.76 + fat, d = 0.62 + fat; r.push().move(0, 0.13, 0).ring(w, 0.18, d, c); if (!r.far) for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + up / 3; r.push().move(Math.sin(a) * (w - 0.18) / 2, 0, Math.cos(a) * (d - 0.18) / 2).ry(a).ball(0.11, 0.192, 0.192, cream).pop(); }
    r.move(0, 0.1, -d / 2 + 0.03).ball(0.17, 0.17, 0.17, yellow).ball(0.09, 0.04, 0.1, ORANGE, 0, -0.015, -0.1); if (!r.far) for (const s of [-1, 1]) r.ball(0.025, 0.035, 0.03, ink, s * 0.065, 0.03, -0.045); r.pop();
  },
  // A garland of flowers.
  (r, c, fat) => { const n = r.far ? 6 : 11; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, z = Math.cos(a), s = [PINK, yellow, WHITE, c, ORANGE][i % 5]; r.ball(0.11, 0.1, 0.1, s, Math.sin(a) * 0.17, 0.66 - Math.max(0, z) * 0.17, z > 0 ? -z * (0.165 + fat / 3) - 0.01 : -z * 0.13); } },
  (r, c, fat) => { r.ring(0.32, 0.12, 0.29, cream, 0, 0.68, 0); const z = front(0.4, 0.08, fat) - 0.025; r.bone(0.07, 0.64, -0.16 - fat / 3, 0.1, 0.32, z, 0.11, 0.12, cream, 0.35); if (!r.far) for (const y of [0.34, 0.44]) r.soft(0.125, 0.035, 0.05, c, 0.095, y, z - 0.002, 0.8); },
  (r, _c, fat) => { const z = front(0.42, 0, fat) - 0.012; for (const s of [-1, 1]) r.bone(s * 0.11, 0.69, -0.07, 0, 0.42, z, 0.035, 0.035, s < 0 ? TEAL : yellow, 0.6); disc(r, 0.12, 0.03, GOLD, 0, 0.37, z - 0.005); if (!r.far) disc(r, 0.06, 0.035, yellow, 0, 0.37, z - 0.008); },
  (r, _c, fat) => { const z = -0.16 - fat / 3; for (const s of [-1, 1]) r.push().move(s * 0.055, 0.645, z).rz(s * up).can(0.12, 0.1, 0.05, ink, 0, 0, 0, 0.35, 0.5).pop(); r.ball(0.045, 0.055, 0.05, cream, 0, 0.645, z - 0.01); },
];

// ---- Faces and hair, on the skull in body.ts

const lips = (l: Cloth) => l.skin === '#8d5a38' || l.skin === '#6b432b' ? MANE : '#7a4526';
const glasses = (r: Rig, strap: string) => { r.ring(0.44, 0.06, 0.44, strap, 0, 0.255, 0.005); for (const s of [-1, 1]) { r.push().move(s * 0.083, 0.245, -0.195).ry(s * -0.24).rx(up).can(0.155, 0.06, 0.15, ink, 0, 0, 0, 1, 0.5).can(0.11, 0.068, 0.105, lens, 0, 0, 0, 1, 0.4).pop(); if (!r.far) r.push().move(s * 0.083 - 0.02, 0.265, -0.232).rz(0.7).ball(0.05, 0.015, 0.01, WHITE).pop(); } };
const plain = (r: Rig, l: Cloth) => { eyes(r, l.mane); smile(r, lips(l)); };
const FACES: readonly ((r: Rig, c: string, l: Cloth) => void)[] = [
  (r, c) => { r.ball(0.34, 0.2, 0.28, c, 0, 0.105, -0.085); glasses(r, ink); if (!r.far) for (const s of [-1, 1]) r.ball(0.05, 0.05, 0.03, cream, s * 0.05, 0.09, -0.215); },
  (r, c, l) => { glasses(r, c); smile(r, lips(l), 0.12); },
  (r, _c, l) => { plain(r, l); if (!r.far) for (const [x, y] of [[-0.12, 0.165], [-0.09, 0.145], [0.12, 0.165], [0.09, 0.145]]) r.ball(0.018, 0.018, 0.012, lips(l), x, y, -0.182); },
  (r, _c, l) => { shades(r, ink); smile(r, lips(l)); },
  (r, _c, l) => { plain(r, l); for (const s of [-1, 1]) { r.push().move(s * 0.083, 0.238, -0.21).ry(s * -0.24).rx(up).ring(0.125, 0.02, 0.125, GOLD).pop(); if (!r.far) r.bone(s * 0.14, 0.25, -0.185, s * 0.205, 0.25, 0, 0.014, 0.014, GOLD); } },
  (r, _c, l) => { eyes(r, l.mane); for (const s of [-1, 1]) r.bone(0, 0.135, -0.215, s * 0.085, 0.12, -0.19, 0.055, 0.04, l.mane).bone(s * 0.085, 0.12, -0.19, s * 0.115, 0.145, -0.17, 0.04, 0.018, l.mane); },
  (r, _c, l) => { r.ball(0.37, 0.25, 0.29, l.mane, 0, 0.07, -0.07); for (const s of [-1, 1]) r.bone(s * 0.18, 0.13, -0.06, s * 0.195, 0.28, -0.02, 0.07, 0.05, l.mane); eyes(r, l.mane); r.bone(-0.045, 0.125, -0.2, 0.045, 0.125, -0.2, 0.026, 0.026, l.skin); },
  (r, _c, l) => { plain(r, l); r.ball(0.07, 0.08, 0.075, WHITE, 0, 0.195, -0.222); for (const s of [-1, 1]) r.bone(s * 0.085, 0.175, -0.19, s * 0.14, 0.18, -0.165, 0.03, 0.026, WHITE); },
];
type Hair = { /** What shows below any hat. */ under(r: Rig, m: string, c: string): void; /** On top, with an open hat or none. */ over(r: Rig, m: string): void };
const quiff = (r: Rig, m: string) => { r.ball(0.432, 0.33, 0.44, m, 0, 0.345, 0.015).ball(0.3, 0.15, 0.2, m, 0.05, 0.42, -0.12); };
const HAIRS: readonly Hair[] = [
  { under: crop, over: quiff },
  { under(r, m) { crop(r, m); r.ball(0.44, 0.56, 0.27, m, 0, 0.17, 0.1); for (const s of [-1, 1]) r.bone(s * 0.195, 0.3, 0.02, s * 0.19, -0.02, 0.04, 0.1, 0.09, m); }, over: quiff },
  { under(r, m, c) { crop(r, m); r.ball(0.1, 0.1, 0.09, c, 0, 0.32, 0.25).bone(0, 0.31, 0.29, 0, 0.12, 0.32, 0.13, 0.12, m).bone(0, 0.12, 0.32, 0, 0, 0.27, 0.12, 0.05, m); }, over: quiff },
  { under(r, m, c) { crop(r, m); r.ball(0.18, 0.18, 0.16, m, 0, 0.25, 0.27).push().move(0, 0.25, 0.225).rx(up).ring(0.14, 0.04, 0.14, c).pop(); }, over: quiff },
  { under(r, m) { crop(r, m); for (const [x, y, z] of [[-0.19, 0.29, 0.06], [0.19, 0.29, 0.06], [-0.17, 0.17, 0.14], [0.17, 0.17, 0.14], [-0.07, 0.13, 0.19], [0.08, 0.13, 0.19], [0, 0.26, 0.21]]) r.ball(0.16, 0.16, 0.16, m, x, y, z); }, over(r, m) { for (const [x, z, y] of [[-0.12, -0.13, 0.4], [0.03, -0.15, 0.42], [0.15, -0.08, 0.4], [-0.14, 0.05, 0.42], [0.02, 0.02, 0.45], [0.12, 0.1, 0.42], [-0.03, 0.16, 0.4]]) r.ball(0.2, 0.18, 0.2, m, x, y, z); } },
  { under(r, m, c) { crop(r, m); for (const s of [-1, 1]) { for (let i = 0; i < (r.far ? 1 : 4); i++) r.ball(0.1, 0.1, 0.1, m, s * (0.2 + i * 0.008), 0.18 - i * 0.07, 0.05); r.ball(0.085, 0.045, 0.085, c, s * 0.23, -0.09, 0.05).ball(0.07, 0.08, 0.07, m, s * 0.23, -0.135, 0.05); } }, over: quiff },
  { under: (r, m) => { r.ball(0.412, 0.4, 0.43, m, 0, 0.245, 0.018); }, over: () => {} },
];

// ---- The whole of it

/** Someone's clothes for a smooth rig. `shorts` is whether their cloth is their colour, `legs` what goes with the top, and `hat` draws that from their brow, or is null if it is off; `open` is whether their hair shows on top, and `hood` hides it all. */
export function roundly(l: Look, s: State, legs: number, hat: { draw(r: Rig, c: string, t: number): void; open?: true; hood?: true }) {
  const top = TOPS[l.top], under = LEGS[legs], back = BACKS[l.back], fat = top.fat ?? 0.02, on: Cloth = { cloth: '', skin: l.skin, bag: l.bag, mane: l.mane };
  // What is the same colour all the way down to the ankles is so round the hips too.
  const cloth = (c: string) => { on.cloth = legs === 4 || legs === 5 ? c : l.cloth || c; return on; };
  return {
    thigh: (r: Rig, c: string, e: number) => under.thigh(r, c, cloth(c), e), shin: (r: Rig, c: string) => under.shin(r, c, cloth(c)), foot: (r: Rig, c: string) => under.foot(r, c, cloth(c)),
    torso(r: Rig, c: string, team: number) {
      const y = top.badge ?? 0.42, z = front(y, 0, fat) - 0.004;
      top.draw(r, c, cloth(c)); badge(r, team, 0.15, 0, y, z);
      const rear = 0.145 + fat / 3;
      if (s.laden) badge(r, team, 0.18, 0, 0.42, -z);
      else {
        r.push().move(0, 0, rear); back.draw(r, c, on); badge(r, team, 0.14, 0, back.at[0], back.at[1]); r.pop();
        if (back.straps === 2) straps(r, l.bag === '#a08d6b' ? HIDE : l.bag, fat + 0.02); else if (back.straps === 1) sash(r, l.back === 6 ? cream : HIDE, fat);
      }
      if (!s.covered) FRONTS[l.front](r, c, fat);
    },
    head(r: Rig, c: string) {
      const hair = HAIRS[l.hair];
      skull(r, l.skin); FACES[l.face](r, c, on);
      if (s.bare || !hat.hood) hair.under(r, l.mane, c); if (s.bare || hat.open) hair.over(r, l.mane);
      if (!s.bare) { r.push().move(0, BROW, 0); hat.draw(r, c, s.t); r.pop(); }
    },
  };
}
/** How high hats sit on the skull. */
export const BROW = 0.3;
