/** Compress the bright end of linear light, keeping the hue of painted surfaces.
 * A little white rolls into the hottest reflections and lamps. */
export const HIGHLIGHTS = `
vec3 highlights(vec3 c) {
  float peak = max(c.r, max(c.g, c.b));
  float over = max(0., peak - .62);
  float white = .62 + over / (1. + over / .38);
  vec3 paint = c * min(1., white / max(.001, peak));
  return mix(paint, vec3(white), .24 * smoothstep(.15, 2.6, over));
}`;
