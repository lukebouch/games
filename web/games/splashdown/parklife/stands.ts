// Where things to do in the park can stand, in metres: feet, and the way someone using it faces. Written by scripts/splashdown-island/park.ts, so run it again after moving anything.
import type { Water } from './ground.ts';

type Row = readonly [x: number, y: number, z: number, yaw: number];
/** The last two are what water it is and how far out the float lies. */
export const RODS: readonly (readonly [...Row, water: Water, out: number])[] = [
  [151, 0, -78, 2.356, 'sea', 7], // Maple Mill
  [-216, 0, 161, 0.393, 'sea', 7], // Kelp Forest
  [111, 0, -190, 5.498, 'sea', 7], // Fern Gorge
  [106, 0, 44, 5.498, 'sea', 7], // Sunken City
  [205, 0, 113, 0.393, 'sea', 7], // Boardwalk Park
  [167, 1, 113, 0.785, 'sea', 7], // Boardwalk Park
  [234, 0.8, 200, 3.534, 'sea', 7], // Boardwalk Park
  [-139, 0, -236, 5.498, 'deep', 7], // Smugglers’ Cove
  [245, 0.5, -18, 3.142, 'deep', 7], // Sunken City
  [-189, 0.5, -255, 5.105, 'deep', 7], // Smugglers’ Cove
  [258, 0.5, 16, 2.749, 'deep', 7], // Lighthouse Point
  [299, 3.5, -15, 4.32, 'deep', 7], // Lighthouse Point
  [-288, 0.5, -70, 0.393, 'deep', 7], // Lost Temple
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
  [-59, 0, 221, 3.534, 'marsh', 7], // Stilt Town
  [-122, 0.5, 226, 3.927, 'marsh', 7], // Stilt Town
  [-96, 0.9, 234, 0.393, 'marsh', 7], // Stilt Town
  [-95, 0.9, 207, 3.927, 'marsh', 7], // Stilt Town
];
export const VIEWERS: readonly Row[] = [
  [10, 19, 96, 5.498], // Red Canyon
  [-94, 37, -100, 5.105], // Mirror Lake
  [72, 13, 64, 1.178], // Sunken City
  [156, 7.5, 154, 1.571], // Boardwalk Park
  [-74, 18.5, 94, 1.571], // Geyser Basin
  [-150, 17.37, 58, 5.105], // Geyser Basin
  [126, 16, -130, 1.963], // Maple Mill
  [-140, 13.6, 168, 0.785], // Stilt Town
  [-2, 23.5, 174, 0], // Red Canyon
  [290, 20.5, 16, 1.571], // Lighthouse Point
  [224, 5.37, -60, 1.963], // Sunken City
  [-42, 11, 10, 5.89], // Mirror Lake
  [218, 7.5, 150, 1.963], // Boardwalk Park
  [-242, 18.19, 30, 5.498], // Giant Grove
];
export const FIRES: readonly Row[] = [
  [-106, 10.5, 67, -2.29], // Geyser Basin
  [-87, 10.5, 20, 0.25], // Geyser Basin
  [-45, 10.5, -57, -1.69], // Mirror Lake
  [-166, 10.5, -67, -2.83], // Granite Valley
  [32, 8.5, -84, -2.99], // Harvest Farm
  [156, 12.5, -150, -1.03], // Maple Mill
  [6, 10, -108, 2.47], // Mirror Lake
  [-258, 10, 36, 2.52], // Giant Grove
  [-9, 5, 150, 2.87], // Red Canyon
  [48, 9, -151, -1.91], // Fern Gorge
  [-217, 13, -7, 2.84], // Giant Grove
  [85, 3.5, 134, -2.82], // Boardwalk Park
];
export const SPRINGS: readonly Row[] = [
  [-122, 10.5, 42, -2.93], // Geyser Basin
  [-93, 10.5, 52, 1.27], // Geyser Basin
  [-105, 10.5, 31, -3], // Geyser Basin
  [-82, 10, 35, -2.27], // Geyser Basin
  [-112, 10.5, 61, -2.04], // Geyser Basin
  [-177, 11, -12, 2.8], // Giant Grove
  [55, 9, -154, 3], // Fern Gorge
  [-119, 10.5, -66, 2], // Mirror Lake
  [-149, 11.5, -114, -0.09], // Granite Valley
  [103, 13.5, -153, 0.9], // Fern Gorge
];
export const STALLS: readonly Row[] = [
  [187, 1.5, 171, 2.356], // Boardwalk Park
  [169, 1.5, 207, -0.785], // Boardwalk Park
  [4, 5, -27, -2.356], // Harvest Farm
  [-71, 10.5, -54, 2.356], // Mirror Lake
  [284, 8.5, 12, -3.142], // Lighthouse Point
  [-92, 0.5, 200, -3.142], // Stilt Town
  [4, 17.5, 188, -0.785], // Dry Gulch
  [163, 12.5, -144, -2.356], // Maple Mill
  [-181, 5.5, 197, 3.142], // The Maze
  [66, 9, -144, -1.571], // Fern Gorge
];
export const KITES: readonly Row[] = [
  [-139, 13.6, 183, 2.95], // Stilt Town
  [-21, 18, 104, 2.47], // Red Canyon
  [-124, 42, -99, -2.24], // Granite Valley
  [257, 1, 100, 1.86], // Boardwalk Park
  [-302, 0.5, 171, -3], // Kelp Forest
  [170, 7.5, 144, -2.69], // Boardwalk Park
  [282, 16, -33, 2.84], // Lighthouse Point
  [81, 9, -90, -1.35], // Fern Gorge
  [160, 1, 244, -1.4], // Boardwalk Park
];
