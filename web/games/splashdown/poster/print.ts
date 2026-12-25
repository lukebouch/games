// The material of all that stands still. Meshes say which family of ink each corner or each instance is in, as a number, so the inks can change with the weather while the meshes stay.
import { BufferAttribute, type BufferGeometry, DoubleSide, FrontSide, InstancedBufferAttribute, MeshLambertMaterial } from 'three';
import { LAYERED, SHAPED } from '../../../kit/three/shapes.ts';
import { seaKey } from '../../../engine/sea.ts';
import { inSea, seen } from '../../../engine/shading.ts';
import { familyNumber } from './families.ts';
import { INK, NOISE, PRINT, uniforms } from './press.ts';
import { SHADE } from './shade.ts';

/** `land` fades by the mile and `each` instance as a whole. The rest is for a layer to add with `more`. */
export type Kind = 'land' | 'each';
export type More = {
  /** Tells its program from others. */ key: string; uniforms?: Record<string, { value: unknown }>; /** Before `main`, in each shader. */ vertex?: string; fragment?: string;
  /** In the vertex shader, once `transformed` is set, to bend it. */ bend?: string;
  /** In the vertex shader, once `vInk`, `vN`, `vInkAt` and `worldPosition`, which its shadow goes by, are set. */ sent?: string;
  /** In the fragment shader, where `A`, `B`, `vN`, `vInkAt`, `vInkFar` and `lit` are known, to change the inks before they are toned. Set `glows` to 1 for what is a light itself: it is printed plain, and shows further through the haze. */ inks?: string;
  /** And once they are toned, on `c`, before the air. */ toned?: string;
};
/** Attribute `ink` is the family's number, from `inksOf` or `instanceInks`. `miles` has an instance fade as land does, for what is kilometres off. It can be used for smooth Boxes (kit/three/shapes.ts) too, for which `sent` has to say the ink. */
export function print(kind: Kind, { sided = false, miles = false, more }: { sided?: boolean; miles?: boolean; more?: More } = {}) {
  const m = new MeshLambertMaterial({ color: '#fff', side: sided ? DoubleSide : FrontSide, fog: false });
  m.defines = kind === 'each' ? { EACH: 1 } : {};
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms(), { vision: seen.vision, grain: seen.grain, fieldEye: seen.eye, sun: seen.sun }, more?.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute float ink;
flat varying float vInk;
varying vec3 vN, vInkAt;
#ifdef EACH
varying float vInkFar;
#endif
#ifdef SHAPED
${SHAPED}
#endif
${more?.vertex ?? ''}`).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
#ifdef SHAPED
vec3 shapedAt;
shaped(instanceMatrix, normal, shapedAt, objectNormal);
#endif`).replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef SHAPED
transformed = shapedAt;
#endif
${more?.bend ?? ''}`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
vInk = ink;
#ifdef EACH
vInkFar = distance((modelMatrix * vec4(instanceMatrix[3].xyz, 1.)).xz, cameraPosition.xz); vN = normalize(mat3(instanceMatrix) * (objectNormal / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)))); vInkAt = (instanceMatrix * vec4(transformed, 1.)).xyz;
#else
vN = objectNormal; vInkAt = transformed;
#endif
#ifdef SHAPED${LAYERED}
#endif
${more?.sent ?? ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
flat varying float vInk;
varying vec3 vN, vInkAt;
#ifdef EACH
varying float vInkFar;
#else
// By the pixel, as one face of the land may go on for a long way.
#define vInkFar distance(vInkAt.xz, cameraPosition.xz)
#endif
uniform float vision, grain;
uniform vec3 fieldEye, sun;
${NOISE}
${INK}
${PRINT}
${more?.fragment ?? ''}`).replace('#include <shadowmap_pars_fragment>', SHADE).replace('#include <color_fragment>', '')
      .replace('#include <opaque_fragment>', `
float lit = reflectedLight.directDiffuse.g / max(directionalLights[0].color.g * RECIPROCAL_PI, 1e-3), on = inkOn(lit, vN);
int ink = int(vInk + .5);
vec3 A = inkA(ink), B = inkB(ink);
float glows = 0.;
${more?.inks ?? ''}
on = max(on, glows);
// Shade is lighter the further off, so far woods and towns lie quiet.
B = mix(B, A, .42 * smoothstep(70., 330., vInkFar));
vec3 c = inkTone(A, B, on, lit, vN);
if (inkLampsOn > 0) c = inkLamplight(c, A, on, vN, vInkAt);
${more?.toned ?? ''}
c = inkFar(c, ${kind === 'each' && !miles ? 'inkSheets' : 'inkMiles'}(vInkFar) * (1. - .6 * glows), on, vInkFar, vInkAt);
if (vision > .5) c = vec3(.06 + .16 * dot(c, vec3(.33)) + .05 * vN.y + (fract(sin(dot(floor(gl_FragCoord.xy / 2.) + grain, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .05);
gl_FragColor = vec4(asLight(c), 1.);`);
    if (seaKey()) inSea(s);
  };
  m.customProgramCacheKey = () => `print ${kind} ${miles} ${more?.key ?? ''} ${seaKey()}`;
  return m;
}
/** The inks of a mesh, from runs of so many corners in a colour. */
export function inksOf(g: BufferGeometry, runs: readonly (readonly [n: number, c: string])[]) {
  const a = new Uint8Array(g.getAttribute('position').count);
  let i = 0;
  for (const [n, c] of runs) { a.fill(familyNumber(c), i, i + n); i += n; }
  g.setAttribute('ink', new BufferAttribute(a, 1));
  return g;
}
export const instanceInks = (colours: readonly string[]) => new InstancedBufferAttribute(Uint8Array.from(colours, familyNumber), 1);
