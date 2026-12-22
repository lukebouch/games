// Where things to do in the park can stand, in metres: feet, and the way someone using it faces. Written by scripts/splashdown-island/park.ts, so run it again after moving anything.
import type { Water } from './ground.ts';

type Row = readonly [x: number, y: number, z: number, yaw: number];
/** The last two are what water it is and how far out the float lies. */
export const RODS: readonly (readonly [...Row, water: Water, out: number])[] = [
  [151, 0, -69, 0.785, 'sea', 7], // Sunken City
  [-215, 0, 154, 0.785, 'sea', 7], // Kelp Forest
  [110, 0, -192, 0.785, 'sea', 7], // Fern Gorge
  [118, 0, 45, 2.749, 'sea', 7], // Sunken City
  [207, 0, 108, 5.89, 'sea', 7], // Boardwalk Park
  [167, 1, 113, 0.785, 'sea', 7], // Boardwalk Park
  [234, 0.8, 200, 3.534, 'sea', 7], // Boardwalk Park
  [-139, 0, -243, 0.785, 'deep', 7], // Smugglers’ Cove
  [241, 0, 12, 0, 'deep', 7], // Sunken City
  [-189, 0.5, -255, 5.105, 'deep', 7], // Smugglers’ Cove
  [299, 3.5, -15, 4.32, 'deep', 7], // Lighthouse Point
  [-288, 0.5, -70, 0.393, 'deep', 7], // Lost Temple
  [67, 0.5, -216, 4.32, 'deep', 7], // Sea Fort
  [-32, 5, 137, 0.393, 'river', 7], // Red Canyon
  [-145, 11, -61, 0.393, 'river', 7], // Granite Valley
  [45, 1.5, 15, 2.356, 'river', 7], // Harvest Farm
  [-38, 11, 5, 3.927, 'river', 7], // Mirror Lake
  [-154, 12, -95, 0, 'river', 7], // Granite Valley
  [-153, 30, -158, 5.498, 'river', 4.2], // Thunder Peaks
  [0, 6, 55, 0, 'river', 7], // Red Canyon
  [-73, 10.55, 7, 0.393, 'lake', 7], // Mirror Lake
  [-140, 10.55, 6, 0, 'lake', 7], // Geyser Basin
  [-60, 10.55, -17, 0.785, 'lake', 7], // Mirror Lake
  [-85, 10.55, -41, 3.534, 'lake', 7], // Mirror Lake
  [-39, 11, 3, 0.393, 'lake', 7], // Mirror Lake
  [-98, 11, -17, 0, 'lake', 7], // Mirror Lake
  [9, 3.2, 33, 4.32, 'pond', 7], // Harvest Farm
  [26, 2.5, 16, 2.749, 'pond', 7], // Harvest Farm
  [-98, 11, 84, 4.32, 'hot', 7], // Geyser Basin
  [-59, 0, 223, 3.534, 'marsh', 7], // Stilt Town
  [-122, 0.5, 226, 3.927, 'marsh', 7], // Stilt Town
  [-96, 0.9, 234, 0.393, 'marsh', 7], // Stilt Town
  [-95, 0.9, 207, 3.927, 'marsh', 7], // Stilt Town
];
export const VIEWERS: readonly Row[] = [
  [6, 19, 96, 0.393], // Red Canyon
  [-94, 37, -100, 4.712], // Mirror Lake
  [72, 13, 64, 1.178], // Sunken City
  [154, 7.5, 144, 1.178], // Boardwalk Park
  [224, 5.37, -60, 1.963], // Sunken City
  [154, 10, -122, 3.142], // Maple Mill
  [64, 6.1, -50, 0], // Harvest Farm
  [-42, 11, 10, 5.89], // Mirror Lake
  [-2, 23.5, 174, 0], // Red Canyon
  [290, 20.5, 16, 1.571], // Lighthouse Point
  [-142, 13.6, 170, 0.785], // Stilt Town
  [-58, 13.5, 112, 3.142], // Red Canyon
  [-208, 57, -150, 4.32], // Thunder Peaks
  [-148, 10.55, 6, 3.142], // Giant Grove
];
export const FIRES: readonly Row[] = [
  [-87, 10.5, 20, 0.25], // Geyser Basin
  [-45, 10.5, -57, -1.69], // Mirror Lake
  [31, 8.5, -75, 2.13], // Harvest Farm
  [-161, 10.5, -72, 0.45], // Granite Valley
  [-124, 9.5, 85, 0.55], // Geyser Basin
  [156, 13, -150, -1.03], // Maple Mill
  [-117, 10.5, 46, -2.98], // Geyser Basin
  [-69, 6.5, 146, -3], // Red Canyon
  [-258, 10, 36, 2.52], // Giant Grove
  [-9, 5, 150, 2.87], // Red Canyon
  [4, 10, -107, -2.11], // Mirror Lake
  [-217, 13, -7, 2.84], // Giant Grove
];
export const SPRINGS: readonly Row[] = [
  [-107, 10.5, 29, 2.56], // Geyser Basin
  [-93, 10.5, 52, 1.27], // Geyser Basin
  [-110, 10.5, 63, 0.62], // Geyser Basin
  [-124, 10.5, 40, 2.85], // Geyser Basin
  [-82, 10, 35, -2.27], // Geyser Basin
  [-145, 11.5, -110, 2.6], // Granite Valley
  [-177, 11, -12, 2.8], // Giant Grove
  [55, 9, -154, 3], // Fern Gorge
  [-119, 10.5, -66, 2], // Mirror Lake
  [-191, 13.5, 39, 2.91], // Giant Grove
];
export const STALLS: readonly Row[] = [
  [187, 1.5, 171, 2.356], // Boardwalk Park
  [169, 1.5, 207, -0.785], // Boardwalk Park
  [4, 5, -27, -2.356], // Harvest Farm
  [-71, 10.5, -54, 2.356], // Mirror Lake
  [284, 8.5, 12, -3.142], // Lighthouse Point
  [-92, 0.5, 200, -3.142], // Stilt Town
  [4, 17.5, 188, -0.785], // Dry Gulch
  [163, 13, -144, -1.571], // Maple Mill
  [-183, 5.5, 197, 3.142], // The Maze
  [66, 9, -144, -1.571], // Fern Gorge
];
export const KITES: readonly Row[] = [
  [-21, 18, 104, 2.47], // Red Canyon
  [-128, 15.2, 175, -1.64], // Stilt Town
  [-124, 42, -99, -2.24], // Granite Valley
  [248, 1, 99, 1.7], // Boardwalk Park
  [170, 7.5, 144, -2.69], // Boardwalk Park
  [283, 16, -33, 1.39], // Lighthouse Point
  [185, 0.5, 232, 1.18], // Boardwalk Park
  [79, 2, 0, -2.76], // Sunken City
  [74, 10.5, 95, -1.21], // Red Canyon
];
