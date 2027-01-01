// Water: the field's own light on it, with its waves, foam, mirror and glints, and what a sea adds to that.
import { type Color, MeshLambertMaterial, type WebGLProgramParametersWithUniforms } from 'three';
import type { Reflection } from '../reflection.ts';
import { CEILING, sea, seaKey } from '../sea.ts';
import { Ripples, SWELL, WATER_FINISH, WATER_LIGHT, WATER_LIGHT_FAST, WATER_PARS } from '../water.ts';
import { lit } from './lit.ts';
import { seen } from './seen.ts';

type Shader = Pick<WebGLProgramParametersWithUniforms, 'uniforms' | 'vertexShader' | 'fragmentShader'>;
/** Of the sea: inside the fence, where it shows what is under it, or what goes on from there to the horizon. */
type Part = 'clear' | 'far';

/**
 * The same sky, shadows, lamps and night vision as the banks. `fast` uses a cheaper shader for distant vista water and
 * Low quality.
 */
export function water(
  time: { value: number },
  ripples: Ripples,
  sky: Color,
  fast = false,
  reflection?: Reflection,
  part?: Part,
) {
  const clear = part === 'clear';
  const material = lit(new MeshLambertMaterial());
  const lightIt = material.onBeforeCompile;
  const variant = fast ? 'distantWater' : reflection ? 'mirroredWater' : 'water';
  material.customProgramCacheKey = () => variant + (part ?? '') + seaKey();
  material.userData.ultra = { kind: 'water', fast, reflection, time, ripples, sky, clear, far: part === 'far' };
  // One draw for both sides, before anything else see-through: it hides from above whatever is in the water, and from
  // below what is in the air.
  if (clear) {
    material.transparent = true;
    material.forceSinglePass = true;
  }
  material.onBeforeCompile = (shader, gl) => {
    lightIt.call(material, shader, gl);
    if (reflection) {
      shader.uniforms.mirror = reflection.map;
      shader.uniforms.mirrorProjection = reflection.projection;
      shader.uniforms.reflectWater = reflection.enabled;
    }
    Object.assign(shader.uniforms, {
      time,
      deep: seen.deep,
      shallow: seen.shallow,
      skyColour: { value: sky },
      fishShadows: ripples.fishShadows,
      rings: ripples.rings,
      ringCount: ripples.count,
    });
    // It lies still along the fence, and out from there.
    const still = part === 'far' || (fast && !clear);
    addWaves(shader, still);
    if (fast) addPlainLight(shader);
    else addFullLight(shader, !!reflection, clear && sea.on);
    if (sea.on) addSea(shader, fast, part);
  };
  return material;
}

function addWaves(shader: Shader, still: boolean) {
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
${still ? '' : SWELL}
attribute float shallows;
attribute vec4 channel;
varying vec4 vWater;
varying vec3 vChannel;`,
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
${still ? '' : 'transformed.y += swell(position.xz) * channel.w;'}
vWater = vec4(transformed + modelMatrix[3].xyz, shallows);
vChannel = channel.xyz;`,
    );
}
function addPlainLight(shader: Shader) {
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\n' + WATER_PARS)
    .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n' + WATER_LIGHT_FAST);
}

const MIRROR_PARS = `
uniform sampler2D mirror;
uniform mat4 mirrorProjection;
uniform bool reflectWater;`;
const mirror = (clear: boolean) => `
if (reflectWater && vision < .5) {
  vec4 projected = mirrorProjection * vec4(vWater.xyz, 1.0);
  vec2 screen = 0.5 + 0.5 * projected.xy / projected.w;
  vec2 ripple = (mat3(viewMatrix) * vec3(up.x, 0.0, up.z)).xy;
  screen += vec2(ripple.x, wave * 0.1 + ripple.y) * vec2(0.027, 0.058) * (1.0 - shore) * (0.3 + 0.7 * fine);
  vec3 reflected = texture2D(mirror, clamp(screen, 0.001, 0.999)).rgb;
  vec3 shown = mirrorWater(outgoingLight, reflected, g2, shore, day);
  outgoingLight = ${clear ? 'mix(shown, outgoingLight, offshore(vWater.xyz))' : 'shown'};
  outgoingLight += vec3(0.35, 0.46, 0.5) * foam;
}`;
function addFullLight(shader: Shader, mirrored: boolean, clear: boolean) {
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\n' + WATER_PARS + (mirrored ? MIRROR_PARS : ''))
    .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n' + WATER_LIGHT)
    .replace(
      '#include <opaque_fragment>',
      `${mirrored ? mirror(clear) : ''}
${WATER_FINISH}
#include <opaque_fragment>`,
    );
}

function addSea(shader: Shader, fast: boolean, part: Part | undefined) {
  addCeiling(shader);
  if (part && !fast) addGusts(shader);
  addCloudShade(shader, part);
  if (part === 'clear') addClearness(shader, fast);
  else if (fast || part) addBeyond(shader, part);
}
/** From below it is a ceiling. */
function addCeiling(shader: Shader) {
  shader.fragmentShader =
    '#define SEA_SURFACE\n' +
    shader.fragmentShader
      .replace(
        'bool seaIn = seaBelow();',
        `bool seaIn = seaBelow();
// Never the side of it that the eye is not on: the lens has gone through that already.
if (seaIn == gl_FrontFacing) discard;
if (seaIn) {
  vec3 ray = vWater.xyz - seaEye;
  float far = length(ray);
  ray /= far;
  gl_FragColor = vec4(seaThrough(seaCeiling(vWater.xyz, ray, far, skyColour), ray, seaRun(ray, far)), 1.);
  #include <colorspace_fragment>
  return;
}`,
      )
      .replace('#include <lights_lambert_pars_fragment>', '#include <lights_lambert_pars_fragment>\n' + CEILING);
}
/**
 * A pond's crests and pools of light come round again every few metres, which from a parachute over the open sea is a
 * grid. Out here they bend this way and that and come in gusts, and the bed has its own net of light.
 */
function addGusts(shader: Shader) {
  shader.fragmentShader = shader.fragmentShader
    .replace(
      'vec2 wind = p -',
      'vec2 roam = 2.3 * sin(p.yx * vec2(.171, .137) + vec2(.4, 2.1)) + .9 * sin(p.yx * vec2(-.43, .39) + p * .11);\nfloat gust = seaBeam(p * .55 + 40.);\nvec2 wind = p + roam -',
    )
    .replace('foam = 0.48 *', 'foam = (.12 + .5 * gust) *')
    .replace(
      'float crest = smoothstep(0.65, 1.48, wave) * fine;',
      'float crest = smoothstep(0.65, 1.48, wave) * fine * (.25 + .9 * gust);',
    )
    .replace('vec2 tile = p *', 'vec2 tile = (p + roam) *')
    .replace('(0.15 + 0.24 * shore));', '(0.15 + 0.24 * shore) * (.12 + .6 * gust));');
}
/**
 * The shadow of one cloud on the sky's own light is hardly there: on the open sea it would be a dark blotch. A sky full
 * of them is another matter. A `part` is the sea wherever a game has moved it to, and the rest may be a pond.
 */
function addCloudShade(shader: Shader, part: Part | undefined) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '*= cloudLight(world, sun)',
    `*= mix(1., cloudLight(world, sun), ${part ? '' : 'abs(vWater.y - seaLevel) > .3 ? 1. : '}mix(.25, 1., smoothstep(0., .2, weather.x)))`,
  );
}
/** Beyond the fence no bed is drawn to be seen through it. */
function addBeyond(shader: Shader, part: Part | undefined) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `${part ? '' : 'if (abs(vWater.y - seaLevel) < .1) '}outgoingLight = seaBeyond(outgoingLight, vWater.xyz, g2);\n#include <opaque_fragment>`,
  );
}
/** Look down into it and it is clear, out across it and it is all sky. What shines on it shows whatever is below. */
function addClearness(shader: Shader, fast: boolean) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `float seaDepth = (1. - vWater.w) * .7;
float solid = mix(.12, .46, smoothstep(.3, 10., seaDepth));
solid = mix(solid, 1., min(1., g2 * 1.25));
${fast ? '' : 'solid = max(solid, clamp(foam * 1.2 + dot(outgoingLight - diffuseColor.rgb * 1.5, vec3(.5)), 0., 1.));'}
// At the fence the opaque sea takes over from the bed and mirror. Blend the
// two composites, keeping the water clear around a swimmer at the boundary.
float edge = offshore(vWater.xyz) * smoothstep(12., 36., length(vWater.xyz - seaEye));
if (edge > 0.) {
  solid = mix(solid, 1., edge);
  outgoingLight = mix(outgoingLight, seaBeyond(outgoingLight, vWater.xyz, g2), edge / solid);
}
diffuseColor.a = solid;
#include <opaque_fragment>`,
  );
}
