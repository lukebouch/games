// The two foxes of the lantern festival: the one that guards the bell, and the paper one that plays for it.
import type { Kit } from '../../../engine/kit.ts';
import { type P3, Q, both, glow, link, tassel, white } from '../../../engine/pieces/express.ts';
import { yes } from '../../../engine/pieces/piece.ts';
import { cream, disc, gold, lacquer, soot, timberDark, verm } from './express-parts.ts';
import { piece } from './piece.ts';

const ORANGE = '#e8742a';

type Solid = (x: number, y: number, z: number) => boolean;
/** A shape that paints only colours what is already solid. */
type Shape = { c: string; at: Solid; paint?: boolean };

/** The colour of the last shape a place is in, if any of them is solid there. */
function colourAt(shapes: Shape[], x: number, y: number, z: number) {
  let solid = false;
  let c: string | undefined;
  for (const shape of shapes) {
    if (!shape.at(x, y, z)) continue;
    if (!shape.paint) solid = true;
    c = shape.c;
  }
  return solid ? c : undefined;
}
/** A voxel figure: every `v`-sized cube inside the shapes, merged into runs along x. */
function sculpt(k: Kit, shapes: Shape[], [x0, y0, z0, x1, y1, z1]: number[], v: number, scale: number) {
  const nx = Math.ceil((x1 - x0) / v);
  const ny = Math.ceil((y1 - y0) / v);
  const nz = Math.ceil((z1 - z0) / v);
  for (let j = 0; j < ny; j++) {
    for (let l = 0; l < nz; l++) {
      const y = y0 + (j + 0.5) * v;
      const z = z0 + (l + 0.5) * v;
      let run: string | undefined;
      let from = 0;
      for (let i = 0; i <= nx; i++) {
        const c = i < nx ? colourAt(shapes, x0 + (i + 0.5) * v, y, z) : undefined;
        if (c !== run) {
          if (run)
            k.deco(
              (i - from) * v * scale,
              v * scale,
              v * scale,
              run,
              (x0 + ((from + i) * v) / 2) * scale,
              (y - v / 2) * scale,
              z * scale,
            );
          run = c;
          from = i;
        }
      }
    }
  }
}
const ball = (cx: number, cy: number, cz: number, rx: number, ry = rx, rz = rx) => {
  const irx = 1 / rx;
  const iry = 1 / ry;
  const irz = 1 / rz;
  return (x: number, y: number, z: number) => {
    const a = (x - cx) * irx;
    const b = (y - cy) * iry;
    const c = (z - cz) * irz;
    return a * a + b * b + c * c <= 1;
  };
};
const rod = (a: P3, b: P3, r0: number, r1 = r0) => {
  const ax = a[0];
  const ay = a[1];
  const az = a[2];
  const dx = b[0] - ax;
  const dy = b[1] - ay;
  const dz = b[2] - az;
  const invL2 = 1 / (dx * dx + dy * dy + dz * dz);
  const dr = r1 - r0;
  return (x: number, y: number, z: number) => {
    let t = ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) * invL2;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const ex = x - ax - dx * t;
    const ey = y - ay - dy * t;
    const ez = z - az - dz * t;
    const r = r0 + dr * t;
    return ex * ex + ey * ey + ez * ez <= r * r;
  };
};

/** Sitting up, facing south, its tail curled round its right side and over its paws, beside the bell it guards. */
function guardianShapes() {
  const shapes: Shape[] = [];
  const add = (c: string, at: Solid, paint = false) => shapes.push({ c, at, paint });
  add(ORANGE, ball(0, 0.36, -0.2, 0.34, 0.34, 0.36));
  for (const s of both) {
    add(ORANGE, ball(s * 0.22, 0.26, -0.1, 0.15, 0.24, 0.27));
    add(soot, ball(s * 0.24, 0.05, 0.14, 0.08, 0.06, 0.15));
    add(ORANGE, rod([s * 0.1, 0.6, 0.08], [s * 0.1, 0.06, 0.16], 0.07));
    const sock = rod([s * 0.1, 0.6, 0.08], [s * 0.1, 0.06, 0.16], 0.08);
    add(soot, (x, y, z) => y < 0.34 && sock(x, y, z), true);
    add(soot, ball(s * 0.1, 0.04, 0.2, 0.08, 0.05, 0.11));
  }
  add(ORANGE, ball(0, 0.66, -0.03, 0.25, 0.36, 0.23));
  add(ORANGE, ball(0, 0.92, 0.03, 0.17, 0.18, 0.16));
  add(white, ball(0, 0.68, 0.14, 0.16, 0.3, 0.14), true);
  add(ORANGE, ball(0, 1.05, 0.08, 0.21, 0.17, 0.19));
  for (const s of both) {
    add(white, ball(s * 0.15, 0.98, 0.13, 0.1, 0.09, 0.1));
    add(ORANGE, rod([s * 0.12, 1.12, 0.04], [s * 0.2, 1.44, 0], 0.1, 0.015));
    add(
      '#f6c9a8',
      (x, y, z) => z > 0.06 && rod([s * 0.12, 1.12, 0.06], [s * 0.19, 1.38, 0.02], 0.06, 0.01)(x, y, z),
      true,
    );
    add(soot, (x, y, z) => y > 1.33 && rod([s * 0.12, 1.12, 0.04], [s * 0.2, 1.44, 0], 0.1, 0.015)(x, y, z), true);
  }
  add(ORANGE, ball(0, 1.0, 0.29, 0.085, 0.075, 0.15));
  add(white, (x, y, z) => y < 0.99 && z > 0.12 && ball(0, 1.0, 0.24, 0.13, 0.11, 0.2)(x, y, z), true);
  for (let n = 0; n <= 20; n++) {
    const t = n / 20;
    const a = -Math.PI / 2 + t * 0.82 * Math.PI;
    const r = 0.1 + 0.13 * Math.sin(Math.PI * Math.min(1, t / 0.86));
    add(
      t > 0.8 ? white : ORANGE,
      ball(0.52 * Math.cos(a), 0.15 + 0.1 * Math.sin(Math.PI * t), -0.12 + 0.52 * Math.sin(a), r + 0.02, r, r + 0.02),
    );
  }
  add(gold, ball(-0.46, 0.26, 0.3, 0.19));
  add('#c9932a', (x, y, z) => Math.abs(y - 0.27) < 0.03 && ball(-0.46, 0.26, 0.3, 0.2)(x, y, z), true);
  return shapes;
}

/** How much bigger the guardian stands than it was drawn. */
const S = 1.25;
/** Amber eyes, a black nose and a red cord collar. */
function guardianFace(k: Kit) {
  for (const s of both) {
    k.deco(0.072 * S, 0.095 * S, 0.05, soot, s * 0.096 * S, 1.04 * S, 0.27 * S);
    k.deco(0.048 * S, 0.04 * S, 0.02, '#ffae2a', s * 0.096 * S, 1.045 * S, 0.295 * S, glow);
    k.deco(0.025 * S, 0.025 * S, 0.02, white, (s * 0.096 - 0.015) * S, 1.095 * S, 0.295 * S, glow);
  }
  k.deco(0.07 * S, 0.05 * S, 0.06 * S, soot, 0, 1.01 * S, 0.44 * S);
  k.deco(0.34 * S, 0.04 * S, 0.05 * S, verm, 0, 0.85 * S, 0.18 * S);
  for (const s of both) k.deco(0.05 * S, 0.04 * S, 0.3 * S, verm, s * 0.165 * S, 0.85 * S, 0.04 * S);
  k.deco(0.1 * S, 0.1 * S, 0.06 * S, gold, 0, 0.74 * S, 0.21 * S);
}
/** The bell's slit and loop, the cushion it rests on, and its cord. */
function guardedBell(k: Kit) {
  k.deco(0.24 * S, 0.04 * S, 0.04 * S, soot, -0.46 * S, 0.16 * S, 0.48 * S);
  k.deco(0.06 * S, 0.06 * S, 0.06 * S, soot, -0.46 * S, 0.12 * S, 0.48 * S);
  k.deco(0.12 * S, 0.08 * S, 0.04 * S, gold, -0.46 * S, 0.45 * S, 0.3 * S, { emit: 'bell' });
  k.deco(0.7 * S, 0.085 * S, 0.62 * S, verm, -0.46 * S, 0, 0.3 * S);
  for (const a of both) {
    for (const b of both) k.deco(0.05, 0.1, 0.05, gold, (-0.46 + a * 0.33) * S, 0, (0.3 + b * 0.29) * S);
  }
  link(k, [-0.46 * S, 0.5 * S, 0.3 * S], [-0.18 * S, 0.12 * S, 0.3 * S], 0.03, 0.03, verm);
}

piece('Landmarks', 'ground', 'Bell fox', {}, k => {
  sculpt(k, guardianShapes(), [-0.7, 0, -0.75, 0.75, 1.48, 0.5], 0.05, S);
  guardianFace(k);
  guardedBell(k);
  // The glint in the trail ends in the light cast by the bell.
  k.lamps.push({ x: -0.46 * S, y: 0.56 * S, z: 0.45 * S, i: 4, night: true });
  // Unseen bodies to stop players and paint, a little inside the fur.
  k.box(0.5 * S, 0.95 * S, 0.62 * S, '#fff', 0, 0, -0.18 * S, { off: true, hide: true });
  k.box(0.3 * S, 0.3 * S, 0.3 * S, '#fff', -0.46 * S, 0, 0.3 * S, { off: true, hide: true });
});

// ---- The paper fox

const PAPER = '#f28c3c';
const RIB = '#c9602a';
const BLUSH = '#ffd2b0';
const BAMBOO = '#e8c48a';
/** How far back the middles of its body and head are, and how high a course of its paper is. */
const BODY_Z = -0.2;
const HEAD_Z = 0.02;
const COURSE = 0.28;

/** The way from a to b, t of it done. */
const between = (a: P3, b: P3, t: number): P3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** The gold bell stamped on the bell crate, facing south, or north if `f` is -1. */
function emblem(k: Kit, x: number, y: number, z: number, r: number, f = 1) {
  disc(k, 'z', x, y, z, r, 0.02, gold, {}, 3);
  disc(k, 'z', x, y + r * 0.08, z + f * 0.01, r * 0.52, 0.02, verm, {}, 2);
  k.deco(r * 1.1, r * 0.18, 0.02, verm, x, y - r * 0.6, z + f * 0.01);
}

/** A festival float: a lacquered bed on four wheels, gold-edged, stamped front and back with the bell. */
function float(k: Kit) {
  k.off(2.7, 0.5, 2.9, lacquer, 0, 0, 0);
  k.deco(2.74, 0.18, 2.94, verm, 0, 0.14, 0);
  k.deco(2.78, 0.06, 2.98, gold, 0, 0.46, 0);
  for (const s of both) {
    emblem(k, 0, 0.26, s * 1.48, 0.17, s);
    for (const z of both) {
      disc(k, 'x', s * 1.41, 0.3, z * 0.95, 0.3, 0.1, timberDark, {}, 3);
      k.deco(0.12, 0.12, 0.12, gold, s * 1.47, 0.24, z * 0.95);
    }
  }
}

/** A ribbed paper lantern from courses `w` by `d` at y, the last of them `last` high. */
function ribbed(k: Kit, courses: [w: number, d: number, y: number][], z: number, last = COURSE + 0.003) {
  courses.forEach(([w, d, y], j) => {
    const h = j === courses.length - 1 ? last : COURSE + 0.003;
    k.deco(w, h, d, PAPER, 0, y, z, glow);
    if (!j) return;
    const [belowW, belowD] = courses[j - 1];
    k.deco(Math.max(w, belowW) + 0.03, 0.035, Math.max(d, belowD) + 0.03, RIB, 0, y - 0.017, z, glow);
  });
}

const BODY = [
  [1.5, 1.36],
  [1.62, 1.46],
  [1.56, 1.4],
  [1.42, 1.26],
  [1.2, 1.06],
  [0.96, 0.86],
];
/** Sitting up, lit from inside: ribbed haunches narrowing to the chest, a white bib, and white paws. */
function body(k: Kit) {
  ribbed(
    k,
    BODY.map(([w, d], j) => [w, d, 0.5 + j * COURSE]),
    BODY_Z,
  );
  [0.24, 0.42, 0.56, 0.62].forEach((w, i) =>
    k.deco(w, COURSE, 0.03, white, 0, 0.5 + (i + 2) * COURSE, BODY_Z + BODY[i + 2][1] / 2 + 0.02, glow),
  );
  for (const s of both) {
    disc(k, 'x', s * (BODY[1][0] / 2 + 0.02), 0.95, BODY_Z - 0.1, 0.36, 0.03, RIB, glow, 3);
    k.deco(0.34, 0.2, 0.42, white, s * 0.6, 0.5, 0.48, glow);
  }
}

/**
 * The head: a big ribbed lantern, white cheek ruffs, a long muzzle with a black nose, smiling closed eyes and red
 * festival marks.
 */
function head(k: Kit) {
  ribbed(
    k,
    [
      [1.08, 0.9, 2.3],
      [1.28, 0.98, 2.58],
      [1.22, 0.94, 2.86],
      [0.96, 0.76, 3.12],
    ],
    HEAD_Z,
    0.14,
  );
  for (const s of both) k.deco(0.36, 0.36, 0.62, white, s * 0.66, 2.38, HEAD_Z + 0.08, { glow: true, rz: Q });
  k.deco(0.58, 0.3, 0.36, PAPER, 0, 2.36, 0.63, glow);
  k.deco(0.36, 0.22, 0.22, PAPER, 0, 2.4, 0.9, glow);
  k.deco(0.5, 0.1, 0.38, white, 0, 2.33, 0.66, glow);
  k.deco(0.32, 0.08, 0.22, white, 0, 2.38, 0.91, glow);
  k.deco(0.17, 0.11, 0.08, soot, 0, 2.53, 1);
  for (const s of both) {
    for (const t of both) k.deco(0.17, 0.045, 0.03, soot, s * 0.27 + t * 0.055, 2.94, HEAD_Z + 0.48, { rz: -t * 0.6 });
    k.deco(0.22, 0.05, 0.03, verm, s * 0.3, 3.06, HEAD_Z + 0.48, { rz: s * 0.4 });
    k.deco(0.2, 0.045, 0.03, verm, s * 0.46, 2.68, HEAD_Z + 0.5, { rz: -s * 0.25 });
    ear(k, s);
  }
  k.deco(0.13, 0.13, 0.03, gold, 0, 3, HEAD_Z + 0.49, { rz: Q });
}

/** A triangular ear, leaning out, with a pale inside and a black tip. */
function ear(k: Kit, s: number) {
  const lean = s * 0.22;
  const rz = Q - lean;
  const [dx, dy] = [Math.sin(lean), Math.cos(lean)];
  const x = s * 0.39;
  const y = 3.41;
  const z = HEAD_Z - 0.1;
  const tip = 0.58 * Math.SQRT1_2 - 0.12;
  k.deco(0.58, 0.58, 0.14, PAPER, x, y - 0.29, z, { glow: true, rz });
  k.deco(0.34, 0.34, 0.04, BLUSH, x + dx * 0.04, y + dy * 0.04 - 0.17, z + 0.08, { glow: true, rz });
  k.deco(0.17, 0.17, 0.16, soot, x + dx * tip, y + dy * tip - 0.085, z, { rz });
}

/** A red cord at the neck, hung with the stamped bell, and tied behind in a bow whose ends lift in the breeze. */
function neckCord(k: Kit) {
  k.deco(1.17, 0.14, 1.12, verm, 0, 2.16, -0.055);
  k.deco(0.06, 0.14, 0.05, verm, 0, 2.05, 0.48);
  emblem(k, 0, 1.98, 0.5, 0.17);
  for (const s of both) {
    k.deco(0.2, 0.2, 0.06, verm, s * 0.15, 2.14, -0.58, { rz: Q });
    link(k, [s * 0.08, 2.2, -0.6], [s * 0.18, 1.5, -0.92], 0.08, 0.02, verm, { breeze: 0.4 });
  }
  k.deco(0.09, 0.09, 0.08, gold, 0, 2.2, -0.6);
}

const TAIL: P3[] = [
  [0.35, 0.75, -0.85],
  [0.85, 0.95, -1.08],
  [1.1, 1.45, -1.1],
  [1.1, 2.05, -0.95],
  [0.95, 2.55, -0.82],
  [0.72, 2.85, -0.74],
];
const TAIL_WIDTHS = [0.5, 0.64, 0.68, 0.6, 0.46];
/** A full brush tail curling up behind its left side, white at the tip. */
function brushTail(k: Kit) {
  for (const [i, w] of TAIL_WIDTHS.entries()) {
    const tip = i === 4;
    link(k, TAIL[i], TAIL[i + 1], w, w, tip ? white : PAPER, glow);
    if (!i) continue;
    const from = between(TAIL[i], TAIL[i - 1], 0.08);
    const to = between(TAIL[i], TAIL[i + 1], 0.08);
    link(k, from, to, w + 0.05, w + 0.05, tip ? '#f4e6cf' : RIB, glow);
  }
  k.deco(0.26, 0.26, 0.26, white, 0.72, 2.72, -0.74, glow);
}

/** A foreleg from a shoulder to a paw up to play. */
function paw(k: Kit, p: P3, from: P3) {
  link(k, from, p, 0.24, 0.24, PAPER, glow);
  k.deco(0.2, 0.18, 0.2, white, p[0], p[1] - 0.09, p[2], glow);
}
const LEFT_SHOULDER: P3 = [0.6, 1.85, -0.05];
const RIGHT_SHOULDER: P3 = [-0.6, 1.85, -0.05];

/**
 * A festival drum on posts in front, one stick raised and the other on the skin, with tassels swinging from the posts.
 */
function playDrum(k: Kit) {
  const y = 1.2;
  const z = 0.86;
  disc(k, 'z', 0, y, z, 0.46, 0.46, lacquer, {}, 4);
  for (const rim of [z - 0.2, z + 0.2]) disc(k, 'z', 0, y, rim, 0.475, 0.04, gold, {}, 3);
  disc(k, 'z', 0, y, z + 0.235, 0.42, 0.02, cream, {}, 4);
  emblem(k, 0, y, z + 0.25, 0.17);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    k.deco(0.05, 0.05, 0.03, gold, Math.cos(a) * 0.44, y + Math.sin(a) * 0.44 - 0.025, z + 0.24);
  }
  for (const s of both) {
    k.deco(0.1, 0.72, 0.12, lacquer, s * 0.53, 0.5, z);
    k.deco(0.14, 0.06, 0.16, gold, s * 0.53, 1.22, z);
    k.deco(0.03, 0.4, 0.03, tassel, s * 0.55, 0.82, z + 0.1, { breeze: 0.3 });
    k.deco(0.1, 0.28, 0.1, tassel, s * 0.55, 0.55, z + 0.1, { breeze: 0.55 });
  }
  const up: P3 = [-0.6, 2.05, 0.55];
  const down: P3 = [0.42, 1.55, 0.72];
  paw(k, up, RIGHT_SHOULDER);
  paw(k, down, LEFT_SHOULDER);
  link(k, up, [-0.98, 2.6, 0.72], 0.06, 0.06, BAMBOO);
  link(k, down, [0.12, 1.3, 1.12], 0.06, 0.06, BAMBOO);
  k.deco(0.09, 0.09, 0.09, verm, -0.98, 2.56, 0.72);
  k.box(0.86, 0.84, 0.46, '#fff', 0, 0.78, z, { off: true, hide: true });
}

/**
 * A long transverse flute to its right, bound in red, a tassel and a paper streamer swaying from its end, and two gold
 * notes drifting off.
 */
function playFlute(k: Kit) {
  const a: P3 = [0.18, 2.44, 0.97];
  const b: P3 = [-1.3, 2.3, 0.72];
  const at = (t: number) => between(a, b, t);
  link(k, at(0.01), at(0.99), 0.075, 0.075, lacquer);
  for (const t of [0.12, 0.42, 0.78]) link(k, at(t - 0.03), at(t + 0.03), 0.095, 0.095, verm);
  for (const t of [0, 1]) link(k, at(t - 0.02 * (t ? 1 : -1)), at(t), 0.1, 0.1, gold);
  for (const t of [0.52, 0.6, 0.68]) {
    const [x, y, z] = at(t);
    k.deco(0.035, 0.02, 0.035, gold, x, y + 0.035, z);
  }
  for (const [t, shoulder] of [
    [0.25, LEFT_SHOULDER],
    [0.62, RIGHT_SHOULDER],
  ] as const) {
    const [x, y, z] = at(t);
    paw(k, [x, y - 0.05, z], shoulder);
  }
  k.deco(0.03, 0.45, 0.03, tassel, b[0] + 0.03, b[1] - 0.45, b[2], { breeze: 0.3 });
  k.deco(0.1, 0.26, 0.1, tassel, b[0] + 0.03, b[1] - 0.7, b[2], { breeze: 0.55 });
  k.deco(0.12, 0.08, 0.12, gold, b[0] + 0.03, b[1] - 0.48, b[2], { breeze: 0.4 });
  k.deco(0.12, 0.42, 0.01, white, b[0] + 0.12, b[1] - 0.46, b[2] + 0.04, { breeze: 0.6, rz: 0.15 });
  for (const [x, y, z] of [
    [-1.05, 2.75, 0.9],
    [-1.3, 3.1, 0.8],
  ] as P3[]) {
    k.deco(0.11, 0.08, 0.03, gold, x, y, z, { glow: true, breeze: 0.5, rz: 0.3 });
    k.deco(0.025, 0.26, 0.03, gold, x + 0.045, y + 0.04, z, { glow: true, breeze: 0.5 });
  }
}

piece('Landmarks', 'ground', 'Fox lantern', { flute: yes(false) }, (k, { flute }) => {
  float(k);
  body(k);
  head(k);
  neckCord(k);
  brushTail(k);
  if (flute) playFlute(k);
  else playDrum(k);
  // Its glow pools on the float bed and the ground in front.
  k.lamps.push({ x: 0, y: 1.9, z: 0.8, i: 7, night: true });
  // Opaque cores keep the paper continuous where the collision boxes meet the tapered neck.
  k.box(1.36, 1.66, 1.22, PAPER, 0, 0.5, BODY_Z, { off: true, glow: true });
  k.box(1.06, 0.86, 0.84, PAPER, 0, 2.16, HEAD_Z, { off: true, glow: true });
});
