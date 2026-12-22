// The dinosaur dig: a giant half out of the ground, to walk up from its tail to its nose, with trenches along it, tents, and a dog who has had enough of being told to put it down.
import type { Kit } from '../../../paintball/kit.ts';
import { word } from '../../../paintball/pieces/parts.ts';
import { BONE, BULB, CREAM, DARK, EARTH, GOLD, INK, IRON, PLANK, RED, SKY, STEEL, STRAW, TIMBER, WHITE, both, columns, glow, pennants, rod, wheel, type P3, type Visitor } from './parts.ts';

const SHADE = '#dccfa8', OLD = '#c9b98c', LOW = '#8d6238', MID = '#a87a4c', HIGH = '#bd9060';
/** The line of its back, from the tip of its tail to where its neck meets its head: each a step up or down at the most. */
const BACK: readonly P3[] = [[-10.4, 0.45, 1.3], [-9.6, 0.9, 0.9], [-8.8, 1.35, 0.5], [-8, 1.8, 0.2], [-7.2, 2.25, 0], [-6.4, 2.65, -0.1], [-5.6, 3.05, -0.15], [-4.8, 3.4, -0.2], [-4, 3.7, -0.2], [-3.2, 3.95, -0.2], [-2.4, 4.1, -0.2], [-1.6, 4.2, -0.2], [-0.8, 4.2, -0.2], [0, 4.15, -0.2], [0.8, 4.05, -0.2], [1.6, 4, -0.15], [2.4, 4.1, -0.1], [3.2, 4.3, 0], [4, 4.5, 0.1], [4.8, 4.6, 0.2]];
const SKULL: P3 = [7.3, 3.1, 0.4];

function bones(k: Kit) {
  BACK.forEach(([x, y, z], i) => {
    const w = 0.62 + Math.min(i, 8) * 0.05;
    k.box(0.84, 0.42, w, i % 2 ? BONE : SHADE, x, y - 0.42, z);
    // A spine on each side of where feet go, and its cartilage.
    k.deco(0.3, 0.5, 0.3, OLD, x + 0.41, y - 0.52, z); for (const s of both) k.deco(0.34, 0.16, 0.5, SHADE, x, y - 0.3, z + s * (w / 2 + 0.2), { rx: s * 0.35 });
    if (i > 8 && i < 16) k.deco(0.22, 0.28, 0.12, BONE, x, y - 0.02, z - w / 2 + 0.1);
  });
  // Ribs, down and round to the earth, big in the middle.
  for (let i = 0; i < 7; i++) {
    const x = -3.4 + i * 0.95, y = 3.75 + (i > 0 && i < 5 ? 0.15 : 0), r = [1.5, 1.95, 2.25, 2.35, 2.25, 1.95, 1.5][i], end = [1.5, 0.9, 0.35, 0.1, 0.2, 0.8, 1.6][i], z = -0.2;
    for (const s of both) {
      const p: P3[] = [[x, y - 0.1, z + s * 0.3], [x + 0.1, y - 0.25, z + s * r * 0.72], [x + 0.18, y - 1.1, z + s * r], [x + 0.2, y - 2.2, z + s * r * 0.98], [x + 0.12, end, z + s * r * 0.7]];
      for (let j = 0; j < 4; j++) if (p[j + 1][1] < p[j][1] + 0.01) rod(k, p[j], p[j + 1], 0.26 - j * 0.03, j & 1 ? SHADE : BONE, {}, 0.22);
      if (i % 2) k.off(0.24, y - 1.1 - end, 0.24, BONE, x + 0.18, end, z + s * r * 0.9, { hide: true });
    }
  }
  // Hips, and the legs it stands on: the near one whole, the far one still mostly earth.
  k.off(2, 0.6, 2, BONE, -4.4, 2.6, -0.2); k.deco(2.4, 0.36, 0.5, SHADE, -4.4, 2.9, 0.75); k.deco(2.4, 0.36, 0.5, SHADE, -4.4, 2.9, -1.15);
  for (const [s, c] of [[1, BONE], [-1, SHADE]] as const) {
    rod(k, [-4.5, 2.9, -0.2 + s * 1.2], [-3.1, 1.6, -0.2 + s * 1.7], 0.5, c); k.deco(0.62, 0.6, 0.62, OLD, -3.1, 1.3, -0.2 + s * 1.7); rod(k, [-3.1, 1.6, -0.2 + s * 1.7], [-4.3, 0.35, -0.2 + s * 1.8], 0.38, c);
    k.off(0.55, 1.6, 0.5, c, -3.6, 0, -0.2 + s * 1.72, { hide: true });
    for (const j of [-1, 0, 1]) { rod(k, [-4.3, 0.3, -0.2 + s * 1.8], [-2.9, 0.12, -0.2 + s * 1.8 + j * 0.55], 0.26, c); k.deco(0.4, 0.22, 0.16, OLD, -2.7, 0, -0.2 + s * 1.8 + j * 0.58); }
  }
  // Arms much too small for anything.
  for (const s of both) { rod(k, [2.6, 3.3, s * 0.9], [3.3, 2.7, s * 1.1], 0.2, BONE); rod(k, [3.3, 2.7, s * 1.1], [3.9, 2.95, s * 1.05], 0.15, SHADE); for (const j of both) rod(k, [3.9, 2.95, s * 1.05], [4.15, 2.75, s * 1.05 + j * 0.12], 0.07, OLD); }
  k.deco(0.6, 1.3, 1.9, SHADE, 2.3, 2.7, -0.1);
}
/** Its head, held up by a post. The top jaw is a place to stand, and so is the inside of its mouth. */
function skull(k: Kit) {
  const [x, y, z] = SKULL;
  k.box(1.5, 1.5, 2, BONE, x - 1.5, y, z); k.box(2.8, 0.7, 1.7, BONE, x + 0.65, y + 0.8, z); k.box(1, 0.55, 1.3, SHADE, x + 2.2, y + 0.75, z);
  k.deco(1.7, 0.22, 2.2, SHADE, x - 1.4, y + 1.4, z); k.deco(2.4, 0.14, 0.5, SHADE, x + 0.6, y + 1.5, z); for (const s of both) { k.deco(1, 0.3, 0.3, OLD, x - 0.6, y + 1.44, z + s * 0.8, { rz: -0.2 }); k.deco(0.62, 0.56, 0.08, INK, x - 0.9, y + 0.78, z + s * 1); k.deco(0.62, 0.56, 0.1, INK, x - 0.4, y + 0.9, z + s * 0.83); k.deco(0.3, 0.2, 0.1, INK, x + 2.2, y + 1, z + s * 0.64); k.deco(0.2, 0.2, 0.1, '#ffe08a', x - 0.8, y + 0.96, z + s * 1.02); }
  // Teeth, some of them missing.
  for (let i = 0; i < 9; i++) for (const s of both) if ((i * 5 + s) % 7) { const l = 0.34 + (i % 3) * 0.12; k.deco(0.2, l, 0.16, WHITE, x - 0.55 + i * 0.36, y + 0.82 - l, z + s * (i > 6 ? 0.55 : 0.74)); }
  for (const j of [-0.36, 0, 0.36]) k.deco(0.16, 0.4, 0.2, WHITE, x + 2.62, y + 0.4, z + j);
  // The platform round it, on props, with a ladder.
  k.box(4.2, 0.2, 3.6, PLANK, x + 0.9, 1.7, z); for (let i = 0; i < 7; i++) k.deco(0.05, 0.02, 3.6, DARK, x - 0.9 + i * 0.6, 1.9, z); k.railing([x - 1.2, z - 1.8, x + 3, z + 1.8], 1.9, [['n', 0.4, 1.3], ['s', -1.6, 0.8], ['w', 0, 1.6]], 0.7, TIMBER);
  for (const i of [-0.9, 2.7]) for (const s of both) { k.off(0.2, 1.7, 0.2, TIMBER, x + i, 0, z + s * 1.6); rod(k, [x + i, 0.3, z + s * 1.6], [x + i + (i < 0 ? 1.4 : -1.4), 1.6, z + s * 1.6], 0.1, STRAW); }
  k.ladder(x + 1.3, z - 1.8, 0, 1.9, 'n', GOLD);
}
/** Earth cut in steps on two sides, so that there are trenches to run along, shored up with planks. */
function earth(k: Kit) {
  k.deco(21, 0.03, 9, '#9a6c42', 0, 0, 0); for (let i = 0; i < 14; i++) k.deco(1.4, 0.035, 0.9, i % 2 ? '#8d6238' : '#a87a4c', -9 + (i * 5.3) % 18, 0, -3.6 + (i * 2.9) % 7.4);
  const bank = (x0: number, z0: number, x1: number, z1: number, h: number) => { const n = Math.round(h / 0.5); for (let i = 0; i < n; i++) k.span(x0 + i * 0.03, i * 0.5, z0 + i * 0.03, x1 - i * 0.03, (i + 1) * 0.5, z1 - i * 0.03, [LOW, MID, HIGH, MID][i % 4]); k.deco(x1 - x0 - 0.3, 0.05, z1 - z0 - 0.3, '#86c353', (x0 + x1) / 2, h, (z0 + z1) / 2); };
  // The deep side, to the north, up in steps at both ends, with bones not yet dug out of it.
  bank(-10.6, -9.6, 3.6, -6.6, 1.5); bank(-10.6, -6.6, -9, -5, 1.5); bank(3.6, -9.6, 4.6, -6.6, 1); bank(4.6, -9.6, 5.6, -6.6, 0.5); bank(-10.6, -5, -9, -4, 1); bank(-10.6, -4, -9, -3, 0.5);
  bank(-7.4, -4.6, -0.4, -3.4, 1); bank(1.4, -4.6, 4.4, -3.4, 1);
  for (const [x0, x1, z, h] of [[-8.6, 3.4, -6.5, 1.5], [-7.2, -0.6, -4.68, 1], [1.6, 4.2, -4.68, 1]]) for (let x = x0; x < x1; x += 1.5) { k.deco(0.18, h + 0.25, 0.12, TIMBER, x, 0, z + (h > 1 ? 0.03 : 0)); if (x + 1.5 < x1) for (const y of [0.25, h - 0.35]) k.deco(1.5, 0.2, 0.07, PLANK, x + 0.75, y, z); }
  // The near side is low.
  bank(-8.6, 3.6, -2.2, 4.8, 0.5); bank(-0.6, 3.6, 4.4, 4.8, 0.5);
  // Something with a frill, and shells, in the wall.
  k.deco(1.2, 0.8, 0.12, BONE, -4.6, 0.5, -6.56); k.deco(0.6, 0.4, 0.14, SHADE, -3.8, 0.45, -6.54); for (const [x, y, r] of [[-6.6, 0.7, 0.5], [0.3, 0.6, 0.6], [2, 0.95, 0.36]]) for (let i = 0; i < 3; i++) k.deco(r * (1 - i * 0.3), r * (1 - i * 0.3), 0.08 + i * 0.03, i % 2 ? OLD : BONE, x, y + r * i * 0.15, -6.56, { rz: i * 0.5 });
  // String on pegs, in squares.
  for (let i = 0; i < 5; i++) { const x = -8 + i * 4; for (const z of [2.9, -2.9]) { k.deco(0.09, 0.5, 0.09, RED, x, 0, z); } rod(k, [x, 0.42, -2.9], [x, 0.42, 2.9], 0.025, WHITE); } for (const z of [2.9, -2.9]) rod(k, [-8, 0.42, z], [8, 0.42, z], 0.025, WHITE);
}
/** A ridge tent to walk through, `l` long, its middle at x, z. */
function tent(k: Kit, x: number, z: number, l: number, turn: number, c: string, trim: string) {
  k.placed(x, 0, z, turn, () => {
    for (const s of both) for (let i = 0; i < 6; i++) k.off(0.36, 0.5, l, i % 3 === 2 ? trim : c, s * (1.95 - i * 0.33), 0.95 + i * 0.32 - (i ? 0.1 : 0.95), 0, i ? {} : {});
    for (const s of both) k.off(0.14, 1.1, l, c, s * 2.05, 0, 0);
    k.deco(0.5, 0.2, l + 0.3, trim, 0, 2.85, 0); for (const e of both) { k.off(0.12, 2.8, 0.12, TIMBER, 0, 0, e * (l / 2 - 0.1)); for (const s of both) { rod(k, [s * 2, 1, e * l / 2], [s * 2.7, 0.02, e * (l / 2 + 0.5)], 0.04, WHITE); k.deco(0.5, 1.6, 0.08, trim, s * 1.7, 0, e * (l / 2 - 0.05), { rz: s * 0.2 }); } }
    k.deco(3.8, 0.03, l - 0.2, '#b58955', 0, 0, 0);
  });
}
const DOG: P3 = [6.6, 0, 7.4];

export const dig: Visitor = {
  id: 'dig', name: 'Dinosaur Dig', says: 'A dinosaur dig is at', c: '#efe6cd',
  build(k) {
    earth(k); bones(k); skull(k);
    tent(k, -7.6, 7.8, 4.6, 1, '#e9dcae', '#c8b67c'); tent(k, 8.7, -7.6, 4.2, 0, '#6fae8e', '#4d8c6e');
    // What they have found, on tables under the first: a tray of toes, a skull, and a boot.
    k.off(2, 0.8, 0.8, PLANK, -7.6, 0, 6.6); for (let i = 0; i < 5; i++) k.deco(0.12 + i * 0.03, 0.14, 0.3, BONE, -8.3 + i * 0.3, 0.8, 6.6, { ry: i * 0.3 }); k.deco(0.34, 0.3, 0.3, SHADE, -6.8, 0.8, 6.6);
    // The site's board.
    k.off(3.6, 1.5, 0.14, TIMBER, 0.4, 1, 9.8); for (const s of both) k.off(0.18, 2.7, 0.18, DARK, 0.4 + s * 1.6, 0, 9.78); word(k, 'DINO DIG', 0.4, 1.95, 9.9, 0.1, CREAM); word(k, 'DO NOT LICK', 0.4, 1.35, 9.9, 0.06, '#ffcf3f');
    pennants(k, [-1.2, 2.7, 9.78], [-5, 3, 7.8], 0.4); pennants(k, [2, 2.7, 9.78], [6, 2.1, 2.3], 0.5);
    // Crates to go, one of them labelled by somebody hopeful, a barrow of earth, a sieve, and lamps for working late.
    k.crate(4.3, 7.6, 1.5); k.crate(4.4, 9.3, 1.1); k.crate(4.2, 7.7, 1, 1.5); word(k, 'LEGS', 4.3, 0.75, 8.42, 0.08, INK); word(k, 'GOLD', 4.4, 0.55, 9.9, 0.055, INK);
    k.placed(-3.4, 0, 6.6, 0, () => { k.off(1.1, 0.5, 0.9, SKY, 0, 0.4, 0); k.deco(0.9, 0.3, 0.7, EARTH, 0, 0.8, 0); k.deco(0.5, 0.2, 0.4, BONE, 0.1, 1.05, 0); wheel(k, 0.8, 0, 0, 0.28, INK, STEEL, 'z', 0.12); for (const s of both) rod(k, [-0.4, 0.55, s * 0.4], [-1.4, 0.75, s * 0.4], 0.08, PLANK); });
    for (const [x, z] of [[-9.8, 4.6], [9.9, 4.6]]) { k.off(0.14, 3, 0.14, IRON, x, 0, z); k.deco(0.7, 0.4, 0.4, INK, x, 3, z); k.deco(0.56, 0.28, 0.1, BULB, x, 3.06, z - 0.22, glow); }
    columns(k, 1.4, 0.4, (x, z) => { const h = 1 - Math.hypot(x, z) * 0.85; return h < 0.1 ? null : [x * z > 0 ? MID : LOW, 0, Math.round(h * 5) / 5]; }, { off: true }, 8.7, 7.6);
    rod(k, [8.4, 0.5, 7.4], [8.9, 1.9, 7], 0.08, PLANK); k.deco(0.4, 0.1, 0.12, STEEL, 8.92, 1.88, 6.98);
    // The hole she has dug for it.
    k.deco(1.2, 0.04, 1, LOW, DOG[0] - 1, 0, DOG[2] + 1.4);
  },
  finds: [[SKULL[0] + 1, 1.9, SKULL[2], ['goldMachine', 'goldRifle', 'goldSniper']], [-7.6, 0.03, 8.2, ['radar', 'boots']], [8.7, 0.03, -7.6, ['smock', 'sentry']], [0.4, 0, -5.6, ['paint', 'grenades']]],
  answers: [{ at: [SKULL[0] + 0.4, SKULL[1] + 0.8, SKULL[2]], r: 2.4, sound: 'roar' }, { at: [DOG[0], 0.6, DOG[2]], r: 1.4, sound: 'woof' }],
  draw(r, t, since) {
    // Its jaw, which shuts with a snap and creaks open again.
    const s = since(0), shut = s < 0.1 ? s / 0.1 : s < 0.7 ? 1 : s < 2.2 ? 1 - (s - 0.7) / 1.5 : 0, [x, y, z] = SKULL;
    r.push().move(x - 1.4, y + 0.35, z).rz(-0.3 + shut * 0.36); r.box(3.9, 0.32, 0.3, SHADE, 2, -0.2, 0.72).box(3.9, 0.32, 0.3, SHADE, 2, -0.2, -0.72).box(0.5, 0.36, 1.5, BONE, 3.8, -0.2, 0).box(0.5, 0.7, 1.8, BONE, 0.2, 0, 0);
    for (let i = 0; i < 7; i++) for (const e of both) if ((i * 3 + e) % 5) r.box(0.18, 0.34, 0.14, WHITE, 1 + i * 0.42, 0.1, e * 0.7);
    r.pop();
    // The dog, with the best bone of all. She digs, and stops to look when she is splatted near.
    const q = since(1), up = q < 2 ? 1 : 0, dig = up ? 0 : Math.max(0, Math.sin(t * 0.7)) * Math.sin(t * 13), wag = Math.sin(t * (up ? 16 : 9)) * 0.5, C = '#e8a552', E = '#8a5a34';
    r.push().move(DOG[0], 0, DOG[2] + (up ? Math.abs(Math.sin(q * 9)) * -0 : 0)).ry(2.6).move(0, up * Math.abs(Math.sin(q * 8)) * 0.18, 0);
    r.push().move(0, 0.52, 0).rx(up ? 0 : -0.16).box(0.42, 0.4, 0.86, C).box(0.44, 0.24, 0.3, WHITE, 0, -0.1, -0.24).pop();
    for (const a of both) { r.up(0.13, 0.42, 0.15, C, a * 0.14, 0, 0.32); r.up(0.13, 0.4, 0.15, WHITE, a * 0.14, 0, -0.32 - Math.max(0, dig * a) * 0.18); }
    r.push().move(0, 0.72, 0.42).rx(0.7).ry(wag).box(0.1, 0.4, 0.1, C, 0, 0.18, 0).pop();
    r.push().move(0, up ? 0.92 : 0.78, -0.5).rx(up ? 0.15 : -0.2).box(0.36, 0.34, 0.34, C).box(0.2, 0.17, 0.24, WHITE, 0, -0.06, -0.26).box(0.09, 0.08, 0.06, INK, 0, 0, -0.39).box(0.1, 0.24, 0.16, E, 0.22, 0, 0.02).box(0.1, 0.24, 0.16, E, -0.22, 0, 0.02).box(0.06, 0.07, 0.02, INK, 0.1, 0.06, -0.18).box(0.06, 0.07, 0.02, INK, -0.1, 0.06, -0.18);
    r.box(1.5, 0.13, 0.13, BONE, 0, -0.14, -0.3); for (const a of both) r.box(0.17, 0.17, 0.17, BONE, a * 0.75, -0.08, -0.3).box(0.17, 0.17, 0.17, BONE, a * 0.75, -0.2, -0.3);
    r.pop(); r.pop();
  },
};
