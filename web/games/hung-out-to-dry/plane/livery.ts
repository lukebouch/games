// What is painted on each plane: its colors, a pattern of its own across the wings, and its number. One picture has
// every side of it, laid out flat.
import { CanvasTexture, Color, SRGBColorSpace } from 'three';
import { Brush } from './brush.ts';
import { HALVED, PATTERNS, STARRED } from './patterns.ts';
import { INK, paintOf } from '../scene/look.ts';

const CREAM = '#fff0d2';
/** Seams in the cloth, the gaps in front of what moves, and slots and rivets in metal. */
const GAP = '#2b1a30aa';
const SEAM = '#3a1f3a';
/**
 * The picture is this many pixels each way. In it `k` is pixels to a unit, and the rest where each part of the plane
 * is.
 */
const SHEET = 1024;
const K = 111;
export const LAID = {
  /** Wings from tip to tip, by how far along and how far back: the upper, the lower, and the undersides of both. */
  wing: [0, 160, 320].map(
    y => (x: number, back: number) => [(SHEET / 2 + x * K) / SHEET, 1 - (y + 5 + back * K) / SHEET] as const,
  ),
  tail: (x: number, back: number) => [(190 + x * K) / SHEET, 1 - (485 + back * K) / SHEET] as const,
  /** Each side of the fin, by how far back and how high. */
  fin: [400, 640].map(
    x => (back: number, up: number) => [(x + 5 + back * 150) / SHEET, 1 - (695 - up * 150) / SHEET] as const,
  ),
  /** The body from nose to tail, and around from underneath: up its right, over, and down its left. */
  body: (along: number, round: number) => [(4 + along * 1016) / SHEET, 1 - (712 + round * 308) / SHEET] as const,
  /** Somewhere white, for whatever has a color of its own. */
  bare: [1000 / SHEET, 1 - 500 / SHEET] as const,
};
const light = (color: string) => {
  const { r, g, b } = new Color(color).convertLinearToSRGB();
  return r * 0.3 + g * 0.59 + b * 0.11;
};
/** Cream or ink, whichever can be read on it. */
const readable = (color: string) => (light(color) > 0.62 ? INK : CREAM);

/** What one plane is painted with. */
type Paint = {
  color: number;
  /** What the body is painted, which in teams isn't its own color. */
  body: string;
  team: string | undefined;
  own: string;
  wing: string;
  second: string;
};

export function livery(color: number, team?: string) {
  const [own, wing, second] = paintOf(color);
  const paint: Paint = { color, body: team ?? own, team, own, wing, second };
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d')!;
  const brush = new Brush(g);
  canvas.width = canvas.height = SHEET;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, SHEET, SHEET);
  for (let row = 0; row < 3; row++) {
    brush.within(0, row * 160, SHEET, 160, () => {
      g.translate(SHEET / 2, row * 160 + 5);
      g.scale(K, K);
      wings(brush, paint, row);
    });
  }
  brush.within(0, 480, 380, 124, () => {
    g.translate(190, 485);
    g.scale(K, K);
    tailplane(brush, paint);
  });
  fin(brush, paint, 400, true);
  fin(brush, paint, 640, false);
  brush.within(0, TOP, SHEET, SHEET - TOP, () => body(brush, paint));
  const picture = new CanvasTexture(canvas);
  picture.colorSpace = SRGBColorSpace;
  picture.anisotropy = 8;
  return picture;
}

/** The rows of wings: the upper, the lower, and the undersides of both. They are in units from the middle. */
const LOWER = 1;
const UNDER = 2;
/** How far it is from one rib to the next. */
const RIB = 0.42;
function wings(brush: Brush, { color, wing, second }: Paint, row: number) {
  brush.rect(-5, -1, 10, 3, wing);
  for (const side of [-1, 1]) PATTERNS[color]?.wing({ brush, side, wing, second, lower: row === LOWER });
  // Read from below, where left is right.
  if (row === UNDER) {
    for (const side of [-1, 1]) {
      const behind = color === HALVED && side < 0 ? second : wing;
      brush.rect(side * 1.75 - 0.42, -1, 0.84, 3, behind);
      brush.number(color + 1, side * 1.75, 0.62, 0.74, readable(behind), 0, -1);
    }
  }
  ribs(brush);
  if (row !== UNDER) ailerons(brush, row === LOWER);
  brush.rect(-5, 0.13, 10, 0.014, `${SEAM}44`);
  brush.rect(-5, -1, 10, 1.06, '#fff6e02c');
}
/** Cloth over ribs: a seam at each, and the cloth a little sunk between them. */
function ribs(brush: Brush) {
  const { g } = brush;
  for (let x = -4.62; x <= 4.7; x += RIB) {
    const sunk = g.createLinearGradient(x, 0, x + RIB, 0);
    sunk.addColorStop(0, `${SEAM}30`);
    sunk.addColorStop(0.16, `${SEAM}00`);
    sunk.addColorStop(0.3, '#fff6e024');
    sunk.addColorStop(0.84, `${SEAM}00`);
    sunk.addColorStop(1, `${SEAM}30`);
    g.fillStyle = sunk;
    g.fillRect(x, -1, RIB, 3);
    brush.rect(x - 0.012, -1, 0.024, 3, `${SEAM}55`);
  }
}
/** The gaps round the parts of the wings that move. */
function ailerons(brush: Brush, lower: boolean) {
  const [half, deep] = lower ? [4, 1.25] : [4.5, 1.35];
  for (const side of [-1, 1]) {
    brush.rect(Math.min(side * 0.5, side * 0.8) * half, deep * 0.74 - 0.012, half * 0.3, 0.024, GAP);
    for (const end of [0.5, 0.8]) brush.rect(side * end * half - 0.012, deep * 0.74, 0.024, 1, GAP);
  }
}
function tailplane(brush: Brush, { own, wing, team }: Paint) {
  brush.rect(-2, -1, 4, 3, team ?? wing);
  for (const side of [-1, 1]) brush.rect(side > 0 ? 1.12 : -3, -1, 1.88, 3, own);
  for (let x = -1.8; x < 2; x += 0.3) brush.rect(x, -1, 0.02, 3, `${SEAM}44`);
  brush.rect(-3, 0.98 * 0.56 - 0.012, 6, 0.024, GAP);
}
/** One side of it, `x` across the picture. The nose is to the left there, which is so from the plane's left only. */
function fin(brush: Brush, { color, own, wing }: Paint, x: number, right: boolean) {
  const { g } = brush;
  brush.within(x, 480, 220, 220, () => {
    brush.rect(x, 480, 220, 220, own);
    brush.rect(x, 480, 220, 46, color === 0 ? CREAM : wing);
    brush.rect(x, 526, 220, 5, readable(own) + '66');
    g.save();
    g.translate(x + 150, 614);
    if (right) g.scale(-1, 1);
    brush.number(color + 1, 0, 0, 74, readable(own));
    g.restore();
    for (let y = 540; y < 700; y += 46) brush.rect(x, y, 220, 2, `${SEAM}33`);
  });
}

/** Where the body starts in the picture, and where its first corner is in that, and how far round it goes from there. */
const TOP = 706;
const FIRST = 712;
const ROUND = 308;
const along = (z: number) => 4 + (z + 2.05) * (1016 / 5.9);
function body(brush: Brush, paint: Paint) {
  const { color, own, wing, second, team } = paint;
  const trim = paint.body === own ? wing : own;
  const down = SHEET - TOP;
  brush.rect(0, TOP, SHEET, down, paint.body);
  // Paler underneath, and a stripe down each side that thins toward the tail.
  for (const [from, to] of [
    [TOP, FIRST + ROUND * 0.07],
    [FIRST + ROUND * 0.93, SHEET],
  ])
    brush.rect(0, from, SHEET, to - from, '#fff0d23a');
  for (const [round, up] of [
    [0.25, 1],
    [0.75, -1],
  ]) {
    const y = FIRST + ROUND * round;
    brush.shape(
      color === STARRED && !team ? wing : trim,
      [along(-2.1), y - 9],
      [along(1.05), y - 7 + up * 2],
      [along(3.9), y + up * 9],
      [along(3.9), y + up * 11 + 1],
      [along(1.05), y + 7 + up * 2],
      [along(-2.1), y + 9],
    );
  }
  (PATTERNS[color] ?? PATTERNS[HALVED]).body({ brush, along, wing, second, top: FIRST, tall: ROUND });
  roundel(brush, color + 1, 0.27, Math.PI);
  roundel(brush, color + 1, 0.73, 0);
  // Metal in front, with slots to let the heat out, then cloth.
  brush.rect(0, TOP, along(-1.25), down, '#fff0d214');
  for (const z of [-1.25, -0.2]) brush.rect(along(z), TOP, 3, down, `${SEAM}66`);
  for (const round of [0.36, 0.64]) {
    for (let i = 0; i < 4; i++) brush.rect(along(-1.8 + i * 0.13), FIRST + ROUND * round - 14, 8, 28, `${SEAM}88`);
  }
  for (let z = 1; z < 3.7; z += RIB) brush.rect(along(z), TOP, 2, down, `${SEAM}3a`);
  for (const round of [0.13, 0.4, 0.6, 0.87]) brush.rect(along(-0.2), FIRST + ROUND * round, SHEET, 2, `${SEAM}2c`);
  for (let z = -1.98; z < -1.2; z += 0.12) {
    for (const round of [0.12, 0.42, 0.58, 0.88]) brush.disc(along(z), FIRST + ROUND * round, 2, `${SEAM}77`);
  }
}
/** Its number, on a pale round. */
function roundel(brush: Brush, n: number, round: number, turn: number) {
  const { g } = brush;
  const x = along(1.5);
  const y = FIRST + ROUND * round;
  g.fillStyle = CREAM;
  g.beginPath();
  g.ellipse(x, y, 46 * (K / 100), 32 * (K / 100), 0, 0, 7);
  g.fill();
  brush.number(n, x, y, 42, INK, turn, 1.35);
}
