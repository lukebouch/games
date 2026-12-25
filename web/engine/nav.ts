// Works out where feet can get to, with the real limits of body.ts. Robots find their way with it, and tests check the
// maps with it. It is slow work, so a match does it in slices.
export { buildNav, navSteps } from './nav/build.ts';
export { check, problems, type Patch } from './nav/check.ts';
export { flood, outwardSteps } from './nav/flood.ts';
export { columnAt, nodeAt, type Nav } from './nav/graph.ts';
export { block, guideOf, type Guide } from './nav/guide.ts';
export { path, pathSteps } from './nav/path.ts';
export { scratch, type Scratch, type Way } from './nav/search.ts';
export { Walker } from './nav/walker.ts';
