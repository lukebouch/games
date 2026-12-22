// A sky of its own, for a world that isn't always out under a clear summer noon. Paintball's maps have none, and look as they always have:
// what is here only takes over the numbers their sky is drawn with. Splashdown picks one for each match (splashdown/skies/).
import { BufferAttribute, Color, CylinderGeometry, type Vector4 } from 'three';

/** What of a sky is settled before the map is baked, as the light is baked with it. */
export type Heavens = {
  /** By how much the world is lit: the sky all round, and the sun or moon. */
  light: readonly [sky: number, sun: number];
  /** It is night, and the light in the sky is the moon's, with stars. The lanterns are lit, but nobody needs a torch. */
  moon?: boolean;
  /** Northern lights. */
  polar?: boolean;
  /** How many banks of cloud stand round the horizon. */
  banks: number;
  /** Recolours what grows and what is built beyond the island, as the island itself was. Up is a face that looks at the sky. */
  tint?(c: string): string;
};
/** What of it can change while they play. */
export type Sky = {
  /** The top of the sky, and the air everything fades into. */
  high: Color; air: Color;
  /** Light that gathers round the sun and how strong, and the sky low down across from it and how much of that there is. */
  warm: Vector4; dusk: Vector4;
  /** Hills a long way off. */
  ridge: Color;
  /** The dark and the lit side of clouds. */
  shade: Color; cream: Color;
  /** How much more of the sky clouds cover, what gets through of the sun and of the sky's light, and how hard the wind blows. 0, 1, 1 and 1 are Paintball's. */
  weather: Vector4;
  /** Fog lying low: how high it reaches, how thick it is, and over how many metres it thins out at the top. No thickness is none. */
  bank: Vector4;
  /** How far off things start to fade and are gone, in metres. */
  near: number; far: number;
};

const mix = (a: readonly number[], b: readonly number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);
const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Paintball's own sky: how the colours in it go by how high the sun stands. */
export function skyBy(sunY: number, s: Pick<Sky, 'warm' | 'dusk' | 'ridge' | 'shade' | 'cream' | 'weather' | 'bank'>) {
  const late = 1 - smooth(0.28, 0.72, sunY), sunset = 1 - smooth(0.28, 0.7, sunY);
  const set = (c: Color, [r, g, b]: number[]) => { c.r = r; c.g = g; c.b = b; };
  const [r, g, b] = mix([0.40, 0.65, 0.98], [0.49, 0.37, 0.76], late);
  s.dusk.set(r, g, b, 0.30 + 0.37 * late); s.warm.set(1, 0.38, 0.096, 0.07 + 0.22 * late);
  set(s.ridge, mix([0.25, 0.49, 0.87], [0.42, 0.32, 0.65], sunset));
  set(s.shade, mix([0.51, 0.68, 0.9], [0.51, 0.39, 0.61], sunset)); set(s.cream, mix([1, 0.98, 0.89], [1, 0.68, 0.46], sunset));
  s.weather.set(0, 1, 1, 1); s.bank.set(0, 0, 1, 0);
}

/** Fog that lies low, so that hills and roofs stand out of it. It thins out from the ground up, which can be added up along a line of sight without stepping along it. */
export const BANK = `
uniform mat4 toWorld;
uniform vec2 shift;
uniform vec4 bank;
uniform vec3 air;
uniform sampler2D weatherMap;
uniform float drift;
// How much of it lies over a height.
float over(float y) { return bank.z * log(1. + exp(clamp((bank.x - y) / bank.z, -30., 30.))); }
vec3 lowFog(vec3 col, vec3 eye, vec3 ray, float z) {
  // Nothing past the edge of the sky, which looks out over a flat sea of it.
  z = min(z, 1400.);
  vec3 to = eye + ray * z;
  // Its top is not flat, but rolls slowly by.
  float tall = bank.x + 1.5 * bank.z, into = eye.y > tall && to.y < tall ? (eye.y - tall) / (eye.y - to.y) : 0.;
  vec2 at = mix(eye.xz, to.xz, eye.y > tall ? into : min(1., 26. / max(1., length(ray.xz) * z)));
  vec2 flow = (at - vec2(1.6, .7) * drift) / 520.;
  float roll = textureLod(weatherMap, flow, 0.).r * .7 + textureLod(weatherMap, flow * 3.1 + .37, 0.).r * .3;
  float drop = eye.y - to.y, thick = abs(drop) < .02 ? 1. / (1. + exp(clamp((eye.y - bank.x) / bank.z, -30., 30.))) : (over(to.y) - over(eye.y)) / drop;
  float hidden = 1. - exp(-bank.y * (.35 + 1.3 * smoothstep(.3, .7, roll)) * max(0., thick) * length(ray) * z);
  // Seen from over it, it is a landscape of its own.
  float high = smoothstep(0., 40., eye.y - tall);
  vec3 lit = air * mix(1., .86 + .3 * roll, high);
  return mix(col, lit, hidden);
}`;
/** The wall round Elimination's ring under a sky of its own: metres above the eye, and how much of it shows there. It thins out upwards, as it would colour half the sky. */
const THINS = [[-320, 1], [10, 1], [32, 0.45], [75, 0.12], [125, 0]] as const;
export function thinWall() {
  const g = new CylinderGeometry(1, 1, 1, 160, THINS.length - 1, true), at = g.attributes.position, seen = new Float32Array(at.count * 4).fill(1);
  // Its rows go from the top down.
  for (let i = 0; i < at.count; i++) { const [y, a] = THINS[THINS.length - 1 - Math.floor(i / 161)]; at.setY(i, y); seen[i * 4 + 3] = a; }
  g.setAttribute('color', new BufferAttribute(seen, 4)); g.computeBoundingSphere();
  return g;
}
