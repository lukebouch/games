// Whatever three lights by itself, which is all that moves, made to take the field's own light, haze and water.
import {
  type Material,
  MeshBasicMaterial,
  type MeshLambertMaterial,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { SEA, sea, seaKey } from '../sea.ts';
import { CLOUDS } from '../weather.ts';
import { seen } from './seen.ts';
import { GATED_LIGHTS_BEGIN, SHADOW_PARS, SUN_SHADOW } from './shadows.ts';
import { BOUNCE } from './surface.ts';

type Shader = Pick<WebGLProgramParametersWithUniforms, 'uniforms' | 'vertexShader' | 'fragmentShader'>;

const LIT_PARS = `#include <common>
varying vec4 vLight;
uniform vec3 sun;
#ifdef BOUNCE
varying vec3 vBounce;
#endif
uniform bool day;`;
/** Stands in for three's `aomap_fragment`. What has no daylight at all is a lamp itself, bright whatever it lights. */
const LAMPLIGHT = `reflectedLight.indirectDiffuse *= vLight.a * weather.z;
reflectedLight.indirectDiffuse += diffuseColor.rgb * vLight.rgb * 2.0 * mix(1.0, lamps, step(0.02, vLight.a));
reflectedLight.directDiffuse *= (0.8 + 0.2 * min(1.0, vLight.a * 1.15)) * weather.y;
if (day && shadowMode > .5) {
  // The separate camera for the gun stays at the origin.
  vec3 world = fieldEye - vViewPosition * mat3(viewMatrix);
  reflectedLight.directDiffuse *= cloudLight(world, sun);
}
#ifdef BOUNCE
// Sunlight off what is near, coloured by it. Halved to fit, like lamplight. None by night.
if (day) reflectedLight.indirectDiffuse += diffuseColor.rgb * vBounce * (2.0 * BOUNCE);
#endif`;
const AIR = `#include <fog_fragment>
#ifdef USE_FOG
  float viewDist = length(vViewPosition);
  // A little blue air between successive rows of cover. Leave the first few metres clear.
  if (day) {
    float distanceAway = max(0.0, viewDist / fogNear - 0.06);
    float haze = 0.25 * distanceAway / (1.6 + distanceAway);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, haze);
  }
  // The valley fills before the peaks. Recover height from the view-space direction to the eye.
  if (mist > 0.0) {
    float altitude = cameraPosition.y - dot(vViewPosition, viewMatrix[1].xyz);
    float valley = 1.0 - smoothstep(8.0, 115.0, altitude);
    float bank = smoothstep(fogNear, fogNear + 245.0, viewDist);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, mist * bank * (0.08 + 0.23 * valley));
  }
#endif`;
/** What the scope by night and the binoculars make of it. */
const VISION = `#include <dithering_fragment>
if (vision > 0.5) {
  float noise = fract(sin(dot(floor(gl_FragCoord.xy / 2.0) + grain, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  if (vision < 1.5) {
    float l = dot(gl_FragColor.rgb, vec3(0.35, 0.5, 0.15)) + noise * 0.05;
    gl_FragColor.rgb = vec3(0.10, 1.0, 0.28) * l + smoothstep(0.75, 1.1, l) * 0.5;
  } else {
    float far = length(vViewPosition), cold = 0.05 + 0.11 * dot(diffuseColor.rgb, vec3(0.33)) + 0.05 * normal.y;
    cold = mix(cold * (1.0 - 0.6 * smoothstep(8.0, 70.0, far)), 0.5, 1.0 - step(0.02, vLight.a));
    gl_FragColor.rgb = vec3(mix(cold, 0.72 + 0.28 * max(0.0, normal.z), step(4.0, vLight.r)) + noise * 0.05);
  }
}`;

/**
 * Adds lamplight and daylight, baked or per box, to three's own sun and sky. With `bounce`, sunlight thrown back off
 * what is near as well, baked with the map.
 */
export function lit(m: MeshLambertMaterial, bounce = false) {
  if (bounce) m.defines = { ...m.defines, BOUNCE: BOUNCE.toFixed(3) };
  m.userData.ultra = { kind: 'lit', bounce };
  // Three goes by the source of the hook, which is the same with a sea and without.
  m.customProgramCacheKey = function (this: Material) {
    return this.onBeforeCompile.toString() + seaKey();
  };
  m.onBeforeCompile = shader => {
    fieldLight(shader);
    if (sea.on) inSea(shader);
  };
  return m;
}

function fieldLight(shader: Shader) {
  Object.assign(shader.uniforms, {
    sun: seen.sun,
    detail: seen.detail,
    shadowMode: seen.shadowMode,
    lift: seen.lift,
    weatherMap: seen.weatherMap,
    weather: seen.weather,
    fieldEye: seen.eye,
    drift: seen.drift,
    vision: seen.vision,
    lamps: seen.lamps,
    grain: seen.grain,
    mist: seen.mist,
    day: seen.day,
  });
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', LIT_PARS + '\nattribute vec4 light;\n#ifdef BOUNCE\nattribute vec4 bounce;\n#endif')
    .replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
vLight = light;
#ifdef BOUNCE
vBounce = bounce.rgb;
#endif`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      LIT_PARS + CLOUDS + '\nuniform vec3 fieldEye;\nuniform float vision, lamps, grain, mist;',
    )
    .replace('#include <shadowmap_pars_fragment>', [SHADOW_PARS, SUN_SHADOW].join('\n'))
    .replace(
      '#include <lights_fragment_begin>',
      GATED_LIGHTS_BEGIN.replace(
        'directionalLightShadow.shadowRadius,',
        'sunRadius(directionalLightShadow.shadowRadius),',
      ).replace('spotLightShadow.shadowRadius,', '0.0,'),
    )
    .replace('#include <aomap_fragment>', LAMPLIGHT)
    .replace('#include <fog_fragment>', AIR)
    .replace('#include <dithering_fragment>', VISION);
}

/**
 * The light, the haze and the look of the water on anything in it or seen through it. Goes after the rest of `lit`,
 * which leaves the names to replace.
 */
function inSea(shader: Shader) {
  Object.assign(shader.uniforms, sea.uniforms);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\n' + SEA)
    .replace(
      '#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>
bool seaIn = seaBelow();
#ifndef SEA_SURFACE
vec3 seaAt = fieldEye - vViewPosition * mat3(viewMatrix);
#endif`,
    )
    .replace(
      'reflectedLight.directDiffuse *= 0.8 +',
      `#ifndef SEA_SURFACE
// Whatever is a lamp itself is as bright down there.
if (vLight.a > .02 && seaWets(seaAt + normal * mat3(viewMatrix) * .3)) seaLit(seaAt, reflectedLight.directDiffuse, reflectedLight.indirectDiffuse);
#endif
reflectedLight.directDiffuse *= 0.8 +`,
    )
    .replace(
      '#include <opaque_fragment>',
      `#include <opaque_fragment>
#ifndef SEA_SURFACE
gl_FragColor.rgb = seaSeen(gl_FragColor.rgb, seaAt, seaIn);
#endif`,
    )
    .replace('#include <fog_fragment>', 'if (!seaIn) {\n#include <fog_fragment>')
    .replace('#include <dithering_fragment>', '}\n#include <dithering_fragment>');
}

/** For three's own see-through materials: they fade out with the water between. */
export function sunk<T extends Material>(m: T) {
  const before = m.onBeforeCompile;
  m.userData.ultra ??= { kind: 'plain' };
  m.customProgramCacheKey = () => before.toString() + 'sunk' + seaKey();
  m.onBeforeCompile = (shader, gl) => {
    before.call(m, shader, gl);
    if (!sea.on) return;
    Object.assign(shader.uniforms, sea.uniforms);
    shader.vertexShader =
      'varying vec3 vSeaAt;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvSeaAt = cameraPosition + mvPosition.xyz * mat3(viewMatrix);',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSeaAt;\n' + SEA)
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
if (seaBelow()) { vec3 ray = vSeaAt - seaEye; float far = length(ray); gl_FragColor.a *= exp(-.07 * seaRun(ray / far, far)); }`,
      );
  };
  return m;
}

/** Feather a single instanced footprint, strongest just under the feet. */
export function contact() {
  const m = new MeshBasicMaterial({
    userData: { ultra: { kind: 'contact' } },
    color: '#000',
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  m.onBeforeCompile = shader => {
    shader.vertexShader =
      'varying vec2 footprint;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfootprint = position.xz * 2.0;');
    shader.fragmentShader =
      'varying vec2 footprint;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `diffuseColor.a *= 1.0 - smoothstep(0.03, 1.0, dot(footprint, footprint));
#include <opaque_fragment>`,
      );
  };
  return sunk(m);
}
