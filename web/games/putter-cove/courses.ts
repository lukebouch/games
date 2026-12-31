// The match numbers each turn from zero. The flag and scorecard keep the hole's number on the course.
import { hole, HOLES, type Hole } from './course.ts';
import type { Settings } from './rules.ts';

const BAY: Hole[] = [
  hole(
    'Moonrise',
    2,
    222,
    [
      [772, 356],
      [478, 259],
      [170, 190],
    ],
    {
      buoys: [
        [504, 210, 26],
        [331, 280, 24],
      ],
      sand: [
        [671, 202, 56],
        [233, 100, 68],
      ],
    },
  ),
  hole(
    'Firefly Bend',
    3,
    208,
    [
      [152, 383],
      [387, 152],
      [565, 150],
      [814, 357],
    ],
    {
      buoys: [[432, 194, 24]],
      sand: [
        [578, 68, 78],
        [302, 325, 60],
      ],
    },
  ),
  hole(
    'Lantern Walk',
    3,
    248,
    [
      [168, 260],
      [792, 260],
    ],
    {
      buoys: [
        [320, 220, 38],
        [486, 300, 38],
        [652, 220, 38],
      ],
      sand: [
        [390, 364, 34],
        [560, 162, 35],
      ],
    },
  ),
  hole(
    'Paper Boats',
    2,
    180,
    [
      [145, 142],
      [421, 142],
      [510, 393],
      [821, 393],
    ],
    {
      pipes: [
        [318, 142],
        [609, 393],
      ],
      buoys: [[684, 351, 23]],
      sand: [[482, 264, 58]],
    },
  ),
  hole(
    'Koi Pond',
    4,
    174,
    [
      [325, 122],
      [704, 122],
      [798, 270],
      [704, 411],
      [264, 411],
      [136, 267],
      [158, 150],
    ],
    {
      buoys: [
        [678, 388, 27],
        [358, 442, 22],
      ],
      sand: [
        [575, 142, 47],
        [771, 207, 41],
        [257, 345, 69],
      ],
    },
  ),
  hole(
    'Wind Chimes',
    4,
    166,
    [
      [132, 154],
      [312, 404],
      [479, 144],
      [652, 404],
      [824, 155],
    ],
    {
      sand: [
        [481, 87, 58],
        [274, 451, 41],
        [689, 458, 43],
      ],
    },
  ),
  hole(
    'Tide Gate',
    4,
    172,
    [
      [813, 387],
      [788, 158],
      [525, 158],
      [493, 390],
      [162, 390],
      [151, 137],
    ],
    {
      buoys: [
        [717, 132, 26],
        [362, 420, 25],
      ],
      pipes: [
        [795, 245],
        [464, 378],
      ],
      sand: [
        [490, 224, 50],
        [145, 270, 44],
      ],
    },
  ),
  hole(
    'Twin Moons',
    4,
    183,
    [
      [156, 380],
      [152, 213],
      [235, 137],
      [369, 158],
      [600, 387],
      [750, 387],
      [826, 310],
      [826, 153],
    ],
    {
      buoys: [
        [257, 164, 24],
        [685, 362, 30],
      ],
      pipes: [
        [365, 166],
        [594, 383],
      ],
      sand: [
        [96, 310, 67],
        [880, 196, 45],
      ],
    },
  ),
  hole(
    'Festival Night',
    5,
    134,
    [
      [128, 102],
      [780, 102],
      [845, 209],
      [784, 431],
      [190, 431],
      [130, 300],
      [346, 256],
      [645, 256],
    ],
    {
      buoys: [
        [314, 122, 20],
        [499, 411, 21],
      ],
      pipes: [
        [627, 102],
        [242, 426],
      ],
      sand: [
        [445, 62, 49],
        [887, 258, 45],
        [257, 248, 35],
      ],
    },
  ),
];

export type Course = { name: string; holes: Hole[]; night: boolean; first: number };
export const COURSES: Course[] = [
  { name: 'Sunny Shoals', holes: HOLES, night: false, first: 0 },
  { name: 'Lantern Bay', holes: BAY, night: true, first: 0 },
];
export function courseOf(s: Settings): Course {
  const c = COURSES[s.course] ?? COURSES[0];
  const first = c.night ? s.bayStart : s.sunnyStart;
  if (!first) return c;
  return { ...c, first, holes: [...c.holes.slice(first), ...c.holes.slice(0, first)] };
}

export const numberAt = (c: Course, turn: number) => ((c.first + turn) % c.holes.length) + 1;
