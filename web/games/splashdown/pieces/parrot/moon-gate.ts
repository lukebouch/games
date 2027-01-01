// A ring of white stone as high as a church, which the moon rises through one night a year.
import { type Kit } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import { piece } from '../piece.ts';
import { hash, sculpt, TAU } from './sculpt.ts';

const STONE = ['#e4dcc4', '#d6cdb2', '#efe8d4'];
const DARK = '#b3aa8f';
const MOSS = ['#6f9a45', '#7fae4e', '#5f8a3f'];
const PEARL = '#bff4ff';
/** How high the middle of the ring is, and how far it is from there to its inside and its outside. */
const UP = 16;
const IN = 10;
const OUT = 14;
const DECK = 2;
const top = (x: number) => UP + Math.sqrt(Math.max(0, OUT * OUT - x * x));
/** How high the stair over it is: as steep as a stair goes, and then along the top. */
const stair = (x: number) => Math.min(Math.floor((top(12) + (12.2 - Math.abs(x)) * 0.83) * 2) / 2, top(0));

function ring(k: Kit) {
  sculpt(k, [-15, 0, -3, 15, 31, 3], [1, 1, 1], (x, y, z) => {
    const r = Math.hypot(x, y - UP);
    const side = Math.abs(x);
    if (r > OUT || r < IN) return '';
    // Shafts for the ladders, up through both sides of it, with a way in at the foot.
    if (side > 11 && side < 13 && Math.abs(z) < 1 && y > DECK && y < 26.5) return '';
    if (side > 11 && side < 13 && z > 0 && y > DECK && y < DECK + 3) return '';
    // The stair is cut into its shoulders.
    if (Math.abs(z) < 2 && y > stair(x)) return '';
    const a = Math.atan2(y - UP, x);
    const block = Math.floor((a / TAU) * 32);
    if (Math.abs(z) > 2 && (r > OUT - 1 || r < IN + 1)) return STONE[2];
    return hash(block, 1, 3) < 0.16 && y < 22 ? MOSS[1] : STONE[Math.abs(block) % 2];
  });
  for (const s of both) {
    k.ladder(s * 12, -1, DECK, 24, 's', DARK);
    k.box(2.6, 1, 1.2, STONE[1], s * 12, 23, -1.6);
  }
  // Half-metre steps in the cut, where the blocks are too high.
  for (let x = 0.3; x < 11.4; x += 0.6) {
    for (const s of both) k.box(0.62, 0.5, 3.96, STONE[Math.round(x / 0.6) % 2], s * x, stair(x) - 0.5, 0);
  }
  k.box(0.7, 0.5, 3.96, STONE[0], 0, stair(0) - 0.5, 0);
  // Moons in all their phases, let into both faces of it.
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + TAU / 32;
    const [x, y] = [Math.cos(a) * 12, UP + Math.sin(a) * 12];
    if (y < DECK + 1) continue;
    for (const s of both) {
      for (const t of [0, TAU / 8]) k.deco(1.5, 1.5, t ? 0.1 : 0.16, DARK, x, y - 0.75, s * 3, { rz: t });
      const w = 0.25 + (Math.abs(8 - i) / 8) * 0.8;
      k.deco(w, 1, 0.24, PEARL, x, y - 0.5, s * 3, { glow: true, rz: a });
    }
  }
}

/** The platform under it, stepped on both sides. */
function plinth(k: Kit) {
  k.box(38, DECK, 5, STONE[1], 0, 0, 0);
  for (const s of both) {
    for (const [x, w] of [
      [-12.5, 13],
      [12.5, 13],
    ])
      k.box(w, DECK, 4.5, STONE[0], x, 0, s * 4.75);
    k.stairs(0, 0, s * 8.6, 12, 4, s > 0 ? 'n' : 's', STONE[2]);
    k.box(12, DECK, 4.1, STONE[1], 0, 0, s * 4.55);
    for (const x of [-18, 18]) {
      k.off(1.4, 2.6, 1.4, STONE[2], x, DECK, s * 6);
      k.deco(1.7, 0.4, 1.7, DARK, x, DECK + 2.6, s * 6);
      k.deco(0.8, 0.8, 0.8, PEARL, x, DECK + 3, s * 6, { glow: true, ry: 0.78 });
      k.lamps.push({ x, y: DECK + 3.4, z: s * 6, i: 4, night: true });
    }
    k.stairs(s * 20.9, 0, 0, 4, 4, s > 0 ? 'w' : 'e', STONE[2]);
  }
}

/** A round of pillars in front, some whole and some down, and low walls between. */
function court(k: Kit) {
  for (const s of both) {
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.08 + (i / 6) * 0.84);
      const x = Math.cos(a) * 19;
      const z = s * (8 + Math.sin(a) * 10);
      if (Math.abs(x) < 4) continue;
      const g = k.surface(x, z);
      const h = [5.5, 2.2, 4.2, 1.3, 5, 3][Math.floor(hash(i, s + 5, 17) * 6)];
      k.off(1.5, h + 0.6, 1.5, STONE[i % 3], x, g - 0.6, z);
      k.deco(1.9, 0.4, 1.9, DARK, x, g, z);
      if (h > 4) k.deco(2, 0.5, 2, STONE[2], x, g + h, z);
      else k.deco(1.3, 0.3, 1.1, MOSS[i % 3], x, g + h - 0.05, z);
      if (h < 2.4) k.footing(3.4, 1.1, 1.2, STONE[1], x + 2.8, k.surface(x + 2.8, z + s * 1.6, 'point'), z + s * 1.6);
    }
  }
}

piece('Landmarks', 'ground', 'Moon gate', {}, k => {
  ring(k);
  plinth(k);
  court(k);
  // A still pool under it for the moon to look at itself in, a hand deep.
  k.deco(9, 0.05, 3.4, '#8fd9e6', 0, DECK, 0);
  for (const s of both) k.deco(9.6, 0.09, 0.3, STONE[2], 0, DECK, s * 1.8);
  for (const s of both) k.deco(0.3, 0.09, 3.6, STONE[2], s * 4.7, DECK, 0);
  k.deco(2.4, 0.03, 2.4, PEARL, 0, DECK + 0.05, 0, { ry: 0.78, glow: true });
  for (let i = 0; i < 14; i++) {
    const a = 0.2 + (i / 14) * TAU;
    const [x, y] = [Math.cos(a) * IN, UP + Math.sin(a) * IN];
    if (y < 17) continue;
    const l = 1 + 3 * hash(i, 4, 21);
    k.deco(0.5, l + 0.7, 0.3, MOSS[i % 3], x, y - l, (hash(i, 5, 21) - 0.5) * 4, { breeze: [0.3, 0.05] });
  }
  for (const s of both) k.lamp(s * 11.6, DECK + 6.2, 0.8, 4);
});
