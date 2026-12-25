// How the field is shaded with three.js, for whoever draws something on it: the materials for the map, water, sky and
// lamps (shading/), which share one set of uniforms (`seen`) for the vision through scopes and binoculars, lamplight,
// sun and mist.
export { dayStaticMat } from './shading/day.ts';
export { contact, lit, sunk } from './shading/lit.ts';
export { EYES, HOT, SCOPE, seen, THERMAL, type Vision } from './shading/seen.ts';
export { GRADIENT } from './shading/sky.ts';
export type { GroundUniforms } from './shading/surface.ts';
export { water } from './shading/water.ts';
