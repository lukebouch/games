// The country beyond the fence, for looks only: how high it stands anywhere, its colours, its trees and what is built
// on it. Each level lays out its own hills, rivers, forests and villages on top of a base terrain made from noise. The
// server never builds it. It is all in land/.
export { countryOf, type Country } from './land/country.ts';
export { freight } from './land/freight.ts';
export { groundColour } from './land/ground-colour.ts';
export { fbm, lerp, noise, ridged } from './land/noise.ts';
export { vistaOf, type Vista } from './land/vista.ts';
