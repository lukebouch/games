// Carnival at Boardwalk Park. The dragon is out: twenty metres of silk and paper, held up on poles over whoever wants
// to walk through it, with lanterns strung over the midway and paper in the air.
import type { Kit } from '../../../../engine/kit.ts';
import type { Rig } from '../../../../kit/three/rig.ts';
import { word } from '../../../../engine/pieces/parts.ts';
import {
  BULB,
  CREAM,
  GAY,
  GOLD,
  INK,
  NAVY,
  PINK,
  PLANK,
  RED,
  SKY,
  TEAL,
  WHITE,
  both,
  bulbs,
  disc,
  pennants,
  fling,
  rod,
  turned,
  type P3,
} from '../../visitors/models/parts.ts';
import type { State } from '../state.ts';
import { shade } from '../shapes.ts';
import { drums, roar } from '../sounds.ts';

const GROUND = 1.5;
const JADE = '#1fa878';
const JADE2 = '#15916a';
const SILK = '#e2483d';
/**
 * The dragon's back, from its neck to its tail: where each hoop of it stands, how high its top is, and how wide it is.
 * It goes east down the midway, in humps.
 */
const BACK = Array.from({ length: 22 }, (_, i) => {
  const u = i / 21;
  return {
    x: 143.4 + i * 1.12,
    z: 170.35 + Math.sin(i * 0.62) * 0.75,
    top: GROUND + 3.15 + Math.sin(i * 0.95 + 0.6) * 0.42 - (u > 0.75 ? (u - 0.75) * 5 : 0),
    w: 2.7 * (u < 0.7 ? 1 : 1 - (u - 0.7) * 2.1),
  };
});
/** Its head, held up in front of it and drawn as it is waved about. */
const HEAD: P3 = [140.6, GROUND + 3.1, 170.3];
/** The drum it goes along to, and two tubs of paper with a string to pull. */
const DRUM: P3 = [148.4, GROUND, 163.8];
const TUBS: readonly P3[] = [
  [137.2, GROUND, 164.6],
  [178.6, GROUND, 168.6],
];
/** Poles with lines of lanterns between them, over the midway. */
const POLES: readonly (readonly [x: number, z: number])[] = [
  [139.6, 164.2],
  [152.8, 164.9],
  [168.8, 166.4],
  [181.2, 168.2],
  [138.4, 174.4],
  [152.6, 174.6],
];

function dragon(k: Kit) {
  BACK.forEach(({ x, z, top, w }, i) => {
    const c = i % 2 ? JADE : JADE2;
    const step = 1.18;
    const h = 0.95 - (i > 15 ? (i - 15) * 0.05 : 0);
    const side = Math.max(0.9, top - GROUND - 1.35 - h);
    // The top is held up well over anybody's head. Its sides come down to about their waist, and are only cloth.
    k.off(step, 0.3, w * 0.62, c, x, top - 0.3, z);
    for (const side of both) k.off(step, 0.42, w * 0.22, shade(c, -0.06), x, top - 0.52, z + side * w * 0.4);
    for (const s of both) {
      for (let j = 0; j < 2; j++)
        k.deco(
          step * 0.52,
          side * (j ? 0.94 : 1),
          0.07,
          j ? GOLD : SILK,
          x - step / 4 + (j * step) / 2,
          top - 0.5 - side * (j ? 0.94 : 1),
          z + s * (w * 0.5 + (j ? 0.01 : -0.02)),
          { breeze: [0.55, 0] },
        );
      k.deco(step * 0.98, 0.14, 0.1, GOLD, x, top - 0.6, z + s * w * 0.51);
      if (i % 2) k.deco(0.5, 0.34, 0.06, '#7be0b4', x, top - 0.42, z + s * w * 0.512);
    }
    // Spines, and scales down its back.
    k.deco(0.62, 0.5, 0.12, SILK, x, top - 0.02, z, { rz: 0.785 });
    k.deco(0.36, 0.4, 0.14, GOLD, x, top + 0.02, z, { rz: 0.785 });
    for (const side of both) k.deco(0.42, 0.04, 0.42, '#5fd6a4', x + 0.2, top, z + side * w * 0.2, { ry: 0.785 });
    // Every third hoop has a pole, and somebody in good boots on the end of it.
    if (i % 3 === 1 && i < 20) {
      k.off(0.1, top - GROUND - 1, 0.1, PLANK, x, GROUND + 0.85, z);
      const n = (i / 3) | 0;
      const t = GAY[n % 6];
      for (const side of both) {
        k.deco(0.17, 0.62, 0.19, NAVY, x + side * 0.13, GROUND + 0.12, z + side * 0.12, { rx: side * 0.22 });
        k.deco(0.2, 0.16, 0.36, INK, x + side * 0.13, GROUND, z + side * 0.2 - 0.03);
      }
      k.deco(0.5, 0.6, 0.34, t, x, GROUND + 0.68, z);
      k.deco(0.12, 0.12, 0.44, '#f0c49a', x, GROUND + 1.2, z);
    }
  });
  // All of that is one thing to hide in, as far as robots are concerned.
  for (const side of both) k.veil(16.5, 2.1, 0.85, SILK, 151.4, GROUND + 0.7, 170.35 + side * 0.95, { hide: true });
  const e = BACK[21];
  for (const [dx, dy, r, c] of [
    [0.8, -0.1, 0.4, GOLD],
    [1.2, 0.25, 0.9, SILK],
    [1.35, -0.45, -0.3, GOLD],
    [1.75, 0.05, 0.3, SILK],
  ] as const)
    k.deco(0.9, 0.3, 0.16, c, e.x + dx, e.top - 0.4 + dy, e.z, { rz: r, breeze: 0.4 });
}

/** A line of bulbs from one pole to another, with paper lanterns on it. */
function lanternLine(k: Kit, a: number, b: number, every = 1.1) {
  const from: P3 = [POLES[a][0], GROUND + 4.9, POLES[a][1]];
  const to: P3 = [POLES[b][0], GROUND + 4.9, POLES[b][1]];
  bulbs(k, from, to, 0.6, every, [BULB, '#ff8f7a', '#ffe08a', '#8fe0ff', '#c8f08a']);
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const spaces = Math.max(2, Math.round(long / 2.6));
  for (let i = 1; i < spaces; i++) {
    const u = i / spaces;
    const x = from[0] + (to[0] - from[0]) * u;
    const z = from[2] + (to[2] - from[2]) * u;
    const y = from[1] - 2.4 * u * (1 - u) - 0.25;
    const c = ['#ff6f5a', '#ffd15a', '#5ad0c0', '#ff9fc0'][i % 4];
    k.deco(0.62, 0.74, 0.62, c, x, y - 0.8, z, { glow: true, breeze: 0.3 });
    k.deco(0.76, 0.42, 0.76, c, x, y - 0.64, z, { glow: true, breeze: 0.3 });
    k.deco(0.42, 0.09, 0.42, INK, x, y - 0.08, z, { breeze: 0.3 });
    k.deco(0.42, 0.09, 0.42, INK, x, y - 0.88, z, { breeze: 0.3 });
  }
}

/** Lights over the way it goes, with paper lanterns on every other one. */
function poles(k: Kit) {
  for (const [i, [x, z]] of POLES.entries()) {
    k.off(0.18, 5, 0.18, NAVY, x, GROUND, z);
    turned(
      k,
      x,
      GROUND,
      z,
      [
        [0.38, 0.3, GOLD],
        [0.24, 0.2, NAVY],
      ],
      GOLD,
    );
    k.deco(0.44, 0.44, 0.44, GOLD, x, GROUND + 5, z, { ry: 0.785 });
    for (let j = 0; j < 5; j++) k.deco(0.21, 0.16, 0.21, j % 2 ? GOLD : RED, x, GROUND + 1 + j * 0.8, z);
    if (i % 2) k.lamps.push({ x, y: GROUND + 4.4, z: z + 1.4, i: 20, night: true });
  }
}

function lights(k: Kit) {
  lanternLine(k, 0, 1);
  lanternLine(k, 1, 2);
  lanternLine(k, 2, 3);
  lanternLine(k, 4, 5);
  lanternLine(k, 0, 4);
  lanternLine(k, 1, 5);
  lanternLine(k, 4, 1);
}

/** The big drum on its cart, that it is all in time to. */
function drumCart(k: Kit) {
  k.placed(DRUM[0], GROUND, DRUM[2], 0, () => {
    k.box(2.6, 0.2, 1.7, PLANK, 0, 0.5, 0);
    for (const side of both) {
      for (const t of both) {
        k.deco(0.62, 0.62, 0.14, RED, side * 0.95, 0.02, t * 0.92);
        k.deco(0.62, 0.62, 0.13, RED, side * 0.95, 0.02, t * 0.92, { rz: 0.785 });
        k.deco(0.2, 0.2, 0.18, GOLD, side * 0.95, 0.23, t * 0.93);
      }
    }
    k.deco(1.3, 0.12, 0.12, PLANK, 1.8, 0.52, 0.5, { rz: -0.2 });
    k.deco(1.3, 0.12, 0.12, PLANK, 1.8, 0.52, -0.5, { rz: -0.2 });
    for (const [w, h, y] of [
      [1.2, 1.8, 0.8],
      [1.8, 1.1, 1.15],
    ]) {
      k.off(w, h, 1.1, RED, -0.2, y, 0);
      for (const side of both) {
        k.deco(w * 0.94, h * 0.94, 0.06, CREAM, -0.2, y + h * 0.03, side * 0.56);
      }
    }
    for (const side of both) {
      k.deco(0.62, 0.62, 0.04, SILK, -0.2, 1.4, side * 0.6, { rz: 0.785 });
      k.deco(0.34, 0.34, 0.05, GOLD, -0.2, 1.54, side * 0.61);
    }
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785 + 0.39;
      for (const side of both)
        k.deco(0.1, 0.1, 0.05, GOLD, -0.2 + Math.cos(a) * 0.86, 1.65 + Math.sin(a) * 0.86, side * 0.5);
    }
  });
}

/** Tubs that go off, and what has come out of them so far. */
function tubs(k: Kit) {
  for (const [i, [x, , z]] of TUBS.entries()) {
    turned(
      k,
      x,
      GROUND,
      z,
      [
        [0.8, 0.2, NAVY],
        [0.62, 0.9, i ? TEAL : PINK],
        [0.72, 0.16, GOLD],
      ],
      GOLD,
    );
    for (let j = 0; j < 6; j++)
      k.deco(0.24, 0.24, 0.03, WHITE, x + Math.cos(j * 1.05) * 0.63, GROUND + 0.5, z + Math.sin(j * 1.05) * 0.63, {
        ry: -j * 1.05 + 1.57,
      });
  }
}

/** Paper all over the midway. */
function litter(k: Kit) {
  for (let i = 0; i < 150; i++) {
    const x = 136 + ((i * 0.618) % 1) * 47;
    const z = 164.6 + ((i * 0.377) % 1) * 8;
    k.deco(0.15, 0.02, 0.1, GAY[i % 6], x, GROUND, z, { ry: i });
  }
}

/**
 * A gate at the west end for it to have come in by, with its name over the top, and one of its spare heads by the drum.
 */
function gate(k: Kit) {
  k.placed(134.6, GROUND, 170.2, 1, () => {
    for (const side of both) {
      k.off(0.6, 4.4, 0.6, RED, side * 3.4, 0, 0);
      k.deco(0.72, 0.3, 0.72, GOLD, side * 3.4, 0, 0);
      k.deco(0.72, 0.24, 0.72, GOLD, side * 3.4, 3.2, 0);
      for (let i = 0; i < 4; i++) k.deco(0.66, 0.14, 0.66, GOLD, side * 3.4, 0.8 + i * 0.6, 0);
      k.deco(0.8, 0.95, 0.8, '#ff6f5a', side * 2.5, 2.7, 0, { glow: true, breeze: 0.2 });
      k.deco(0.5, 0.1, 0.5, INK, side * 2.5, 3.65, 0);
    }
    k.off(8.6, 0.5, 0.8, RED, 0, 4.4, 0);
    k.off(9.4, 0.3, 1.5, JADE, 0, 4.9, 0);
    k.off(8, 0.3, 1.1, JADE2, 0, 5.2, 0);
    for (const side of both) {
      k.deco(1, 0.24, 1.3, JADE, side * 4.9, 5.05, 0, { rz: side * 0.5 });
      k.deco(0.4, 0.4, 0.4, GOLD, side * 5.3, 5.4, 0, { ry: 0.785 });
    }
    k.off(4.6, 0.95, 0.2, NAVY, 0, 3.45, 0);
    k.deco(4.8, 0.12, 0.26, GOLD, 0, 3.4, 0);
    word(k, 'CARNIVAL', 0, 4.0, 0.13, 0.115, GOLD);
    word(k, 'CARNIVAL', 0, 4.0, -0.13, 0.115, GOLD, -1);
  });
  pennants(k, [134.6, GROUND + 5.6, 166.6], [139.6, GROUND + 5, 164.2], 0.3, 0.8);
}

/** Paper windmills in a row, a stall for them, and a basket of masks. */
function stalls(k: Kit) {
  for (let i = 0; i < 4; i++) {
    const x = 172.4 + i * 1.7;
    const z = 171.3;
    k.deco(0.08, 1.5, 0.08, WHITE, x, GROUND, z);
    disc(k, x, GROUND, z, 0.24, 0.14, GAY[i], { deco: true });
  }
  k.off(1.1, 0.6, 0.8, PLANK, 156.6, GROUND, 173.4);
  for (const [i, c] of [RED, WHITE, GOLD].entries()) {
    k.deco(0.32, 0.36, 0.1, c, 156.3 + i * 0.32, GROUND + 0.6, 173.4, { rx: -0.3 });
    for (const side of both) k.deco(0.06, 0.06, 0.03, INK, 156.3 + i * 0.32 + side * 0.08, GROUND + 0.8, 173.42);
  }
  rod(k, [157.6, GROUND, 173.2], [157.6, GROUND + 1.9, 173.2], 0.06, PLANK);
  k.deco(0.6, 0.6, 0.05, SKY, 157.6, GROUND + 1.7, 173.2, { rz: 0.785 });
}

function build(k: Kit) {
  dragon(k);
  poles(k);
  lights(k);
  drumCart(k);
  tubs(k);
  litter(k);
  gate(k);
  stalls(k);
}

/** Its head goes up and over from side to side, and its jaw goes with it. */
function dragonHead(r: Rig, t: number, sway: 0 | 1, cross: boolean, beat: number) {
  r.push()
    .move(HEAD[0], HEAD[1] + Math.sin(t * 1.96) * 0.35 * sway, HEAD[2] + Math.sin(t * 0.98) * 0.5 * sway)
    .ry(Math.PI / 2 + Math.sin(t * 0.98) * 0.45 * sway)
    .rx(cross ? -0.3 : Math.sin(t * 1.96) * 0.14)
    .rz(Math.sin(t * 1.4) * 0.1 * sway)
    .scale(1.25);
  r.box(1.7, 0.9, 1.5, JADE, 0, 0.1, 0)
    .box(1.5, 1.15, 1.2, JADE, 0, 0.15, 0.1)
    .box(1.25, 0.5, 1.1, JADE2, 0, -0.02, -1.15)
    .box(1.35, 0.3, 0.3, '#7be0b4', 0, 0.28, -1.6)
    .box(1.36, 0.12, 1.2, SILK, 0, -0.3, -1.15);
  for (const side of both) {
    r.box(0.3, 0.22, 0.2, INK, side * 0.36, 0.3, -1.68);
    r.push()
      .move(side * 0.55, 0.72, -0.5)
      .box(0.62, 0.62, 0.5, GOLD, 0, 0, 0)
      .box(0.5, 0.5, 0.3, WHITE, 0, 0.02, -0.18)
      .box(0.22, cross ? 0.12 : 0.3, 0.1, INK, 0, 0, -0.34)
      .box(0.7, 0.16, 0.6, SILK, 0, 0.36, -0.02)
      .pop();
    r.push()
      .move(side * 0.5, 0.75, 0.45)
      .rz(side * -0.45)
      .rx(0.5)
      .up(0.24, 1.15, 0.24, GOLD, 0, 0, 0)
      .up(0.18, 0.55, 0.18, CREAM, 0, 1.1, 0)
      .pop();
    r.push()
      .move(side * 0.95, 0.1, 0.3)
      .rz(side * (0.35 + Math.sin(t * 3 + side) * 0.15))
      .up(0.14, 0.9, 0.9, SILK, side * 0.1, -0.2, 0)
      .pop();
    r.push()
      .move(side * 0.5, 0.05, -1.75)
      .rz(side * (0.9 + Math.sin(t * 2.2) * 0.25))
      .box(1.5, 0.07, 0.07, GOLD, side * 0.7, 0, 0)
      .pop();
    for (let i = 0; i < 3; i++) r.up(0.14, 0.24, 0.12, WHITE, side * 0.5, -0.52, -0.75 - i * 0.4);
  }
  for (let i = 0; i < 5; i++)
    r.push()
      .move(-0.7 + i * 0.35, 0.35, 0.85)
      .rx(0.6 + Math.sin(t * 4 + i) * 0.12)
      .box(0.3, 0.12, 0.9, i % 2 ? GOLD : SILK, 0, 0, 0.35)
      .pop();
  r.push()
    .move(0, -0.34, -0.5)
    .rx(cross ? 0.62 : 0.12 + beat * 0.3)
    .box(1.15, 0.24, 1.55, JADE2, 0, -0.2, -0.65)
    .box(0.95, 0.1, 1.3, '#c9343f', 0, -0.08, -0.62);
  for (const side of both) r.up(0.12, 0.2, 0.12, WHITE, side * 0.45, -0.1, -1.3);
  for (let i = 0; i < 3; i++)
    r.push()
      .move(-0.25 + i * 0.25, -0.3, -1.3)
      .rx(0.3)
      .box(0.16, 0.6, 0.12, WHITE, 0, -0.25, 0)
      .pop();
  r.pop().pop();
}

/** Its bearer, who can't see where it is going. Nor has anybody asked. */
function bearer(r: Rig, t: number) {
  r.push()
    .move(HEAD[0] + 0.3, GROUND, HEAD[2])
    .up(0.12, HEAD[1] - GROUND - 0.6, 0.12, PLANK, 0, 0.7, 0)
    .up(0.5, 0.62, 0.36, GOLD, 0, 0.7, 0)
    .up(0.34, 0.32, 0.34, '#f0c49a', 0, 1.34, 0);
  for (const side of both)
    r.up(0.2, 0.62, 0.18, NAVY, Math.sin(t * 3.93) * side * 0.12, 0.08, side * 0.14).up(
      0.34,
      0.14,
      0.2,
      INK,
      Math.sin(t * 3.93) * side * 0.12 - 0.05,
      0,
      side * 0.14,
    );
  r.pop();
}

/**
 * What it had to say about that was mostly paper, and the tubs say the same now and then without being asked.
 * `cross` is the seconds since it was made so.
 */
function paper(r: Rig, t: number, cross: number | null, ex: number, ez: number) {
  if (cross !== null) burst(r, HEAD[0] - 2.4, HEAD[1] - 0.4, HEAD[2], cross, ROARED);
  if (Math.hypot(ex - 156, ez - 168) < 90) {
    for (const [i, [x, , z]] of TUBS.entries()) {
      const s = (t + i * 4.5) % 9;
      if (s < 5) burst(r, x, GROUND + 1.3, z, s, FROM_TUB);
    }
  }
}

function windmills(r: Rig, t: number) {
  for (let i = 0; i < 4; i++) {
    r.push()
      .move(172.4 + i * 1.7, GROUND + 1.5, 171.42)
      .rz(t * (2.2 + i * 0.5));
    for (let j = 0; j < 4; j++)
      r.push()
        .rz((j * Math.PI) / 2)
        .box(0.28, 0.42, 0.04, j % 2 ? WHITE : GAY[i], 0.12, 0.26, 0)
        .pop();
    r.pop();
  }
}

/** Sticks for the drum. */
function drumsticks(r: Rig, t: number) {
  for (const side of both)
    r.push()
      .move(DRUM[0] - 0.2 + side * 0.3, GROUND + 2.5, DRUM[2] + 1.1)
      .rx(-0.4 - 0.55 * Math.max(0, Math.sin(t * 7.86 + (side > 0 ? 0 : Math.PI))))
      .box(0.09, 0.09, 0.9, PLANK, 0, 0, 0)
      .box(0.2, 0.2, 0.2, WHITE, 0, 0, -0.45)
      .pop();
}

/** Paper thrown out: how fast it goes up, how wide, how many bits, and how fast it blows east. */
type Burst = { up: number; wide: number; many: number; east: number };
const ROARED: Burst = { up: 4, wide: 3.4, many: 44, east: -1 };
const FROM_TUB: Burst = { up: 7.5, wide: 2.6, many: 34, east: 0 };

function burst(r: Rig, x: number, y: number, z: number, s: number, { up, wide, many, east }: Burst) {
  for (let i = 0; i < many; i++) {
    const [a, b, c] = fling(i, s, up, wide);
    const size = 0.16 * Math.min(1, (6 - s) * 0.6);
    if (size <= 0.01 || y + b <= GROUND) continue;
    r.push()
      .move(x + a + east * s * 1.6, y + b, z + c)
      .ry(i + s * 3)
      .rx(i + s * 4)
      .box(size, 0.02, size * 0.7, GAY[i % 6])
      .pop();
  }
}

export const carnival: State = {
  id: 'carnival',
  at: [156, GROUND, 168.5],
  r: 28,
  build,
  on(d) {
    if (d.weather === 'storm' || d.weather === 'rain') return 0;
    if (d.hour === 'dusk' || d.hour === 'night') return 2;
    return d.season === 'winter' ? 0.5 : 1;
  },
  finds: [
    [155.1, GROUND, 170.6, ['smoke', 'grenades', 'blunderbuss']],
    [DRUM[0] - 1.1, GROUND, DRUM[2] - 1.8, ['smock', 'bubbles', 'duck']],
    [179.8, GROUND, 166.8, ['jets', 'boots', 'grenades']],
  ],
  answers: [
    { at: HEAD, r: 2, sound: roar, lasts: 3 },
    { at: [DRUM[0], GROUND + 1.6, DRUM[2]], r: 1.3, sound: drums, lasts: 1.6 },
  ],
  hums: [{ at: [DRUM[0], GROUND + 1.6, DRUM[2]], every: [3.2, 3.2], far: 60, loud: 0.7, sound: drums }],
  draw(r, t, since, [ex, , ez]) {
    const cross = since(0) < 3;
    const sway = cross ? 0 : 1;
    const beat = Math.max(0, Math.sin(t * 3.93)) ** 6;
    dragonHead(r, t, sway, cross, beat);
    bearer(r, t);
    paper(r, t, cross ? since(0) : null, ex, ez);
    windmills(r, t);
    drumsticks(r, t);
  },
};
