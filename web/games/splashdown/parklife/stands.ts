// Where things to do in the park can stand, in metres: feet, and the way someone using it faces. Written by scripts/splashdown-island/park.ts, so run it again after moving anything.
import type { Water } from './ground.ts';

type Row = readonly [x: number, y: number, z: number, yaw: number];
/** The last two are what water it is and how far out the float lies. */
export const RODS: readonly (readonly [...Row, water: Water, out: number])[] = [
  [152, 0, -78, 4.32, 'sea', 7], // Maple Mill
  [110, 0, -190, 1.178, 'sea', 7], // Fern Gorge
  [167, 1, 113, 0.785, 'sea', 7], // Boardwalk Park
  [108, 0, 44, 5.89, 'sea', 7], // Sunken City
  [-215, 0, 161, 1.178, 'sea', 7], // Kelp Forest
  [206, 0, 111, 1.178, 'sea', 7], // Boardwalk Park
  [29, 0.5, 255, 2.356, 'sea', 7], // Dry Gulch
  [256, 0, 13, 2.749, 'deep', 7], // Lighthouse Point
  [-139, 0, -237, 1.178, 'deep', 7], // Smugglers’ Cove
  [-186, 0.5, -253, 4.712, 'deep', 7], // Smugglers’ Cove
  [35, 0.5, -228, 5.105, 'deep', 7], // Sea Fort
  [-296, 0.5, -162, 0.393, 'deep', 7], // Lost Temple
  [-292, 0.5, -119, 1.178, 'deep', 7], // Lost Temple
  [-155, 12, -95, 0, 'river', 7], // Granite Valley
  [45, 1.5, 14, 2.749, 'river', 7], // Harvest Farm
  [-39, 11, 12, 5.105, 'river', 4.2], // Mirror Lake
  [-133, 11, -60, 2.749, 'river', 4.2], // Granite Valley
  [-150, 30, -158, 5.89, 'river', 7], // Thunder Peaks
  [-97, 3, 122, 4.712, 'river', 7], // Red Canyon
  [53, 7, 147, 1.178, 'river', 7], // Red Canyon
  [-86, 10.55, -43, 1.178, 'lake', 7], // Mirror Lake
  [-60, 10.55, -17, 0.785, 'lake', 7], // Mirror Lake
  [-72, 10.55, 7, 0.785, 'lake', 7], // Mirror Lake
  [-120, 10, 17, 1.571, 'lake', 7], // Geyser Basin
  [-144, 10.55, 6, 0, 'lake', 7], // Giant Grove
  [-43, 11, 8, 1.178, 'lake', 4.2], // Mirror Lake
  [1, 2.45, 34, 4.712, 'pond', 7], // Harvest Farm
  [19, 2.45, 25, 5.89, 'pond', 4.2], // Harvest Farm
  [-97, 10.5, 77, 5.498, 'hot', 5.5], // Geyser Basin
  [-60, 0, 221, 1.963, 'marsh', 7], // Stilt Town
  [-95, 0.9, 207, 3.927, 'marsh', 7], // Stilt Town
  [-95, 0.9, 234, 0.785, 'marsh', 7], // Stilt Town
  [-137, 0.5, 237, 4.712, 'marsh', 7], // Stilt Town
];
export const VIEWERS: readonly Row[] = [
  [-94, 37.5, -96, 4.32], // Mirror Lake
  [8, 19, 96, 0.393], // Red Canyon
  [72, 13, 64, 1.178], // Sunken City
  [156, 7.5, 154, 1.571], // Boardwalk Park
  [86, 15, -146, 1.963], // Fern Gorge
  [-140, 13.6, 184, 2.356], // Stilt Town
  [150, 9, -124, 2.749], // Maple Mill
  [46, 17.5, 172, 4.712], // Dry Gulch
  [-58, 18.5, 102, 2.749], // Red Canyon
  [-64, 10.55, -38, 1.571], // Mirror Lake
  [-208, 57, -154, 4.32], // Thunder Peaks
  [12, 24.5, 232, 4.32], // Dry Gulch
  [28, 11.5, -88, 3.142], // Fern Gorge
  [-122, 10.5, 110, 3.142], // Geyser Basin
];
export const FIRES: readonly Row[] = [
  [-107, 10.5, 47, 0.1], // Geyser Basin
  [32, 8.5, -82, -2.97], // Harvest Farm
  [291, 8.5, 11, 1.52], // Lighthouse Point
  [85, 3.5, 134, -2.82], // Boardwalk Park
  [158, 12.5, -149, 2.09], // Maple Mill
  [49, 9, -152, -2.39], // Fern Gorge
  [-129, 12, 81, 1.5], // Geyser Basin
  [58, 5, 119, -2.01], // Red Canyon
  [-77, 3.5, 131, 2.95], // Red Canyon
  [-72, 2, -249, 2.33], // Smugglers’ Cove
  [2, 7.5, -125, -3], // Fern Gorge
  [-31, 6.5, 67, -2.97], // Red Canyon
];
export const SPRINGS: readonly Row[] = [
  [-120, 10.5, 44, 2.17], // Geyser Basin
  [-129, 12, 72, -1.49], // Geyser Basin
  [-116, 10.5, 59, -3], // Geyser Basin
  [-59, 10, 37, 0.25], // Geyser Basin
  [-103, 10.5, 40, 0.68], // Geyser Basin
  [57, 9, -152, -2.51], // Fern Gorge
  [-169, 10.5, -13, 2.21], // Giant Grove
  [-163, 11.5, -119, 1.1], // Granite Valley
  [66, 9, -97, -2.65], // Fern Gorge
  [124, 14, -151, -3], // Fern Gorge
];
export const STALLS: readonly Row[] = [
  [187, 1.5, 171, 2.356], // Boardwalk Park
  [155, 1.5, 195, -0.785], // Boardwalk Park
  [20, 3.5, -20, 1.571], // Harvest Farm
  [-70, 10.5, -61, 3.142], // Mirror Lake
  [284, 8.5, 9, -3.142], // Lighthouse Point
  [-93, 0.5, 200, -1.571], // Stilt Town
  [18, 18, 180, 2.356], // Dry Gulch
  [183, 12.5, -151, 2.356], // Maple Mill
  [-214, 1.5, 219, -1.571], // The Maze
  [66, 9, -144, -1.571], // Fern Gorge
];
export const KITES: readonly Row[] = [
  [-23, 18, 102, -1.25], // Red Canyon
  [-124, 42, -99, -2.24], // Granite Valley
  [252, 1, 96, 0.98], // Boardwalk Park
  [136, 14, -148, 1.8], // Maple Mill
  [159, 1, 244, 2.41], // Boardwalk Park
  [-290, 0.5, 181, 2.98], // Kelp Forest
  [40, 18.5, 175, -2.9], // Dry Gulch
  [72, 2.5, -8, 2.01], // Harvest Farm
  [-197, 1.5, 172, 1.7], // The Maze
];
