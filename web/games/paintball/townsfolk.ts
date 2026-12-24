// The townsfolk and their toys all share one batch. +X is the direction
// of travel, +Y is up, and the origin sits at the road or water surface.
import type { Vector3 } from 'three';
import type { Rig } from '../../kit/three/rig.ts';

const ink = '#253446', cream = '#fff1c9', wood = '#a15532', skin = '#ffbe83', gold = '#ffbe30';
const sides = [-1, 1];

function contact(r: Rig, shade: Rig | undefined, width: number, depth: number) {
  if (!shade) return;
  shade.reset().m.set(r.m);
  shade.box(width, .004, depth, '#000', 0, .012);
}

/** A peg doll from the waist up, looking about as they go. */
function doll(r: Rig, coat: string, hat: string, glance: number, brim = false) {
  r.up(.48, .64, .69, coat).box(.49, .12, .7, cream, 0, .54)
    .push().move(0, .618, 0).ry(glance).rz(.04 * Math.cos(5 * glance))
    .up(.6, .57, .65, skin).box(.19, .42, .68, '#674130', -.23, .34)
    .box(.13, .11, .14, skin, .33, .2);
  for (const side of sides) r.box(.04, .088, .073, ink, .3, .28, side * .17);
  r.box(brim ? 1.03 : .86, .095, brim ? 1.02 : .74, hat, brim ? 0 : .07, .565)
    .box(.66, .22, .72, hat, -.03, .7);
  if (brim) r.box(.68, .083, .74, coat, -.03, .65);
  r.pop();
}

function driver(r: Rig, t: number, farmer: boolean) {
  doll(r, farmer ? '#356997' : '#0b847f', farmer ? gold : '#ea5739', .34 * Math.sin(t * 1.65), farmer);
  for (const side of sides) {
    const z = .35 * side;
    r.limb(.04, .38, z, .56, .24, z, .22, farmer ? '#356997' : '#0b847f')
      .box(.22, .21, .21, skin, .62, .24, z);
  }
  r.box(.09, .1, 1, ink, .66, .25);
}

/** Broad tyres with a turning square hub and a painted pin. */
function axle(r: Rig, x: number, z: number, radius: number, s: number, hub: string, steer = 0) {
  for (const side of sides) {
    r.push().move(x, radius, side * z).ry(steer).scale(radius)
      .box(1.53, 2, .6, ink).box(2, 1.53, .58, ink).rz(-s / radius)
      .box(1.05, 1.05, .65, hub).box(.29, .29, .68, cream, .23, .23).pop();
  }
}

export function van(r: Rig, paint: string, s: number, turn: number, camper: boolean, shade?: Rig) {
  // Short wheelbase for the hairpins. The camper takes the narrow mountain
  // roads, so its wheels cover more revolutions for the same distance.
  if (camper) { r.scale(.86); s /= .86; }
  contact(r, shade, 6.3, 3.2);
  axle(r, -1.24, .94, .54, s, gold);
  axle(r, 1.24, .94, .54, s, gold, 1.58 * turn);
  r.move(0, .018 * Math.sin(s * 4), 0).rx(.135 * turn)
    .box(4.68, .36, 1.86, ink, 0, .77).box(4.68, .72, 2, paint, 0, 1.29)
    .box(4.84, .15, 2.06, cream, 0, 1.54).box(4.96, .2, 2.14, cream, 0, .81)
    .box(.16, .34, .98, ink, 2.34, 1.15).box(.17, .075, .83, cream, 2.35, 1.16)
    .box(.14, 1.16, 1.97, paint, .44, 2.16).box(1.74, .18, 2.13, cream, 1.2, 2.82)
    .box(1.43, .11, 1.88, paint, 1.17, 2.96);
  for (const side of sides) {
    r.box(.12, 1.25, .12, paint, 1.92, 2.2, side * .91)
      .box(.28, .26, .32, '#ffed8f', 2.28, 1.21, side * .76)
      .box(.17, .32, .23, '#da412f', -2.31, 1.22, side * .74)
      .box(.34, .31, .19, ink, 1.82, 1.89, side * 1.1);
  }
  r.push().move(1.03, 1.48, 0).scale(.87);
  driver(r, s * .22, false); r.pop();
  if (camper) {
    r.box(2.83, 1.22, 2, paint, -1, 2.17).box(2.9, .19, 2.12, cream, -1, 2.82);
    for (let i = 0; i < 3; i++) r.box(.72, .82, 2.042, '#31627b', -1.89 + .89 * i, 2.18);
    r.box(2.4, .13, 1.38, ink, -.88, 2.98)
      .box(1, .58, 1.28, '#2ca89e', -1.52, 3.32).box(.87, .41, 1.34, '#c36238', -.44, 3.24);
    for (const x of [-1.52, -.44]) r.box(.11, x < -1 ? .62 : .48, 1.39, cream, x, x < -1 ? 3.33 : 3.24);
  } else {
    // A letter painted on either side of the post van.
    r.box(2.85, 1.75, 2.1, paint, -1, 2.35).box(2.91, .16, 2.15, cream, -1, 3.29)
      .box(1.54, .94, 2.13, cream, -1, 2.38);
    for (const side of sides) r.push().move(-1, 2.33, 0).rz(side * .53).box(.86, .11, 2.16, '#df5433', side * .39).pop();
  }
}

/** A pinned drawbar. Aim the trailer's axle at a point on the track behind
 * the hitch rather than rotating the whole load rigidly with the tow vehicle. */
function wagon(r: Rig, paint: string, s: number, back: Vector3, hitch: number, hay: boolean, shade?: Rig) {
  r.push().move(hitch, 0, 0);
  const dx = r.m[9] - back.x, dz = r.m[11] - back.z;
  r.ry(Math.atan2(-dz, dx) - Math.atan2(-r.m[2], r.m[0])).move(-2.51, 0, 0);
  contact(r, shade, 4.4, 3.1);
  r.box(2.55, .19, .24, wood, 1.24, .71)
    .box(2.65, .23, 1.86, wood, 0, .85).box(2.76, .38, 1.92, paint, 0, 1.12);
  axle(r, 0, .91, .56, s, gold);
  if (hay) {
    for (let i = -1; i <= 1; i++) {
      const x = i * .62, y = i ? 1.73 : 2.57;
      r.box(1.17, .87, 1.73, i === 1 ? '#e79d32' : '#f4bd3b', x, y);
      for (const side of sides) r.box(1.2, .91, .1, '#ac6536', x, y, side * .52);
    }
  } else {
    for (const side of sides) r.box(2.64, .62, .17, wood, 0, 1.43, side * .86);
    r.box(2.18, 1.36, 1.76, cream, -.21, 2.3).box(2.18, .37, 1.32, cream, -.21, 3.07);
    for (const x of [-.94, .48]) r.box(.12, 1.89, 1.8, '#bb7239', x, 2.36);
    r.push().move(1.17, 1.56, 0);
    driver(r, s * .4, true); r.pop();
  }
  r.pop();
}

export function tractor(r: Rig, paint: string, t: number, s: number, turn: number, back: Vector3, shade?: Rig) {
  wagon(r, paint, s, back, -1.85, true, shade);
  contact(r, shade, 5.5, 3.5);
  r.box(3.79, .41, 1.4, ink, 0, .81).box(2.21, 1.15, 1.46, paint, .68, 1.48)
    .box(2.26, .14, 1.54, cream, .7, 1.89).box(.18, .75, 1, ink, 1.75, 1.43)
    .box(.19, 1.42, .19, ink, 1.05, 2.56, .45).box(.32, .16, .3, ink, 1.03, 3.25, .45);
  for (const side of sides) {
    r.box(.23, .25, .27, cream, 1.78, 1.82, side * .58)
      .box(1.82, .18, .68, paint, -1, 1.86, side * .96);
  }
  axle(r, -1, 1, .86, s, gold);
  axle(r, 1.25, .91, .55, s, gold, 1.65 * turn);
  r.move(-1, 1.08, 0).box(.22, .83, 1.04, ink, -.41, .48).box(.89, .22, 1, ink, 0, .22);
  r.move(0, .35 + .025 * Math.sin(7 * t), 0);
  driver(r, t, true);
}

export function cart(r: Rig, paint: string, t: number, s: number, back: Vector3, shade?: Rig) {
  wagon(r, paint, s, back, -1.42, false, shade);
  const step = 3.35 * s;
  contact(r, shade, 3.9, 1.9);
  for (const side of sides) {
    r.box(2, .13, .14, wood, -.55, .79, side * .62);
    for (const pair of sides) {
      const stride = Math.sin(step + pair * .69) * side;
      r.push().move(.71 * pair, 1.07, .3 * side).rz(.37 * stride)
        .box(.26, .78, .25, wood, 0, -.32).box(.28, .23, .27, cream, 0, -.81)
        .box(.34, .21, .29, ink, .03, -.963).pop();
    }
  }
  r.move(0, .036 * Math.sin(2 * step), 0)
    .box(2.09, .92, 1, wood, 0, 1.32).box(.63, 1, 1.11, paint, -.13, 1.37)
    .box(.27, 1.04, 1.08, cream, .45, 1.35)
    .push().move(-.99, 1.72, 0).rz(-.6).ry(.23 * Math.sin(3 * t)).box(.33, 1.16, .34, ink, 0, -.51).pop()
    .move(.79, 1.61, 0).rz(.085 * Math.sin(step))
    .box(.65, 1.38, .69, wood, .1, .35).box(.32, 1.19, .74, ink, -.23, .51)
    .box(.95, .72, .73, wood, .34, 1).box(.49, .52, .6, cream, .89, .87)
    .box(.15, .14, .76, ink, .47, 1.09).box(.13, .76, .77, paint, .73, 1);
  for (const side of sides) r.box(.23, .42, .2, wood, .05, 1.44, side * .25);
}

export function porter(r: Rig, paint: string, t: number, s: number, shade?: Rig) {
  const stride = s * 4.8, sway = Math.sin(stride);
  contact(r, shade, 1.6, 1.3);
  for (const side of sides) {
    r.push().move(0, .69, side * .175).rz(side * sway * .46)
      .box(.26, .56, .26, ink, 0, -.26).box(.39, .18, .3, wood, .04, -.59).pop();
  }
  r.move(0, .67 + .025 * Math.cos(stride * 2), 0).rx(.05 * sway);
  doll(r, paint, gold, .44 * Math.sin(.8 * t), true);
  r.box(.8, .2, .24, paint, 0, .42, .39).box(.2, .23, .25, skin, .46, .49, .39)
    .box(.22, .65, .23, paint, .04, .21, -.39).box(.24, .23, .25, skin, .04, -.15, -.39)
    .move(0, .55, .42).rz(.072 * Math.sin(stride * 2)).box(2.6, .09, .11, wood);
  for (const side of sides) {
    r.push().move(1.1 * side, 0, 0).rz(-.12 * sway).box(.06, .62, .06, ink, 0, -.31)
      .box(.67, .46, .65, '#c77839', 0, -.77).box(.72, .11, .7, gold, 0, -.58)
      .box(.38, .23, .45, '#69993a', 0, -.49).pop();
  }
}

type Track = { at(distance: number, out: Vector3): Vector3 };

export function boat(r: Rig, paint: string, t: number, turn: number, path: Track, s: number, back: Vector3) {
  const water = r.m[10];
  r.move(0, .067 * Math.sin(t * 1.57), 0).rx(.049 * Math.sin(t * 2.1) + .48 * turn).rz(.03 * Math.cos(t * 1.63))
    .box(5.76, 1.34, 2.45, paint, 0, .34).box(5.86, .2, 2.54, cream, 0, .85)
    .box(1, 1.24, 1.82, paint, 3, .47).box(1.05, .24, 1.91, cream, 3, .97)
    .box(.59, 1.29, 1.1, paint, 3.65, .58).box(.63, .25, 1.15, cream, 3.65, 1.09)
    .box(5.46, .16, 2.24, '#df9650', 0, 1.07).box(.67, .83, .71, ink, -3.03, .7)
    .box(1.96, .56, 2.22, cream, .41, 1.38).box(2.6, .22, 2.7, cream, .31, 3.23)
    .box(2.38, .19, 2.49, paint, .31, 3.42).box(.12, 1.33, .12, wood, .27, 4.02)
    .push().move(.27, 4.38, 0).ry(.23 * Math.sin(5 * t)).box(1, .54, .1, gold, -.54).pop();
  for (const side of sides) {
    for (const x of [-.56, 1.35]) r.box(.13, 1.6, .13, wood, x, 2.4, side * .99);
    for (const x of [-1.72, 1.62]) r.box(.36, .91, .32, cream, x, .83, side * 1.28)
      .box(.38, .28, .34, '#f67432', x, .8, side * 1.28);
  }
  r.push().move(.37, 1.62, 0);
  driver(r, t, false); r.pop();
  // A fisherman trailing a long rod off the stern.
  const tug = .14 * Math.sin(2.3 * t) + .06 * Math.sin(7 * t);
  r.box(.92, .54, .9, wood, -1.72, 1.41).move(-1.72, 1.68, 0).ry(Math.PI).rz(-tug * .46);
  doll(r, '#225c88', gold, .24 * Math.sin(t), true);
  for (const side of sides) r.box(.73, .22, .23, '#225c88', .24, .42, side * .39).box(.23, .2, .23, skin, .64, .42, side * .39);
  r.move(.65, .42, .39).rz(.37 + tug).box(3.09, .075, .075, wood, 1.49)
    .move(3, 0, 0).rz(-.37 - tug);
  const drop = (water - r.m[10] - r.m[1] * 1.78) / r.m[4];
  r.limb(0, 0, 0, 1.78, drop, 0, .035, '#d7eeea')
    .move(1.78, drop, 0).box(.19, .18, .2, '#ef522e', 0, .12).box(.21, .12, .21, cream);
  // Trails follow where the hull was, including into a turn.
  for (let j = 0; j < 6; j++) {
    const d = (j + (1.8 * t) % 1) / 6;
    if (d === 0) continue;
    const p = path.at(s - 2.8 - 9.2 * d, back);
    const x = p.x, y = p.y, z = p.z;
    path.at(s - 1.9 - 9.2 * d, back);
    r.reset().move(x, y + .038, z).ry(Math.atan2(z - back.z, back.x - x));
    for (const side of sides) r.push().move(0, 0, side * (1.03 + 2.32 * d)).ry(side * .24)
      .scale(Math.sin(Math.PI * d)).box(1.96, .062, .31, j < 3 ? '#d3fff6' : '#8fcfda').pop();
  }
}
