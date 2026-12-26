import type { Color, DirectionalLight, HemisphereLight, Vector3 } from 'three';

/** Everyone in a match sees the same wave cross the pass. x is the shared
 * time in seconds, y the light hitting the mountain, z the violet fraction.
 * Two slow crests overlap sometimes. Their combined light stays bounded. */
export function auroraAt(phase: Vector3, seconds: number, still: boolean) {
  // Hold a representative exposure in reduced motion and battery saver.
  const t = still ? 8.7 : seconds;
  const green = (0.5 + 0.5 * Math.cos((t - 2.7) * 0.94 + 0.37 * Math.sin(t * 0.62))) ** 4;
  const violet = (0.5 + 0.5 * Math.cos((t - 6.1) * 0.737 + 0.32 * Math.cos(t * 0.51))) ** 5;
  return phase.set(t, 1 - (1 - green) * (1 - violet * 0.85), 0.09 + 0.52 * violet);
}

/** The sky fills all exposed surfaces. A smaller directional contribution
 * picks out roof edges and snow with the moon's existing shadow map.
 * This leaves the lamps, fog range and indoor sky occlusion alone. */
export function illuminatePass(
  phase: Vector3,
  sky: HemisphereLight,
  moon: DirectionalLight,
  fog: Color,
  ambient: number,
  direct: number,
) {
  const { y: wave, z: violet } = phase;
  const light = 0.2 + 0.8 * wave;
  sky.color.setRGB(0.32 + 0.19 * violet * light, 0.46 + (0.43 - 0.47 * violet) * light, 0.72 + 0.23 * violet);
  sky.groundColor.setRGB(0.063 + 0.063 * violet, 0.091 + 0.085 * light, 0.17 + 0.09 * violet);
  moon.color.setRGB(0.34 + 0.13 * violet * light, 0.47 + 0.29 * (1 - violet) * light, 0.81 + 0.12 * violet);
  sky.intensity = ambient + 0.026 + 0.142 * wave;
  moon.intensity = direct + 0.012 + 0.079 * wave;
  fog.r += (0.002 + 0.006 * violet) * light;
  fog.g += (0.017 - 0.012 * violet) * light;
  fog.b += (0.012 + 0.009 * violet) * light;
}

// A low wash over the peaks and a higher curtain. The folds lean as
// they climb. The ray pattern travels independently of the broader band.
export const AURORA = `
uniform vec3 aurora;
float falloff(float h, float width) {
  float d = h / width;
  return exp2(-d * d);
}
vec3 northernLights(vec3 dir) {
  if (dir.y < .022 || dir.y > .992) return vec3(0.);
  const float tau = 6.28318531;
  float a = atan(dir.x, dir.z);
  float y = asin(dir.y);
  float t = aurora.x;
  vec2 drift = textureLod(weatherMap, vec2(2. * a / tau - t * .009, .56 + t * .016), 0.).rg - .5;
  // A diffuse, nearly horizontal green arch with a warmer lower edge.
  float foot = .25 + .061 * sin(2. * a + .26 * t) + .042 * sin(5. * a - .37 * t) + .048 * drift.x;
  float h = y - foot;
  float air = .57 + .29 * sin(3. * a + t * .68) + .23 * drift.y;
  float sweep = smoothstep(-.27, 1., sin(7. * a - 2.7 * t + drift.x));
  float pulse = .57 + .56 * aurora.y + .41 * sweep;
  float arch = falloff(h, .066 + .035 * drift.x) * air * pulse;
  vec3 col = vec3(.159, .266, .056) * arch;
  col += vec3(.013, .034, .04) * falloff(h, .198) * air;
  // As the eye rises, one broad fold can separate into several shafts
  // with dark sky between. All angular noise repeats across north.
  float lift = smoothstep(-.1, .69, h);
  float lean = (.16 * sin(2. * a + t * .28) + .1 * cos(7. * h - t * .57)) * lift;
  float x = a + lean + .037 * drift.x;
  vec2 cloud = textureLod(weatherMap, vec2(3. * x / tau + t * .009, .24 + .06 * y + .022 * t), 0.).rg;
  float band = cos(4. * x - 2.44 - .29 * t + .57 * sin(3. * x + .46 * t));
  float fold = smoothstep(-.36, .83, band + .49 * (cloud.r - .5));
  float edge = cos(16. * x - .86 * t + 2.7 * cloud.r);
  float strands = smoothstep(.26, .91, .42 * cloud.g + .31 * cloud.r + .27 * (.5 + .5 * edge));
  float bottom = h - .057 * sin(6. * x + .61 * t) - .037 * drift.x;
  float rise = smoothstep(-.106, .029, bottom) * (1. - smoothstep(.28, 1.04, bottom));
  float plume = fold * rise * (.18 + .95 * strands);
  // Quick local pulses within the curtain, with a longer, softer afterglow.
  float burst = smoothstep(.2, 1., cos(9. * x + 3.21 * t + 1.4 * sin(t * .66 + 6. * x)));
  float bright = .51 + .77 * aurora.y + burst * (.54 + .84 * cloud.g);
  float top = smoothstep(.04, .57, bottom + .07 * drift.y);
  vec3 glow = mix(vec3(.145, .35, .172), vec3(.056, .238, .173), top);
  float violet = smoothstep(.42, .91, .5 + .5 * sin(2. * a + .68 * t)) * (.83 + .25 * aurora.z);
  glow = mix(glow, vec3(.095, .05, .212), violet * top);
  col += glow * plume * bright;
  // On active folds a few brighter rays reach down just past the green belt.
  float rays = smoothstep(.36, .78, cloud.g) * fold;
  col += vec3(.11, .175, .053) * rays * falloff(bottom, .139) * (burst + .18);
  col += vec3(.018, .017, .057) * falloff(h - .15, .44) * (.39 + .48 * cloud.r);
  return col * smoothstep(.022, .15, dir.y) * (1. - smoothstep(.86, .992, dir.y));
}`;
