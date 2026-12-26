// Main Street's bridge over Rattlesnake Gulch, and the town clock on it.
import type { Kit } from '../../../engine/kit.ts';
import { BARN, beam, lit } from '../../../engine/pieces/gulch.ts';
import { BOARD, BRASS, DARK, GOLD, INK, TIMBER, both } from '../../../engine/pieces/parts.ts';
import { num, yes } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

const ENAMEL = '#166263';
const PLINTH = '#203946';
const DIAL = '#fffaf0';

/** Posts in pairs at each of `xs`, braced to the middle of the deck. */
function posts(k: Kit, xs: number[], z: number, low: number, w: number, h: number) {
  for (const x of xs) {
    for (const s of both) {
      k.off(0.4, h - 0.4, 0.4, TIMBER, x, -h, s * z);
      k.deco(0.7, 0.3, 0.7, '#b9a48e', x, -h, s * z);
      beam(k, [x, low, s * z], [x, -0.7, 0], 0.16, DARK);
    }
    k.deco(0.44, 0.3, w, DARK, x, -0.7, 0);
    k.deco(0.2, 0.2, z * 2, DARK, x, low, 0);
  }
}

/** A deep truss under the edge at `z`, crossed between its posts. */
function truss(k: Kit, xs: number[], z: number, low: number) {
  k.deco(xs[xs.length - 1] * 2, 0.22, 0.22, DARK, 0, low, z);
  for (let i = 1; i < xs.length; i++) {
    const bay = xs[i] - xs[i - 1];
    const n = Math.ceil(bay / 4);
    for (let j = 0; j < n; j++) {
      const a = xs[i - 1] + (bay * j) / n;
      const b = a + bay / n;
      beam(k, [a, low + 0.1, z], [b, -0.5, z], 0.16, TIMBER);
      beam(k, [a, -0.5, z], [b, low + 0.1, z], 0.16, TIMBER);
      if (j) k.deco(0.18, -0.4 - low, 0.18, DARK, a, low, z);
    }
  }
}

/** The parapet is solid cover. Its braces are only drawn on. */
function parapet(k: Kit, l: number, w: number, s: number) {
  const z = s * (w / 2 - 0.1);
  const face = s * (w / 2 + 0.01);
  k.off(l, 1, 0.2, TIMBER, 0, 0, z);
  k.deco(l + 0.1, 0.1, 0.36, BOARD, 0, 1, z);
  for (let x = -l / 2; x < l / 2 - 0.1; x += 2) {
    k.deco(0.22, 1, 0.3, DARK, x + 0.11, 0, z);
    for (const t of both) beam(k, [x + 0.2, 0.5 - t * 0.38, face], [x + 2, 0.5 + t * 0.38, face], 0.1, BOARD, {}, 0.06);
  }
  for (const t of both) {
    k.deco(0.22, 2.7, 0.3, DARK, t * (l / 2 - 0.11), 0, z);
    k.bracket(t * (l / 2 - 0.11), 2.3, s * (w / 2 - 0.25), s < 0 ? 's' : 'n');
  }
}

/** One face of the clock to the north or south, and one to the east or west, whose hands say five to noon. */
function dials(k: Kit, s: number) {
  k.deco(0.45, 1.66, 0.049, PLINTH, 0, 0.77, s * 0.412);
  k.deco(0.049, 1.66, 0.45, PLINTH, s * 0.412, 0.77, 0);
  k.deco(0.24, 0.24, 0.055, GOLD, 0, 1.5, s * 0.445, { rz: Math.PI / 4 });
  k.deco(0.055, 0.24, 0.24, GOLD, s * 0.445, 1.5, 0, { rx: Math.PI / 4 });
  k.deco(1.36, 1.36, 0.042, BRASS, 0, 4.32, s * 0.798);
  k.deco(0.042, 1.36, 1.36, BRASS, s * 0.798, 4.32, 0);
  k.deco(1.2, 1.2, 0.06, DIAL, 0, 4.4, s * 0.81, lit);
  k.deco(0.06, 1.2, 1.2, DIAL, s * 0.81, 4.4, 0, lit);
  for (const [a, len, t] of [
    [-0.52, 0.5, 0.07],
    [-0.05, 0.34, 0.1],
  ]) {
    const u = s * Math.sin(a) * len;
    const up = Math.cos(a) * len;
    beam(k, [0, 5, s * 0.86], [u, 5 + up, s * 0.86], t, INK, {}, 0.03);
    beam(k, [s * 0.86, 5, 0], [s * 0.86, 5 + up, -u], t, INK, {}, 0.03);
  }
  k.deco(0.12, 0.12, 0.057, BARN, 0, 4.94, s * 0.88);
  k.deco(0.057, 0.12, 0.12, BARN, s * 0.88, 4.94, 0);
  for (const [a, b] of [
    [0, 0.5],
    [0, -0.5],
    [0.5, 0],
    [-0.5, 0],
  ]) {
    k.deco(0.1, 0.1, 0.03, INK, a, 4.95 + b, s * 0.85);
    k.deco(0.03, 0.1, 0.1, INK, s * 0.85, 4.95 + b, a);
  }
  k.bracket(s * 0.4, 3.5, 0, s < 0 ? 'w' : 'e');
}

/** The town clock. The pendulum swings but it's always five to noon. */
function townClock(k: Kit) {
  k.off(0.8, 4.2, 0.8, ENAMEL, 0, 0, 0);
  k.deco(1.1, 0.4, 1.1, PLINTH, 0, 0, 0);
  k.deco(0.96, 0.12, 0.96, PLINTH, 0, 3.2, 0);
  for (const y of [0.41, 0.57, 2.53, 3.14, 3.87]) k.deco(0.92, 0.092, 0.92, BRASS, 0, y, 0);
  k.off(1.6, 1.6, 1.6, PLINTH, 0, 4.2, 0);
  for (const y of [4.14, 5.76]) {
    k.deco(1.91, 0.16, 1.91, PLINTH, 0, y, 0);
    k.deco(1.96, 0.066, 1.96, BRASS, 0, y + 0.07, 0);
  }
  for (let i = 0; i < 3; i++) k.deco(1.7 - i * 0.55, 0.3, 1.7 - i * 0.55, ENAMEL, 0, 5.9 + i * 0.3, 0);
  k.deco(0.12, 0.5, 0.12, BRASS, 0, 6.8, 0);
  k.deco(0.26, 0.26, 0.26, BRASS, 0, 7.2, 0, lit);
  for (const s of both) dials(k, s);
  k.moving({ kind: 'rock', x: 0, y: 4.1, z: 0, yaw: 0, axis: 'across', swing: 0.3, rate: 3 }, () => {
    for (const s of both) {
      k.deco(0.05, 0.9, 0.04, INK, 0, 3.2, s * 0.46);
      k.deco(0.26, 0.26, 0.06, BRASS, 0, 3, s * 0.46);
    }
  });
}

/**
 * Main Street over the gulch. Its zero is the top of the deck. The same turned half round, and nothing below head
 * height under it but its posts.
 */
piece(
  'Getting about',
  'ground',
  'Trestle bridge',
  { l: num(20, 8, 30, 2), w: num(10, 4, 12, 2), h: num(4, 2, 6, 0.5), clock: yes(false) },
  (k, { l, w, h, clock }) => {
    const end = l / 2 - 1;
    const xs = end > 7 ? [-end, -5, 5, end] : [-end, end];
    const z = w / 2 - 0.6;
    /** How far down the truss reaches: over a walker's head. */
    const low = Math.min(-1.4, 1.95 - h);
    k.box(l, 0.4, w, BOARD, 0, -0.4, 0);
    for (let x = 1 - l / 2; x < l / 2; x++) k.deco(0.05, 0.02, w - 0.4, DARK, x, -0.01, 0);
    posts(k, xs, z, low, w, h);
    for (const s of both) {
      truss(k, xs, s * z, low);
      parapet(k, l, w, s);
    }
    if (clock) townClock(k);
  },
);
