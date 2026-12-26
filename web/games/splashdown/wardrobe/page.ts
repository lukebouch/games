// Pictures of the wardrobe for models-page.ts.
import type { Boxes } from '../../../kit/three/boxes.ts';
import { COLORS } from '../../../shared/protocol.ts';
import { TEAM_COLORS } from '../fight/numbers.ts';
import { POSE, type Pose, fighter } from '../screen/models.ts';
import { canopy, heap, hung, lying } from '../chute.ts';
import type { World } from '../../../engine/world.ts';
import { CLOTHS, clothOf } from './canopies.ts';
import { BACKS, FACES, FRONTS, HAIRS, TOPS, dressed, type Look, type State } from './clothes.ts';
import { lookOf } from './deal.ts';
import { HATS } from './hats.ts';

type Shot = {
  eye: [number, number, number];
  to: [number, number, number];
  fov?: number;
  size?: number;
  ground?: number;
  grass?: boolean;
  draw: (b: Boxes) => void;
};
const STATE: State = { t: 1.3, bare: false, laden: false, covered: false };
const SEED = 7;
const man = (
  b: Boxes,
  x: number,
  z: number,
  yaw: number,
  l: Look,
  c: string,
  team = -1,
  p: Partial<Pose> = {},
  s: Partial<State> = {},
) => fighter(b.rig.reset().move(x, 0, z).ry(yaw), { ...POSE, c, team, wear: dressed(l, { ...STATE, ...s }), ...p });
/** Everyone in a match, in three rows. */
const everyone =
  (colour: (i: number) => string, team: (i: number) => number, yaw = 0, seed = SEED) =>
  (b: Boxes) => {
    for (let i = 0; i < 24; i++) {
      const row = Math.floor(i / 8);
      man(
        b,
        (3.5 - (i % 8)) * 1.35 + (row & 1) * 0.6,
        row * 1.9,
        yaw + (((i * 7) % 5) - 2) * 0.12,
        lookOf(seed, i < 6 ? i + 1 : 4 - i),
        colour(i),
        team(i),
        i % 4 === 3 ? { bare: true } : {},
      );
    }
  };
/** One after another of a list, `n` to a row. */
const row =
  (n: number, of: number, from: number, look: (i: number) => Partial<Look>, yaw = 0.35, wide = 1.3) =>
  (b: Boxes) => {
    for (let i = from; i < Math.min(of, from + n * 2); i++) {
      const k = i - from;
      man(
        b,
        ((n - 1) / 2 - (k % n)) * wide,
        Math.floor(k / n) * 2.2,
        yaw,
        { ...lookOf(SEED, i + 1), ...look(i) },
        COLORS[(i * 5 + 3) % 24],
        -1,
        { bare: true, stride: 0.6, pace: 0.2 },
      );
    }
  };
const near = (n: number): Pick<Shot, 'eye' | 'to' | 'fov' | 'size' | 'ground'> => ({
  eye: [0, 2.6, -n],
  to: [0, 1.15, 1],
  fov: 40,
  size: 8,
  ground: 0,
});
const flying = (b: Boxes, i: number, x: number, y: number, z: number, head = 0, bank = 0) => {
  const a = { open: 1, head, nose: -0.1, bank, left: Math.max(0, -bank), right: Math.max(0, bank) };
  const c = COLORS[(i * 5) % 24];
  canopy(hung(b.rig, x, y, z, a), a, c, 1.7 + i, clothOf(i));
  fighter(hung(b.rig, x, y, z, a).move(0, -1.25, 0), {
    ...POSE,
    c,
    team: -1,
    air: true,
    hands: [
      [-0.36, 1.12, -0.12],
      [0.36, 1.12, -0.12],
    ],
    wear: dressed(lookOf(SEED, i + 1), STATE),
  });
};
export const shots = (flat: World): Record<string, Shot> => ({
  everyone: {
    ...near(15),
    eye: [0, 3.4, -13],
    fov: 42,
    draw: everyone(
      i => COLORS[i],
      () => -1,
    ),
  },
  'everyone-behind': {
    ...near(15),
    eye: [0, 3.4, -13],
    fov: 42,
    draw: everyone(
      i => COLORS[i],
      () => -1,
      Math.PI,
    ),
  },
  sides: {
    ...near(15),
    eye: [0, 3.4, -13],
    fov: 42,
    draw: everyone(
      i => TEAM_COLORS[i & 1],
      i => i & 1,
      0.2,
      11,
    ),
  },
  // Heads and shoulders of every hat, from in front and from behind.
  ...Object.fromEntries(
    [0, 1, 2, 3].flatMap(n =>
      (
        [
          ['', 0.5],
          ['-behind', 2.7],
        ] as const
      ).map(([side, yaw]) => [
        `hats-${n + 1}${side}`,
        {
          eye: [0, 2.3, -5.6],
          to: [0, 1.45, 0],
          fov: 32,
          size: 5,
          ground: 0,
          draw: b => {
            for (let i = 0; i < 9; i++) {
              if (HATS[n * 9 + i])
                man(
                  b,
                  (2 - (i % 5) - (i > 4 ? 0.5 : 0)) * 0.98,
                  i > 4 ? 0.9 : -0.6,
                  yaw,
                  { ...lookOf(SEED, n * 9 + i + 1), hat: n * 9 + i },
                  COLORS[(i * 5 + 3) % 24],
                  -1,
                  { bare: true, crouch: i > 4 ? 0 : 0.95 },
                );
            }
          },
        } satisfies Shot,
      ]),
    ),
  ),
  tops: { ...near(10), draw: row(9, TOPS.length, 0, i => ({ top: i, front: 0 }), 0.25, 1.15) },
  'tops-back': { ...near(10), draw: row(9, TOPS.length, 0, i => ({ top: i, back: 6 }), Math.PI + 0.3, 1.15) },
  backs: { ...near(9), draw: row(6, BACKS.length, 0, i => ({ back: i }), Math.PI - 0.5) },
  fronts: { ...near(8), draw: row(5, FRONTS.length, 0, i => ({ front: i, top: i % 3 }), 0.2) },
  faces: {
    ...near(7),
    eye: [0, 1.9, -6],
    to: [0, 1.55, 1],
    fov: 34,
    draw: b => {
      for (let i = 0; i < 8; i++)
        man(
          b,
          (3.5 - i) * 0.85,
          0,
          0.15,
          { ...lookOf(SEED, i + 1), face: i % FACES.length, hair: i % HAIRS.length },
          COLORS[(i * 5 + 3) % 24],
          -1,
          { bare: true },
          { bare: true },
        );
    },
  },
  'hair-behind': {
    ...near(7),
    eye: [0, 1.9, -6],
    to: [0, 1.55, 1],
    fov: 34,
    draw: b => {
      for (let i = 0; i < 8; i++)
        man(
          b,
          (3.5 - i) * 0.85,
          0,
          2.5,
          { ...lookOf(SEED, i + 1), hair: i % HAIRS.length },
          COLORS[(i * 5 + 3) % 24],
          -1,
          { bare: true },
          { bare: i > 3 },
        );
    },
  },
  'wardrobe-60m': {
    eye: [0, 1.65, -60],
    to: [0, 1, 0],
    fov: 75,
    size: 14,
    ground: 0,
    draw: everyone(
      i => TEAM_COLORS[i & 1],
      i => i & 1,
      0.2,
      11,
    ),
  },
  'cloths-above': {
    eye: [0, 26, 12],
    to: [0, 6, 0],
    fov: 60,
    size: 40,
    ground: -60,
    draw: b => {
      for (let i = 0; i < CLOTHS.length; i++) flying(b, i, ((i % 5) - 2) * 8.4, 1, (Math.floor(i / 5) - 1) * 8, 0, 0);
    },
  },
  'cloths-below': {
    eye: [0, -13, 16],
    to: [0, 5, 1],
    fov: 62,
    size: 40,
    ground: -60,
    draw: b => {
      for (let i = 0; i < CLOTHS.length; i++) flying(b, i, ((i % 5) - 2) * 8.4, 1, (Math.floor(i / 5) - 1) * 8, 0, 0);
    },
  },
  'cloth-lying': {
    eye: [6, 6, 6],
    to: [0, 0.3, -3.5],
    fov: 60,
    size: 20,
    ground: 0,
    draw: b => {
      for (let i = 0; i < 3; i++) {
        lying(
          b.rig,
          heap(flat, { by: i + 1, p: [(i - 1) * 8, 0, 0], yaw: 0 }, null),
          COLORS[i],
          99,
          clothOf([1, 3, 6][i]),
        );
        man(b, (i - 1) * 8 + 1, 0.4, 0.3, lookOf(SEED, i + 1), COLORS[i]);
      }
    },
  },
});
