// A giant octopus has climbed up on the wreck in Smugglers' Cove and gone to sleep there, in a nightcap. Three of its
// arms lie over the side and make ways up that there weren't, and the others have hold of whatever they went to sleep
// with.
import type { Kit } from '../../../../engine/kit.ts';
import {
  BULB,
  CREAM,
  GOLD,
  INK,
  NAVY,
  PINK,
  PLANK,
  RED,
  TEAL,
  TIMBER,
  WHITE,
  both,
  fling,
  rod,
  type P3,
} from '../../visitors/models/parts.ts';
import type { State } from '../state.ts';
import { grumble, snore } from '../sounds.ts';

/** The deck of the wreck, and the middle of whoever is asleep on it, who looks east to the beach. */
const DECK = 4.8;
const X = -167.2;
const Z = -213.4;
const SKIN = '#8f5fd0';
const DARK = '#7a4cba';
const PALE = '#a87be0';
const SUCK = '#f3a9c4';
/** Its head, as rounds from the deck up: how far out, how high and how far back over the west each is. */
const HEAD: readonly (readonly [r: number, h: number, back: number])[] = [
  [3, 0.7, 0],
  [2.6, 0.9, 0],
  [2.45, 1, 0],
  [2.7, 0.8, 0],
  [3, 1.3, -0.1],
  [3.3, 1.6, -0.35],
  [3, 0.8, -0.55],
  [2.45, 0.6, -0.75],
  [1.6, 0.35, -0.9],
];
/** How high it is on top. */
const CROWN = HEAD.reduce((y, [, h]) => y + h, DECK);
const EYE: readonly P3[] = [
  [X + 2.85, DECK + 4.05, Z + 1.2],
  [X + 2.85, DECK + 4.05, Z - 1.2],
];

/** Points along a smooth line through some, `step` metres apart. */
function through(p: readonly P3[], step: number): P3[] {
  const out: P3[] = [];
  for (let i = 0; i + 1 < p.length; i++) {
    const a = p[Math.max(0, i - 1)];
    const b = p[i];
    const c = p[i + 1];
    const d = p[Math.min(p.length - 1, i + 2)];
    const n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]) / step));
    for (let j = 0; j < n; j++) {
      const u = j / n;
      const f = (q: 0 | 1 | 2) =>
        0.5 *
        (2 * b[q] +
          (c[q] - a[q]) * u +
          (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u * u +
          (3 * b[q] - a[q] - 3 * c[q] + d[q]) * u * u * u);
      out.push([f(0), f(1), f(2)]);
    }
  }
  out.push(p[p.length - 1]);
  return out;
}

/**
 * One arm, from its root to its tip, made of lumps that get smaller. The points are where its top is. `sides` is which
 * way its suckers face.
 */
function arm(k: Kit, p: readonly P3[], thick: number, thin: number, sides: P3 = [0, 0, 1]) {
  const l = through(p, 0.5);
  l.forEach(([x, y, z], i) => {
    const u = i / (l.length - 1);
    const t = thick + (thin - thick) * u;
    k.box(t, t * 0.82, t, SKIN, x, y - t * 0.82, z, { off: u > 0.75 || thick < 1 });
    if (i % 2) {
      for (const side of both)
        k.deco(
          sides[0] ? 0.12 : 0.46,
          t * 0.4,
          sides[2] ? 0.12 : 0.46,
          SUCK,
          x + sides[0] * side * t * 0.5,
          y - t * 0.66,
          z + sides[2] * side * t * 0.5,
        );
    }
  });
  return l[l.length - 1];
}

/** Its head, which swells out behind like a sack that somebody has dropped. */
function head(k: Kit) {
  let y = DECK;
  HEAD.forEach(([r, h, back], i) => {
    const c = i < 2 ? DARK : SKIN;
    k.off(r * 1.56, h, r * 1.56, c, X + back, y, Z);
    k.off(r * 2, h, r * 0.95, c, X + back, y, Z);
    k.off(r * 0.95, h, r * 2, c, X + back, y, Z);
    y += h;
  });
}

/** Spots, a mouth it breathes through, and brows. Its eyes are drawn as they are at the time. */
function faceOf(k: Kit) {
  for (const [dx, dy, dz, s] of [
    [2.95, 5.9, 0.9, 0.6],
    [2.95, 5.3, -0.9, 0.4],
    [2.95, 6.1, -1.3, 0.3],
    [-0.6, 5.6, 3.3, 0.7],
    [0.7, 4.9, 3.3, 0.4],
    [-1.4, 5.7, -3.3, 0.65],
    [0.4, 5.1, -3.3, 0.45],
  ] as const) {
    const flank = Math.abs(dz) > 2;
    k.deco(flank ? s : 0.12, s, flank ? 0.12 : s, PALE, X + dx, DECK + dy, Z + dz);
  }
  k.off(0.8, 0.7, 0.8, DARK, X + 2.7, DECK + 2.3, Z);
  k.deco(0.12, 0.4, 0.44, '#4d2f7a', X + 3.1, DECK + 2.45, Z);
  for (const side of both) k.deco(0.4, 0.26, 1.4, DARK, X + 2.95, DECK + 4.8, Z + side * 1.2, { rx: side * 0.16 });
}

/** A nightcap, in stripes, that has gone over to the side. What it ends in swings as it breathes. */
function nightcap(k: Kit) {
  const capX = X - 0.85;
  for (const [a, b] of [
    [3.7, 3.7],
    [4.3, 2],
    [2, 4.3],
  ])
    k.off(a, 0.6, b, WHITE, capX, CROWN - 0.35, Z);
  (
    [
      [3.2, 0.6, 0, 0],
      [2.7, 0.6, 0.15, 0.55],
      [2.2, 0.6, 0.5, 1.1],
      [1.8, 0.6, 1.1, 1.55],
      [1.45, 0.6, 1.8, 1.75],
      [1.15, 0.55, 2.5, 1.6],
      [0.9, 0.55, 3.1, 1.2],
    ] as const
  ).forEach(([w, h, dz, dy], i) => k.off(w, h + 0.12, w, i % 2 ? CREAM : RED, capX, CROWN + 0.25 + dy, Z + dz));
}

/**
 * Three arms over the side, flat enough and broad enough to walk up: to the beach, to the trees, and off the bow.
 */
function boardingArms(k: Kit) {
  arm(
    k,
    [
      [X + 2.4, DECK + 0.6, Z],
      [X + 4.4, DECK + 0.55, Z - 0.1],
      [-160.6, DECK + 0.3, -213.7],
      [-158.6, 3.2, -214.3],
      [-156.6, 1.9, -214.4],
      [-154.9, 1.5, -213.5],
      [-153.7, 1.3, -212.4],
    ],
    1.75,
    0.75,
  );
  arm(
    k,
    [
      [X - 2.2, DECK + 0.6, Z + 0.3],
      [X - 4.4, DECK + 0.5, Z - 0.6],
      [-173.6, DECK + 0.2, -214.6],
      [-175.8, 3.3, -215],
      [-177.8, 2.1, -214.4],
      [-179.4, 1.7, -212.8],
      [-179.8, 1.6, -211],
    ],
    1.7,
    0.7,
  );
  arm(
    k,
    [
      [X - 0.6, DECK + 0.6, Z + 2.6],
      [-168.8, DECK + 0.5, -208.4],
      [-168.9, DECK + 0.45, -204.6],
      [-168.4, DECK + 0.35, -201.4],
      [-167.8, 3.4, -199.4],
      [-166.8, 2.3, -197.6],
      [-165.2, 2.2, -196.6],
    ],
    1.6,
    0.7,
    [1, 0, 0],
  );
}

/** The first has a fork in it, and the fork has a marshmallow on it, which has been over the fire for some time. */
function marshmallow(k: Kit) {
  k.off(0.6, 1, 0.6, DARK, -153.5, 1, -212.3);
  rod(k, [-153.5, 2.1, -213.1], [-153.9, 1.95, -211.3], 0.07, '#9aa0ac');
  k.deco(0.34, 0.34, 0.34, '#5c3c26', -153.95, 1.85, -211.1);
  k.deco(0.36, 0.14, 0.36, CREAM, -153.95, 1.72, -211.1);
  k.deco(0.05, 0.05, 0.05, INK, -153.95, 2.2, -211.1, { emit: 'smoke' });
}

/** One round the mainmast, with a mug of milk. */
function milkArm(k: Kit) {
  const spiral = Array.from({ length: 10 }, (_, i): P3 => {
    const a = -0.9 + i * 0.72;
    return [-167 + Math.cos(a) * 0.98, DECK + 1 + i * 0.32, -220.5 + Math.sin(a) * 0.98];
  });
  const [mugX, mugY, mugZ] = arm(
    k,
    [[X + 0.9, DECK + 0.6, Z - 2.4], [X + 1.7, DECK + 0.7, Z - 4.2], ...spiral],
    1.1,
    0.5,
    [1, 0, 0],
  );
  k.deco(0.5, 0.55, 0.5, TEAL, mugX, mugY, mugZ);
  k.deco(0.4, 0.05, 0.4, WHITE, mugX, mugY + 0.55, mugZ);
  k.deco(0.12, 0.3, 0.16, TEAL, mugX + 0.32, mugY + 0.12, mugZ);
}

/** One up over the rail with the night light, so that it isn't frightened. */
function lightArm(k: Kit) {
  const [lightX, lightY, lightZ] = arm(
    k,
    [
      [X + 1.9, DECK + 0.6, Z + 2],
      [-163.6, DECK + 0.8, -209.7],
      [-161.4, DECK + 1.6, -208.6],
      [-160.6, DECK + 3.2, -208.4],
      [-160.9, DECK + 4.8, -208.8],
      [-161.8, DECK + 5.4, -209.2],
    ],
    1.05,
    0.42,
    [1, 0, 0],
  );
  k.deco(0.08, 0.5, 0.08, INK, lightX - 0.1, lightY - 0.8, lightZ);
  k.deco(0.62, 0.66, 0.62, BULB, lightX - 0.1, lightY - 1.46, lightZ, { glow: true });
  k.deco(0.74, 0.12, 0.74, NAVY, lightX - 0.1, lightY - 0.84, lightZ);
  k.deco(0.74, 0.1, 0.74, NAVY, lightX - 0.1, lightY - 1.52, lightZ);
  k.lamps.push({ x: lightX - 0.1, y: lightY - 1.7, z: lightZ, i: 15, night: true });
}

/** One round the bear it sleeps with. */
function bearArm(k: Kit) {
  arm(
    k,
    [
      [X + 2, DECK + 0.6, Z - 2.3],
      [-163.9, DECK + 0.7, -217.2],
      [-162.9, DECK + 0.65, -218.4],
      [-163.4, DECK + 0.62, -219.6],
      [-164.6, DECK + 0.6, -219.7],
    ],
    0.95,
    0.5,
    [0, 0, -1],
  );
  k.placed(-164.2, DECK, -218.5, 0, () => {
    const fur = '#b5824f';
    k.off(0.62, 0.66, 0.5, fur, 0, 0, 0);
    k.deco(0.56, 0.5, 0.48, fur, 0, 0.62, 0.02);
    k.deco(0.26, 0.2, 0.12, CREAM, 0, 0.7, 0.28);
    k.deco(0.1, 0.08, 0.05, INK, 0, 0.82, 0.34);
    for (const side of both) {
      k.deco(0.18, 0.18, 0.12, fur, side * 0.24, 1.04, 0);
      k.deco(0.07, 0.08, 0.04, INK, side * 0.13, 0.92, 0.26);
      k.deco(0.2, 0.22, 0.42, fur, side * 0.2, 0, 0.32);
    }
    k.deco(0.4, 0.14, 0.52, RED, 0, 0.56, 0);
  });
}

/** One over the rail with a slipper on. */
function slipperArm(k: Kit) {
  const [footX, footY, footZ] = arm(
    k,
    [
      [X - 2, DECK + 0.6, Z + 1.3],
      [-171.6, DECK + 0.9, -211.6],
      [-173.2, DECK + 1.9, -210.2],
      [-173.8, DECK + 1.4, -209.2],
      [-174, 4.2, -209.3],
      [-174.2, 2.7, -209.6],
    ],
    1,
    0.5,
    [-1, 0, 0],
  );
  k.deco(0.9, 0.3, 0.55, PINK, footX - 0.12, footY - 0.75, footZ);
  k.deco(0.5, 0.34, 0.58, PINK, footX - 0.32, footY - 0.62, footZ);
  for (const side of both) k.deco(0.14, 0.32, 0.12, PINK, footX - 0.4, footY - 0.3, footZ + side * 0.15);
  k.deco(0.06, 0.08, 0.08, INK, footX - 0.6, footY - 0.5, footZ);
}

/** One with a chart, which it was reading. */
function chartArm(k: Kit) {
  arm(
    k,
    [
      [X - 1.6, DECK + 0.6, Z - 2.1],
      [-170, DECK + 0.7, -216.6],
      [-171.2, DECK + 0.65, -217.6],
      [-171.4, DECK + 0.55, -218.6],
    ],
    0.95,
    0.5,
    [-1, 0, 0],
  );
  k.deco(1.1, 0.03, 0.9, CREAM, -170, DECK + 0.02, -218.4, { ry: 0.3 });
  k.deco(0.3, 0.035, 0.24, '#8bc34f', -170.1, DECK + 0.02, -218.5, { ry: 0.5 });
  k.deco(0.14, 0.04, 0.14, RED, -169.75, DECK + 0.02, -218.3, { ry: 0.8 });
}

/** Two of the anchors' worth of rope, and a keepsake box, are under it. The crew left in a hurry. */
function leftBehind(k: Kit) {
  k.deco(0.8, 0.22, 0.5, TIMBER, -160.2, 0.9, -205.2, { ry: 0.6 });
  k.deco(0.6, 0.45, 0.6, NAVY, -157.4, 1, -204.4, { ry: 0.4 });
  k.deco(0.95, 0.1, 0.95, NAVY, -157.4, 1, -204.4, { ry: 0.4 });
  k.deco(0.62, 0.08, 0.62, GOLD, -157.4, 1.12, -204.4, { ry: 0.4 });
  k.deco(0.18, 0.6, 0.3, PLANK, -158.6, 1, -206.4, { rz: 1.4 });
}

function build(k: Kit) {
  head(k);
  faceOf(k);
  nightcap(k);
  boardingArms(k);
  marshmallow(k);
  milkArm(k);
  lightArm(k);
  bearArm(k);
  slipperArm(k);
  chartArm(k);
  leftBehind(k);
}

export const octopus: State = {
  id: 'octopus',
  at: [X, DECK, Z],
  r: 23,
  build,
  on: d => (d.weather === 'storm' ? 0.5 : 1),
  finds: [
    [-165.1, DECK, -208.9, ['grenades', 'smoke', 'hook']],
    [-169.9, DECK, -219.3, ['scuba', 'fins', 'radar']],
    [-156.4, 1, -210.4, ['smock', 'tent', 'grenades']],
  ],
  answers: [{ at: [X, DECK + 4, Z], r: 4.4, sound: grumble, lasts: 4 }],
  hums: [{ at: [X + 1.5, DECK + 2, Z], every: [4.6, 5.2], far: 46, loud: 0.8, sound: snore }],
  draw(r, t, since) {
    const woke = since(0);
    const up = woke < 4;
    const breath = Math.sin(t * 1.25);
    // Shut, a lid and lashes. Open, not pleased.
    for (const [x, y, z] of EYE) {
      const s = z > Z ? 1 : -1;
      r.push().move(x, y, z);
      if (up) {
        r.box(0.3, 1.06, 1.1, WHITE, 0.06, 0, 0)
          .box(0.34, 0.62, 0.36, INK, 0.08, -0.12, Math.sin(woke * 5) * 0.25)
          .box(0.4, 0.34, 1.2, '#7a4cba', 0.06, 0.52, 0)
          .push()
          .rx(s * 0.42)
          .box(0.44, 0.24, 1.4, '#7a4cba', 0.08, 0.5, 0)
          .pop();
      } else {
        r.box(0.26, 1.06, 1.1, '#a87be0', 0.04, 0, 0).box(0.32, 0.12, 1.12, '#4d2f7a', 0.06, -0.34, 0);
        for (const u of [-0.42, 0, 0.42]) r.box(0.3, 0.26, 0.09, '#4d2f7a', 0.1, -0.5, u);
      }
      r.pop();
    }
    // The cap's bobble.
    r.push()
      .move(X - 0.85, DECK + 8.7, Z + 3.5)
      .rx(breath * 0.12)
      .rz(breath * 0.08)
      .box(0.16, 0.7, 0.16, RED, 0, -0.35, 0)
      .box(1.1, 1.1, 1.1, WHITE, 0, -1.1, 0)
      .box(1.26, 0.7, 0.7, CREAM, 0, -1.1, 0)
      .box(0.7, 1.26, 0.7, CREAM, 0, -1.1, 0)
      .box(0.7, 0.7, 1.26, CREAM, 0, -1.1, 0)
      .pop();
    // A bubble at its mouth that comes and goes, and what everybody can see from the plane: Z, Z, Z.
    if (!up) {
      const b = 0.5 + 0.5 * breath;
      r.push()
        .move(X + 3.15 + b * 0.35, DECK + 2.65, Z)
        .ry(0.4)
        .box(0.1 + b * 0.8, 0.1 + b * 0.8, 0.1 + b * 0.8, '#dff3ff')
        .pop();
      for (let i = 0; i < 3; i++) {
        const u = (t * 0.13 + i / 3) % 1;
        const s = (0.7 + 1.5 * u) * Math.min(1, u * 8, (1 - u) * 8);
        if (s > 0.05)
          r.push()
            .move(X + 1.4 + u * 4.5 + Math.sin(t + i * 2) * 0.4, DECK + 9.4 + u * 9, Z + Math.cos(t * 0.8 + i) * 0.4)
            .ry(0.9 + Math.sin(t * 0.6 + i) * 0.3)
            .scale(s)
            .box(1, 0.22, 0.2, WHITE, 0, 0.5, 0)
            .box(1, 0.22, 0.2, WHITE, 0, -0.5, 0)
            .rz(0.82)
            .box(1.2, 0.22, 0.19, WHITE)
            .pop();
      }
    } else {
      for (let i = 0; i < 26; i++) {
        const [a, b, c] = fling(i, woke, 5, 6);
        const s = Math.max(0, 0.9 - woke * 0.22) * (0.5 + 0.5 * ((i * 0.37) % 1));
        r.push()
          .move(X + 3.2 + Math.abs(a), DECK + 2.7 + Math.max(-2, b * 0.7), Z + c)
          .ry(i)
          .rx(i * 0.7)
          .box(s, s, s, i % 3 ? '#2d2440' : '#43315f')
          .pop();
      }
    }
  },
};
