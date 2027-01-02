// The fairway is a ribbon of constant width along the route, including the
// round ends and joins. The renderer and the banks use these same lines.
export const W = 960;
export const H = 540;
export const BALL = 10;
export const CUP = 19;
export const TUNNEL = 25;
export const LIMIT = 6;
export const MISS = LIMIT + 1;

export type Point = { x: number; y: number };
export type Disc = Point & { r: number };
export type Hole = {
  name: string;
  par: number;
  width: number;
  route: Point[];
  tee: Point;
  cup: Point;
  sand: Disc[];
  buoys: Disc[];
  pipes?: [Point, Point];
};

type Pair = [number, number];
type Round = [number, number, number];
const disc = ([x, y, r]: Round): Disc => ({ x, y, r });
const point = ([x, y]: Pair): Point => ({ x, y });
export function hole(
  name: string,
  par: number,
  width: number,
  way: Pair[],
  things: { sand?: Round[]; buoys?: Round[]; pipes?: [Pair, Pair] } = {},
): Hole {
  const route = way.map(point);
  return {
    name,
    par,
    width,
    route,
    tee: route[0],
    cup: route.at(-1)!,
    sand: (things.sand ?? []).map(disc),
    buoys: (things.buoys ?? []).map(disc),
    pipes: things.pipes && [point(things.pipes[0]), point(things.pipes[1])],
  };
}

export const HOLES: Hole[] = [
  hole(
    'Welcome Pier',
    2,
    246,
    [
      [168, 322],
      [430, 285],
      [792, 206],
    ],
    {
      sand: [
        [420, 390, 63],
        [573, 143, 70],
      ],
    },
  ),
  hole(
    'Bell Buoy',
    2,
    282,
    [
      [184, 270],
      [776, 270],
    ],
    {
      buoys: [[460, 270, 52]],
      sand: [[635, 391, 54]],
    },
  ),
  hole(
    'The Elbow',
    3,
    196,
    [
      [140, 382],
      [508, 382],
      [677, 150],
      [820, 150],
    ],
    {
      sand: [[340, 443, 76]],
      buoys: [[530, 303, 26]],
    },
  ),
  hole(
    'Twin Coves',
    3,
    184,
    [
      [128, 154],
      [785, 154],
      [820, 357],
      [765, 392],
      [167, 392],
    ],
    {
      pipes: [
        [385, 154],
        [474, 392],
      ],
      buoys: [[646, 163, 35]],
    },
  ),
  hole(
    'Shell Bank',
    3,
    224,
    [
      [160, 209],
      [382, 380],
      [567, 160],
      [808, 302],
    ],
    {
      sand: [
        [323, 327, 88],
        [626, 226, 75],
      ],
      buoys: [
        [474, 329, 25],
        [734, 201, 28],
      ],
    },
  ),
  hole(
    'Horseshoe',
    4,
    180,
    [
      [133, 140],
      [722, 140],
      [826, 236],
      [781, 401],
      [134, 401],
    ],
    {
      sand: [[574, 458, 77]],
      buoys: [
        [411, 164, 36],
        [681, 361, 25],
      ],
    },
  ),
  hole(
    'Breaker Alley',
    3,
    308,
    [
      [200, 264],
      [760, 264],
    ],
    {
      sand: [[500, 396, 60]],
      buoys: [
        [340, 222, 38],
        [477, 316, 44],
        [611, 225, 37],
      ],
    },
  ),
  hole(
    'Smuggler’s Cut',
    4,
    182,
    [
      [130, 400],
      [286, 136],
      [797, 136],
      [829, 347],
      [682, 404],
      [418, 404],
    ],
    {
      pipes: [
        [402, 136],
        [783, 364],
      ],
      sand: [[206, 198, 72]],
      buoys: [
        [628, 376, 32],
        [649, 124, 39],
      ],
    },
  ),
  hole(
    'Last Light',
    4,
    176,
    [
      [119, 135],
      [473, 135],
      [659, 399],
      [834, 399],
      [834, 122],
      [672, 122],
      [442, 405],
      [131, 405],
    ],
    {
      buoys: [
        [284, 102, 31],
        [583, 235, 34],
        [306, 380, 37],
      ],
      pipes: [
        [822, 331],
        [505, 352],
      ],
      sand: [
        [710, 90, 62],
        [187, 340, 58],
      ],
    },
  ),
];
