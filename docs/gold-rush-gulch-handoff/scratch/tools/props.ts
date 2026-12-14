// Small things made of blocks nothing touches, each drawn in a frame: x, z in it, with its back to the north until turned.
import { type Frame, TIMBER, DARK, INK, BOARD, WHITE, IRON, TIN, BRASS, SACK, RED, TEAL, SAGE, FERN, GOLD, DIRT, BARN, CANVAS } from './lib.ts';

export function chair(F: Frame, x: number, z: number, t = 0, c = TIMBER, fallen = false) {
  const f = F.sub(x, z, t);
  if (fallen) {
    f.d(0, 0, -0.5, 0.46, 0.1, 0.6, c); f.d(0, 0.05, -0.16, 0.46, 0.46, 0.1, c);
    for (const i of [-1, 1]) for (const y of [0.05, 0.4]) f.d(i * 0.17, y, 0.08, 0.1, 0.1, 0.4, DARK);
    return;
  }
  for (const i of [-1, 1]) for (const j of [-1, 1]) f.d(i * 0.17, 0, j * 0.17, 0.1, 0.42, 0.1, DARK);
  f.d(0, 0.4, 0, 0.46, 0.1, 0.46, c); f.d(0, 0.5, -0.19, 0.46, 0.55, 0.1, c);
}
export function stool(F: Frame, x: number, z: number, c = TIMBER, h = 0.45, fallen = false) {
  if (fallen) { F.d(x, 0, z, 0.3, 0.3, h, DARK); F.d(x, 0, z + h / 2 + 0.05, 0.4, 0.4, 0.1, c); return; }
  F.d(x, 0, z, 0.26, h, 0.26, DARK); F.d(x, h, z, 0.4, 0.1, 0.4, c);
}
export function hat(F: Frame, x: number, y: number, z: number, c = INK, band = RED) { F.d(x, y, z, 0.46, 0.1, 0.42, c); F.d(x, y + 0.08, z, 0.26, 0.16, 0.24, c); F.d(x, y + 0.08, z, 0.28, 0.1, 0.26, band); }
export function boots(F: Frame, x: number, y: number, z: number, c = '#6b4a2f') { for (const i of [-1, 1]) { F.d(x + i * 0.14, y, z, 0.14, 0.34, 0.16, c); F.d(x + i * 0.14, y, z + 0.12, 0.14, 0.12, 0.2, c); } }
export const mug = (F: Frame, x: number, y: number, z: number, c = TIN) => F.d(x, y, z, 0.12, 0.14, 0.12, c);
export const bottle = (F: Frame, x: number, y: number, z: number, c = TEAL) => { F.d(x, y, z, 0.12, 0.22, 0.12, c); F.d(x, y + 0.2, z, 0.1, 0.12, 0.1, c); };
export const book = (F: Frame, x: number, y: number, z: number, c = RED, w = 0.3, d = 0.22) => { F.d(x, y, z, w, 0.1, d, c); };
export function bucket(F: Frame, x: number, y: number, z: number, c = TIMBER, fill?: string) { F.d(x, y, z, 0.36, 0.34, 0.36, c); F.d(x, y + 0.28, z, 0.4, 0.1, 0.4, DARK); if (fill) F.d(x, y + 0.3, z, 0.3, 0.1, 0.3, fill); }
/** A crate nothing touches, for where a real one would be in the way. */
export function box(F: Frame, x: number, y: number, z: number, s = 0.6, c = '#b07a44') { F.d(x, y, z, s, s, s, c); F.d(x, y + s * 0.42, z, s + 0.04, s * 0.16, s + 0.04, DARK); }
export function trunk(F: Frame, x: number, y: number, z: number, t = 0, c = '#8a5f3c', w = 0.8) { const f = F.sub(x, z, t, y); f.d(0, 0, 0, w, 0.42, 0.5, c); f.d(0, 0.38, 0, w + 0.04, 0.1, 0.54, DARK); for (const i of [-1, 1]) f.d(i * w * 0.3, 0, 0, 0.1, 0.44, 0.52, BRASS); }
export function sack(F: Frame, x: number, y: number, z: number, c = SACK, s = 0.5) { F.d(x, y, z, s, s * 0.9, s * 0.8, c); F.d(x, y + s * 0.9, z, s * 0.4, 0.1, s * 0.3, '#cbb98e'); }
/** A pick leaning on something to its north, and a shovel stuck in the ground. */
export function pick(F: Frame, x: number, y: number, z: number) { F.d(x, y, z, 0.1, 1, 0.1, BOARD); F.d(x, y + 0.9, z, 0.7, 0.1, 0.1, IRON); }
export function shovel(F: Frame, x: number, y: number, z: number) { F.d(x, y + 0.2, z, 0.1, 1.1, 0.1, BOARD); F.d(x, y, z, 0.26, 0.34, 0.1, IRON); F.d(x, y + 1.25, z, 0.24, 0.1, 0.1, BOARD); }
/** A gold pan with a little colour in it: stand a `gold-pile` of 0.5 on it for the shine. */
export function pan(F: Frame, x: number, y: number, z: number) { F.d(x, y, z, 0.56, 0.1, 0.56, IRON); F.d(x, y + 0.05, z, 0.42, 0.1, 0.42, '#8a8f9c'); }
export function plate(F: Frame, x: number, y: number, z: number, food = '#b5693f') { F.d(x, y, z, 0.3, 0.1, 0.3, TIN); F.d(x, y + 0.04, z, 0.18, 0.1, 0.18, food); }
/** A small table nothing touches. */
export function stand(F: Frame, x: number, z: number, w = 0.8, d = 0.6, h = 0.7, c = TIMBER) { for (const i of [-1, 1]) for (const j of [-1, 1]) F.d(x + i * (w / 2 - 0.08), 0, z + j * (d / 2 - 0.08), 0.1, h, 0.1, DARK); F.d(x, h, z, w, 0.1, d, c); }
/** A cow or a mule or a horse, its head to the east: only the dressing. Its body is a solid block 1.7 x 0.85 x 0.7 at 0.65 that the level sets down with a twin. */
export function beast(F: Frame, x: number, z: number, t: number, kind: 'cow' | 'mule' | 'horse', coat: string, mark = WHITE) {
  const f = F.sub(x, z, t), tall = kind === 'horse' ? 0.15 : 0, dark = kind === 'cow' ? '#4a3628' : '#3d2c22';
  for (const i of [-1, 1]) for (const j of [-1, 1]) { f.d(i * 0.62, 0, j * 0.22, 0.2, 0.7, 0.2, coat); f.d(i * 0.62, 0, j * 0.22, 0.22, 0.14, 0.22, dark); }
  // Neck, head, and what tells them apart.
  if (kind === 'cow') {
    f.d(1.02, 0.95, 0, 0.5, 0.5, 0.46, coat); f.d(1.3, 0.92, 0, 0.2, 0.3, 0.36, '#f2b8b0'); f.d(1, 1.42, 0, 0.14, 0.12, 0.86, '#f2e8d0');
    for (const j of [-1, 1]) { f.d(1.27, 1.2, j * 0.14, 0.1, 0.1, 0.1, INK); f.d(0.86, 1.2, j * 0.3, 0.12, 0.16, 0.16, coat); }
    f.d(-0.2, 0.9, 0, 0.6, 0.5, 0.74, mark); f.d(0.5, 0.64, 0, 0.4, 0.45, 0.74, mark); f.d(-0.2, 0.52, 0, 0.36, 0.16, 0.3, '#f2b8b0');
    f.d(-0.9, 0.8, 0, 0.1, 0.6, 0.1, coat); f.d(-0.9, 0.7, 0, 0.14, 0.16, 0.14, dark);
    return;
  }
  f.d(0.95, 1.15 + tall, 0, 0.36, 0.7, 0.34, coat); f.d(1.25, 1.6 + tall, 0, 0.62, 0.32, 0.3, coat); f.d(1.5, 1.58 + tall, 0, 0.16, 0.24, 0.26, kind === 'mule' ? '#e8dcc8' : dark);
  for (const j of [-1, 1]) { f.d(1.3, 1.82 + tall, j * 0.09, 0.1, 0.1, 0.1, INK); f.d(1.02, 1.9 + tall, j * 0.1, 0.1, kind === 'mule' ? 0.4 : 0.18, 0.1, coat); }
  f.d(0.8, 1.3 + tall, 0, 0.1, 0.6, 0.12, dark); f.d(-0.9, 0.7, 0, 0.12, 0.8, 0.12, dark);
  if (kind === 'mule') {
    // Packed for the diggings: panniers, a bedroll, a pan and a pick.
    f.d(-0.1, 1.5, 0, 0.9, 0.1, 0.78, '#b5553a');
    for (const j of [-1, 1]) f.d(-0.1, 0.95, j * 0.48, 0.7, 0.55, 0.24, SACK);
    f.d(-0.1, 1.58, 0, 0.3, 0.26, 0.9, CANVAS); f.d(-0.5, 1.2, 0.62, 0.4, 0.4, 0.1, IRON); f.d(0.2, 1.3, -0.62, 0.1, 0.9, 0.1, BOARD);
  } else {
    f.d(-0.05, 1.5 + tall, 0, 0.8, 0.1, 0.76, mark); f.d(-0.05, 1.58 + tall, 0, 0.56, 0.14, 0.5, '#6b4a2f'); f.d(0.2, 1.7 + tall, 0, 0.12, 0.16, 0.14, '#6b4a2f');
    for (const j of [-1, 1]) f.d(-0.05, 1.05, j * 0.38, 0.1, 0.5, 0.1, '#6b4a2f');
  }
}
/** A wooden grave marker over a mound, its face to the south: a cross, or a rounded board. Nothing grim: flowers, a hat, or boots. */
export function marker(F: Frame, x: number, z: number, kind: 'cross' | 'board' | 'post', extra?: 'boots' | 'hat' | 'flowers' | 'bottle') {
  const f = F.sub(x, z);
  f.d(0, 0, 1, 0.9, 0.2, 1.7, DIRT); f.d(0, 0.18, 1, 0.6, 0.12, 1.3, '#bd7447');
  if (kind === 'cross') { f.d(0, 0, 0, 0.14, 1.2, 0.12, WHITE); f.d(0, 0.72, 0, 0.7, 0.14, 0.12, WHITE); }
  else if (kind === 'board') { f.d(0, 0, 0, 0.7, 0.8, 0.12, BOARD); f.d(0, 0.8, 0, 0.46, 0.14, 0.12, BOARD); f.d(0, 0.45, 0.02, 0.4, 0.1, 0.12, INK); f.d(0, 0.25, 0.02, 0.5, 0.1, 0.12, INK); }
  else { f.d(0, 0, 0, 0.16, 0.9, 0.14, TIMBER); f.d(0, 0.5, 0.02, 0.5, 0.3, 0.12, WHITE); }
  if (extra === 'boots') boots(f, 0, 0.26, 1.6);
  if (extra === 'hat') hat(f, kind === 'cross' ? 0 : 0.1, kind === 'cross' ? 1.2 : 0.94, 0, '#8a5a36');
  if (extra === 'flowers') for (const [i, c] of [[-0.2, '#f08ab0'], [0, '#fff06b'], [0.2, WHITE]] as const) { f.d(i, 0.26, 0.4, 0.1, 0.26, 0.1, FERN); f.d(i, 0.5, 0.4, 0.14, 0.12, 0.14, c); }
  if (extra === 'bottle') bottle(f, 0.3, 0.28, 0.5, '#7fb069');
}
/** A scarecrow on a post, its face to the south. */
export function scarecrow(F: Frame, x: number, z: number, t = 0) {
  const f = F.sub(x, z, t);
  f.d(0, 0, 0, 0.12, 1.9, 0.12, TIMBER); f.d(0, 1.3, 0, 1.6, 0.1, 0.1, TIMBER);
  f.d(0, 0.85, 0, 0.5, 0.6, 0.24, '#a4d4ee'); f.d(0, 1.24, 0, 1.3, 0.24, 0.22, RED); f.d(0, 0.5, 0, 0.44, 0.36, 0.2, '#6b7fa8');
  f.d(0, 1.48, 0, 0.36, 0.36, 0.32, SACK); for (const i of [-1, 1]) { f.d(i * 0.09, 1.66, 0.14, 0.1, 0.1, 0.1, INK); f.d(i * 0.74, 1.18, 0, 0.16, 0.14, 0.14, '#e3b94a'); }
  hat(f, 0, 1.82, 0, '#b98352', BARN);
}
/** A barber's pole, striped. */
export function pole(F: Frame, x: number, z: number) { F.d(x, 0, z, 0.24, 0.3, 0.24, WHITE); for (let i = 0; i < 6; i++) F.d(x, 0.3 + i * 0.22, z, 0.18, 0.22, 0.18, [RED, WHITE, '#4a7fc4', WHITE][i % 4]); F.d(x, 1.62, z, 0.26, 0.12, 0.26, BRASS); }
export { TIMBER, DARK, INK, BOARD, WHITE, IRON, TIN, BRASS, SACK, RED, TEAL, SAGE, FERN, GOLD, DIRT };
