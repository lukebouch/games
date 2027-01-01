// Where there is something to drive on Splashdown's island: docks, sheds and a field for the balloon.
import { C, type Kit } from '../../../engine/kit.ts';
import { word } from '../../../engine/pieces/parts.ts';
import { choice, num } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';
import { pendant } from './supports.ts';

const PLANK = '#c39a68';
const PLANK2 = '#b0885a';
const POST = '#7a5a3c';
const ROPE = '#e0cf9f';
const WHITE = '#fbf7ea';
const RED = '#f0503c';
const BLUE = '#2f7de0';
const GREEN = '#3fa45a';
const TEAL = '#12b5b0';
const YELLOW = '#ffd23f';
const ORANGE = '#ff8a1f';
const METAL = '#8d97ab';
const TIN = '#c9ced8';
const DARK = '#39414f';
const TYRE = '#2b2f38';
const CONCRETE = '#b9b4a8';
const PAINT = { red: RED, blue: BLUE, green: GREEN } as const;
/** How far down a dock's piles go, in metres: to the bottom of the deepest water there is one in. */
const PILE = 13;

/** A thin thing from one point to another, only to look at. */
function link(
  k: Kit,
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
  c: string,
) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  k.deco(Math.hypot(dx, dy, dz) + t * 0.4, t, t, c, a[0] + dx / 2, a[1] + dy / 2 - t / 2, a[2] + dz / 2, {
    ry: Math.atan2(-dz, dx),
    rz: Math.atan2(dy, Math.hypot(dx, dz)),
  });
}

/** An old tyre hung flat against a side that looks along x. */
function tyre(k: Kit, x: number, y: number, z: number) {
  for (let i = 0; i < 2; i++) k.deco(i ? 0.14 : 0.16, 0.62, 0.62, TYRE, x, y - 0.31, z, { rx: (i * Math.PI) / 4 });
  k.deco(0.18, 0.26, 0.26, PLANK2, x, y - 0.13, z);
}

/** A row of cloth flags hanging between two points. */
function flags(k: Kit, a: readonly [number, number, number], b: readonly [number, number, number], n: number) {
  link(k, a, b, 0.03, C.ink);
  const along = Math.abs(b[0] - a[0]) > Math.abs(b[2] - a[2]);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const at = a.map((q, j) => q + (b[j] - q) * t);
    k.deco(
      along ? 0.26 : 0.03,
      0.28,
      along ? 0.03 : 0.26,
      [RED, YELLOW, TEAL, WHITE, ORANGE][i % 5],
      at[0],
      at[1] - 0.29,
      at[2],
      { breeze: [0.35, 0.05] },
    );
  }
}

/** A dock `l` long, from `shore` to `end`. */
type Dock = { l: number; shore: number; end: number };

/** One solid deck, with every other plank laid on it a little darker, and a beam along each edge. */
function dockDeck(k: Kit, { l, shore }: Dock) {
  const planks = Math.round(l / 0.5);
  // One solid deck, with every other plank laid on it a little darker, and a beam along each edge.
  k.box(3, 0.24, l, PLANK, 0, -0.24, 0);
  for (let i = 0; i < planks; i += 2)
    k.deco(3.04, 0.02, l / planks - 0.05, PLANK2, 0, 0, shore + ((i + 0.5) * l) / planks);
  for (const x of [-1.46, 1.46]) k.off(0.16, 0.3, l, POST, x, -0.42, 0);
}

/** Piles down to the bottom in pairs, standing up over the deck with white tops and a rope from each to the next. */
function piles(k: Kit, { l, shore, end }: Dock) {
  const pairs = Math.max(2, Math.round((l - 0.6) / 4) + 1);
  const span = (l - 0.6) / (pairs - 1);
  // Leave room between the piles for the rungs. Don't run ropes across either ladder.
  const next = Math.max(shore + 2, end - 7.2);
  const nearest = shore + 0.3 + Math.round((next - shore - 0.3) / span) * span;
  const boarding = Math.abs(nearest - next) < 0.8 ? nearest - 0.8 : next;
  for (let i = 0; i < pairs; i++) {
    const z = shore + 0.3 + i * span;
    for (const x of [-1.62, 1.62]) {
      k.off(0.3, PILE + 0.75, 0.3, POST, x, -PILE, z).c = POST;
      k.deco(0.36, 0.14, 0.36, WHITE, x, 0.72, z);
      k.deco(0.36, 0.08, 0.36, ROPE, x, 0.3, z);
      const was = z - span;
      if (i && i !== pairs - 1 && (boarding < was || boarding > z)) {
        const mid = (z + was) / 2;
        if ((i + (x > 0 ? 1 : 0)) % 2) {
          link(k, [x, 0.6, was], [x, 0.34, mid], 0.05, ROPE);
          link(k, [x, 0.34, mid], [x, 0.6, z], 0.05, ROPE);
        }
      }
    }
    if (i % 2) link(k, [-1.55, -1.7, z], [1.55, -0.4, z], 0.12, POST);
  }
  return boarding;
}

/** Two ladders down into the water, to climb out by, and tyres to come alongside. */
function laddersAndTyres(k: Kit, { shore, end }: Dock, boarding: number) {
  for (const s of [-1, 1]) {
    k.ladder(s * 1.5, boarding, -2.4, 0, s < 0 ? 'w' : 'e', WHITE);
    for (const z of [end - 2.6, end - 5.4]) {
      if (z > shore + 0.6) tyre(k, s * 1.62, -0.12, z);
    }
    // Cleats, each with a line down to what is tied up there.
    for (const z of [end - 2.2, end - 5.9]) {
      if (z > shore + 0.4) {
        k.deco(0.1, 0.08, 0.1, METAL, s * 1.2, 0, z);
        k.deco(0.1, 0.06, 0.36, METAL, s * 1.2, 0.08, z);
        link(k, [s * 1.2, 0.1, z], [s * 2.1, -0.16, z + (z > end - 4 ? -0.5 : 0.5)], 0.045, ROPE);
      }
    }
  }
}

/** At the end a lamp and a flag. */
function lampAndFlag(k: Kit, { end }: Dock, boats: 'mixed' | 'jetskis' | 'speedboat' | 'pedalos' | 'sub') {
  k.deco(0.12, 2.6, 0.12, WHITE, 1.2, 0, end - 0.35);
  k.deco(0.5, 0.06, 0.1, WHITE, 1, 2.5, end - 0.35);
  k.deco(0.24, 0.24, 0.24, '#fff3b8', 0.8, 2.24, end - 0.35, { glow: true });
  k.deco(0.3, 0.07, 0.3, DARK, 0.8, 2.48, end - 0.35);
  k.flag(-1.2, 0, end - 0.35, boats === 'sub' ? YELLOW : boats === 'pedalos' ? WHITE : RED);
}

/** By the shore an arch that says what is here, a ring to throw and somebody's things. */
function boatsArch(k: Kit, { shore }: Dock) {
  for (const s of [-1, 1]) {
    k.off(0.16, 2.9, 0.16, WHITE, s * 1.42, 0, shore + 0.7);
    k.deco(0.24, 0.12, 0.24, RED, s * 1.42, 2.9, shore + 0.7);
    word(k, 'BOATS', 0, 2.62, shore + 0.7 + s * 0.08, 0.1, WHITE, s);
  }
  k.deco(3, 0.72, 0.12, TEAL, 0, 2.2, shore + 0.7);
  for (const y of [2.16, 2.88]) k.deco(3.06, 0.07, 0.16, WHITE, 0, y, shore + 0.7);
  k.off(0.7, 0.5, 0.5, BLUE, 1, 0, shore + 0.9);
  k.deco(0.74, 0.12, 0.54, WHITE, 1, 0.5, shore + 0.9);
  for (const s of [-1, 1]) k.deco(0.05, 0.04, 0.05, TIN, 1 + s * 0.125, 0.62, shore + 0.9);
  k.deco(0.3, 0.05, 0.05, TIN, 1, 0.66, shore + 0.9);
  for (let i = 0; i < 3; i++)
    k.deco(0.44 - i * 0.05, 0.07, 0.44 - i * 0.05, ROPE, -1, i * 0.07, shore + 3.2, { ry: i * 0.5 });
  k.deco(0.05, 1.5, 0.05, POST, 1.3, 0, shore + 1.3, { rz: 0.12 });
  k.deco(0.05, 1.1, 0.05, POST, 1.3, 0, shore + 1.55, { rz: 0.1 });
  k.deco(0.26, 0.5, 0.075, ORANGE, 1.2, 1.35, shore + 1.3, { rz: 0.12 });
}

/**
 * A dock out over the water to the south, its deck at 0 with boats moored along it: give it a height of about 0.6 over
 * the sea. 6 m by `l`.
 */
piece(
  'Getting about',
  'ground',
  'Boat dock',
  { l: num(16, 8, 30, 1), boats: choice('mixed', 'mixed', 'jetskis', 'speedboat', 'pedalos', 'sub') },
  (k, { l, boats }) => {
    const shore = -l / 2;
    const end = l / 2;
    const dock: Dock = { l, shore, end };
    dockDeck(k, dock);
    const boarding = piles(k, dock);
    laddersAndTyres(k, dock, boarding);
    lampAndFlag(k, dock, boats);
    boatsArch(k, dock);
    const kind = {
      mixed: ['speedboat', 'jetski'],
      jetskis: ['jetski', 'jetski'],
      speedboat: ['speedboat', 'speedboat'],
      pedalos: ['pedalo', 'pedalo'],
      sub: ['sub', 'jetski'],
    }[boats];
    kind.forEach((is, i) => k.mark('craft', i ? -3.4 : 3.4, -0.6, l / 2 - 4, { is, yaw: Math.PI }));
  },
);

/** A shed with a buggy in it and its door to the south. 9 m by 8. */
piece('Buildings', 'ground', 'Buggy shed', { c: choice('red', 'red', 'blue', 'green') }, (k, { c }) => {
  const wall = PAINT[c];
  const tin = '#d7dde6';
  const H = 3.3;
  k.tint(-4.5, -4, 4.5, 4, CONCRETE);
  k.deco(8.4, 0.03, 7, '#aaa597', 0, 0, -0.4);
  for (let i = 0; i < 4; i++) k.deco(0.12, 0.034, 1.1, YELLOW, i < 2 ? -1.7 : 1.7, 0, 0.9 + (i % 2) * 1.6);
  // Boards round three sides, with a window each side to see in and shoot out by, and wide open at the front.
  k.off(8.6, H, 0.24, wall, 0, 0, -3.78);
  for (const s of [-1, 1]) {
    const x = s * 4.18;
    k.off(0.24, 1.1, 6.7, wall, x, 0, -0.55);
    k.off(0.24, H - 2.1, 6.7, wall, x, 2.1, -0.55);
    for (const z of [-3.1, -0.6, 2.2]) k.off(0.24, 1, z === -0.6 ? 0.5 : 1.2, wall, x, 1.1, z);
    k.deco(0.32, 0.1, 6.7, WHITE, x, 1.04, -0.55);
    k.deco(0.32, 0.1, 6.7, WHITE, x, 2.08, -0.55);
    for (let i = 0; i < 9; i++)
      k.deco(
        0.27,
        H,
        0.05,
        WHITE,
        x,
        0,
        -3.6 + i * 0.76,
        i === 1 || i === 2 || i === 5 || i === 6 ? { hide: true } : {},
      );
    k.off(0.34, H, 0.34, WHITE, s * 4.18, 0, 2.86);
    k.off(1.1, H, 0.2, wall, s * 3.6, 0, 2.86);
    // Its doors stand open against the front.
    k.deco(1.5, 2.7, 0.09, WHITE, s * 3.7, 0.05, 3.06, { ry: s * 0.18 });
    link(k, [s * 3.05, 0.2, 3.2], [s * 4.35, 2.6, 3], 0.1, wall);
  }
  k.off(8.6, 0.55, 0.24, wall, 0, H - 0.55, 2.86);
  // A tin roof in two slopes, ribbed, with skylights.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++)
      k.off(1.6, i ? 0.4 : 0.16, 7.6, tin, s * (3.9 - i * 1.5), H + i * 0.36 - (i ? 0.24 : 0), -0.4);
    for (let i = 0; i < 6; i++) k.deco(4.7, 0.07, 0.08, METAL, s * 2.35, H + 0.62, -3.9 + i * 1.4, { rz: -s * 0.235 });
    k.deco(1.1, 0.06, 1.6, '#bfe6f2', s * 2.4, H + 0.6, -0.5, { rz: -s * 0.235 });
  }
  k.off(0.9, 0.2, 7.7, METAL, 0, H + 1, -0.4);
  for (const z of [2.86, -3.78]) {
    k.off(5.6, 0.36, 0.22, wall, 0, H, z);
    k.off(2.8, 0.4, 0.22, wall, 0, H + 0.34, z);
  }
  k.deco(3.6, 0.8, 0.1, WHITE, 0, H - 0.42, 3.02);
  word(k, 'BUGGIES', 0, H - 0.04, 3.08, 0.1, wall);
  // A bench with tools over it, a drum, a jack, tyres in a pile and one lamp.
  k.off(3, 0.85, 0.7, POST, -2.2, 0, -3.2);
  k.deco(3.1, 0.08, 0.76, PLANK, -2.2, 0.85, -3.2);
  k.deco(2.6, 1, 0.08, '#d8c49a', -2.2, 1.35, -3.62);
  [
    [-3.2, 0.5, METAL],
    [-2.8, 0.36, RED],
    [-2.4, 0.6, METAL],
    [-1.9, 0.3, BLUE],
    [-1.4, 0.46, METAL],
  ].forEach(([x, h, tool]) => {
    k.deco(0.07, h as number, 0.05, tool as string, x as number, 1.5, -3.57);
    k.deco(0.2, 0.1, 0.06, tool as string, x as number, 1.5 + (h as number), -3.57);
  });
  k.deco(0.44, 0.24, 0.26, RED, -3, 0.93, -3.2);
  k.deco(0.24, 0.05, 0.06, TIN, -3, 1.18, -3.2);
  k.deco(0.2, 0.26, 0.2, YELLOW, -1.5, 0.93, -3.3);
  k.off(0.62, 0.95, 0.62, BLUE, 3.4, 0, -3.1);
  k.deco(0.66, 0.07, 0.66, DARK, 3.4, 0.32, -3.1);
  k.deco(0.66, 0.07, 0.66, DARK, 3.4, 0.64, -3.1);
  k.off(0.9, 0.9, 0.9, TYRE, 2.3, 0, -3.1);
  for (let i = 0; i < 3; i++)
    k.deco(0.92, 0.22, 0.92, i & 1 ? '#20242c' : TYRE, 2.3, i * 0.3, -3.1, { ry: 0.4 + i * 0.5 });
  k.deco(0.4, 0.02, 0.4, YELLOW, 2.3, 0.9, -3.1);
  pendant(k, 0, H - 0.3, -0.6, 9, H + 1);
  k.mark('craft', 0, 0, 0, { is: 'buggy', yaw: Math.PI });
});

/** Where golf carts are parked under an awning, to be driven out to the south. 8 m by 6. */
piece(
  'Buildings',
  'ground',
  'Golf cart stand',
  { n: num(2, 1, 3, 1), c: choice('green', 'green', 'red', 'blue') },
  (k, { n, c }) => {
    const paint = PAINT[c];
    k.tint(-4, -3, 4, 3, '#cfc6b2');
    k.deco(7.8, 0.03, 5.6, '#dcd4c2', 0, 0, -0.1);
    // Bays marked out in white, each with a block to stop at.
    for (let i = 0; i <= n; i++) k.deco(0.1, 0.034, 3.6, WHITE, (i - n / 2) * 2.5, 0, 0.3);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 2.5;
      k.deco(1.3, 0.13, 0.2, YELLOW, x, 0, 1.9 - 3.9);
      word(k, `${i + 1}`, x, 1.28, -2.55, 0.12, WHITE);
    }
    // A low wall behind, a striped awning on white posts, and flags along its front.
    k.off(7.8, 0.85, 0.24, paint, 0, 0, -2.7);
    k.deco(7.9, 0.1, 0.34, WHITE, 0, 0.85, -2.7);
    k.deco(7.2, 0.74, 0.1, paint, 0, 0.94, -2.62);
    for (const s of [-1, 1]) {
      k.off(0.18, 2.9, 0.18, WHITE, s * 3.8, 0, -2.6);
      k.off(0.18, 2.6, 0.18, WHITE, s * 3.8, 0, 1.9);
      link(k, [s * 3.8, 2, 1.9], [s * 3.2, 2.62, 1.9], 0.09, WHITE);
    }
    k.off(8, 0.14, 2.5, WHITE, 0, 2.9, -1.7);
    k.off(8, 0.14, 2.6, WHITE, 0, 2.66, 0.75);
    for (let i = 0; i < 8; i++) {
      const x = -3.5 + i;
      const stripe = i & 1 ? WHITE : paint;
      k.deco(1, 0.05, 2.54, stripe, x, 3.03, -1.7);
      k.deco(1, 0.05, 2.64, stripe, x, 2.79, 0.75);
      k.deco(0.96, 0.34, 0.05, stripe, x, 2.36, 2.08, { breeze: [0.2, 0] });
      k.deco(0.96, 0.22, 0.05, stripe, x, 2.7, -0.42);
    }
    flags(k, [-3.8, 2.3, 1.98], [3.8, 2.3, 1.98], 12);
    // Clubs to borrow, a basket of balls and a plug for each cart.
    k.off(0.7, 0.8, 0.4, PLANK, -3.4, 0, -2.2);
    for (let i = 0; i < 5; i++) {
      k.deco(0.04, 0.6 + ((i * 3) % 4) * 0.08, 0.04, TIN, -3.62 + i * 0.11, 0.78, -2.2, { rx: 0.08 });
      k.deco(0.08, 0.08, 0.18, i & 1 ? DARK : POST, -3.62 + i * 0.11, 1.38 + ((i * 3) % 4) * 0.08, -2.2);
    }
    k.off(0.5, 0.45, 0.5, TIN, 3.4, 0, -2.2);
    for (let i = 0; i < 9; i++)
      k.deco(
        0.11,
        0.11,
        0.11,
        WHITE,
        3.26 + (i % 3) * 0.14,
        0.42 + ((i * 5) % 3) * 0.03,
        -2.34 + Math.floor(i / 3) * 0.14,
        { ry: i },
      );
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 2.5 + 0.9;
      k.deco(0.22, 0.34, 0.12, DARK, x, 0.4, -2.54);
      k.deco(0.1, 0.1, 0.14, '#7dff9a', x, 0.6, -2.52, { glow: true });
      link(k, [x, 0.42, -2.48], [x - 0.3, 0.06, -2.1], 0.04, C.ink);
    }
    for (let i = 0; i < n; i++) k.mark('craft', (i - (n - 1) / 2) * 2.5, 0, 0, { is: 'cart', yaw: Math.PI });
  },
);

/** A mown circle with a hot-air balloon tied down on it. 14 m across. */
piece('Landmarks', 'ground', 'Balloon field', {}, k => {
  // Rings mown one way and the other, and a target in the middle to come down on.
  for (const [r, c] of [
    [7, '#8fcb57'],
    [5.4, '#7dbb48'],
    [3.8, '#8fcb57'],
    [2.4, WHITE],
    [1.9, RED],
  ] as const) {
    for (let i = 0; i < 4; i++)
      k.deco(r * 2 * 0.96, 0.02 + (7 - r) * 0.012 - i * 0.0015, r * 0.8, c, 0, 0, 0, { ry: (i * Math.PI) / 4 });
  }
  // White stones round the edge, with gaps to walk in by, and pegs with a flag each.
  for (let i = 0; i < 24; i++) {
    if (i % 6) {
      const a = (i * Math.PI) / 12;
      k.deco(0.42, 0.22, 0.3, i & 1 ? WHITE : '#dcd4c2', Math.sin(a) * 6.8, 0, Math.cos(a) * 6.8, { ry: a });
    }
  }
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const x = Math.sin(a) * 4.6;
    const z = Math.cos(a) * 4.6;
    k.deco(0.12, 0.4, 0.12, POST, x, 0, z, { rz: 0.2 });
    k.deco(0.5, 0.05, 0.5, ROPE, x * 1.1, 0, z * 1.1, { ry: a });
    k.deco(0.04, 1.5, 0.04, WHITE, x * 1.3, 0, z * 1.3);
    k.deco(0.42, 0.28, 0.03, [RED, YELLOW, BLUE, ORANGE][i], x * 1.3 + 0.22, 1.2, z * 1.3, { breeze: 0.3 });
  }
  // A windsock, to see which way it will go, gas bottles and a basket for a picnic.
  k.off(0.12, 4, 0.12, WHITE, -5.6, 0, -3.4);
  for (let i = 0; i < 4; i++)
    k.deco(0.42, 0.44 - i * 0.07, 0.44 - i * 0.07, i & 1 ? WHITE : ORANGE, -5.36 + i * 0.4, 3.6 - i * 0.05, -3.4, {
      breeze: 0.2 + i * 0.1,
    });
  for (let i = 0; i < 3; i++) {
    k.off(0.34, 0.9, 0.34, i & 1 ? TIN : RED, 5 + (i % 2) * 0.42, 0, -3.6 + i * 0.42);
    k.deco(0.16, 0.14, 0.16, DARK, 5 + (i % 2) * 0.42, 0.9, -3.6 + i * 0.42);
  }
  k.off(1.1, 0.9, 0.12, WHITE, 5.2, 0.7, 3.2);
  k.deco(0.1, 1.6, 0.1, POST, 4.75, 0, 3.14);
  k.deco(0.1, 1.6, 0.1, POST, 5.65, 0, 3.14);
  word(k, 'FLY', 5.2, 1.13, 3.28, 0.08, BLUE);
  k.mark('craft', 0, 0, 0, { is: 'balloon' });
});

/** A ramp to jump a buggy or a jet ski off, `h` high, going up to the north. */
piece('Getting about', 'ground', 'Stunt ramp', { w: num(5, 3, 8), h: num(2, 1, 4, 0.5) }, (k, { w, h }) => {
  const long = h * 2;
  const slope = Math.atan2(0.5, 1);
  const z1 = h + 0.5;
  // Steps for whatever stands on it, and one smooth board laid over their edges, which is all that is seen. They stand
  // a little off the ground, or it isn't drawn under them.
  for (let y = 0.5; y <= h; y += 0.5) k.box(w - 0.1, y - 0.03, 1, ORANGE, 0, 0.03, h - y * 2 + 0.5, { hide: true });
  const len = Math.hypot(long, h);
  const at = (t: number) => [t * h, z1 - 0.5 - t * long] as const;
  for (let i = 0; i < 6; i++) {
    const [y, z] = at((i + 0.5) / 6);
    k.deco(w, 0.14, len / 6, i & 1 ? WHITE : ORANGE, 0, y + 0.02, z + 0.5, { rx: slope });
  }
  // Chevrons up the middle, a red lip, trestles under it and tyres at the sides.
  for (let i = 0; i < 3; i++) {
    const [y, z] = at(0.2 + i * 0.27);
    for (const s of [-1, 1]) k.deco(0.7, 0.15, 0.2, RED, s * 0.24, y + 0.035, z + 0.5, { rx: slope, ry: s * -0.6 });
  }
  k.deco(w + 0.1, 0.24, 0.2, RED, 0, h - 0.08, -h + 0.56);
  for (const s of [-1, 1]) {
    k.deco(0.12, 0.3, len, DARK, s * (w / 2), h / 2 - 0.22, 0.5, { rx: slope });
    for (let i = 1; i <= Math.ceil(h); i++) {
      const t = i / Math.ceil(h);
      const [y, z] = at(t);
      const x = s * (w / 2 - 0.1);
      const foot = Math.min(0, k.surface(x, z + 0.6, 'point'));
      k.deco(0.14, y - foot, 0.14, POST, x, foot, z + 0.6);
      if (i > 1) {
        const [a, b] = at((i - 1) / Math.ceil(h));
        link(k, [s * (w / 2 - 0.1), 0.1, b + 0.6], [s * (w / 2 - 0.1), Math.max(0.3, y - 0.2), z + 0.6], 0.08, POST);
        void a;
      }
    }
    k.deco(0.05, 1.5, 0.05, WHITE, s * (w / 2), h, -h + 0.6);
    k.deco(0.04, 0.34, 0.5, s < 0 ? YELLOW : TEAL, s * (w / 2), h + 1.12, -h + 0.88, { breeze: 0.4 });
    k.deco(0.3, 0.55, 0.55, TYRE, s * (w / 2 + 0.2), 0, z1 - 0.2);
    k.deco(0.32, 0.22, 0.22, YELLOW, s * (w / 2 + 0.2), 0.16, z1 - 0.2);
  }
  k.deco(w - 0.2, h * 0.92, 0.08, '#d97714', 0, 0, -h + 0.55);
  for (let i = 0; i < 3; i++)
    link(
      k,
      [-w / 2 + 0.3 + (i * (w - 0.6)) / 3, 0.1, -h + 0.48],
      [-w / 2 + 0.3 + ((i + 1) * (w - 0.6)) / 3, h * 0.86, -h + 0.48],
      0.09,
      WHITE,
    );
});
