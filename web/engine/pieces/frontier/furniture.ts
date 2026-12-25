// What stands in the town's rooms and hangs on its walls, each drawn at 0, 0 with its front to the south.
import { C, type Flags, type Kit } from '../../kit.ts';
import { BOARD, both, BRASS, DARK, GOLD, INK, TIMBER, WHITE } from '../parts.ts';
import { CANDY, FLAME, glow, IVORY, RED, SACK, shade, TEAL } from './paint.ts';

/** Bottles, tins and jars along a shelf. */
export function bottles(k: Kit, x0: number, x1: number, y: number, z: number, neck = true) {
  for (let i = 0, n = Math.round((x1 - x0) / 0.32); i < n; i++) {
    const x = x0 + ((i + 0.5) * (x1 - x0)) / n;
    const h = 0.2 + ((i * 7) % 3) * 0.05;
    const c = CANDY[(i * 3) % 5];
    k.deco(0.13, h, 0.13, c, x, y, z);
    if (neck) k.deco(0.05, 0.1, 0.05, c, x, y + h, z);
  }
}
/** A counter served over its south side, with a brass rail to rest a boot on. */
export function counter(k: Kit, l: number, c: string = TIMBER) {
  k.off(l, 1.1, 0.8, c, 0, 0, 0);
  k.deco(l + 0.12, 0.07, 0.96, DARK, 0, 1.08, 0);
  k.deco(l - 0.3, 0.06, 0.06, BRASS, 0, 0.2, 0.5);
  for (const s of both) k.deco(0.08, 0.08, 0.13, BRASS, s * (l / 2 - 0.3), 0.19, 0.44);
  for (let i = 0, n = Math.round(l / 1.1); i < n; i++)
    k.deco(l / n - 0.24, 0.66, 0.05, shade(c, 1.18), ((i + 0.5) * l) / n - l / 2, 0.24, 0.4);
}
/** A brass grille over a counter, with a wicket in the middle. */
export function grille(k: Kit, l: number) {
  for (let x = 0.1 - l / 2; x < l / 2; x += 0.25) {
    const wicket = Math.abs(x) <= Math.min(0.4, l / 4);
    k.deco(0.05, wicket ? 0.36 : 0.9, 0.05, BRASS, x, wicket ? 1.69 : 1.15, 0.3);
  }
  for (const y of [1.62, 2.05]) k.deco(l, 0.07, 0.08, BRASS, 0, y, 0.3);
}
/** Luggage waiting to be carried up. */
function luggage(k: Kit) {
  k.off(1.5, 1.3, 0.7, '#8a5f3c', 0, 0, -0.35);
  for (const x of [-0.45, 0.45]) k.deco(0.1, 1.32, 0.74, DARK, x, 0, -0.35);
  k.deco(1.54, 0.06, 0.74, DARK, 0, 0.66, -0.35);
  k.deco(0.2, 0.14, 0.05, BRASS, 0, 0.9, 0.02);
  k.deco(0.2, 0.14, 0.05, BRASS, 0, 0.3, 0.02);
  k.deco(0.7, 0.42, 0.42, RED, -0.3, 1.3, -0.35, { ry: 0.2 });
  k.deco(0.3, 0.1, 0.06, DARK, -0.3, 1.72, -0.35, { ry: 0.2 });
  k.deco(0.44, 0.3, 0.44, SACK, 0.45, 1.3, -0.35);
  k.deco(0.48, 0.06, 0.48, TEAL, 0.45, 1.6, -0.35);
}
/** A saloon's piano with its back to the north, which plays itself; or as much luggage, waiting to be carried up. */
export function upright(k: Kit, plays = true) {
  if (!plays) {
    luggage(k);
    return;
  }
  k.off(1.5, 1.3, 0.7, DARK, 0, 0, -0.35, { voice: 'piano' });
  k.deco(1.6, 0.07, 0.78, INK, 0, 1.3, -0.35);
  k.deco(1.5, 0.12, 0.3, DARK, 0, 0.66, 0.15);
  k.deco(0.7, 0.26, 0.03, SACK, 0, 0.94, 0.012);
  for (const s of both) {
    k.deco(0.1, 0.66, 0.1, DARK, s * 0.68, 0, 0.24);
    k.deco(0.06, 0.16, 0.06, BRASS, s * 0.55, 1, 0.04);
    k.deco(0.05, 0.1, 0.05, FLAME, s * 0.55, 1.16, 0.04, glow);
  }
  // Six hands' worth of keys, each rising and falling by itself.
  for (let i = 0; i < 6; i++)
    k.moving(
      {
        kind: 'rock',
        x: 0,
        y: 0.78,
        z: 0.17,
        yaw: 0,
        axis: 'lift',
        swing: 0.035,
        rate: 6 + (i % 3) * 2.5,
        phase: i * 2.2,
      },
      () => {
        for (let j = i; j < 14; j += 6) k.deco(0.085, 0.04, 0.22, WHITE, (j - 6.5) * 0.1, 0.78, 0.17);
      },
    );
  for (let j = 0; j < 13; j++) {
    if (j % 7 !== 2 && j % 7 !== 6) k.deco(0.05, 0.06, 0.12, C.ink, (j - 6) * 0.1, 0.81, 0.11);
  }
  k.deco(0.36, 0.08, 0.36, RED, 0, 0.46, 0.75);
  k.deco(0.1, 0.46, 0.1, DARK, 0, 0, 0.75);
}
/** A bed with its head to the west. */
export function bed(k: Kit, c: string, d = 0.9) {
  k.off(1.9, 0.45, d, TIMBER, 0, 0, 0);
  k.deco(0.1, 0.95, d + 0.06, DARK, -0.95, 0, 0);
  k.deco(0.08, 0.6, d + 0.06, DARK, 0.95, 0, 0);
  k.deco(1.3, 0.1, d + 0.02, c, 0.27, 0.45, 0);
  k.deco(0.22, 0.11, d + 0.02, WHITE, -0.48, 0.45, 0);
  k.deco(0.34, 0.13, d - 0.2, WHITE, -0.72, 0.45, 0);
}
/** A wanted poster on a wall that looks south: a hat, a red bandana, and a reward nobody can read. */
export function poster(k: Kit) {
  k.deco(0.5, 0.66, 0.03, '#ecdcae', 0, 0, 0.015);
  k.deco(0.4, 0.07, 0.02, INK, 0, 0.55, 0.035);
  k.deco(0.3, 0.04, 0.02, INK, 0, 0.07, 0.035);
  k.deco(0.22, 0.2, 0.02, '#d9a27c', 0, 0.2, 0.035);
  k.deco(0.22, 0.09, 0.03, RED, 0, 0.2, 0.04);
  k.deco(0.36, 0.04, 0.03, DARK, 0, 0.4, 0.04);
  k.deco(0.2, 0.09, 0.03, DARK, 0, 0.43, 0.04);
  for (const s of both) k.deco(0.03, 0.03, 0.03, C.ink, s * 0.05, 0.33, 0.04);
}
/** Batwing doors in a doorway `w` wide, each leaf swinging on its own hinge. */
export function doors(k: Kit, w: number) {
  for (const s of both)
    k.moving(
      { kind: 'rock', x: (s * w) / 2, y: 0.6, z: 0, yaw: 0, axis: 'up', swing: 0.5, rate: 1.3, phase: s + 1 },
      () => {
        const l = w / 2 - 0.06;
        const x = s * (w / 2 - l / 2);
        k.deco(l, 0.9, 0.06, TIMBER, x, 0.6, 0);
        k.deco(l * 0.6, 0.2, 0.06, TIMBER, s * (w / 2 - l * 0.3), 1.5, 0);
        for (const y of [0.74, 0.94, 1.14, 1.34]) k.deco(l - 0.16, 0.08, 0.09, BOARD, x, y, 0);
      },
    );
}
/** A horseshoe with its heels up, to keep the luck in. x, y is its middle. */
export function horseshoe(k: Kit, x: number, y: number, z: number, s: number, f: Flags = {}) {
  k.deco(0.56 * s, 0.2 * s, 0.08, GOLD, x, y - 0.5 * s, z, f);
  for (const i of both) {
    k.deco(0.2 * s, 0.62 * s, 0.08, GOLD, x + i * 0.4 * s, y - 0.2 * s, z, f);
    k.deco(0.2 * s, 0.36 * s, 0.089, GOLD, x + i * 0.3 * s, y - 0.5 * s, z, { ...f, rz: -i * 0.8 });
    k.deco(0.14 * s, 0.14 * s, 0.09, GOLD, x + i * 0.32 * s, y + 0.36 * s, z, f);
    for (const a of [-0.1, 0.15]) k.deco(0.06 * s, 0.08 * s, 0.1, INK, x + i * 0.4 * s, y + a * s, z, f);
  }
}
/** The barber's gilt ball, barber pole and turning candy stripes. */
export function barberPole(k: Kit, x: number, z: number) {
  k.deco(0.13, 0.46, 0.13, INK, x, 2.7, z);
  k.deco(0.46, 0.18, 0.46, BRASS, x, 3.02, z);
  k.deco(0.46, 0.16, 0.46, BRASS, x, 4.34, z);
  k.deco(0.33, 0.29, 0.33, IVORY, x, 4.5, z, glow);
  k.moving({ kind: 'carousel', x, y: 3.2, z, yaw: 0, bob: 0 }, () => {
    k.deco(0.33, 1.14, 0.33, WHITE, x, 3.2, z);
    for (let i = 0; i < 4; i++) {
      const c = i % 2 ? '#155f97' : RED;
      const at = 3.29 + 0.26 * i;
      for (const s of both) {
        k.deco(0.36, 0.14, 0.021, c, x, at, z + s * 0.173, { rz: s * 0.36 });
        k.deco(0.021, 0.14, 0.36, c, x + s * 0.173, at, z, { rx: s * 0.36 });
      }
    }
  });
}
/** A wagon wheel of candles under a ceiling at y, and its light. */
export function chandelier(k: Kit, x: number, y: number, z: number) {
  k.deco(0.05, 0.4, 0.05, C.ink, x, y - 0.4, z);
  k.lamp(x, y - 0.6, z, 7);
  for (const s of [-1, 0, 1]) {
    k.deco(1.3, 0.07, 0.1, TIMBER, x, y - 0.55, z + s * 0.6);
    k.deco(0.1, 0.07, 1.3, TIMBER, x + s * 0.6, y - 0.55, z);
  }
  for (const i of both) {
    for (const j of both) k.deco(0.08, 0.16, 0.08, FLAME, x + i * 0.6, y - 0.48, z + j * 0.6, glow);
  }
}
