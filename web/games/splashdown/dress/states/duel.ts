// High noon at Dry Gulch. Two clockwork gunslingers have been wound up in the yard behind the saloon and are waiting
// for the clock, with half the town in the stand to see it.
import type { Kit } from '../../../../engine/kit.ts';
import { word } from '../../../../engine/pieces/parts.ts';
import type { Rig } from '../../../../kit/three/rig.ts';
import {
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
  disc,
  pennants,
  rod,
  turned,
  type P3,
} from '../../visitors/models/parts.ts';
import type { State } from '../state.ts';
import { chime, ratchet, tick } from '../sounds.ts';

const G = 18;
const Z = 179.6;
const STEEL = '#aab0bc';
/**
 * Where the two of them stand, which way each looks (quarter turns from south), and what each is painted in. The one in
 * the black hat is on the east.
 */
const MEN = [
  { x: 13.8, turn: 3, hat: CREAM, band: RED, shirt: '#d9483c', coat: '#2f6fc4', legs: '#d9b36a', tash: '#b5652c' },
  {
    x: 25,
    turn: 1,
    hat: '#34303c',
    band: '#7a57b8',
    shirt: '#8a7bb0',
    coat: '#3d3848',
    legs: '#4c4658',
    tash: '#24212b',
  },
] as const;
const CLOCK: P3 = [19.4, G, 184.2];
const STAND: P3 = [14.4, G, 172.6];
/** Seconds from one noon to the next, and how far in they draw. */
const ROUND = 22;
const NOON = 17;

/**
 * One of them, all but his arms, his key and what comes out of his gun, looking south and standing on a round tin base.
 */
function man(k: Kit, m: (typeof MEN)[number]) {
  k.placed(m.x, G, Z, m.turn, () => {
    disc(k, 0, 0, 0, 1.5, 0.3, '#5aa84f');
    disc(k, 0, 0.06, 0, 1.54, 0.12, GOLD, { deco: true });
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785 + 0.3;
      k.deco(0.16, 0.2, 0.16, '#79c46a', Math.cos(a) * 1.15, 0.3, Math.sin(a) * 1.15, { ry: a });
    }
    for (const side of both) {
      k.off(0.52, 0.42, 0.95, TIMBER, side * 0.42, 0.3, 0.14);
      k.deco(0.54, 0.12, 0.97, INK, side * 0.42, 0.3, 0.14);
      k.deco(0.36, 0.36, 0.08, GOLD, side * 0.42, 0.36, -0.4, { rz: 0.785 });
      k.off(0.5, 1.15, 0.6, m.legs, side * 0.42, 0.72, 0);
      k.deco(0.1, 1.1, 0.7, CREAM, side * 0.7, 0.74, 0);
      for (let i = 0; i < 4; i++) k.deco(0.12, 0.1, 0.1, GOLD, side * 0.75, 0.86 + i * 0.26, 0);
    }
    k.off(1.4, 1.4, 0.95, m.shirt, 0, 1.85, 0);
    for (const side of both) {
      k.deco(0.42, 1.3, 1, m.coat, side * 0.52, 1.95, 0);
      k.deco(0.2, 0.2, 0.06, m.coat, side * 0.28, 2.95, 0.5, { rz: 0.785 });
    }
    k.deco(1.44, 0.5, 0.06, m.coat, 0, 2.6, -0.5);
    k.deco(1.48, 0.22, 1.02, TIMBER, 0, 1.82, 0);
    k.deco(0.4, 0.34, 0.08, GOLD, 0, 1.76, 0.52);
    for (const side of both) k.deco(0.24, 0.6, 0.42, TIMBER, side * 0.84, 1.35, 0.05);
    for (const t of [0, 0.785]) k.deco(0.3, 0.3, 0.05, GOLD, 0.48, 2.5, 0.53, { rz: t });
    k.deco(0.9, 0.34, 0.9, m.band, 0, 3.14, 0.06);
    k.deco(0.42, 0.42, 0.12, m.band, 0, 2.95, 0.48, { rz: 0.785 });
    k.off(0.95, 0.95, 0.9, '#f0c49a', 0, 3.32, 0);
    k.deco(0.26, 0.22, 0.2, '#e3a97c', 0, 3.72, 0.5);
    for (const side of both) {
      k.deco(0.44, 0.2, 0.16, m.tash, side * 0.24, 3.56, 0.5, { rz: side * -0.25 });
      k.deco(0.16, 0.16, 0.12, m.tash, side * 0.5, 3.68, 0.48);
      k.deco(0.14, 0.15, 0.04, INK, side * 0.22, 3.94, 0.46);
      k.deco(0.3, 0.09, 0.08, m.tash, side * 0.22, 4.1, 0.47, { rz: side * -0.2 });
      k.deco(0.14, 0.14, 0.05, STEEL, side * 0.49, 3.5, 0, { ry: 1.571 });
    }
    // A hat that can be told from the plane.
    disc(k, 0, 4.24, 0, 1.18, 0.14, m.hat);
    for (const side of both) {
      k.deco(0.3, 0.16, 1.6, m.hat, side * 1.08, 4.32, 0, { rz: side * 0.5 });
    }
    k.off(1.02, 0.62, 1, m.hat, 0, 4.36, 0);
    k.deco(1.08, 0.18, 1.06, m.band, 0, 4.4, 0);
    for (const side of both) k.deco(0.36, 0.2, 0.92, m.hat, side * 0.32, 4.94, 0);
    // Where the two halves of him were pressed together, and where the key goes in.
    k.deco(0.03, 1.4, 0.98, STEEL, 0.71, 1.86, 0);
    k.deco(0.03, 1.4, 0.98, STEEL, -0.71, 1.86, 0);
    k.deco(0.5, 0.5, 0.1, STEEL, 0, 2.2, -0.52);
    k.deco(0.2, 0.2, 0.3, GOLD, 0, 2.35, -0.66);
  });
}

/** One of the town, much smaller but wound the same way: `y` is what they sit on. */
function townsman(k: Kit, [x, y, z]: P3, c: string, hat: string, tall: number) {
  k.off(0.5, 0.62, 0.36, c, x, y, z);
  k.deco(0.38, 0.36, 0.34, '#f0c49a', x, y + 0.62, z);
  for (const side of both) {
    k.deco(0.05, 0.06, 0.03, INK, x + side * 0.09, y + 0.8, z + 0.175);
    k.deco(0.17, 0.16, 0.5, NAVY, x + side * 0.13, y, z + 0.34);
    k.deco(0.17, 0.42, 0.16, NAVY, x + side * 0.13, y - 0.4, z + 0.52);
  }
  k.deco(tall ? 0.52 : 0.74, 0.07, tall ? 0.5 : 0.7, hat, x, y + 0.96, z);
  k.deco(0.36, tall || 0.2, 0.34, hat, x, y + 1, z);
  k.deco(0.05, 0.3, 0.3, GOLD, x, y + 0.2, z - 0.28);
  k.deco(0.05, 0.05, 0.16, GOLD, x, y + 0.32, z - 0.2);
}

/** The ten paces each of them took, painted out so that nobody could say. */
function paces(k: Kit) {
  const middle = (MEN[0].x + MEN[1].x) / 2;
  k.deco(0.12, 0.03, 3, WHITE, middle, G, Z);
  for (const side of both) {
    for (let i = 0; i < 6; i++)
      k.deco(
        0.42,
        0.03,
        0.2,
        i % 2 ? '#fff3dc' : '#f7e3bd',
        middle + side * (0.75 + i * 0.56),
        G,
        Z + (i % 2 ? 0.22 : -0.22),
      );
  }
}

/** The clock, which has two faces so that there can be no argument. */
function clock(k: Kit) {
  turned(
    k,
    CLOCK[0],
    G,
    CLOCK[2],
    [
      [0.6, 0.3, TIMBER],
      [0.42, 0.25, GOLD],
      [0.18, 2.6, NAVY],
      [0.34, 0.2, GOLD],
    ],
    NAVY,
  );
  k.off(2, 2, 0.5, NAVY, CLOCK[0], G + 3.35, CLOCK[2]);
  k.off(1.5, 2.5, 0.48, NAVY, CLOCK[0], G + 3.1, CLOCK[2]);
  k.off(2.5, 1.5, 0.48, NAVY, CLOCK[0], G + 3.6, CLOCK[2]);
  for (const side of both) {
    const z = CLOCK[2] + side * 0.26;
    k.deco(1.75, 1.75, 0.06, CREAM, CLOCK[0], G + 3.48, z);
    k.deco(2.15, 1.25, 0.05, CREAM, CLOCK[0], G + 3.73, z);
    k.deco(1.25, 2.15, 0.05, CREAM, CLOCK[0], G + 3.28, z);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const t = i % 3 ? 0.1 : 0.17;
      k.deco(
        t,
        t,
        0.05,
        i ? INK : RED,
        CLOCK[0] + Math.sin(a) * 0.92,
        G + 4.35 + Math.cos(a) * 0.92 - t / 2,
        z + side * 0.03,
      );
    }
  }
  k.off(1.9, 0.2, 0.8, GOLD, CLOCK[0], G + 5.5, CLOCK[2]);
  k.deco(0.5, 0.36, 0.44, GOLD, CLOCK[0], G + 5.7, CLOCK[2]);
}

/** A buzzard on top of it, in a black tie, with a tape measure. */
function buzzard(k: Kit) {
  k.placed(CLOCK[0], G + 6.05, CLOCK[2], 0, () => {
    k.deco(0.5, 0.62, 0.6, '#3d3848', 0, 0.12, 0);
    k.deco(0.6, 0.3, 0.4, WHITE, 0, 0.62, 0.02);
    k.deco(0.22, 0.4, 0.2, '#f0a09a', 0, 0.75, 0.16, { rx: 0.5 });
    k.deco(0.3, 0.28, 0.32, '#f0a09a', 0, 1.02, 0.32);
    k.deco(0.1, 0.18, 0.26, GOLD, 0, 1, 0.56);
    for (const side of both) {
      k.deco(0.05, 0.06, 0.05, INK, side * 0.15, 1.16, 0.4);
      k.deco(0.14, 0.6, 0.6, '#4c4658', side * 0.3, 0.14, -0.05, { rz: side * -0.12 });
      k.deco(0.07, 0.14, 0.16, GOLD, side * 0.13, 0, 0.12);
    }
    k.deco(0.34, 0.12, 0.34, INK, 0, 1.3, 0.3);
    k.deco(0.26, 0.3, 0.26, INK, 0, 1.38, 0.3);
    k.deco(0.07, 1.15, 0.03, GOLD, 0.24, -0.95, 0.42);
    for (let i = 0; i < 5; i++) k.deco(0.08, 0.025, 0.035, INK, 0.24, -0.85 + i * 0.22, 0.425);
  });
}

/** The stand, three high, with a way under it, and who came. */
function stand(k: Kit) {
  k.placed(STAND[0], G, STAND[2], 0, () => {
    for (let i = 0; i < 3; i++) {
      const y = 0.5 + i * 0.5;
      const z = 1.1 - i * 0.95;
      k.box(5.6, 0.12, 0.98, PLANK, 0, y - 0.12, z);
      k.deco(5.62, 0.04, 0.06, TIMBER, 0, y - 0.1, z + 0.48);
    }
    for (const side of both) {
      k.off(0.14, 1.38, 0.14, TIMBER, side * 2.7, 0, -1.2);
      k.off(0.14, 0.88, 0.14, TIMBER, side * 2.7, 0, -0.25);
      k.off(0.14, 0.4, 0.14, TIMBER, side * 2.7, 0, 1.1);
      rod(k, [side * 2.7, 0, 1.2], [side * 2.7, 1.4, -1.25], 0.1, TIMBER);
      k.off(0.14, 2.7, 0.14, TIMBER, side * 2.7, 1.5, -1.25);
    }
    k.off(5.6, 0.7, 0.08, PLANK, 0, 1.5, -1.3);
    pennants(k, [-2.7, 4.1, -1.25], [2.7, 4.1, -1.25], 0.5, 0.7, [RED, WHITE, NAVY]);
    townsman(k, [-1.8, 1.5, -0.8], TEAL, INK, 0.42);
    townsman(k, [-0.6, 1.5, -0.8], PINK, '#e9c46a', 0);
    townsman(k, [1.7, 1.5, -0.8], '#8a7bb0', TIMBER, 0);
    townsman(k, [0.6, 1, 0.12], RED, CREAM, 0);
    townsman(k, [-1.5, 1, 0.12], GOLD, NAVY, 0.34);
    k.deco(0.26, 0.34, 0.26, WHITE, 0.02, 1, 0.25);
    k.deco(0.27, 0.34, 0.09, RED, 0.02, 1, 0.25);
    k.deco(0.3, 0.14, 0.3, GOLD, 0.02, 1.32, 0.25);
  });
}

/** What to be behind when it starts. */
function bales(k: Kit) {
  for (const [x, z, w, d, h] of [
    [17.6, 176.4, 1.7, 0.9, 0.9],
    [18.6, 176.4, 0.9, 0.9, 1.7],
    [21.8, 183, 1.8, 0.9, 0.9],
    [16.2, 183.9, 0.9, 1.8, 0.9],
    [28.2, 177.5, 0.9, 1.7, 1],
    [21.4, 175.8, 1.7, 0.9, 0.9],
  ] as const) {
    k.off(w, h, d, '#dcb850', x, G, z);
    for (const u of [-0.28, 0.28])
      k.deco(
        w > d ? 0.06 : w + 0.03,
        h + 0.02,
        w > d ? d + 0.03 : 0.06,
        '#a9803a',
        x + (w > d ? u * w : 0),
        G,
        z + (w > d ? 0 : u * d),
      );
  }
}

/** A board with the odds. */
function odds(k: Kit) {
  k.placed(22.6, G, 174.2, 0, () => {
    for (const side of both) k.off(0.12, 2.5, 0.12, TIMBER, side * 1.1, 0, 0);
    k.off(2.4, 1.6, 0.1, '#3a4a44', 0, 0.8, 0.02);
    k.deco(2.5, 0.12, 0.14, PLANK, 0, 0.72, 0.02);
    k.deco(2.5, 0.12, 0.14, PLANK, 0, 2.38, 0.02);
    word(k, 'HIGH NOON', 0, 2.1, 0.1, 0.055, GOLD);
    word(k, 'WHITE 2 TO 1', 0, 1.6, 0.1, 0.05, WHITE);
    word(k, 'BLACK 2 TO 1', 0, 1.15, 0.1, 0.05, WHITE);
  });
}

/** And a box each, which is only sensible. */
function boxes(k: Kit) {
  for (const [i, m] of MEN.entries()) {
    const x = m.x + (i ? 2.4 : -0.4);
    const z = Z + (i ? 4.4 : -3.9);
    k.off(0.72, 0.42, 1.9, PLANK, x, G, z);
    k.deco(0.95, 0.42, 1, PLANK, x, G, z - 0.3);
    k.deco(0.98, 0.1, 1.95, TIMBER, x + (i ? 0.05 : -0.2), G + 0.42, z, { ry: i ? 0 : 0.18 });
    k.deco(0.12, 0.03, 0.8, GOLD, x + (i ? 0.05 : -0.2), G + 0.52, z - 0.1);
    k.deco(0.4, 0.03, 0.12, GOLD, x + (i ? 0.05 : -0.2), G + 0.52, z - 0.25);
  }
}

function build(k: Kit) {
  for (const m of MEN) man(k, m);
  paces(k);
  clock(k);
  buzzard(k);
  stand(k);
  bales(k);
  odds(k);
  boxes(k);
}

/**
 * His right arm, with what is in it. `up` goes from 0, at his hip, to 1, straight out, and `flag` is how much of the
 * flag has come out.
 */
function gun(r: Rig, m: (typeof MEN)[number], up: number, flag: number, shake: number) {
  r.push()
    .move(-0.9, 2.95, 0)
    .rx(-0.12 - up * 1.45 + shake)
    .rz(-0.16 * (1 - up))
    .up(0.4, 0.85, 0.44, m.shirt, 0, -0.85, 0)
    .box(0.44, 0.16, 0.48, m.band, 0, -0.86, 0)
    .up(0.34, 0.5, 0.36, m.shirt, 0, -1.38, 0)
    .box(0.34, 0.3, 0.36, CREAM, 0, -1.5, 0);
  // The gun points the way the arm does.
  r.box(0.16, 0.34, 0.2, TIMBER, 0, -1.62, -0.14)
    .box(0.18, 0.75, 0.2, '#6d7480', 0, -1.9, 0.02)
    .box(0.26, 0.26, 0.28, '#8b909c', 0, -1.72, 0.02);
  if (flag > 0) {
    r.box(0.05, 0.9 * flag, 0.05, PLANK, 0, -2.25 - 0.45 * flag, 0.02);
    if (flag > 0.5) {
      const open = (flag - 0.5) * 2;
      r.push()
        .move(0, -2.75, 0.02)
        .ry(Math.PI / 2)
        .rz(Math.PI / 2)
        .box(1.05, 0.72 * open, 0.05, WHITE, 0.1, -0.4 * open, 0);
      if (open > 0.8) {
        for (const side of both) {
          for (const [a, b, w, h] of BANG) r.box(w, h, 0.02, RED, 0.1 + side * a, -0.4 + b, side * 0.035);
        }
      }
      r.pop();
    }
  }
  r.pop();
}

/** The word on it, in as few boxes as it can be read in: each its middle, width and height. */
const BANG: readonly (readonly [number, number, number, number])[] = [
  [-0.41, 0, 0.05, 0.3],
  [-0.34, 0.13, 0.13, 0.05],
  [-0.34, 0, 0.13, 0.05],
  [-0.34, -0.13, 0.13, 0.05],
  [-0.28, 0.065, 0.05, 0.1],
  [-0.28, -0.065, 0.05, 0.1],
  [-0.18, -0.02, 0.05, 0.27],
  [-0.05, -0.02, 0.05, 0.27],
  [-0.115, 0.13, 0.12, 0.05],
  [-0.115, 0, 0.12, 0.05],
  [0.06, 0, 0.05, 0.3],
  [0.19, 0, 0.05, 0.3],
  [0.125, 0.02, 0.05, 0.16],
  [0.3, 0, 0.05, 0.3],
  [0.37, 0.13, 0.14, 0.05],
  [0.37, -0.13, 0.14, 0.05],
  [0.42, -0.06, 0.05, 0.12],
  [0.39, -0.02, 0.08, 0.05],
];
export const duel: State = {
  id: 'duel',
  at: [19.5, G, Z],
  r: 16,
  build,
  on: d => (d.weather === 'storm' ? 0.4 : 1),
  finds: [
    [19.4, G, 177.6, ['sniper', 'pistol', 'blunderbuss']],
    [STAND[0] + 1.2, G, STAND[2] - 1.9, ['grenades', 'smoke', 'boots']],
    [MEN[0].x - 0.2, G, Z + 2.4, ['radar', 'smock', 'grenades']],
  ],
  answers: MEN.map(m => ({ at: [m.x, G + 2.8, Z] as P3, r: 2, sound: ratchet, lasts: 2 })),
  hums: [
    { at: [CLOCK[0], G + 4.4, CLOCK[2]], every: [1, 1], far: 24, loud: 0.5, sound: tick },
    { at: [CLOCK[0], G + 5.6, CLOCK[2]], every: [ROUND, ROUND], far: 55, loud: 0.8, sound: chime },
  ],
  draw(r, t, since) {
    const at = t % ROUND;
    const drawn = at > NOON && at < ROUND - 1.6;
    const q = at - NOON;
    MEN.forEach((m, i) => {
      // Whichever of them has been hit is out of true for a moment, and wound up tighter.
      const hit = since(i);
      const odd = hit < 2 ? Math.sin(hit * 26) * 0.12 * (1 - hit / 2) : 0;
      const slow = i === (Math.floor(t / ROUND) & 1) ? 0.16 : 0;
      const up = drawn ? Math.min(1, Math.max(0, (q - slow) * 7)) : at < NOON ? 0 : Math.max(0, 1 - (at - ROUND + 1.6));
      const itch = at > NOON - 5 && at < NOON ? Math.sin(t * 24) * 0.05 : 0;
      r.push()
        .move(m.x, G, Z)
        .ry((-m.turn * Math.PI) / 2)
        .rz(odd);
      gun(r, m, up, drawn ? Math.min(1, Math.max(0, (q - slow - 0.2) * 5)) : 0, itch);
      r.push()
        .move(0.9, 2.95, 0)
        .rx(-0.12 + (hit < 2 ? -hit * 0.4 : 0))
        .rz(0.2)
        .up(0.4, 0.85, 0.44, m.shirt, 0, -0.85, 0)
        .box(0.44, 0.16, 0.48, m.band, 0, -0.86, 0)
        .up(0.34, 0.5, 0.36, m.shirt, 0, -1.38, 0)
        .box(0.34, 0.3, 0.36, CREAM, 0, -1.5, 0)
        .pop();
      // The key: slowly down, and quickly when he draws or is hit.
      r.push()
        .move(0, 2.45, -0.95)
        .rz(t * 0.9 + (hit < 2 ? hit * 9 : 0) + (drawn ? q * 6 : 0))
        .box(0.16, 0.16, 0.5, GOLD, 0, 0, 0.15);
      for (const side of both)
        r.box(0.62, 0.14, 0.14, GOLD, side * 0.46, 0.26, -0.1)
          .box(0.62, 0.14, 0.14, GOLD, side * 0.46, -0.26, -0.1)
          .box(0.14, 0.66, 0.14, GOLD, side * 0.76, 0, -0.1);
      r.pop().pop();
    });
    // Five minutes to, and then it is.
    const m =
      -Math.max(0, 1 - at / NOON) * 2.4 * (at < ROUND - 1.6 ? 1 : 0) -
      (at >= ROUND - 1.6 ? (at - ROUND + 1.6) * 1.5 : 0);
    for (const side of both)
      r.push()
        .move(CLOCK[0], G + 4.35, CLOCK[2] + side * 0.36)
        .push()
        .rz(-m * side)
        .up(0.09, 0.86, 0.04, INK, 0, -0.1, 0)
        .pop()
        .rz((-m * side) / 12)
        .up(0.13, 0.56, 0.04, INK, 0, -0.06, 0)
        .box(0.18, 0.18, 0.06, RED)
        .pop();
  },
};
