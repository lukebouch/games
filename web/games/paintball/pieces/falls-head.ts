// The rock at each end of Rattlesnake Gulch, and the waterfall that comes over one of them.
import { type Kit, hash } from '../../../engine/kit.ts';
import { FERN, FOAM, SNAG, SPRAY, STRATA, WATER, beam, lit } from '../../../engine/pieces/gulch.ts';
import { BOARD, DARK, IRON, K1, K2, TIMBER, both } from '../../../engine/pieces/parts.ts';
import { choice } from '../../../engine/pieces/piece.ts';
import type { TrackPoint } from '../../../engine/world.ts';
import { trough } from './flume.ts';
import { piece } from './piece.ts';
import { mill } from './stamp-mill.ts';
import { boulder, cliff, crag } from './strata.ts';

const BRIGHT = '#3fd0ff';
const MIST = '#c8f6f6';

/** Two dead snags by the spring and two poles on the brink carry the lanterns here. */
function lanternPosts(k: Kit) {
  for (const [x, z, h, s] of [
    [5, 0.1, 10.6, -1],
    [-5.95, -1, 9.7, 1],
  ]) {
    k.deco(0.26, h - 5, 0.26, SNAG, x, 5, z);
    k.deco(0.14, 0.7, 0.14, SNAG, x, h, z);
    beam(k, [x, h - 1.1, z - 0.1], [x + s * 1.3, h - 0.32, z - 0.1], 0.16, SNAG);
    beam(k, [x, h - 2.4, z], [x - s * 0.8, h - 1.7, z], 0.12, SNAG);
  }
  for (const x of [-1, 9]) k.deco(0.14, 3.1, 0.14, DARK, x, 5, 4.83);
}

/** A spring on top, bubbling up among stones, and a channel to the lip. */
function spring(k: Kit) {
  k.deco(9.8, 0.05, 3.2, WATER, -0.4, 5, -1.4);
  k.deco(1.7, 0.05, 6.9, WATER, 0, 5, 2.85);
  k.deco(1.7, 0.07, 0.5, FOAM, 0, 5, 6.05);
  k.deco(2.6, 0.5, 1.4, K2, 0, 4.5, 5.6);
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + 0.4;
    k.deco(0.6, 0.22 + (i % 3) * 0.08, 0.5, STRATA[i % 4], -0.4 + Math.cos(a) * 5.1, 5, -1.4 + Math.sin(a) * 1.8, {
      ry: a,
    });
  }
  for (const s of both) {
    k.deco(0.5, 0.3, 4.4, K2, s * 1.1, 5, 2.4);
    k.deco(0.12, 0.9, 0.12, FERN, s * 2.2, 5, -2.6, { breeze: 0.5 });
    k.deco(0.14, 0.2, 0.14, '#8a5a36', s * 2.2, 5.9, -2.6, { breeze: 0.5 });
  }
  k.moving({ kind: 'rock', x: 0, y: 5, z: -1.4, yaw: 0, axis: 'lift', swing: 0.14, rate: 4 }, () => {
    for (const [x, z] of [
      [0, 0],
      [0.3, 0.2],
      [-0.25, 0.25],
    ])
      k.deco(0.3, 0.1, 0.3, FOAM, x, 5, z - 1.4);
  });
}

/**
 * The water leaping clear of the rock: there is a ledge to walk behind it. Strands, with the gulch showing between
 * them, swaying as one from the lip: on an axle they keep their own colours by day, whatever the rock throws back at
 * them, and go dark at night, but for the streaks that fall down them.
 */
function curtain(k: Kit) {
  k.moving({ kind: 'rock', x: 0, y: 5, z: 6.2, yaw: 0, axis: 'along', swing: 0.008, rate: 1.7 }, () => {
    for (let x = -2.2, i = 0; x < 2.1; i++) {
      const w = 0.1 + 0.16 * hash(i, 7);
      k.deco(w, 9.65, 0.06, [BRIGHT, SPRAY, '#8fe6ff'][i % 3], x + w / 2, -4.6, 6.16 + (i % 2) * 0.07);
      x += w + 0.06 + 0.12 * hash(i, 8);
    }
    k.deco(4.4, 0.4, 0.08, SPRAY, 0, 4.66, 6.34);
    for (let i = 0; i < 24; i++)
      k.deco(
        0.06,
        0.3 + 0.7 * hash(i, 11),
        0.03,
        i % 2 ? '#e8ffff' : '#7ff2ff',
        (hash(i, 12) - 0.5) * 4.2,
        -4.2 + 8 * hash(i, 13),
        6.31,
        lit,
      );
  });
}

/** A thin fall either side: the west one drops into the flume's trough. */
function sideFalls(k: Kit) {
  for (const [x, w, y] of [
    [-4.5, 1.05, -1.3],
    [3.7, 0.7, -4.6],
  ]) {
    k.deco(w, 0.05, 6.7, WATER, x, 5, 3.2);
    k.deco(w + 0.5, 0.4, 1.7, K2, x, 4.6, 5.8);
    for (let i = 0; i < 3; i++)
      k.deco(w / 5, 5 - y, 0.06, i % 2 ? BRIGHT : SPRAY, x + ((i - 1) * w) / 3, y, 6.5, { breeze: 0.25 });
  }
}

/** How many steps a streak falls in, each 0.9 m, and how many strips of streaks there are. */
const STEPS = 12;
const STRIPS = 4;
/**
 * Streaks falling down it, each strip of them the same upside down, as it is for a moment each time round. White water
 * shows at night, as a ride's lights do.
 */
function streaks(k: Kit) {
  const fall: TrackPoint[] = [];
  const times = [0];
  for (let i = 0; i < STEPS; i++) {
    fall.push([0, 3.9 - i * 0.9, 6.32]);
    times.push(times[i] + 0.9 / (4 + i * 0.45));
  }
  for (let c = 0; c < STRIPS; c++) {
    // Each strip starts a quarter of the way further down, and jumps from the foot back to the lip.
    const from = c * 3;
    const points = [...fall.slice(from), ...fall.slice(0, from)];
    const t = [0];
    for (let i = 0; i < STEPS; i++) {
      const step = (i + from) % STEPS;
      t.push(t[i] + (step === STEPS - 1 ? 0.004 : times[step + 1] - times[step]));
    }
    const [x, y, z] = points[0];
    k.moving({ kind: 'train', x, y, z, yaw: 0, track: { points, times: t, step: 0.9 }, offset: 0, lit: true }, () => {
      for (let i = 0; i < 3; i++) {
        for (const s of both) {
          const l = 0.3 + hash(c, i) * 0.45;
          const at = s * (0.15 + hash(i, c + 9) * (1.3 - l));
          const side = s * (hash(c + 5, i) * 2 - 0.05);
          k.deco(l, 0.07 + hash(i, c) * 0.07, 0.05, SPRAY, x + at + (s * l) / 2, y + side, z);
        }
      }
    });
  }
}

/** Foam and spray where it lands, and a rainbow in the mist. */
function landing(k: Kit) {
  k.deco(0.5, 0.3, 0.5, FOAM, 0, -4.6, 7.2, { hide: true, emit: 'spray' });
  for (let i = 0; i < 6; i++)
    k.deco(0.7, 0.34, 0.5, i % 2 ? SPRAY : MIST, (i - 2.5) * 0.8, -4.2 + (i % 3) * 0.06, 6.6 + (i % 2) * 0.4, {
      breeze: 0.6,
    });
  ['#ff6b6b', '#ffb84d', '#fff06b', '#7be08a', '#6bc5ff'].forEach((c, i) => {
    const r = 4.3 - i * 0.14;
    const at = (a: number): TrackPoint => [Math.cos(a) * r, -4.6 + Math.sin(a) * r, 9.6];
    for (let j = 0; j < 11; j++)
      beam(k, at((j * Math.PI) / 11), at(((j + 1) * Math.PI) / 11), 0.14, c, {}, 0.05 + i * 0.01);
  });
}

/** Green things that like the wet. */
function ferns(k: Kit) {
  for (const [x, y, z, h] of [
    [-2.6, 0, 6.1, 0.9],
    [2.7, -1.2, 6.1, 1.5],
    [-3.2, -2.2, 6.2, 0.7],
    [2.5, 2.4, 5.2, 1.1],
    [-2.7, 3.3, 5.2, 0.8],
    [3.4, -4, 6.5, 0.6],
    [-2.5, -4, 6.6, 0.8],
    [-4.4, 1, 5.2, 0.6],
  ]) {
    k.deco(0.5, h, 0.3, FERN, x, y, z, { breeze: 0.4 });
    k.deco(0.3, h * 0.6, 0.34, '#a6d977', x + 0.2, y + h * 0.2, z, { breeze: 0.5 });
  }
}

function falls(k: Kit) {
  spring(k);
  curtain(k);
  sideFalls(k);
  for (const s of both) cliff(k, { ax: 'z', v: 5.5 + s * 0.5, a: 6, b: 11.2, y0: -4, h: 4.5, out: s }, 50 + s);
  streaks(k);
  landing(k);
  ferns(k);
  trough(k, { from: -13.25, to: -2.4, floor: -1.5, v: 6 });
}

/**
 * Five lanterns in the same places on both rocks, so that neither's crossing is the better lit at night. Each look
 * finds its own things to hang them from.
 */
function lanterns(k: Kit) {
  k.hang(4, 10.2, 0, 2.2);
  k.hang(-5, 9.25, -1.1, 1.4);
  for (const x of [-1, 9]) k.bracket(x, 7.6, 4.87, 's');
  k.deco(0.12, 2.4, 0.12, DARK, 5.5, 0.5, 10.5);
  k.bracket(5.5, 2.5, 10.54, 's');
}

/** Cover on top of the rock, one side each: boulders by the falls, the boiler and the ore bin at the mill. */
function cover(k: Kit, s: number, mill: boolean) {
  k.off(10.5, 0.6, 0.5, mill ? TIMBER : K2, s * 6.75, 5, 4.75);
  if (mill) {
    k.off(2, 1.2, 1.5, s < 0 ? IRON : BOARD, s * 6, 5, -2);
    k.deco(2.1, 0.14, 1.6, DARK, s * 6, 6.06, -2);
  } else {
    boulder(k, s * 6, 5, -2, 2, 1.2, 1.5, s < 0 ? K1 : K2);
  }
}

/**
 * The waterfall at the gulch's head, the stamp mill at its foot. The rock stands on the rim with its front 1 m back
 * from the pit's end wall, which it dresses itself, 26 m across. The cavern under it opens through that wall at x -2 to
 * 2.
 */
piece('Landmarks', 'ground', 'Falls head', { look: choice('falls', 'falls', 'mill') }, (k, { look }) => {
  const isMill = look === 'mill';
  crag(k, 24, 10, 5, isMill ? 6 : 2, [['e', 0, 2.4]]);
  for (const s of both) {
    const [a, b] = s < 0 ? [-13.25, -2.3] : [2.3, 13.25];
    cliff(k, { ax: 'x', v: 6, a, b, y0: -4, h: 4, out: 1 }, 40 + s + (isMill ? 5 : 0), { lip: 0.06 });
    cover(k, s, isMill);
  }
  k.off(1, 4.5, 5, isMill ? '#3d2c22' : K2, 5.5, -4, 8.5);
  if (isMill) {
    mill(k);
    lanterns(k);
  } else {
    lanternPosts(k);
    lanterns(k);
    falls(k);
  }
});
