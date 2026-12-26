// What the island's people lose, carry and sit by: hats, hens and boots to be brought back, and what stands about where
// each of them works.
import type { Rig } from '../../../kit/three/rig.ts';
import { tint } from '../../../engine/look.ts';
import type { Thing } from './favours.ts';
import { DOLLY, OOMPAH, WICK } from './people.ts';

const INK = '#2d2a33';
const BRASS = '#d8a63c';
const GILT = '#e6bd5a';
const STEEL = '#9aa3ae';
const WOOD = '#a9793f';
const DEAL = '#c79a5e';
const IRON = '#5d6470';
const CREAM = '#f4ecd6';

/** A hen, from its feet, and `t` is its own time: pecking, looking round, or off. */
export function hen(r: Rig, t: number, c: string, far = 0) {
  const peck = Math.max(0, Math.sin(t * 1.3)) ** 6 * (0.6 + 0.4 * Math.sin(t * 17));
  const turn = Math.sign(Math.sin(t * 0.9)) * 0.5 * (1 - peck);
  for (const s of [-1, 1]) {
    if (!far)
      r.box(0.025, 0.12, 0.025, '#d98a2e', s * 0.055, 0.06, 0).box(
        0.06,
        0.015,
        0.09,
        '#d98a2e',
        s * 0.055,
        0.008,
        -0.02,
      );
  }
  r.push()
    .move(0, 0.11, 0)
    .rx(-peck * 0.7);
  r.up(0.24, 0.2, 0.32, c).up(0.18, 0.18, 0.13, c, 0, 0.12, 0.17);
  if (!far) r.box(0.27, 0.12, 0.2, tint(c, 0.85), 0, 0.12, 0.02);
  r.push()
    .move(0, 0.17, -0.13)
    .ry(turn)
    .up(0.14, 0.22, 0.14, c)
    .box(0.05, 0.05, 0.08, '#e0962f', 0, 0.14, -0.1)
    .box(0.04, 0.09, 0.12, '#d23f36', 0, 0.25, 0);
  if (!far) r.box(0.05, 0.06, 0.03, '#d23f36', 0, 0.07, -0.08).box(0.15, 0.03, 0.03, INK, 0, 0.16, -0.045);
  r.pop().pop();
}
export const HENS = ['#b8683a', '#f1ead8', '#6d4a3a', '#d6a05c'] as const;

/**
 * Something somebody wants back, about its feet: lying there, or on the head of whoever is bringing it. `who` is whose
 * it is.
 */
export function thing(r: Rig, k: Thing, who: number, t: number) {
  switch (k) {
    case 'hat':
      if (who === DOLLY)
        r.up(0.5, 0.16, 0.46, '#f6f1e6')
          .up(0.56, 0.24, 0.52, '#f6f1e6', 0, 0.14, 0)
          .up(0.68, 0.2, 0.64, '#f6f1e6', 0, 0.34, 0)
          .up(0.56, 0.1, 0.52, '#f6f1e6', 0.03, 0.5, 0.02);
      else if (who === OOMPAH)
        r.up(0.52, 0.08, 0.5, INK)
          .up(0.3, 0.03, 0.18, INK, 0, 0, -0.32)
          .up(0.5, 0.42, 0.48, '#9c3a44', 0, 0.08, 0)
          .up(0.56, 0.08, 0.54, GILT, 0, 0.46, 0)
          .box(0.17, 0.17, 0.03, GILT, 0, 0.3, -0.25)
          .up(0.12, 0.34, 0.12, '#f6f1e6', 0, 0.5, -0.2);
      else if (who === WICK)
        r.up(0.52, 0.1, 0.48, INK)
          .up(0.62, 0.13, 0.58, '#f4f1ea', 0, 0.08, 0)
          .up(0.4, 0.04, 0.2, INK, 0, 0, -0.32)
          .box(0.14, 0.11, 0.03, BRASS, 0, 0.08, -0.255);
      else
        r.up(0.58, 0.14, 0.54, '#dcb848')
          .up(0.48, 0.12, 0.46, '#dcb848', 0, 0.14, 0)
          .up(0.3, 0.06, 0.3, '#dcb848', 0, 0.25, 0)
          .box(0.72, 0.05, 0.46, '#dcb848', 0, 0.02, 0.4)
          .box(0.6, 0.05, 0.56, '#bf9a35', 0, 0.04, 0);
      break;
    case 'hen':
      hen(r, t, HENS[0]);
      break;
    case 'scout': // Sitting down, being brave.
      r.scale(0.62)
        .up(0.52, 0.2, 0.36, '#6b5a3c')
        .box(0.17, 0.16, 0.46, '#f3cfae', 0.13, 0.1, -0.34)
        .box(0.17, 0.16, 0.46, '#f3cfae', -0.13, 0.1, -0.34)
        .box(0.2, 0.24, 0.13, '#4b3527', 0.13, 0.13, -0.6)
        .box(0.2, 0.24, 0.13, '#4b3527', -0.13, 0.13, -0.6)
        .up(0.54, 0.54, 0.36, '#4b7a58', 0, 0.16, 0)
        .box(0.42, 0.1, 0.4, '#e8c547', 0, 0.7, 0);
      r.push()
        .move(0, 0.72, 0)
        .ry(Math.sin(t * 0.9) * 0.5)
        .up(0.58, 0.54, 0.54, '#f3cfae')
        .up(0.62, 0.36, 0.34, '#e0bb62', 0, 0.2, 0.13)
        .up(0.64, 0.12, 0.6, '#7b5237', 0, 0.5, 0)
        .up(0.5, 0.12, 0.46, '#7b5237', 0, 0.6, 0)
        .up(0.09, 0.14, 0.09, WOOD, 0, 0.7, 0);
      for (const s of [-1, 1])
        r.box(0.13, 0.13, 0.03, '#ffffff', s * 0.14, 0.28, -0.275).box(0.07, 0.09, 0.03, INK, s * 0.13, 0.28, -0.285);
      r.box(0.11, 0.022, 0.02, '#8a4742', 0, 0.12, -0.275).pop();
      break;
    case 'boot':
      r.up(0.2, 0.42, 0.22, '#3f5a45', 0, 0, 0.06)
        .up(0.21, 0.15, 0.4, '#3f5a45', 0, 0, -0.06)
        .up(0.23, 0.04, 0.42, '#2a332d', 0, 0, -0.06)
        .box(0.23, 0.05, 0.25, '#2f4636', 0, 0.41, 0.06)
        .box(0.16, 0.02, 0.18, INK, 0, 0.43, 0.06);
      break;
    case 'loaf':
      r.up(0.62, 0.2, 0.3, '#c98a45').up(0.54, 0.09, 0.24, '#dba45c', 0, 0.18, 0);
      for (const x of [-0.18, 0, 0.18]) r.push().move(x, 0.27, 0).ry(0.5).box(0.05, 0.03, 0.24, '#f0d9a8').pop();
      break;
    case 'brush':
      r.rz(0.08)
        .box(0.75, 0.045, 0.045, WOOD, -0.05, 0.05, 0)
        .box(0.1, 0.07, 0.07, '#b9c0c8', 0.36, 0.05, 0)
        .box(0.16, 0.08, 0.08, '#d8553f', 0.48, 0.05, 0);
      break;
    case 'broom':
      r.box(1.2, 0.05, 0.05, WOOD, -0.2, 0.07, 0)
        .box(0.12, 0.13, 0.22, '#8a4a78', 0.42, 0.08, 0)
        .box(0.26, 0.15, 0.4, '#d9b45e', 0.6, 0.08, 0);
      break;
    case 'flask':
      r.up(0.2, 0.4, 0.2, STEEL)
        .up(0.205, 0.12, 0.205, '#4c6b4a', 0, 0.12, 0)
        .up(0.16, 0.11, 0.16, '#c0503e', 0, 0.4, 0)
        .box(0.05, 0.2, 0.08, INK, 0.13, 0.22, 0);
      break;
    case 'tooth': // Not very big. It makes up for it.
      r.up(0.36, 0.22, 0.3, '#ffc93a', 0, 0.16, 0)
        .up(0.13, 0.2, 0.2, '#ffc93a', 0.1, 0, 0)
        .up(0.13, 0.2, 0.2, '#ffc93a', -0.1, 0, 0)
        .box(0.1, 0.1, 0.02, '#fff3c0', -0.08, 0.3, -0.155);
      break;
    case 'drumstick':
      r.box(0.7, 0.055, 0.055, WOOD, 0, 0.09, 0).box(0.19, 0.19, 0.19, '#f6f1e6', 0.36, 0.1, 0);
      break;
    case 'postcard':
      r.push()
        .move(0, 0.2, 0)
        .rx(-0.3)
        .box(0.52, 0.36, 0.02, CREAM)
        .box(0.46, 0.16, 0.025, '#9fdcf4', 0, 0.07, 0)
        .box(0.46, 0.1, 0.025, '#e6cb8e', 0, -0.06, 0)
        .box(0.05, 0.16, 0.03, '#7a5a3c', 0.1, 0.02, 0)
        .box(0.2, 0.05, 0.03, '#5f9a55', 0.1, 0.11, 0)
        .pop();
      break;
    case 'lunch':
      r.up(0.5, 0.26, 0.3, '#c0503e')
        .up(0.52, 0.06, 0.32, '#f4ecd6', 0, 0.12, 0)
        .box(0.05, 0.12, 0.05, WOOD, -0.12, 0.3, 0)
        .box(0.05, 0.12, 0.05, WOOD, 0.12, 0.3, 0)
        .box(0.3, 0.05, 0.05, WOOD, 0, 0.36, 0);
      break;
  }
}
/** How far over whoever carries it the middle of their head is. */
export const isWorn = (k: Thing) => k !== 'broom' && k !== 'brush' && k !== 'drumstick';

/** What they have to give stands on this: an upturned crate with a cloth over it, and a card propped on the front. */
export function crate(r: Rig, cloth: string, swaps: boolean, far: number) {
  r.up(0.84, 0.5, 0.62, DEAL);
  if (far > 1) {
    r.box(0.9, 0.04, 0.68, cloth, 0, 0.52, 0);
    return;
  }
  for (const y of [0.1, 0.27, 0.42]) r.box(0.88, 0.1, 0.66, tint(DEAL, 0.86), 0, y, 0);
  r.box(0.92, 0.035, 0.7, cloth, 0, 0.515, 0);
  for (let i = 0; i < 4; i++)
    r.push()
      .move(-0.345 + i * 0.23, 0.45, -0.36)
      .rz(Math.PI / 4)
      .box(0.16, 0.16, 0.02, i % 2 ? cloth : tint(cloth, 1.6))
      .pop();
  if (far) return;
  // Two arrows for a swap, and for a favour, a hand that could do with one.
  r.push().move(0.24, 0.62, -0.26).rx(0.22).box(0.34, 0.24, 0.02, CREAM);
  if (swaps)
    r.box(0.2, 0.03, 0.01, '#c0503e', 0, 0.045, -0.014)
      .box(0.05, 0.08, 0.01, '#c0503e', 0.08, 0.045, -0.014)
      .box(0.2, 0.03, 0.01, '#3f7f9a', 0, -0.045, -0.014)
      .box(0.05, 0.08, 0.01, '#3f7f9a', -0.08, -0.045, -0.014);
  else r.box(0.04, 0.12, 0.01, '#c0503e', 0, 0.025, -0.014).box(0.04, 0.035, 0.01, '#c0503e', 0, -0.075, -0.014);
  r.pop();
}

/** Theirs, whatever becomes of the rest of it, with a sock hanging out. */
export function suitcase(r: Rig, c: string, open = false) {
  const dk = tint(c, 0.72);
  if (open) {
    r.up(0.8, 0.18, 0.5, c)
      .up(0.7, 0.06, 0.42, '#efe3c8', 0, 0.14, 0)
      .push()
      .move(0, 0.18, 0.25)
      .rx(-0.5)
      .box(0.8, 0.5, 0.14, c, 0, 0.25, 0)
      .box(0.7, 0.42, 0.02, '#efe3c8', 0, 0.25, -0.075)
      .pop()
      .box(0.24, 0.1, 0.2, '#c0503e', -0.15, 0.24, 0)
      .box(0.2, 0.12, 0.2, '#5f8fae', 0.17, 0.24, 0.04);
    return;
  }
  r.box(0.2, 0.5, 0.72, c, 0, -0.32, 0)
    .box(0.215, 0.52, 0.06, dk, 0, -0.32, 0.22)
    .box(0.215, 0.52, 0.06, dk, 0, -0.32, -0.22)
    .box(0.05, 0.05, 0.24, INK, 0, -0.02, 0)
    .box(0.03, 0.09, 0.03, INK, 0, -0.05, 0.11)
    .box(0.03, 0.09, 0.03, INK, 0, -0.05, -0.11);
  r.box(0.02, 0.12, 0.14, '#e8c547', 0.11, -0.25, 0.02)
    .box(0.02, 0.1, 0.1, '#c0503e', 0.11, -0.4, -0.08)
    .box(0.05, 0.14, 0.09, '#efe3c8', -0.04, -0.62, 0.3);
}

/** Up on a stick, for as long as there is something in it for whoever comes by. */
export function sign(r: Rig, t: number, c: string, swaps: boolean) {
  r.move(0, Math.sin(t * 2.2) * 0.05, 0).ry(t * 0.9);
  if (swaps) {
    for (const s of [-1, 1])
      r.push()
        .move(0, s * 0.1, 0)
        .box(0.36, 0.07, 0.07, c)
        .box(0.07, 0.17, 0.075, c, s * 0.13, 0, 0)
        .box(0.07, 0.09, 0.075, c, s * 0.19, 0, 0)
        .pop();
  } else {
    r.box(0.12, 0.34, 0.12, c, 0, 0.09, 0).box(0.12, 0.11, 0.12, c, 0, -0.2, 0);
  }
}
export { BRASS, CREAM, DEAL, GILT, INK, IRON, STEEL, WOOD };
