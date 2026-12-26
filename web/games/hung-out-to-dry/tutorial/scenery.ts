// The island drawn flat, from far to near: sky, sea, the land in rows, and what stands on it.
import * as land from '../land.ts';
import { BRIDGE, HOUSES, INK, LAND, LIGHT, ROOF, TREES, WATER } from '../scene/look.ts';
import { clamp } from '../../../kit/math.ts';
import { H, LONG, W, css, hex, inLight, lit, mix, sun, type Pen, type V } from './pen.ts';

/** How many pieces across the island is drawn in, and how many rows of them there are. */
const FINE = 190;
const ROWS = Math.round(FINE * 0.9);
/** How far off the last row is, and the first. */
const FURTHEST = 1050;
const NEAREST = 24;
/** What the sea fades to. The land's haze would turn it gray. */
const SEA_HAZE = '#a58fb4';
const SKY = [LIGHT.top, '#8577b0', '#c98aa0', LIGHT.rose, '#f0b28e', LIGHT.haze, '#ffd9a0'].map(hex);
const [SAND, GRASS, DRY, ROCK, SNOW] = LAND.map(hex);
/** Lower than this it is water. */
const SHORE = 0.3;
/** Something that stands on the land, and how far off it is. */
type Thing = { far: number; draw: () => void };

/** From one side of the picture to the other. */
const across = (from: number, to: number): [number, number][] => [
  [-2, from],
  [W + 2, from],
  [W + 2, to],
  [-2, to],
];
/** `level` is where the horizon is. */
function sky(pen: Pen, level: number) {
  const bands = 42;
  for (let i = 0; i < bands; i++) {
    const y = level - 92 + (i * 92) / bands;
    const f = (i / bands) * (SKY.length - 1);
    const k = Math.floor(f);
    pen.poly(across(y - 0.1, y + 2.5), css(mix(SKY[k], SKY[Math.min(k + 1, SKY.length - 1)], f - k)));
  }
  const random = land.rng(3);
  for (let i = 0; i < 9; i++) {
    const x = random() * 170 - 5;
    const y = level - 12 - random() * 46;
    const wide = 10 + random() * 26;
    const cloud = Array.from({ length: 18 }, (_, k) => {
      const a = (k / 18) * Math.PI * 2;
      return [x + Math.cos(a) * wide, y + Math.sin(a) * wide * 0.09 * (1 + 0.5 * Math.sin(k * 2.3 + i))];
    });
    pen.poly(cloud, i % 3 ? '#f3dcae' : '#d7a0a8');
  }
}
/** Grass of two kinds, rock where it is steep, and snow up high, in the light. */
function landColor(x: number, y: number, z: number): V {
  const nx = (land.ground(x - 5, z) - land.ground(x + 5, z)) / 10;
  const nz = (land.ground(x, z - 5) - land.ground(x, z + 5)) / 10;
  const long = Math.hypot(nx, 1, nz);
  const flat = 1 / long;
  const lump = land.lumps(x * 0.05, (z - 560) * 0.05) - 0.5;
  let color = SAND;
  if (y >= 2) {
    color = mix(GRASS, DRY, land.smooth(-0.2, 0.2, lump));
    color = mix(color, ROCK, land.smooth(0.85, 0.62, flat));
    color = mix(color, SNOW, land.smooth(105, 135, y + lump * 60) * land.smooth(0.42, 0.62, flat));
  }
  const facing = Math.max(0, (nx * sun[0] + sun[1] + nz * sun[2]) / long);
  return lit(color, 0.12 + 1.5 * facing * +!land.shaded(x, y, z, sun));
}
/** The color of a piece of the land or the sea, as its haze leaves it, from 0 to 1. */
function seen(x: number, y: number, z: number, haze: number) {
  const ground = land.ground(x, z);
  if (ground >= SHORE) return css(mix(landColor(x, y, z), hex(LIGHT.haze), haze));
  const water = mix(hex(WATER.deep), hex(WATER.shallow), land.smooth(-18, -1, ground) * 0.9);
  return css(mix(water, hex(SEA_HAZE), haze));
}
type Row = { far: number; spots: V[]; seen: V[] };
function rowAt(pen: Pen, i: number): Row {
  const { eye } = pen;
  const far = FURTHEST * (NEAREST / FURTHEST) ** (i / ROWS);
  const c = Math.cos(eye.yaw);
  const s = Math.sin(eye.yaw);
  const spots = Array.from({ length: FINE + 1 }, (_, k): V => {
    const right = (((k / FINE - 0.5) * W * 1.1) / LONG) * far;
    const x = eye.x - s * far + c * right;
    const z = eye.z - c * far - s * right;
    return [x, land.surface(x, z), z];
  });
  return { far, spots, seen: spots.map(at => pen.at(...at)) };
}
const flat = ([x, y]: V) => [x, y];
/** What is between two rows. */
function strip(pen: Pen, back: Row, front: Row) {
  const haze = clamp((back.far - 180) / 1500, 0, 0.62);
  for (let i = 0; i < FINE; i++) {
    const [x, y, z] = [0, 1, 2].map(n => (back.spots[i][n] + front.spots[i + 1][n]) / 2);
    const color = seen(x, y, z, haze);
    const corners = [back.seen[i], back.seen[i + 1], front.seen[i + 1], front.seen[i]];
    pen.poly(corners.map(flat), color, 0.25, color);
  }
}
/** Ink along the top of whatever stands in front of something further off. `high` is how high in the picture that is. */
function ridge(pen: Pen, { seen, spots }: Row, high: number[]) {
  for (let i = 0; i < FINE; i++) {
    if (seen[i][1] < high[i] - 1.3 && seen[i + 1][1] < high[i + 1] + 1 && spots[i][1] > 1)
      pen.path([seen[i], seen[i + 1]].map(flat), INK, 0.28);
  }
  for (let i = 0; i <= FINE; i++) high[i] = Math.min(high[i], seen[i][1]);
}
export function scenery(pen: Pen) {
  const level = H / 2 + Math.tan(pen.eye.pitch) * LONG;
  sky(pen, level);
  pen.poly(across(level - 0.2, H + 2), css(mix(hex(WATER.deep), hex(SEA_HAZE), 0.58)));
  const things = [...trees(pen), ...houses(pen), ...bridge(pen)].sort((a, b) => b.far - a.far);
  const high: number[] = Array(FINE + 1).fill(level);
  let next = 0;
  for (let i = 0; i < ROWS; i++) {
    // Not kept from the strip before: the ground is rounded a little once it has been asked for.
    const back = rowAt(pen, i);
    const front = rowAt(pen, i + 1);
    strip(pen, back, front);
    ridge(pen, front, high);
    for (; next < things.length && things[next].far > front.far; next++) things[next].draw();
  }
}

/** How far ahead of the eye something is. */
const ahead = ({ eye }: Pen, x: number, z: number) =>
  -(x - eye.x) * Math.sin(eye.yaw) - (z - eye.z) * Math.cos(eye.yaw);
const inPicture = ([x]: V) => x > -12 && x < W + 12;
/** The same woods as in the game, though not the same trees. */
function wooded(x: number, z: number, y: number) {
  if (y < 4 || y > 95) return false;
  const steep = Math.abs(land.ground(x + 2, z) - y) + Math.abs(land.ground(x, z + 2) - y);
  return steep <= 4.5 && land.lumps(x * 0.02, (z - 560) * 0.02) >= 0.44;
}
function trees(pen: Pen): Thing[] {
  const random = land.rng(31);
  const all: Thing[] = [];
  for (let i = 0; i < 26000 && all.length < 2400; i++) {
    const x = (random() - 0.5) * 1100;
    const z = 450 - random() * 950;
    const far = ahead(pen, x, z);
    if (far <= 12 || far >= 520) continue;
    const y = land.ground(x, z);
    if (!wooded(x, z, y)) continue;
    const at = pen.at(x, y, z);
    if (inPicture(at)) all.push({ far, draw: pine(pen, at, all.length + 1) });
  }
  return all;
}
/** Two skirts of branches. `n` is a number of its own. */
function pine(pen: Pen, [x, y, far]: V, n: number) {
  const size = (LONG / far) * (0.75 + (n % 5) * 0.11);
  const color = inLight(TREES[n % 3], 0.35);
  return () => {
    for (const [wide, low, high] of [
      [1.5, 0.2, 4.4],
      [1.1, 2.6, 7],
    ])
      pen.poly(
        [
          [x - wide * size, y - low * size],
          [x + wide * size, y - low * size],
          [x, y - high * size],
        ],
        color,
        size > 0.4 ? 0.22 : 0,
      );
  };
}
const houses = (pen: Pen) =>
  land.houses().flatMap((home): Thing[] => {
    const far = ahead(pen, home.x, home.z);
    const at = pen.at(home.x, home.y, home.z);
    return far > 14 && inPicture(at) ? [{ far, draw: () => house(pen, at, HOUSES[home.kind % 4]) }] : [];
  });
function house(pen: Pen, [x, y, far]: V, color: string) {
  const size = LONG / far;
  pen.poly(
    [
      [x - 3.4 * size, y],
      [x + 3.4 * size, y],
      [x + 3.4 * size, y - 6 * size],
      [x - 3.4 * size, y - 6 * size],
    ],
    inLight(color, 0.75),
    0.25,
  );
  pen.poly(
    [
      [x - 4.3 * size, y - 5.6 * size],
      [x + 4.3 * size, y - 5.6 * size],
      [x + 2.8 * size, y - 9.4 * size],
      [x - 2.8 * size, y - 9.4 * size],
    ],
    inLight(ROOF, 0.4),
    0.25,
  );
}
function bridge(pen: Pen): Thing[] {
  const { x, z, reach, deck, tower, top } = land.BRIDGE;
  const far = ahead(pen, x, z);
  if (far <= 40) return [];
  const size = LONG / Math.max(1, far);
  const red = inLight(BRIDGE, 0.8);
  const line = (wide: number, ...pts: (readonly [x: number, y: number])[]) =>
    pen.inked(
      pts.map(([px, py]) => flat(pen.at(x + px, py, z))),
      red,
      wide * size,
      wide * size + 0.5,
    );
  const draw = () => {
    line(1.8, [-reach, deck], [reach, deck]);
    for (const side of [-1, 1]) {
      line(2.6, [side * tower, 2], [side * tower, 73]);
      line(0.7, [side * tower, top], [side * 112, deck]);
    }
    const cable = Array.from({ length: 15 }, (_, i) => {
      const along = (i / 7 - 1) * tower;
      return [along, ((along * along) / (tower * tower)) * 28 + 43] as const;
    });
    line(0.7, ...cable);
  };
  return [{ far, draw }];
}
