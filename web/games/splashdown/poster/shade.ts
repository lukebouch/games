// Shadows with a clean edge. The field's own shadow map takes in the whole island and is far too coarse close to, so what stands still near the eye has a map
// of its own, drawn again only once they have moved on a good way, and everyone and everything that moves has one that is drawn each frame.
import { BackSide, type BufferGeometry, DepthTexture, type InstancedBufferAttribute, GreaterEqualCompare, InstancedMesh, LessEqualCompare, LinearFilter, type Material, Matrix4, Mesh, MeshBasicMaterial, type Object3D, OrthographicCamera, RedFormat, Scene, ShaderChunk, ShaderMaterial, UnsignedIntType, Vector3, WebGLRenderTarget } from 'three';
import { SHAPED } from '../../../kit/three/shapes.ts';
import { reverse, seen } from '../../../engine/shading.ts';
import { groundAt } from '../../../engine/world.ts';
import type { Ctx, Frame } from './layer.ts';
import { OVER } from './level.ts';
import { INK, press } from './press.ts';

/** How far to each side of the eye each map reaches, in metres, and how far it looks toward the sun for what throws them, and beyond. */
const NEAR = 62, LIVE = 34, TOWARD = 300, BEYOND = 110;
/** How far they go before what stands still is drawn anew, and how high over the ground there is no use in any of it. */
const STRAY = 13, HIGH = 55;

/** In place of three's own: goes after its shadow code, whose `getShadow` this takes over for whoever has `vInkAt`. Leaves how much sun there is in \`inkShade\`, with an edge a pixel wide. */
export const SHADE = `#define getShadow threeShadow
${ShaderChunk.shadowmap_pars_fragment}
#undef getShadow
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
uniform highp sampler2DShadow inkNear, inkLive;
uniform mat4 inkNearAt, inkLiveAt;
uniform vec4 inkCast;
float inkTap(sampler2DShadow map, float size, vec3 p, float pixel) {
  vec2 o = vec2(.62, -.62) / size;
  float s = (texture(map, vec3(p.xy + o.xx, p.z)) + texture(map, vec3(p.xy + o.xy, p.z)) + texture(map, vec3(p.xy + o.yx, p.z)) + texture(map, vec3(p.xy + o.yy, p.z))) * .25, soft = clamp(pixel * size * .3, .03, .5);
  return smoothstep(.5 - soft, .5 + soft, s);
}
/** Whether it is no further from the sun than the map goes. */
bool inkReached(float z) {
#ifdef USE_REVERSED_DEPTH_BUFFER
  return z > 0.;
#else
  return z < 1.;
#endif
}
float getShadow(sampler2DShadow map, vec2 size, float strength, float bias, float radius, vec4 at) {
  vec3 far = at.xyz / at.w, face = inverseTransformDirection(vNormal, viewMatrix), lean = sign(dot(face, sun)) * face;
#ifdef USE_REVERSED_DEPTH_BUFFER
  far.z -= bias;
#else
  far.z += bias;
#endif
  vec3 near = (inkNearAt * vec4(vInkAt + lean * .045, 1.)).xyz, live = (inkLiveAt * vec4(vInkAt + lean * .03, 1.)).xyz;
  vec2 wide = fwidth(vInkAt.xz) + fwidth(vInkAt.y); float pixel = min(wide.x, wide.y), s = 1.;
  float in_ = inkCast.x * (1. - smoothstep(.44, .48, max(abs(near.x - .5), abs(near.y - .5)))), out_ = max(abs(live.x - .5), abs(live.y - .5));
  if (in_ < 1. && all(lessThan(abs(far - .5), vec3(.5)))) s = inkTap(map, size.x, far, pixel * inkCast.z);
  if (in_ > 0. && inkReached(near.z)) s = mix(s, inkTap(inkNear, float(textureSize(inkNear, 0).x), near, pixel / ${(NEAR * 2).toFixed(1)}), in_);
  if (inkCast.y > 0. && s > 0. && out_ < .5 && inkReached(live.z)) s *= max(inkTap(inkLive, float(textureSize(inkLive, 0).x), live, pixel / ${(LIVE * 2).toFixed(1)}), smoothstep(.46, .5, out_));
  return inkShade = s;
}
#endif`;

/** How deep everything is from the sun, over a square. */
class Sheet {
  readonly cam = new OrthographicCamera(); readonly at = new Matrix4(); private map: WebGLRenderTarget | null = null;
  private readonly half: number; private readonly to: { value: DepthTexture | null }; private readonly middle = new Vector3();
  constructor(half: number, to: { value: DepthTexture | null }, reversed: boolean) { this.half = half; this.to = to; reverse(this.cam, reversed); Object.assign(this.cam, { left: -half, right: half, top: half, bottom: -half, near: 1, far: TOWARD + BEYOND }); this.cam.updateProjectionMatrix(); this.cam.matrixAutoUpdate = false; }
  /** `size` pixels each way. Whether it had to be made for that. */
  fit(size: number) {
    if (this.map?.width === size) return false;
    this.dispose();
    const d = new DepthTexture(size, size, UnsignedIntType); d.compareFunction = this.cam.reversedDepth ? GreaterEqualCompare : LessEqualCompare; d.minFilter = d.magFilter = LinearFilter;
    this.map = new WebGLRenderTarget(size, size, { depthTexture: d, format: RedFormat, generateMipmaps: false });
    return true;
  }
  /** Over that place, by whole pixels, so that nothing shimmers as it goes along. */
  over(p: Vector3, sun: Vector3) {
    const { cam, middle } = this, px = this.half * 2 / this.map!.width;
    cam.position.set(0, 0, 0); cam.updateMatrix(); cam.up.set(0, 1, 0); cam.lookAt(-sun.x, -sun.y, -sun.z);
    middle.copy(p).applyQuaternion(cam.quaternion.clone().invert()); middle.x = Math.round(middle.x / px) * px; middle.y = Math.round(middle.y / px) * px;
    cam.position.copy(middle.applyQuaternion(cam.quaternion)).addScaledVector(sun, TOWARD); cam.updateMatrix(); cam.updateMatrixWorld(true);
    // From 0 to 1 already where depths are reversed.
    const deep = cam.reversedDepth ? 1 : 0.5;
    this.at.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, deep, 1 - deep, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  }
  draw(gl: Ctx['gl'], scene: Scene) { gl.setRenderTarget(this.map); gl.clear(true, true, false); gl.render(scene, this.cam); gl.setRenderTarget(null); }
  dispose() { this.map?.dispose(); this.map?.depthTexture?.dispose(); if (this.to.value === this.map?.depthTexture) this.to.value = null; this.map = null; }
  /** Has everything read this one, as an old world may only go once a new one is there. */
  use(at: { value: Matrix4 }) { this.to.value = this.map!.depthTexture; at.value = this.at; }
}
const bias = { polygonOffset: true, polygonOffsetFactor: 1.6, polygonOffsetUnits: 2, side: 2 as const };
/** Smooth shapes (kit/three/shapes.ts), as deep as they are. */
const shaped = () => new ShaderMaterial({ ...bias, vertexShader: `${SHAPED}\nvoid main() { vec3 at, face; shaped(instanceMatrix, normal, at, face); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(at, 1.); }`, fragmentShader: 'void main() { gl_FragColor = vec4(1.); }' });
type Any = Mesh<BufferGeometry, Material>;

export function shade({ gl, scene, cam, w, shades, sun: light }: Ctx) {
  const plain = new MeshBasicMaterial(bias), inner = new MeshBasicMaterial({ ...bias, side: BackSide }), round = shaped(), reversed = gl.capabilities.reversedDepthBuffer, near = new Sheet(NEAR, press.inkNear, reversed), live = new Sheet(LIVE, press.inkLive, reversed), movers = new Scene(), twins = new Map<Object3D, Any>(), sun = new Vector3(...w.sun).normalize();
  movers.matrixWorldAutoUpdate = false;
  const drawn = new Vector3(Infinity, 0, 0), at = new Vector3(), kept: [Object3D, boolean, Material | null][] = [];
  let stale = true, blobs = false;
  /** What stands still and nothing else, all of it, whether or not it is in the picture just now. */
  function alone(depths: boolean) {
    for (const o of scene.children) {
      const m = o as Any, throws = m.isMesh && m.castShadow && !m.userData.gone;
      if (!m.isMesh && !(o as { isGroup?: boolean }).isGroup) continue;
      kept.push([o, o.visible, m.isMesh ? m.material : null]); o.visible = throws;
      if (throws && depths) m.material = m.customDepthMaterial ?? (m.geometry.getAttribute('form') ? round : m.material.shadowSide === BackSide ? inner : plain);
    }
  }
  const back = () => { for (const [o, visible, m] of kept) { o.visible = visible; if (m) (o as Any).material = m; } kept.length = 0; };
  /** The field's own map, which is only drawn once, with nothing left out because it happened to be behind them. */
  const whole = new OrthographicCamera(-0.01, 0.01, 0.01, -0.01, 0.1, 0.2), tiny = new WebGLRenderTarget(1, 1);
  whole.position.set(0, 5000, 0); whole.rotation.x = Math.PI / 2; whole.updateMatrixWorld();
  function island() {
    alone(false); gl.setRenderTarget(tiny);
    // The map is all that is wanted of it, so nothing is drawn for the picture itself, nor any programs made for that.
    const draw = gl.renderBufferDirect; gl.renderBufferDirect = (by, ...rest) => { if (by !== whole) draw.call(gl, by, ...rest); };
    try { gl.render(scene, whole); } finally { gl.renderBufferDirect = draw; }
    gl.setRenderTarget(null); back();
  }
  /** Everyone and whatever else moves, drawn again from the sun: whatever the field's light falls on that isn't see-through. */
  function gather() {
    for (const t of twins.values()) t.visible = false;
    const add = (o: Object3D, m: Any) => {
      if (!m.isMesh || !m.visible || m.castShadow || m.material.transparent || m.material.userData.ultra?.kind !== 'lit') return;
      const many = m as unknown as InstancedMesh;
      if (many.isInstancedMesh ? !many.count : m.frustumCulled === false || m.matrixAutoUpdate) return;
      let t = twins.get(o);
      if (!t) {
        const mat = m.geometry.getAttribute('form') ? round : plain;
        if (many.isInstancedMesh) { const it = new InstancedMesh(m.geometry, mat, 0); it.instanceMatrix = many.instanceMatrix as InstancedBufferAttribute; t = it as unknown as Any; } else t = new Mesh(m.geometry, mat);
        t.frustumCulled = !many.isInstancedMesh; t.matrixAutoUpdate = false; twins.set(o, t); movers.add(t);
      }
      t.visible = true; t.matrixWorld.copy(m.matrixAutoUpdate || many.isInstancedMesh ? m.matrixWorld : m.matrix); if (many.isInstancedMesh) (t as unknown as InstancedMesh).count = many.count;
    };
    for (const o of scene.children) { const m = o as Any; add(o, m); if ((m as unknown as InstancedMesh).isInstancedMesh && m.visible) for (const c of m.children) if ((c as Any).material?.userData.ultra) add(c, c as Any); }
  }
  // The dark spots under things, in one flat ink, and only where they throw no shadow of their own.
  const blob = new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...press },
    vertexShader: `varying vec2 foot; flat varying vec3 near; flat varying float live; uniform mat4 inkNearAt, inkLiveAt; uniform vec4 inkCast, inkAir;
void main() {
  foot = position.xz * 2.; vec4 p = modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.); near = (inkNearAt * vec4(p.xyz + vec3(0., .1, 0.), 1.)).xyz; vec3 l = (inkLiveAt * p).xyz;
  live = inkCast.y > 0. && inkAir.y > .4 && max(abs(l.x - .5), abs(l.y - .5)) < .47 ? 1. : 0.;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); gl_Position.z += projectionMatrix[3][2] * ${OVER};
}`,
    // The shadow is looked up here and not in the vertex shader, where Direct3D can't.
    fragmentShader: `varying vec2 foot; flat varying vec3 near; flat varying float live; uniform highp sampler2DShadow inkNear; ${INK}
void main() { float much = live > .5 && textureLod(inkNear, near, 0.) > .5 ? 0. : 1., r = length(foot), a = fwidth(r); gl_FragColor = vec4(asLight(inkB(18)), .3 * much * (1. - smoothstep(-a, a, r - .82))); if (gl_FragColor.a < .01) discard;
#include <colorspace_fragment>
}` });
  return {
    /** Something that stands still is not as it was. */
    renew() { stale = true; },
    frame(f: Frame) {
      if (!blobs) { blobs = true; (shades.mesh.material as Material).dispose(); shades.mesh.material = blob; }
      if (light.shadow.needsUpdate && gl.shadowMap.needsUpdate) { island(); stale = true; }
      const eye = cam.position, over = eye.y - Math.max(0, groundAt(w, eye.x, eye.z)), on = seen.shadowMode.value > 0 && !f.low && !f.under && over < HIGH && press.inkAir.value.y > 0.04, c = press.inkCast.value;
      c.set(on ? 1 : 0, on ? 1 : 0, 1 / (light.shadow.camera.right * 2), 0);
      if (!on) return;
      const high = f.level === 'High', p = at.set(eye.x, Math.min(eye.y, eye.y - over + 14), eye.z);
      if (near.fit(high ? 4096 : 2048)) stale = true;
      live.fit(high ? 2048 : 1024);
      if (stale || p.distanceTo(drawn) > STRAY) { stale = false; drawn.copy(p); near.over(p, sun); alone(true); near.draw(gl, scene); back(); }
      gather(); live.over(p, sun); live.draw(gl, movers);
      near.use(press.inkNearAt); live.use(press.inkLiveAt);
    },
    dispose() { near.dispose(); live.dispose(); plain.dispose(); inner.dispose(); round.dispose(); tiny.dispose(); movers.clear(); twins.clear(); },
  };
}
