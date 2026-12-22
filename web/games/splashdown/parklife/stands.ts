// Where things to do in the park can stand, in metres: feet, and the way someone using it faces. Written by scripts/splashdown-island/park.ts, so run it again after moving anything.
import type { Water } from './ground.ts';

type Row = readonly [x: number, y: number, z: number, yaw: number];
/** The last two are what water it is and how far out the float lies. */
export const RODS: readonly (readonly [...Row, water: Water, out: number])[] = [
  [174, 1, 83, 0, 'sea', 7], // Boardwalk Park
  [173, 1, 117, 5.498, 'sea', 7], // Boardwalk Park
  [172, 2.5, -96, 2.356, 'sea', 7], // Maple Mill
  [58, 3.7, 245, 3.534, 'sea', 7], // Dry Gulch
  [-274, 0.5, 13, 1.178, 'sea', 7], // Giant Grove
  [-155, 0.5, 102, 1.963, 'sea', 7], // Geyser Basin
  [-294, 0.5, -173, 1.178, 'sea', 7], // Lost Temple
  [-146, 1.95, -229, 0, 'deep', 7], // Smugglers’ Cove
  [9, 0.5, -227, 0.393, 'deep', 7], // Sea Fort
  [51, 0.5, -223, 0, 'deep', 7], // Sea Fort
  [259, 0.5, 19, 1.963, 'deep', 7], // Lighthouse Point
  [-113, 0.5, -253, 1.178, 'deep', 7], // Smugglers’ Cove
  [306, 0.5, 0, 5.105, 'deep', 7], // Lighthouse Point
  [-145, 11, -61, 0.393, 'river', 7], // Granite Valley
  [45, 1.5, 15, 2.356, 'river', 7], // Harvest Farm
  [-40, 11, 12, 5.105, 'river', 7], // Mirror Lake
  [-154, 12, -95, 0, 'river', 7], // Granite Valley
  [-153, 30, -158, 5.498, 'river', 4.2], // Thunder Peaks
  [0, 6, 55, 0, 'river', 7], // Red Canyon
  [77, 0.5, 34, 0, 'river', 7], // Harvest Farm
  [-73, 10.55, 7, 0.393, 'lake', 7], // Mirror Lake
  [-140, 10.55, 6, 0, 'lake', 7], // Geyser Basin
  [-60, 10.55, -17, 0.785, 'lake', 7], // Mirror Lake
  [-85, 10.55, -41, 3.534, 'lake', 7], // Mirror Lake
  [-44, 11, 8, 0, 'lake', 7], // Mirror Lake
  [-98, 11, -17, 0, 'lake', 7], // Mirror Lake
  [10, 3.2, 33, 3.534, 'pond', 7], // Harvest Farm
  [26, 2.5, 16, 2.749, 'pond', 7], // Harvest Farm
  [-86, 11, 76, 1.963, 'hot', 7], // Geyser Basin
  [-64, 0, 219, 2.749, 'marsh', 7], // Stilt Town
  [-96, 0.9, 234, 0.393, 'marsh', 7], // Stilt Town
  [-95, 0.9, 207, 3.927, 'marsh', 7], // Stilt Town
  [-116, 0.9, 219, 1.571, 'marsh', 7], // Stilt Town
];
export const VIEWERS: readonly Row[] = [
  [6, 26, 220, 2.618], // Dry Gulch
  [-94, 37.5, -96, 4.189], // Mirror Lake
  [-280, 22, -138, 1.833], // Lost Temple
  [240, 3.5, -162, 5.498], // Maple Mill
  [10, 19, 96, 5.76], // Red Canyon
  [80, 13, 64, 4.974], // Red Canyon
  [286, 20.5, 20, 2.88], // Lighthouse Point
  [-222, 46, -106, 2.618], // Lost Temple
  [226, 7.5, 148, 4.189], // Boardwalk Park
  [40, 17.5, 168, 5.236], // Dry Gulch
  [134, 10, -184, 6.021], // Maple Mill
  [-134, 15.2, 174, 2.356], // Stilt Town
  [-60, 18.5, 100, 2.88], // Red Canyon
  [-210, 8, 234, 1.571], // The Maze
];
export const FIRES: readonly Row[] = [
  [-111, 10.5, 72, -2.33], // Geyser Basin
  [-87, 10.5, 20, 0.25], // Geyser Basin
  [-47, 10.5, -61, -0.51], // Mirror Lake
  [90, 3, 131, -2.09], // Boardwalk Park
  [32, 8.5, -84, -2.99], // Harvest Farm
  [-161, 10.5, -72, 0.45], // Granite Valley
  [157, 12.5, -148, 2.23], // Maple Mill
  [-258, 10, 36, 2.52], // Giant Grove
  [-9, 5, 150, 2.87], // Red Canyon
  [47, 9, -151, 2], // Fern Gorge
  [5, 9.5, -108, 2.05], // Mirror Lake
  [-189, 6, -210, 3], // Smugglers’ Cove
];
export const SPRINGS: readonly Row[] = [
  [-107, 10.5, 29, 2.56], // Geyser Basin
  [-122, 10.5, 42, -2.93], // Geyser Basin
  [-93, 10.5, 52, 1.27], // Geyser Basin
  [-78, 10.5, 39, -2.8], // Geyser Basin
  [-110, 10.5, 63, 0.62], // Geyser Basin
  [-145, 11.5, -110, 2.6], // Granite Valley
  [-177, 11, -12, 2.8], // Giant Grove
  [-119, 10.5, -66, 2], // Mirror Lake
  [42, 9, -139, 0.66], // Fern Gorge
  [-249, 11, 28, 2.58], // Giant Grove
];
export const STALLS: readonly Row[] = [
  [187, 1.5, 171, 2.356], // Boardwalk Park
  [169, 1.5, 207, -0.785], // Boardwalk Park
  [4, 5, -27, -2.356], // Harvest Farm
  [-71, 10.5, -54, 2.356], // Mirror Lake
  [284, 8.5, 12, -3.142], // Lighthouse Point
  [-92, 0.5, 200, -3.142], // Stilt Town
  [10, 18, 181, 2.356], // Dry Gulch
  [163, 12.5, -144, -2.356], // Maple Mill
  [-195, 8, 212, -2.356], // The Maze
  [66, 9, -144, -1.571], // Fern Gorge
];
export const KITES: readonly Row[] = [
  [9, 26, 226, -2.32], // Dry Gulch
  [-23, 18, 102, -1.25], // Red Canyon
  [-128, 15.2, 175, -1.64], // Stilt Town
  [-114, 43, -96, 1.19], // Granite Valley
  [246, 0.5, 90, -2.78], // Boardwalk Park
  [170, 7.5, 144, -2.69], // Boardwalk Park
  [-303, 0.5, 169, -1.06], // The Maze
  [73, 13, 68, 2.89], // Red Canyon
  [97, 1.5, -29, 1.64], // Harvest Farm
];
