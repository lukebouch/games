// The bake: a map as one mesh, with the light on it worked out once. Its parts are in bake/, and bake/scene.ts puts them
// together.
export { rgb } from '../kit/three/color.ts';
export { gridInSteps, gridOf, inside } from './bake/grid.ts';
export { lightAt, sunny } from './bake/light.ts';
export type { Baked, GroundTex, Motion, Moving, Scene } from './bake/model.ts';
export { bake } from './bake/scene.ts';
export { decoInSteps, decoNear, type DecoNear } from './bake/trim.ts';
export { isSea, seaLevel } from './bake/water.ts';
