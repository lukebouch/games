// The same curves carry the sleepers, the highlighted rails, the engine and its cab.
import type { Point } from '../../kit/canvas/view.ts';
import { clamp, lerp } from '../../kit/math.ts';
import { DEPOT, END, nextNode, PLATFORMS } from './rail.ts';

export const LAND = { x: 0, y: 0, w: 1000, h: 700 };
type XY = [number, number];
const towns: XY[] = [
  [930, 76],
  [930, 250],
  [930, 450],
  [930, 624],
  [70, 624],
  [70, 450],
  [70, 250],
  [70, 76],
];
const posts: XY[] = [
  [646, 171],
  [805, 127],
  [646, 529],
  [805, 573],
  [354, 529],
  [195, 573],
  [354, 171],
  [195, 127],
];
function pair(node: number): XY {
  if (node === DEPOT) return [530, 111];
  if (node === END) return [470, 111];
  return node < 8 ? posts[node] : towns[node - 8];
}
export function where(node: number): Point {
  const [x, y] = pair(node);
  return { x, y };
}

function bends(from: number, to: number): [XY, XY] {
  if (from === DEPOT)
    return [
      [564, 111],
      [617, 144],
    ];
  if (to === END)
    return [
      [383, 144],
      [436, 111],
    ];
  if (to === 2)
    return [
      [809, 274],
      [809, 426],
    ];
  if (to === 4)
    return [
      [562, 609],
      [438, 609],
    ];
  if (to === 6)
    return [
      [191, 426],
      [191, 274],
    ];
  const [x, y] = pair(from);
  const [xx, yy] = pair(to);
  const sign = x > 500 ? 1 : -1;
  if (to < 8)
    return [
      [x + 70 * sign, y - (y < 350 ? 58 : -58)],
      [xx - 48 * sign, yy],
    ];
  return [
    [x + 56 * sign, y],
    [xx - 54 * sign, yy],
  ];
}

export type Track = { from: number; to: number; length: number; samples: { x: number; y: number; at: number }[] };
function track(from: number, to: number): Track {
  const [x0, y0] = pair(from);
  const [[x1, y1], [x2, y2]] = bends(from, to);
  const [x3, y3] = pair(to);
  const samples = [{ x: x0, y: y0, at: 0 }];
  let length = 0;
  for (let i = 1; i <= 48; i++) {
    const f = i / 48,
      b = 1 - f;
    const x = x0 * b ** 3 + 3 * x1 * f * b * b + 3 * x2 * b * f * f + x3 * f ** 3;
    const y = y0 * b ** 3 + 3 * y1 * f * b * b + 3 * y2 * b * f * f + y3 * f ** 3;
    const was = samples[i - 1];
    length += Math.hypot(x - was.x, y - was.y);
    samples.push({ x, y, at: length });
  }
  return { from, to, samples, length };
}
// Each node has exactly one approach. The siding a train chose is already in its next node.
export const LINES = [track(DEPOT, 0), ...PLATFORMS.flatMap(i => [false, true].map(on => track(i, nextNode(i, on))))];
const byEnd = new Map(LINES.map(line => [line.to, line]));
export const approaching = (node: number) => byEnd.get(node)!;

/** A distance along a track. The back of a train may still be on the previous one. */
export function along(line: Track, distance: number): Point & { angle: number } {
  const { from, samples, length } = line;
  if (distance < 0 && from !== DEPOT) {
    const previous = approaching(from);
    return along(previous, previous.length + distance);
  }
  const d = clamp(distance, 0, length);
  let lo = 0,
    hi = samples.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].at < d) lo = mid;
    else hi = mid;
  }
  const a = samples[lo],
    b = samples[hi],
    f = (d - a.at) / (b.at - a.at);
  return { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f), angle: Math.atan2(b.y - a.y, b.x - a.x) };
}
