// The first play menu looks into the real field. Move the eye, not the player.
import type { PerspectiveCamera } from 'three';
import type { Own, Phase } from './protocol.ts';
import { ticks } from '../../engine/numbers.ts';

/**
 * The server keeps playing under the first menu. Give the player their view and warnings back at least a second before
 * their shield runs down.
 */
export function safeToVisit(phase: Phase, own: Own, sheltered: boolean) {
  if (phase === 'over' || own.out || own.back !== undefined || own.outside !== undefined) return false;
  return phase === 'ready' || sheltered || (own.shield ?? 0) > ticks(1);
}

type Point = [number, number, number];
type Shot = [from: Point, to: Point, look: Point, fov: number, panTo?: Point];
type Visit = { light: string; shots: [Shot, Shot] };

/**
 * The landmark comes first. A second camera finds a different corner of the map if the player stays to browse the guns
 * and controls. Positions are in metres.
 */
export const VISITS: Record<string, Visit> = {
  'Old Town': {
    light: 'Golden afternoon',
    shots: [
      [[-8, 11.5, 37], [2, 4.3, 28], [0, 8, 0], 49],
      [[-30, 22, 26], [-22, 17, 33], [0, 7.2, 0], 46],
    ],
  },
  'Fort Paintball': {
    light: 'Early morning',
    shots: [
      [[15, 20, 43], [-5, 13.5, 39], [0, 11.8, 7], 49],
      [[-47, 24, -29], [-36, 18, -40], [0, 6, 0], 46],
    ],
  },
  'Mill Creek': {
    light: 'Morning sunlight',
    shots: [
      [[52, 7.6, -23], [48, 4.3, -17], [36, 3.4, -31], 45],
      [[17, 24, -6], [-3, 18, -14], [33, 3, -28], 46],
    ],
  },
  'Castle Creek': {
    light: 'Late morning',
    shots: [
      [[-19, 22, 47], [2, 17, 42], [0, 18.9, -1], 49],
      [[33, 31, -34], [17, 25, -38], [1, 19, -2], 52],
    ],
  },
  'Lakeside Camp': {
    light: 'Peach sunset',
    shots: [
      [[-28, 9.5, 5], [-23, 4.6, -2], [0, 5.1, -11], 40],
      [[23, 20, -43], [39, 13, -22], [0, 3, -6], 42],
    ],
  },
  'Alpine Pass': {
    light: 'High noon',
    shots: [
      [[-25, 28, 29], [-21, 22, 15], [4, 19.2, -7], 50],
      [[31, 32, 24], [19, 26, 12], [-3, 20, 8], 50],
    ],
  },
  'Harbour Town': {
    light: 'First light',
    shots: [
      [[32, 18, 29], [14, 10, 33], [0, 11.3, 0], 45],
      [[-20, 19, -49], [-34, 9, -43], [-4, 5.5, -4], 44],
    ],
  },
  'Pirate Cove': {
    light: 'Island sunshine',
    shots: [
      [[-21, 10, 33], [-16, 6, 28], [0, 7, 0], 40],
      [[13, 10, -15], [-1, 7, -15], [0, 6.4, -33], 56],
    ],
  },
  'Adventure Island': {
    light: 'Bright morning',
    shots: [
      [[-7, 10.5, 54], [3, 8.4, 53], [0, 10.8, 15], 54],
      [[1, 34, 10], [13, 22, 7], [46, 28, -57], 55],
    ],
  },
  'Lantern Express': {
    light: 'Lavender dusk',
    shots: [
      [[-16, 12, 28], [-4, 6, 24], [0, 7.6, 0], 48],
      // The train rounds the far bend 19 seconds after the field opens.
      [[18, 7.7, -12], [-7, 5.5, -19], [10, 5.85, -4], 43, [-5.1, 5.8, -7.7]],
    ],
  },
  'Gold Rush Gulch': {
    light: 'Sundown',
    shots: [
      [[-6, 11, 7], [-18, 6.5, 8], [-20.5, 4.2, -12.5], 47],
      [[24, 26, 26], [10, 15, 16], [0, 4, -3], 49],
    ],
  },
  'Dragon’s Keep': {
    light: 'Sun on the spires',
    shots: [
      [[12, 13, 38], [-2, 8, 30], [0, 13, -4], 55],
      [[-2.6, 3.8, -19], [2.6, 2.6, -20], [0, 2.8, -26], 54],
    ],
  },
  'Operation Sandcastle': {
    light: 'Beach sunshine',
    shots: [
      [[-9, 10, 36], [6, 6.5, 28], [0, 8, -3], 47],
      [[-9, 7, -5], [-5, 4.2, -7], [0, 4.6, -17], 48],
    ],
  },
  'Blast Off': {
    light: 'Salt flat sunrise',
    shots: [
      [[-20, 12, 32], [0, 6, 23], [2, 14, -24], 47],
      [[-15, 8, 0], [-10, 4.5, -6], [0, 2.5, -15], 48],
    ],
  },
  'Deep Freeze': {
    light: 'Polar sun',
    shots: [
      [[-25, 15, 36], [-6, 10, 29], [-2, 9, -14], 49],
      [[-9, 11, -9], [-3, 8.7, -10], [0, 8.65, -23], 46],
    ],
  },
  Soundcheck: {
    light: 'Golden hour',
    shots: [
      [[44, 11, 6], [38, 8.5, -7], [-2, 7, -13], 50],
      [[2, 16, 33], [-4, 13, 14], [-4, 7, -10], 48],
    ],
  },
  'Gumball Grove': {
    light: 'Sugar pink',
    shots: [
      [[-25, 16, 15], [-4, 11, 9], [0, 11, -21], 48],
      [[28, 13, 3], [20, 11, -6], [0, 6, -14], 51, [0, 15, -21]],
    ],
  },
  'Skyline Gardens': {
    light: 'Honey sunlight',
    shots: [
      [[-23, 17, 39], [6, 9, 34], [0, 11.5, 0], 47],
      [[35, 8, -18], [23, 7.6, -10], [0, 5, 0], 49, [0, 13, 0]],
    ],
  },
};

// Tip up to catch the northern lights above the cable and the ship.
const NIGHTS: Record<string, Visit> = {
  'Alpine Pass': {
    light: 'Northern lights',
    shots: [
      [[-21, 16.2, 16], [-14, 14, 10], [7, 22.3, -6], 54],
      [[-64, 12, 6], [-51, 15, 4], [0, 24, -3], 58],
    ],
  },
  'Deep Freeze': {
    light: 'Polar night',
    shots: [[[-25, 9, 34], [-8, 7, 29], [-2, 15, -15], 49], VISITS['Deep Freeze'].shots[1]],
  },
};

export function visitFor(name: string, night: boolean) {
  const day = VISITS[name];
  return night && day ? (NIGHTS[name] ?? { light: 'Night', shots: day.shots }) : day;
}

/** Seconds that a shot lasts, and of dipping to dark at either end of it. */
const DURATION = 15;
const DIP = 0.42;
/** How far through a shot the one that is held still is. */
const HELD = 0.56;

/** Cut under a short dip to dark. Hold a single composed view for reduced motion. */
export function arrival(
  camera: PerspectiveCamera,
  visit: Visit,
  seconds: number,
  width: number,
  height: number,
  still: boolean,
) {
  const phase = still ? HELD : (seconds % DURATION) / DURATION;
  const [from, to, look, fov, pan = look] = visit.shots[still ? 0 : Math.floor(seconds / DURATION) % 2];
  const t = phase * (0.38 + 0.62 * phase * (3 - 2 * phase));
  const p = camera.position;
  p.set(...along(from, to, t));
  const [x, y, z] = along(look, pan, t);
  camera.lookAt(x, y, z);
  frame(camera, fov, width, height);
  const focus = Math.hypot(p.x - x, p.y - y, p.z - z);
  const dip = Math.max(0, 1 - (Math.min(phase, 1 - phase) * DURATION) / DIP);
  return { focus, dip: seconds < 0.5 ? 0 : dip * dip * (3 - 2 * dip) };
}
const along = (from: Point, to: Point, t: number): Point => [
  from[0] + (to[0] - from[0]) * t,
  from[1] + (to[1] - from[1]) * t,
  from[2] + (to[2] - from[2]) * t,
];
/**
 * Shifts the optical centre into the unobstructed part of the frame. A narrower stage needs a wider angle to keep the
 * whole landmark in sight.
 */
function frame(camera: PerspectiveCamera, fov: number, width: number, height: number) {
  const side = menuSide(width, height);
  const scale = side ? Math.max(1.04, (1.19 * height) / (width - side)) : 2.16;
  camera.fov = (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * scale);
  camera.setViewOffset(width, height, side * 0.5, (side ? 0.042 : 0.27) * height, width, height);
}
/**
 * How much of the width the menu takes at the side, or 0 if it lies underneath. As the stacked and compact layouts in
 * arrival.css have it, including a short desktop window where the toolbar takes much of the available height.
 */
function menuSide(width: number, height: number) {
  if ((width < 640 && height >= width * 0.96) || (width < 480 && height >= 300)) return 0;
  if (width < 480) return width * 0.6;
  return Math.min(width * 0.48, Math.max(310, Math.min(424, width * 0.31)) + width * 0.034);
}
