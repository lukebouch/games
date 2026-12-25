// What is painted on each plane: its colors, a pattern of its own across the wings, and its number. One picture has
// every side of it, laid out flat.
import { CanvasTexture, Color, SRGBColorSpace } from 'three';
import { INK, paintOf } from '../scene/look.ts';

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
const light = (c: string) => {
  const { r, g, b } = new Color(c).convertLinearToSRGB();
  return r * 0.3 + g * 0.59 + b * 0.11;
};
/** Cream or ink, whichever can be read on it. */
const readable = (c: string) => (light(c) > 0.62 ? INK : '#fff0d2');

export function livery(color: number, team?: string) {
  const [own, wing, second] = paintOf(color);
  const body = team ?? own;
  const cv = document.createElement('canvas');
  const g = cv.getContext('2d')!;
  const H = K / 100;
  cv.width = cv.height = SHEET;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, SHEET, SHEET);
  const rect = (x: number, y: number, w: number, h: number, c: string) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };
  const shape = (c: string, ...p: number[][]) => {
    g.fillStyle = c;
    g.beginPath();
    p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.fill();
  };
  const disc = (x: number, y: number, r: number, c: string) => {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  };
  const digit = (x: number, y: number, tall: number, c: string, turn = 0, flat = 1) => {
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    g.scale(flat, 1);
    g.font = `800 ${tall * 1.4}px "Bricolage Grotesque", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = c;
    g.fillText(String(color + 1), 0, tall / 2);
    g.restore();
  };
  // ---- wings, in units from the middle ----
  for (let row = 0; row < 3; row++) {
    g.save();
    g.beginPath();
    g.rect(0, row * 160, SHEET, 160);
    g.clip();
    g.translate(SHEET / 2, row * 160 + 5);
    g.scale(K, K);
    const under = row === 2;
    rect(-5, -1, 10, 3, wing);
    for (const s of [-1, 1]) {
      const at = (x0: number, x1: number, c: string) => rect(Math.min(s * x0, s * x1), -1, x1 - x0, 3, c);
      if (color === 0) at(2.95, 3.52, second);
      else if (color === 1) {
        at(3.1, 3.2, second);
        at(3.32, 5, second);
        at(0, 0.62, second);
      } else if (color === 2) {
        for (let i = 0; i < 4; i++) {
          for (let j = 0; j < 5; j++) {
            if ((i + j) % 2) rect(s * (2.35 + i * 0.3) - (s < 0 ? 0.3 : 0), j * 0.3 - 0.07, 0.3, 0.3, second);
          }
        }
      } else if (color === 3) {
        for (const x of [1.5, 2.35, 3.2])
          shape(
            second,
            [s * x, -0.1],
            [s * (x + 0.36), -0.1],
            [s * (x + 0.36 + 0.55), 0.67],
            [s * (x + 0.36), 1.45],
            [s * x, 1.45],
            [s * (x + 0.55), 0.67],
          );
      } else if (color === 4) {
        for (let x = -1; x < 6; x += 0.8)
          shape(second, [s * x, -0.1], [s * (x + 0.38), -0.1], [s * (x + 1.18), 1.5], [s * (x + 0.8), 1.5]);
      } else if (color === 5) {
        at(3.95, 5, second);
        at(0, 0.62, second);
        rect(-5, 0.36, 10, 0.24, second);
        rect(-5, 0.76, 10, 0.1, second);
      } else if (color === 6) {
        disc(s * 2.75, 0.62, 0.52, second);
        g.fillStyle = wing;
        g.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI) / 5;
          const r = i % 2 ? 0.17 : 0.41;
          g.lineTo(s * 2.75 + Math.sin(a) * r, 0.62 - Math.cos(a) * r);
        }
        g.fill();
      } else if (color === 7 && s < 0 !== (row === 1)) at(0, 5, second);
    }
    // Read from below, where left is right.
    if (under) {
      for (const s of [-1, 1]) {
        const c = color === 7 && s < 0 ? second : wing;
        rect(s * 1.75 - 0.42, -1, 0.84, 3, c);
        digit(s * 1.75, 0.62, 0.74, readable(c), 0, -1);
      }
    }
    // Cloth over ribs: a seam at each, and the cloth a little sunk between them.
    for (let x = -4.62; x <= 4.7; x += 0.42) {
      const l = g.createLinearGradient(x, 0, x + 0.42, 0);
      l.addColorStop(0, '#3a1f3a30');
      l.addColorStop(0.16, '#3a1f3a00');
      l.addColorStop(0.3, '#fff6e024');
      l.addColorStop(0.84, '#3a1f3a00');
      l.addColorStop(1, '#3a1f3a30');
      g.fillStyle = l;
      g.fillRect(x, -1, 0.42, 3);
      rect(x - 0.012, -1, 0.024, 3, '#3a1f3a55');
    }
    const [half, deep] = row === 1 ? [4, 1.25] : [4.5, 1.35];
    if (!under) {
      for (const s of [-1, 1]) {
        rect(Math.min(s * 0.5, s * 0.8) * half, deep * 0.74 - 0.012, half * 0.3, 0.024, '#2b1a30aa');
        for (const f of [0.5, 0.8]) rect(s * f * half - 0.012, deep * 0.74, 0.024, 1, '#2b1a30aa');
      }
    }
    rect(-5, 0.13, 10, 0.014, '#3a1f3a44');
    rect(-5, -1, 10, 1.06, '#fff6e02c');
    g.restore();
  }
  // ---- tailplane, and both sides of the fin ----
  g.save();
  g.beginPath();
  g.rect(0, 480, 380, 124);
  g.clip();
  g.translate(190, 485);
  g.scale(K, K);
  rect(-2, -1, 4, 3, team ?? wing);
  for (const s of [-1, 1]) rect(s > 0 ? 1.12 : -3, -1, 1.88, 3, own);
  for (let x = -1.8; x < 2; x += 0.3) rect(x, -1, 0.02, 3, '#3a1f3a44');
  rect(-3, 0.98 * 0.56 - 0.012, 6, 0.024, '#2b1a30aa');
  g.restore();
  for (const [i, x] of [400, 640].entries()) {
    g.save();
    g.beginPath();
    g.rect(x, 480, 220, 220);
    g.clip();
    rect(x, 480, 220, 220, own);
    rect(x, 480, 220, 46, color === 0 ? '#fff0d2' : wing);
    rect(x, 526, 220, 5, readable(own) + '66');
    // The nose is to the left in the picture, which is so from the plane's left only.
    g.save();
    g.translate(x + 150, 614);
    if (!i) g.scale(-1, 1);
    digit(0, 0, 74, readable(own));
    g.restore();
    for (let y = 540; y < 700; y += 46) rect(x, y, 220, 2, '#3a1f3a33');
    g.restore();
  }
  // ---- body ----
  g.save();
  g.beginPath();
  g.rect(0, 706, SHEET, 318);
  g.clip();
  const y0 = 712;
  const tall = 308;
  const L_ = 1016 / 5.9;
  const along = (z: number) => 4 + (z + 2.05) * L_;
  const trim = body === own ? wing : own;
  rect(0, 706, SHEET, 318, body);
  // Paler underneath, and a stripe down each side that thins toward the tail.
  for (const [a, b] of [
    [y0 - 6, y0 + tall * 0.07],
    [y0 + tall * 0.93, 1024],
  ])
    rect(0, a, SHEET, b - a, '#fff0d23a');
  for (const m of [0.25, 0.75]) {
    const y = y0 + tall * m;
    const s = m < 0.5 ? 1 : -1;
    shape(
      color === 6 && !team ? wing : trim,
      [along(-2.1), y - 9],
      [along(1.05), y - 7 + s * 2],
      [along(3.9), y + s * 9],
      [along(3.9), y + s * 11 + 1],
      [along(1.05), y + 7 + s * 2],
      [along(-2.1), y + 9],
    );
  }
  // And the same pattern again behind the number, as wings seen from the side show nothing of theirs.
  const mark = color === 2 || color === 3 || color === 5 ? second : wing;
  const top = 706;
  const ring = (z0: number, z1: number) => rect(along(z0), top, along(z1) - along(z0), 318, mark);
  if (color === 0) {
    ring(2.2, 2.5);
    ring(2.62, 2.7);
  } else if (color === 1) {
    ring(2.25, 2.33);
    ring(2.45, 3.9);
  } else if (color === 2) {
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 12; j++) {
        if ((i + j) % 2) rect(along(2.1 + i * 0.2), y0 + (j * tall) / 12, 0.2 * L_, tall / 12, mark);
      }
    }
  } else if (color === 3) {
    for (const m of [0.25, 0.75]) {
      for (const z of [2.05, 2.5, 2.95])
        shape(
          mark,
          [along(z), y0 + tall * m],
          [along(z + 0.3), y0 + tall * (m - 0.22)],
          [along(z + 0.52), y0 + tall * (m - 0.22)],
          [along(z + 0.22), y0 + tall * m],
          [along(z + 0.52), y0 + tall * (m + 0.22)],
          [along(z + 0.3), y0 + tall * (m + 0.22)],
        );
    }
  } else if (color === 4) {
    for (let i = 0; i < 5; i++) {
      for (const s of [0, 1])
        shape(
          mark,
          [along(2 + i * 0.44), y0 + tall * s],
          [along(2.2 + i * 0.44), y0 + tall * s],
          [along(2.5 + i * 0.44), y0 + tall / 2],
          [along(2.3 + i * 0.44), y0 + tall / 2],
        );
    }
  } else if (color === 5) rect(along(0.95), y0 + tall * 0.38, SHEET, tall * 0.24, mark);
  else if (color === 6) {
    ring(-2.1, -0.75);
    ring(-0.62, -0.5);
  } else {
    ring(2.05, 3.9);
  }
  for (const [m, turn] of [
    [0.27, Math.PI],
    [0.73, 0],
  ] as const) {
    const x = along(1.5);
    const y = y0 + tall * m;
    g.fillStyle = '#fff0d2';
    g.beginPath();
    g.ellipse(x, y, 46 * H, 32 * H, 0, 0, 7);
    g.fill();
    digit(x, y, 42, INK, turn, 1.35);
  }
  // Metal in front, with slots to let the heat out, then cloth.
  rect(0, top, along(-1.25), 318, '#fff0d214');
  for (const z of [-1.25, -0.2]) rect(along(z), 706, 3, 318, '#3a1f3a66');
  for (const m of [0.36, 0.64]) {
    for (let i = 0; i < 4; i++) rect(along(-1.8 + i * 0.13), y0 + tall * m - 14, 8, 28, '#3a1f3a88');
  }
  for (let z = 1; z < 3.7; z += 0.42) rect(along(z), 706, 2, 318, '#3a1f3a3a');
  for (const m of [0.13, 0.4, 0.6, 0.87]) rect(along(-0.2), y0 + tall * m, SHEET, 2, '#3a1f3a2c');
  for (let z = -1.98; z < -1.2; z += 0.12) {
    for (const m of [0.12, 0.42, 0.58, 0.88]) disc(along(z), y0 + tall * m, 2, '#3a1f3a77');
  }
  g.restore();
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
