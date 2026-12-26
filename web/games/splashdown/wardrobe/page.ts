// Pictures of the wardrobe for models-page.ts.
import type { Boxes } from '../../../kit/three/boxes.ts';
import { COLORS } from '../../../shared/protocol.ts';
import { TEAM_COLORS } from '../fight/numbers.ts';
import { POSE, type Pose, fighter } from '../screen/models.ts';
import { canopy, heap, hung, lying } from '../chute.ts';
import type { World } from '../../../engine/world.ts';
import { CLOTHS, clothOf } from './canopies.ts';
import { dressed } from './clothes.ts';
import { BACKS } from './clothes/backs.ts';
import { FRONTS } from './clothes/fronts.ts';
import { FACES, HAIRS } from './clothes/heads.ts';
import { TOPS } from './clothes/tops.ts';
import type { Look, State } from './look.ts';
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
type Body = { team?: number; pose?: Partial<Pose>; state?: Partial<State> };
/** Somebody standing at `x`, `z`, in that colour. */
const man = (
  b: Boxes,
  [x, z, yaw]: readonly [x: number, z: number, yaw: number],
  l: Look,
  c: string,
  { team = -1, pose, state }: Body = {},
) =>
  fighter(b.rig.reset().move(x, 0, z).ry(yaw), {
    ...POSE,
    c,
    team,
    wear: dressed(l, { ...STATE, ...state }),
    ...pose,
  });
/** The colour of the `i`th of a row of them, so that no two next to each other are alike. */
const colour = (i: number) => COLORS[(i * 5 + 3) % 24];
const BARE = { bare: true };
/** Everyone in a match, in three rows. */
const everyone =
  (colour: (i: number) => string, team: (i: number) => number, yaw = 0, seed = SEED) =>
  (b: Boxes) => {
    for (let i = 0; i < 24; i++) {
      const row = Math.floor(i / 8);
      const x = (3.5 - (i % 8)) * 1.35 + (row & 1) * 0.6;
      const look = lookOf(seed, i < 6 ? i + 1 : 4 - i);
      man(b, [x, row * 1.9, yaw + (((i * 7) % 5) - 2) * 0.12], look, colour(i), {
        team: team(i),
        pose: i % 4 === 3 ? BARE : {},
      });
    }
  };
const alone = everyone(
  i => COLORS[i],
  () => -1,
);
const sides = everyone(
  i => TEAM_COLORS[i & 1],
  i => i & 1,
  0.2,
  11,
);
/** The first of a list one after another, `n` to a row and two rows at most. */
const row =
  (n: number, of: number, look: (i: number) => Partial<Look>, yaw = 0.35, wide = 1.3) =>
  (b: Boxes) => {
    for (let i = 0; i < Math.min(of, n * 2); i++) {
      const x = ((n - 1) / 2 - (i % n)) * wide;
      man(b, [x, Math.floor(i / n) * 2.2, yaw], { ...lookOf(SEED, i + 1), ...look(i) }, colour(i), {
        pose: { bare: true, stride: 0.6, pace: 0.2 },
      });
    }
  };
/** Eight of them from the shoulders up. */
const heads = (yaw: number, look: (i: number) => Partial<Look>, bare: (i: number) => boolean) => (b: Boxes) => {
  for (let i = 0; i < 8; i++)
    man(b, [(3.5 - i) * 0.85, 0, yaw], { ...lookOf(SEED, i + 1), ...look(i) }, colour(i), {
      pose: BARE,
      state: { bare: bare(i) },
    });
};
/** Nine hats in two rows, from the `from`th. */
const hats = (from: number, yaw: number) => (b: Boxes) => {
  for (let i = 0; i < 9; i++) {
    const hat = from + i;
    if (!HATS[hat]) continue;
    const back = i > 4;
    const x = (2 - (i % 5) - (back ? 0.5 : 0)) * 0.98;
    man(b, [x, back ? 0.9 : -0.6, yaw], { ...lookOf(SEED, hat + 1), hat }, colour(i), {
      pose: { bare: true, crouch: back ? 0 : 0.95 },
    });
  }
};
const flying = (b: Boxes, i: number, x: number, y: number, z: number) => {
  const a = { open: 1, head: 0, nose: -0.1, bank: 0, left: 0, right: 0 };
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
const allFlying = (b: Boxes) => {
  for (let i = 0; i < CLOTHS.length; i++) flying(b, i, ((i % 5) - 2) * 8.4, 1, (Math.floor(i / 5) - 1) * 8);
};
/** Three canopies that have come down on `flat`, and whose they are. */
const landed = (flat: World) => (b: Boxes) => {
  for (let i = 0; i < 3; i++) {
    const on = heap(flat, { by: i + 1, p: [(i - 1) * 8, 0, 0], yaw: 0 }, null);
    lying(b.rig, on, COLORS[i], 99, clothOf([1, 3, 6][i]));
    man(b, [(i - 1) * 8 + 1, 0.4, 0.3], lookOf(SEED, i + 1), COLORS[i]);
  }
};

const near = (n: number): Pick<Shot, 'eye' | 'to' | 'fov' | 'size' | 'ground'> => ({
  eye: [0, 2.6, -n],
  to: [0, 1.15, 1],
  fov: 40,
  size: 8,
  ground: 0,
});
const CROWD = { ...near(15), eye: [0, 3.4, -13], fov: 42 } satisfies Partial<Shot>;
const FACE = { ...near(7), eye: [0, 1.9, -6], to: [0, 1.55, 1], fov: 34 } satisfies Partial<Shot>;
const HAT = { eye: [0, 2.3, -5.6], to: [0, 1.45, 0], fov: 32, size: 5, ground: 0 } satisfies Partial<Shot>;
/** Heads and shoulders of every hat, from in front and from behind. */
const hatShots = () =>
  Object.fromEntries(
    [0, 1, 2, 3].flatMap((n): [string, Shot][] => [
      [`hats-${n + 1}`, { ...HAT, draw: hats(n * 9, 0.5) }],
      [`hats-${n + 1}-behind`, { ...HAT, draw: hats(n * 9, 2.7) }],
    ]),
  );
export const shots = (flat: World): Record<string, Shot> => ({
  everyone: { ...CROWD, draw: alone },
  'everyone-behind': {
    ...CROWD,
    draw: everyone(
      i => COLORS[i],
      () => -1,
      Math.PI,
    ),
  },
  sides: { ...CROWD, draw: sides },
  ...hatShots(),
  tops: { ...near(10), draw: row(9, TOPS.length, i => ({ top: i, front: 0 }), 0.25, 1.15) },
  'tops-back': { ...near(10), draw: row(9, TOPS.length, i => ({ top: i, back: 6 }), Math.PI + 0.3, 1.15) },
  backs: { ...near(9), draw: row(6, BACKS.length, i => ({ back: i }), Math.PI - 0.5) },
  fronts: { ...near(8), draw: row(5, FRONTS.length, i => ({ front: i, top: i % 3 }), 0.2) },
  faces: {
    ...FACE,
    draw: heads(
      0.15,
      i => ({ face: i % FACES.length, hair: i % HAIRS.length }),
      () => true,
    ),
  },
  'hair-behind': {
    ...FACE,
    draw: heads(
      2.5,
      i => ({ hair: i % HAIRS.length }),
      i => i > 3,
    ),
  },
  'wardrobe-60m': { eye: [0, 1.65, -60], to: [0, 1, 0], fov: 75, size: 14, ground: 0, draw: sides },
  'cloths-above': { eye: [0, 26, 12], to: [0, 6, 0], fov: 60, size: 40, ground: -60, draw: allFlying },
  'cloths-below': { eye: [0, -13, 16], to: [0, 5, 1], fov: 62, size: 40, ground: -60, draw: allFlying },
  'cloth-lying': { eye: [6, 6, 6], to: [0, 0.3, -3.5], fov: 60, size: 20, ground: 0, draw: landed(flat) },
});
