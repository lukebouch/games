// Draws the field with three.js: one mesh for the map, one for everything that moves, one for paint.
import { AdditiveBlending, BufferAttribute, BufferGeometry, BoxGeometry, BackSide, Box3, Color, CylinderGeometry, DataTexture, DirectionalLight, DoubleSide, DynamicDrawUsage, Fog, HemisphereLight, InstancedBufferAttribute, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, PCFShadowMap, PerspectiveCamera, Points, PointsMaterial, Scene, ShaderChunk, ShaderMaterial, Sphere, SphereGeometry, SpotLight, Sprite, SpriteMaterial, Vector3, WebGLRenderer, type Material } from 'three';
import { decoNear, rgb, lightAt, sunny, type Baked, type Scene as Shot } from './bake.ts';
import { countryOf, type Country } from './land.ts';
import { BEAM, BEAM_FAR, TEAM_COLORS } from './rules.ts';
import { squares } from './splat.ts';
import { still } from '../../kit/canvas/motion.ts';
import { Rig, type Frame } from './rig.ts';
import { cast, groundAt, isLarge, type Box, type World } from './world.ts';
import type { Lamp, Shining } from './night.ts';
import { report } from '../../shared/client/report.ts';
import { lighting, Quality } from './lighting.ts';
import { saving } from '../../kit/canvas/battery.ts';

type Light = readonly [number, number, number, number] | Float32Array;
/** How the field is looked at: with bare eyes, through the sniper's scope at night, or through binoculars. */
export const EYES = 0, SCOPE = 1, THERMAL = 2;
export type Vision = typeof EYES | typeof SCOPE | typeof THERMAL;
/** In place of light, for what is warm. Only the binoculars know what to do with it. */
export const HOT = [9, 9, 9, 1] as const;
/** Shared by every material. `lamps` is how bright lamplight is. */
const seen = {
  drift: { value: 0 }, glow: { value: 0 }, detail: { value: 0 }, sunColour: { value: new Color() },
  // Two metres towards the sun, in the orthographic shadow map's depth units.
  lift: { value: 0 },
  sun: { value: new Vector3() }, deep: { value: new Color() }, shallow: { value: new Color() },
  vision: { value: EYES as number }, lamps: { value: 1 }, grain: { value: 0 }, mist: { value: 0 }, day: { value: true },
};
/** How much of the sunlight baked as thrown back off what is near (bake.ts) shows. */
const BOUNCE = 0.85;
/** Adds lamplight and daylight, baked or per box, to three's own sun and sky. With `bounce`, sunlight thrown back off what is near as well, baked with the map. */
function lit(m: MeshLambertMaterial, bounce = false) {
  if (bounce) m.defines = { ...m.defines, BOUNCE: BOUNCE.toFixed(3) };
  m.onBeforeCompile = s => {
    const common = `#include <common>
varying vec4 vLight;
varying float vSun;
uniform vec3 sun;
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
varying vec3 vEyeShadow;
#endif
#ifdef BOUNCE
varying vec3 vBounce;
#endif
uniform bool day;`;
    s.uniforms.sun = seen.sun; s.uniforms.drift = seen.drift; s.uniforms.detail = seen.detail;
    s.uniforms.sunColour = seen.sunColour; s.uniforms.lift = seen.lift;
    s.vertexShader = s.vertexShader.replace('#include <common>', common + '\nattribute vec4 light;\nuniform float drift;\n#ifdef BOUNCE\nattribute vec4 bounce;\n#endif')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
vLight = light;
#ifdef BOUNCE
vBounce = bounce.rgb;
#endif
vSun = 1.0;
#ifdef USE_SHADOWMAP
  #if NUM_DIR_LIGHT_SHADOWS > 0
    vEyeShadow = (directionalShadowMatrix[0] * vec4(cameraPosition, 1.0)).xyz;
  #endif
  // Broad patches of cloud shade. Project along the sunlight so they continue up walls.
  if (day) {
    vec2 p = worldPosition.xz - worldPosition.y * sun.xz / sun.y - drift * vec2(0.55, 0.24);
    float cloud = sin(dot(p, vec2(0.19, 0.12))) + sin(dot(p, vec2(0.09, -0.23))) + 0.5 * sin(dot(p, vec2(0.41, 0.24)));
    vSun = 1.08 - 0.45 * smoothstep(0.1, 2.1, cloud);
  }
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', common + '\nuniform float vision, lamps, grain, mist, detail, lift;\nuniform vec3 sunColour;')
      // A second, wider test two metres above the receiver detects distant
      // blockers. Keep the shadow tight at the foot of a wall.
      .replace('#include <lights_fragment_begin>', `
float spread = 1.0;
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  if (detail > 0.0 && receiveShadow) {
    vec4 above = vDirectionalShadowCoord[0] - vec4(0.0, 0.0, lift, 0.0);
    float skyAccess = getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, 1.0, 0.0, 2.6, above);
    spread += detail * (1.0 - skyAccess) * 0.95;
  }
#endif
${ShaderChunk.lights_fragment_begin.replace('directionalLightShadow.shadowRadius,', 'directionalLightShadow.shadowRadius * spread,')}`)
      // What has no daylight at all is a lamp itself, which is bright whatever it lights.
      .replace('#include <aomap_fragment>', `// A little more contrast where nearby walls cut off the sky. Keep indoor lamps bright.
float ambient = vLight.a;
#ifdef BOUNCE
if (day) ambient *= mix(0.75, 1.0, smoothstep(0.15, 0.95, ambient));
#endif
reflectedLight.indirectDiffuse *= ambient;
reflectedLight.indirectDiffuse += diffuseColor.rgb * vLight.rgb * 2.0 * mix(1.0, lamps, step(0.02, vLight.a));
reflectedLight.directDiffuse *= vSun * (0.38 + 0.62 * min(1.0, vLight.a * 1.15));
#ifdef BOUNCE
// Sunlight off what is near, coloured by it. Halved to fit, like lamplight. None by night.
if (day) reflectedLight.indirectDiffuse += diffuseColor.rgb * vBounce * (2.0 * BOUNCE);
#endif`)
      .replace('#include <opaque_fragment>', `if (day) {
  // Give midtones a little more of this map's sunlight, preserving neutral whites.
  outgoingLight *= 1.0 + (sunColour - dot(sunColour, vec3(0.3333))) * 0.09 * (1.0 - min(outgoingLight, 1.0));
  // Roll off sunlit highlights without bleaching the colours of the map.
  vec3 bright = max(outgoingLight - 0.72, 0.0);
  outgoingLight += bright / (1.0 + 1.6 * bright) - bright;
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0 && defined(SHADOWMAP_TYPE_PCF)
    // Integrate sunlit air between the eye and the visible surface only.
    // Sampling the cached sun depth keeps shafts behind walls and out of tunnels.
    if (detail > 0.0 && receiveShadow) {
      float distanceToEye = length(vViewPosition);
      float facing = dot(-vViewPosition, mat3(viewMatrix) * sun) / max(0.01, distanceToEye);
      float amount = smoothstep(0.25, 0.98, facing) * smoothstep(1.0, 24.0, distanceToEye);
      if (amount > 0.0) {
        vec3 travel = (vDirectionalShadowCoord[0].xyz - vEyeShadow) * min(1.0, 24.0 / distanceToEye);
        float jitter = interleavedGradientNoise(gl_FragCoord.xy);
        float litAir = 0.0;
        for (int i = 0; i < 10; i++) {
          vec3 p = vEyeShadow + travel * ((float(i) + jitter) * 0.1);
          litAir += texture(directionalShadowMap[0], p);
        }
        outgoingLight += sunColour * (0.0065 * litAir * detail * amount);
      }
    }
  #endif
}
#include <opaque_fragment>`)
      .replace('#include <fog_fragment>', `#include <fog_fragment>
#ifdef USE_FOG
  // A little blue air between successive rows of cover. Leave the first few metres clear.
  if (day) {
    float distanceAway = max(0.0, length(vViewPosition) / fogNear - 0.06);
    float haze = 0.42 * distanceAway / (1.6 + distanceAway);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, haze);
  }
  // The valley fills before the peaks. Recover height from the view-space direction to the eye.
  if (mist > 0.0) {
    float altitude = cameraPosition.y - dot(vViewPosition, viewMatrix[1].xyz);
    float valley = 1.0 - smoothstep(8.0, 115.0, altitude);
    float bank = smoothstep(fogNear, fogNear + 245.0, length(vViewPosition));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, mist * bank * (0.08 + 0.23 * valley));
  }
#endif`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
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
}`);
    s.uniforms.vision = seen.vision; s.uniforms.lamps = seen.lamps; s.uniforms.grain = seen.grain; s.uniforms.mist = seen.mist; s.uniforms.day = seen.day;
  };
  return m;
}
/** What was baked, for the graphics card. */
function shape(b: Baked) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(b.pos, 3)); g.setAttribute('normal', new BufferAttribute(b.nor, 4, true)); g.setAttribute('color', new BufferAttribute(b.col, 4, true)); g.setAttribute('light', new BufferAttribute(b.light, 4, true));
  if (b.bounce) g.setAttribute('bounce', new BufferAttribute(b.bounce, 4, true));
  g.setIndex(new BufferAttribute(b.idx, 1));
  return g;
}
/** A shape in squares 40 m wide, which share its corners. */
function patches(g: BufferGeometry, { pos, idx }: Baked) {
  const lists = new Map<number, number[]>();
  for (let i = 0; i < idx.length; i += 3) {
    const v = idx[i] * 3, k = Math.floor(pos[v] / 40) * 1000 + Math.floor(pos[v + 2] / 40);
    let l = lists.get(k);
    if (!l) lists.set(k, l = []);
    l.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  return [...lists.values()].map(l => {
    const p = new BufferGeometry(), box = new Box3(), at = new Vector3();
    for (const [n, a] of Object.entries(g.attributes)) p.setAttribute(n, a);
    p.setIndex(new BufferAttribute(new Uint32Array(l), 1));
    for (const i of l) box.expandByPoint(at.fromArray(pos, i * 3));
    p.boundingBox = box; p.boundingSphere = box.getBoundingSphere(new Sphere());
    return p;
  });
}
/** Lit like everything else, with square glints that drift. They go by place in the world, so one stretch runs on into the next. */
function water(time: { value: number }) {
  const m = lit(new MeshLambertMaterial({ color: '#ffffff' })), before = m.onBeforeCompile;
  m.onBeforeCompile = (s, gl) => {
    before.call(m, s, gl);
    s.uniforms.time = time; s.uniforms.deep = seen.deep; s.uniforms.shallow = seen.shallow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float shallows;\nvarying vec3 vWater;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWater = vec3(position.xz, shallows);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWater;
uniform vec3 deep, shallow;
uniform float time;
float rnd(vec2 p) { p = mod(p, 400.0); return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
// Squares that come and go, each a little smaller than its place.
float glints(vec2 p, float size, float few) {
  p /= size;
  vec2 c = floor(p), f = abs(p - c - 0.5);
  float h = rnd(c), w = fwidth(p.x) + fwidth(p.y), on = smoothstep(few, few + 0.02, h) * (0.5 + 0.5 * sin(time * 0.9 + h * 628.0));
  return on * (1.0 - smoothstep(0.4 - w * 0.5, 0.4 + w * 0.5, max(f.x, f.y))) * (1.0 - smoothstep(0.35, 1.2, w));
}`).replace('#include <color_fragment>', `#include <color_fragment>
vec2 vAt = vWater.xy;
vec2 drift = time * vec2(0.22, 0.07);
float tile = rnd(floor(vAt + 200.0 - drift * 0.5));
float shore = smoothstep(0.0, 0.85, vWater.z + (tile - 0.5) * 0.12);
float sky = 1.0 - abs(dot(normalize(vViewPosition), viewMatrix[1].xyz));
diffuseColor.rgb = mix(deep, shallow, shore) * (0.93 + 0.14 * tile);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.44, 0.78, 0.95), sky * sky * 0.55);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.80, 0.95), glints(vAt + 200.0 - drift, 0.5, 0.72) * 0.6);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85, 0.97, 1.0), glints(vAt + 207.0 - drift * 1.7, 0.25, 0.94) * 0.75);`);
  };
  return m;
}
/** The surface of every stretch of water, in squares a metre wide lit at their corners. */
function pool(w: World) {
  const pos: number[] = [], idx: number[] = [], cells = new Map<string, number[]>(), at = new Map<string, number>();
  for (const q of w.water) for (let z = q.z0; z < q.z1; z++) for (let x = q.x0; x < q.x1; x++) {
    const k = `${x},${z},${q.y}`;
    if (cells.has(k)) continue;
    const l = [0, 0, 0, 0];
    lightAt(w, x + 0.5, q.y + 0.25, z + 0.5, l); cells.set(k, l);
    const v = [[x, z], [x, z + 1], [x + 1, z + 1], [x + 1, z]].map(([a, b]) => { const j = `${a},${b},${q.y}`; let n = at.get(j); if (n === undefined) { at.set(j, n = pos.length / 3); pos.push(a, q.y, b); } return n; });
    idx.push(v[0], v[1], v[2], v[0], v[2], v[3]);
  }
  const light = new Float32Array(pos.length * 4 / 3), nor = new Float32Array(pos.length), shallows = new Float32Array(pos.length / 3);
  for (let i = 0; i < pos.length / 3; i++) {
    const [x, y, z] = pos.slice(i * 3, i * 3 + 3), by = [[0, 0], [-1, 0], [0, -1], [-1, -1]].flatMap(([a, b]) => cells.get(`${x + a},${z + b},${y}`) ?? []), n = by.length / 4;
    for (let k = 0; k < 4; k++) { for (let j = 0; j < n; j++) light[i * 4 + k] += by[j * 4 + k] / n; if (k < 3) light[i * 4 + k] *= 0.5; }
    nor[i * 3 + 1] = 1;
    // Average the depth of the four adjoining cells, counting dry banks as zero depth.
    let depth = 0;
    for (const dx of [-0.5, 0.5]) for (const dz of [-0.5, 0.5]) depth += Math.max(0, y - groundAt(w, x + dx, z + dz));
    shallows[i] = Math.max(0, 1 - depth / (4 * 0.7));
  }
  const g = new BufferGeometry();
  g.setAttribute('shallows', new BufferAttribute(shallows, 1));
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setAttribute('light', new BufferAttribute(light, 4)); g.setIndex(idx);
  return g;
}
/** Many boxes in one draw. Fill it again every frame. */
class Boxes {
  readonly mesh: InstancedMesh;
  readonly rig: Rig;
  light: Light = [0, 0, 0, 1];
  /** A colour for every box added while it is set, in place of their own. */
  shade: string | null = null;
  private n = 0;
  private max: number;
  private lights: InstancedBufferAttribute;
  private geo = new BoxGeometry(1, 1, 1);
  constructor(max: number, mat: Material) {
    this.max = max;
    this.mesh = new InstancedMesh(this.geo, mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.lights = new InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.geo.setAttribute('light', this.lights);
    for (const a of [this.mesh.instanceMatrix, this.mesh.instanceColor, this.lights]) a.setUsage(DynamicDrawUsage);
    this.rig = new Rig((m, w, h, d, c) => this.add(m, w, h, d, c));
  }
  add(m: Frame, w: number, h: number, d: number, c: string) {
    if (this.n >= this.max) return;
    const a = this.mesh.instanceMatrix.array as Float32Array, o = this.n * 16, k = this.mesh.instanceColor!.array as Float32Array, q = rgb(this.shade ?? c), l = this.lights.array as Float32Array;
    for (let i = 0; i < 3; i++) { a[o + i] = m[i] * w; a[o + 4 + i] = m[3 + i] * h; a[o + 8 + i] = m[6 + i] * d; a[o + 12 + i] = m[9 + i]; k[this.n * 3 + i] = q[i]; }
    a[o + 15] = 1;
    for (let i = 0; i < 4; i++) l[this.n * 4 + i] = this.light[i];
    this.n++;
  }
  begin() { this.n = 0; }
  end() {
    this.mesh.count = this.n;
    for (const [a, k] of [[this.mesh.instanceMatrix, 16], [this.mesh.instanceColor!, 3], [this.lights, 4]] as const) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(1, this.n) * k); a.needsUpdate = true; }
  }
  dispose() { this.geo.dispose(); (this.mesh.material as Material).dispose(); this.mesh.dispose(); }
}
/** Squares of paint. New ones take the place of the oldest. */
const SQUARES = 15000;
class Paintwork {
  readonly mesh: Mesh;
  private geo = new BufferGeometry();
  private at = 0; private from = -1; private layer = 0;
  private pos = new BufferAttribute(new Float32Array(SQUARES * 12), 3);
  private nor = new BufferAttribute(new Int8Array(SQUARES * 16), 4, true);
  private col = new BufferAttribute(new Uint16Array(SQUARES * 16), 4, true);
  private lights = new BufferAttribute(new Uint8Array(SQUARES * 16), 4, true);
  private wet = new BufferAttribute(new Float32Array(SQUARES * 8), 2);
  readonly elapsed = { value: 0 };
  constructor() {
    const idx = new Uint32Array(SQUARES * 6);
    for (let i = 0; i < SQUARES; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    this.geo.setIndex(new BufferAttribute(idx, 1));
    this.geo.setAttribute('position', this.pos); this.geo.setAttribute('normal', this.nor); this.geo.setAttribute('color', this.col); this.geo.setAttribute('light', this.lights);
    this.geo.setAttribute('wet', this.wet);
    const m = lit(new MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })), before = m.onBeforeCompile;
    m.onBeforeCompile = (s, gl) => {
      before.call(m, s, gl);
      s.uniforms.elapsed = this.elapsed;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 wet;\nuniform float elapsed;\nvarying float vGloss;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGloss = wet.y * (1.0 - smoothstep(0.15, 3.0, elapsed - wet.x));');
      // Light the sheen with the paint, so a fresh mark never shines in the dark.
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGloss;')
        .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
float grazing = 1.0 - abs(dot(normal, normalize(vViewPosition)));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), vGloss * (0.65 + 0.35 * grazing));`);
    };
    this.mesh = new Mesh(this.geo, m);
    this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
    this.geo.setDrawRange(0, 0);
  }
  private used = 0;
  clear() { this.at = this.used = this.layer = this.elapsed.value = 0; this.geo.setDrawRange(0, 0); }
  begin() { this.from = this.at; this.layer = (this.layer + 1) % 24; }
  square(x: number, y: number, z: number, s: number, n: readonly number[], c: readonly number[], l: ArrayLike<number>, gloss: number) {
    const ax = Math.abs(n[0]) > 0.5 ? 0 : Math.abs(n[1]) > 0.5 ? 1 : 2, pos = n[ax] > 0, h = s / 2 + 0.001, u = ax === 0 ? 1 : 0, v = ax === 2 ? 1 : 2, turn = pos !== (ax === 1), p = [x, y, z], P = this.pos.array as Float32Array, off = 0.006 + this.layer * 0.0007;
    p[ax] += pos ? off : -off;
    for (let i = 0; i < 4; i++) {
      const a = i === 1 || i === 2 ? h : -h, b = i > 1 ? h : -h, o = (this.at * 4 + i) * 3, q = (this.at * 4 + i) * 4;
      P[o + ax] = p[ax]; P[o + u] = p[u] + (turn ? a : b); P[o + v] = p[v] + (turn ? b : a);
      for (let k = 0; k < 3; k++) { (this.nor.array as Int8Array)[q + k] = k === ax ? (pos ? 127 : -127) : 0; (this.col.array as Uint16Array)[q + k] = c[k] * 65535; }
      (this.col.array as Uint16Array)[q + 3] = 65535;
      this.wet.setXY(this.at * 4 + i, this.elapsed.value, gloss);
      for (let k = 0; k < 4; k++) (this.lights.array as Uint8Array)[q + k] = Math.min(255, l[k] * (k < 3 ? 127 : 255));
    }
    this.at = (this.at + 1) % SQUARES; this.used = Math.max(this.used, this.at || SQUARES);
  }
  end() {
    const ranges: [number, number][] = this.at >= this.from ? [[this.from, this.at]] : [[this.from, SQUARES], [0, this.at]];
    for (const [a, b] of ranges) if (b > a) for (const q of [this.pos, this.nor, this.col, this.lights, this.wet]) { q.addUpdateRange(a * 4 * q.itemSize, (b - a) * 4 * q.itemSize); q.needsUpdate = true; }
    this.geo.setDrawRange(0, this.used * 6);
  }
  /** Once the card has them. */
  sent() { for (const q of [this.pos, this.nor, this.col, this.lights, this.wet]) q.clearUpdateRanges(); }
  dispose() { this.geo.dispose(); (this.mesh.material as Material).dispose(); }
}

/** Someone's light, from their eye, and how it shines. `mine` is the one at the camera, which needs no shadows: whatever it can't reach can't be seen. */
export type Beam = Shining & Lamp & { mine: boolean };
/** Other people's lights that light things up. Any more are only seen shining. */
const CAST = 4, SHAFTS = 7, SHAFT = 6;
/** The lights that are on, and what can be seen of them. */
class Beams {
  private own = new SpotLight('#fff3d8', 0, BEAM_FAR, BEAM, 0.7, 0.5);
  private spots = Array.from({ length: CAST }, () => new SpotLight('#fff3d8', 0, BEAM_FAR, BEAM, 0.7, 0.5));
  private cone = new CylinderGeometry(0.05, SHAFT * Math.tan(0.31), SHAFT, 14, 1, true);
  private haze = new MeshBasicMaterial({ color: '#b9b095', vertexColors: true, transparent: true, opacity: 0.13, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false });
  private glow: DataTexture;
  private shafts: { cone: Mesh; flare: Sprite }[] = [];
  private gl: WebGLRenderer;
  constructor(gl: WebGLRenderer, scene: Scene) {
    this.gl = gl;
    const N = 32, px = new Uint8Array(N * N * 4);
    for (let i = 0; i < N * N; i++) { const d = Math.hypot(i % N - N / 2 + 0.5, Math.floor(i / N) - N / 2 + 0.5) / (N / 2), v = Math.max(0, 1 - d) ** 2 + (d < 0.16 ? 0.6 : 0); px.fill(Math.min(255, v * 255), i * 4, i * 4 + 4); }
    this.glow = new DataTexture(px, N, N); this.glow.needsUpdate = true;
    // Its tip at the middle, opening along -z, and fading as it goes.
    this.cone.translate(0, -SHAFT / 2, 0); this.cone.rotateX(Math.PI / 2);
    const p = this.cone.getAttribute('position'), c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) c.fill(Math.abs(p.getZ(i)) < 0.1 ? 1 : 0, i * 3, i * 3 + 3);
    this.cone.setAttribute('color', new BufferAttribute(c, 3));
    for (const s of this.spots) { s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.0008; s.shadow.normalBias = 0.02; s.shadow.camera.near = 0.1; s.shadow.autoUpdate = false; }
    for (const s of [this.own, ...this.spots]) scene.add(s, s.target);
    for (let i = 0; i < SHAFTS; i++) {
      const cone = new Mesh(this.cone, this.haze), flare = new Sprite(new SpriteMaterial({ map: this.glow, color: '#fff6df', blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
      cone.frustumCulled = false; cone.rotation.order = 'YXZ';
      this.shafts.push({ cone, flare }); scene.add(cone, flare);
    }
  }
  private aim(s: SpotLight, b: Beam) { s.angle = b.angle; s.distance = b.far; s.penumbra = b.soft; s.intensity = b.power; const c = Math.cos(b.pitch); s.position.set(b.x, b.y, b.z); s.target.position.set(b.x - Math.sin(b.yaw) * c, b.y + Math.sin(b.pitch), b.z - Math.cos(b.yaw) * c); }
  show(w: World, all: readonly Beam[], cam: { x: number; y: number; z: number }, vision: Vision) {
    const mine = all.find(b => b.mine), rest = all.filter(b => !b.mine).map(b => ({ b, d: Math.hypot(b.x - cam.x, b.y - cam.y, b.z - cam.z) })).sort((p, q) => p.d - q.d);
    this.own.intensity = 0;
    if (mine) this.aim(this.own, mine);
    this.spots.forEach((s, i) => {
      const b = rest[i]?.b;
      s.intensity = 0;
      if (!b) return;
      this.aim(s, b); s.shadow.needsUpdate = true; this.gl.shadowMap.needsUpdate = true;
    });
    this.haze.color.set(vision === SCOPE ? '#3cff6a' : '#b9b095');
    this.shafts.forEach(({ cone, flare }, i) => {
      const r = rest[i];
      cone.visible = flare.visible = !!r && vision !== THERMAL;
      if (!r || vision === THERMAL) return;
      const { b, d } = r, c = Math.cos(b.pitch), dx = -Math.sin(b.yaw) * c, dy = Math.sin(b.pitch), dz = -Math.cos(b.yaw) * c, h = cast(w, b.x, b.y, b.z, dx, dy, dz, SHAFT + 1), out = Math.min(0.9, Math.max(0, (h ? h.dist : 9) - 0.05)), x = b.x + dx * out, y = b.y - 0.3 + dy * out, z = b.z + dz * out;
      cone.position.set(x, y, z); cone.rotation.set(b.pitch, b.yaw, 0);
      const l = Math.max(0.02, Math.min(1, ((h ? h.dist : SHAFT + 1) - out) / SHAFT));
      // The haze is as wide as the beam's bright middle.
      const wide = Math.tan(Math.min(1.2, b.angle * 0.39)) / Math.tan(0.31);
      cone.scale.set(l * wide, l * wide, l);
      // Blinding when it points at you, and only a lit lens from the side.
      const to = d ? (dx * (cam.x - x) + dy * (cam.y - y) + dz * (cam.z - z)) / Math.max(0.1, Math.hypot(cam.x - x, cam.y - y, cam.z - z)) : 0, size = to > -0.2 ? (0.3 + 2.4 * Math.max(0, to) ** (6 * BEAM / b.angle) * Math.min(1, 0.4 + d / 14)) * Math.sqrt(b.power / 7) : 0;
      flare.visible = size > 0;
      const near = Math.min(0.3, d / 4) / Math.max(0.1, d);
      flare.position.set(x + (cam.x - x) * near, y + (cam.y - y) * near, z + (cam.z - z) * near); flare.scale.set(size, size, 1);
      flare.material.color.set(vision === SCOPE ? '#a8ffbe' : '#fff6df');
    });
  }
  dispose(scene: Scene) {
    for (const s of [this.own, ...this.spots]) { scene.remove(s, s.target); s.dispose(); }
    for (const { cone, flare } of this.shafts) { scene.remove(cone, flare); flare.material.dispose(); }
    this.cone.dispose(); this.haze.dispose(); this.glow.dispose();
  }
}

const NIGHT = { sky: '#05070e', moon: '#9db4e8', high: '#8ea6dc', low: '#3a4560' };
/** By how much the field is lit: the sky all round, and the sun or moon. */
const LIT = { day: [1.95, 3.7], night: [0.036, 0.07], scope: [1.1, 0.7], watching: [0.3, 0.35] } as const;

/** The square sun or moon, its halo and the gradient down to the horizon in one draw. */
function skyDome(high: string, horizon: Color, night: boolean) {
  const east = new Vector3(seen.sun.value.z, 0, -seen.sun.value.x).normalize();
  const material = new ShaderMaterial({
    side: BackSide, depthWrite: false,
    uniforms: {
      high: { value: new Color(high) }, horizon: { value: horizon },
      sun: seen.sun, bloom: seen.glow, sunlight: seen.sunColour, east: { value: east }, night: { value: night },
    },
    vertexShader: `varying vec3 ray;
void main() {
  ray = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: `varying vec3 ray;
uniform vec3 high, horizon, sun, east, sunlight;
uniform float bloom;
uniform bool night;
void main() {
  vec3 dir = normalize(ray);
  float up = max(0.0, dir.y);
  vec3 sky = mix(horizon, high, smoothstep(0.0, 0.52, up));
  sky *= 1.0 - 0.34 * smoothstep(0.27, 1.0, up);
  float d = 1.0 - dot(dir, sun);
  if (d < 0.6) {
    float glow = (1.0 - smoothstep(0.0, 0.6, d)) / (1.0 + 42.0 * d);
    sky += (night ? vec3(0.04, 0.08, 0.16) : vec3(1.03, 0.75, 0.15)) * glow;
    if (!night) sky += bloom * sunlight * (0.21 / (1.0 + 78.0 * d));
    float box = max(abs(dot(dir, east)), abs(dot(dir, cross(sun, east))));
    float size = night ? 0.039 : 0.063;
    vec3 disc = night ? vec3(0.67, 0.78, 1.0) : vec3(1.0, 1.0, 0.88);
    sky = mix(disc, sky, smoothstep(size - 0.001, size + 0.001, box));
  }
  gl_FragColor = vec4(sky, 1.0);
  #include <colorspace_fragment>
}`,
  });
  const dome = new Mesh(new SphereGeometry(1500, 24, 16), material);
  dome.renderOrder = 1; dome.frustumCulled = false;
  return dome;
}

/** One soft spot per lit lamp. Test against the scene depth so walls hide the glow too. */
function halos(w: World, night: boolean) {
  const g = new BufferGeometry(), pos: number[] = [];
  // Ceiling lamps cast from below the bulb. Lanterns cast from the centre.
  for (const l of w.lamps) pos.push(l.x, l.y + (l.night ? 0 : 0.4), l.z);
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  const m = new PointsMaterial({ color: '#ffb04e', size: 1.55, transparent: true, opacity: night ? 0.62 : 0.32, blending: AdditiveBlending, depthWrite: false, fog: false });
  m.onBeforeCompile = s => {
    s.uniforms.vision = seen.vision; s.uniforms.bloom = seen.glow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float strength;\nuniform float bloom;')
      .replace('#include <logdepthbuf_vertex>', `#include <logdepthbuf_vertex>
gl_PointSize *= 1.0 + 0.8 * bloom;
float d = -mvPosition.z;
strength = smoothstep(0.3, 1.0, d) * (1.0 - smoothstep(18.0, 55.0, d));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float strength;\nuniform float vision, bloom;')
      .replace('#include <opaque_fragment>', `float falloff = max(0.0, 1.0 - length(gl_PointCoord - 0.5) * 2.0);
float core = max(0.0, 1.0 - (1.0 - falloff) * (1.0 + 0.8 * bloom));
diffuseColor.a *= strength * (core * core + 0.45 * bloom * falloff * falloff) * (1.0 - step(0.5, vision));
#include <opaque_fragment>`);
  };
  return new Points(g, m);
}

/** Feather a single instanced footprint, strongest just under the feet. */
function contact() {
  const m = new MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec2 footprint;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfootprint = position.xz * 2.0;');
    s.fragmentShader = 'varying vec2 footprint;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `diffuseColor.a *= 1.0 - smoothstep(0.03, 1.0, dot(footprint, footprint));
#include <opaque_fragment>`);
  };
  return m;
}

export class Field {
  readonly cam = new PerspectiveCamera(74, 16 / 9, 0.06, 1600);
  /** Everything that moves. */
  readonly things: Boxes;
  /** Your own hands and marker, drawn over the rest. */
  readonly hands: Boxes;
  readonly shades: Boxes;
  /** Heat seen through leaves with the binoculars, drawn over whatever is in front. */
  readonly ghosts: Boxes;
  private gl: WebGLRenderer;
  private scene = new Scene();
  private near = new Scene();
  private nearCam = new PerspectiveCamera(62, 16 / 9, 0.02, 10);
  private nearSun = new DirectionalLight();
  private nearSky = new HemisphereLight();
  private sun = new DirectionalLight();
  private sky = new HemisphereLight();
  private paint = new Paintwork();
  private time = { value: 0 };
  private ripples = water(this.time);
  private land: Mesh[] = [];
  private extras: (Mesh | Points)[] = [];
  private beams: Beams | null = null;
  /** Elimination's ring, as a wall from deep underground to high in the sky, scaled to its size each frame. */
  private wall = new Mesh(new CylinderGeometry(1, 1, 1, 160, 1, true), new MeshBasicMaterial({ color: '#ff3d7f', transparent: true, opacity: 0.3, side: DoubleSide, depthWrite: false, fog: false }));
  /** Nothing of these is warm. */
  private heavens: (Mesh | Points)[] = [];
  private world: World | null = null;
  private deco: (x: number, z: number) => Box[] = () => [];
  lighting = lighting.get();
  private quality = new Quality();
  private ratio = 1;
  private w = 0; private h = 0;
  lost = false;

  /** Throws if there is no WebGL to draw with. */
  constructor(canvas: HTMLCanvasElement) {
    this.gl = new WebGLRenderer({ canvas, antialias: true });
    this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = PCFShadowMap; this.gl.shadowMap.autoUpdate = false;
    this.gl.autoClear = false; this.gl.info.autoReset = false;
    const gpu = (() => { try { const g = this.gl.getContext(); return String(g.getParameter(g.RENDERER)).slice(0, 80); } catch { return ''; } })();
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; report('error', 'paintball webgl', 'WebGL context lost', { detail: { gpu } }); });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.sunlight(); });
    const s = this.sun;
    s.castShadow = true; s.shadow.autoUpdate = false; s.shadow.mapSize.set(4096, 4096); s.shadow.bias = -0.0002; s.shadow.radius = 1.25;
    const size = this.gl.capabilities.maxTextureSize;
    if (size < 4096) s.shadow.mapSize.set(size, size);
    this.scene.add(s, s.target, this.sky, this.paint.mesh);
    // Each fighter is up to 117 with a light, so 25 of them (with someone lying splatted) 2925, then 220 balls, 260 drops, 54 for 6 flags, 24 for two to carry, 16 for each grenade and 36 for each sentry, with room for two dozen of the one and a dozen and a half of the other.
    this.things = new Boxes(5000, lit(new MeshLambertMaterial())); this.things.mesh.receiveShadow = true;
    // Up to 56, midway through a reload.
    this.hands = new Boxes(120, lit(new MeshLambertMaterial()));
    this.shades = new Boxes(40, contact());
    this.ghosts = new Boxes(3000, new MeshBasicMaterial({ transparent: true, opacity: 0.4, depthTest: false, depthWrite: false, fog: false })); this.ghosts.shade = '#fff'; this.ghosts.mesh.renderOrder = 2;
    this.scene.add(this.things.mesh, this.shades.mesh, this.ghosts.mesh);
    this.wall.visible = false; this.wall.renderOrder = 1; this.scene.add(this.wall);
    this.near.add(this.nearSun, this.nearSky, this.hands.mesh);
    this.cam.rotation.order = this.nearCam.rotation.order = 'YXZ';
  }
  /** `watching` lets someone who isn't playing see a little more of a night. */
  setWorld(w: World, b: Shot, night = false, watching = false) {
    this.clearWorld();
    this.world = w; this.deco = decoNear(w);
    const g = shape(b), stuff = lit(new MeshLambertMaterial({ vertexColors: true, shadowSide: DoubleSide }), true);
    // A large map is in patches, so that what is behind you needn't be drawn.
    this.land = (isLarge(w) ? patches(g, b) : [g]).map(p => new Mesh(p, stuff));
    for (const m of this.land) { m.castShadow = m.receiveShadow = true; m.frustumCulled = isLarge(w); this.scene.add(m); }
    const p = w.palette;
    seen.drift.value = seen.glow.value = seen.detail.value = 0;
    seen.sunColour.value.set(p.sun);
    seen.sun.value.set(...w.sun); this.nearSun.position.copy(seen.sun.value);
    seen.deep.value.set(p.deep); seen.shallow.value.set(p.shallow);
    const mist = night ? 0 : w.backdrop.land?.mist ?? 0;
    seen.mist.value = mist; seen.day.value = !night;
    this.scene.background = new Color(p.sky); this.scene.fog = night ? new Fog(NIGHT.sky, 25, 130) : w.backdrop.land ? new Fog(p.fog, 110 - mist * 24, 1050 - mist * 260) : new Fog(p.fog, 60, 190);
    if (night) this.scene.background.set(NIGHT.sky);
    this.sun.color.set(p.sun); this.sky.color.set(p.hemiSky); this.sky.groundColor.set(p.hemiGround);
    this.nearSun.color.set(p.sun); this.nearSky.color.set(p.hemiSky); this.nearSky.groundColor.set(p.hemiGround);
    // More open sky on the north side. Even two faces out of the sun read separately.
    for (const sky of [this.sky, this.nearSky]) sky.position.set(0, 1, night ? 0 : -0.55);
    this.night = night; this.watching = watching;
    if (night) { for (const s of [this.sun, this.nearSun]) s.color.set(NIGHT.moon); for (const s of [this.sky, this.nearSky]) { s.color.set(NIGHT.high); s.groundColor.set(NIGHT.low); } this.beams = new Beams(this.gl, this.scene); }
    seen.lamps.value = night ? 0.2 : 1;
    this.look(EYES);
    const r = isLarge(w) ? Math.hypot(w.w, w.d) / 2 + 4 : Math.max(w.w, w.d) / 2 + 12, c = this.sun.shadow.camera;
    // A shadow texel covers more ground on a big map. Offset by enough to avoid stripes on sunlit faces.
    this.sun.shadow.normalBias = Math.max(0.04, 2.4 * r / this.sun.shadow.mapSize.x);
    this.sun.position.copy(seen.sun.value).multiplyScalar(r + 35);
    c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 2 * r + 80; c.updateProjectionMatrix();
    seen.lift.value = 2 / (c.far - c.near);
    for (const q of w.bases) {
      const m = new Mesh(new BoxGeometry(q.x1 - q.x0, q.y1 - q.y0 - 0.04, q.z1 - q.z0), new MeshBasicMaterial({ color: TEAM_COLORS[q.side], transparent: true, opacity: night ? 0.05 : 0.2, side: DoubleSide, depthWrite: false }));
      m.position.set((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, (q.z0 + q.z1) / 2); this.extras.push(m);
    }
    if (w.water.length) { const m = new Mesh(pool(w), this.ripples); m.receiveShadow = true; this.extras.push(m); }
    const white = new MeshBasicMaterial({ color: night ? '#0d1220' : '#fff', fog: false });
    if (!w.backdrop.land || night) for (const q of w.backdrop.clouds) for (const [cw, dx, dy] of [[13, 0, 0], [7, 1, 2.6]]) {
      const m = new Mesh(new BoxGeometry(cw * q.k, 2.6 * q.k, 4), white), a = Math.atan2(q.x, q.z);
      m.rotation.y = a; m.position.set(q.x + dx * q.k * Math.cos(a), q.y + dy * q.k, q.z - dx * q.k * Math.sin(a)); this.extras.push(m); this.heavens.push(m);
    }
    this.country = countryOf(w);
    this.vista(b.vista);
    const horizon = new Color(night ? '#192648' : p.fog);
    this.distant.push(skyDome(night ? NIGHT.sky : p.sky, horizon, night));
    if (night) this.distant.push(this.stars());
    else if (w.backdrop.land) {
      this.extras.push(this.clouds(horizon, 0, 34));
      // A thinner, translucent layer between the mountain slopes.
      if (mist) this.extras.push(this.clouds(horizon, 34, Math.round(18 * mist)));
    }
    this.heavens.push(...this.distant);
    this.extras.push(...this.distant);
    if (w.lamps.length) this.extras.push(halos(w, night));
    for (const m of this.extras) { m.matrixAutoUpdate = false; m.updateMatrix(); this.scene.add(m); }
    this.sunlight();
    this.paint.clear();
  }
  /** What lies beyond the fence. It takes the map's shadows and casts none. */
  private vista(v: Shot['vista']) {
    for (const b of v.parts) {
      const m = new Mesh(shape(b), lit(new MeshLambertMaterial({ vertexColors: true })));
      m.receiveShadow = true; this.extras.push(m);
    }
    if (v.water) {
      const n = v.water.pos.length / 3, g = new BufferGeometry(), nor = new Int8Array(n * 4), light = new Uint8Array(n * 4);
      g.setAttribute('shallows', new BufferAttribute(new Float32Array(n), 1));
      for (let i = 0; i < n; i++) nor[i * 4 + 1] = 127, light[i * 4 + 3] = 255;
      g.setAttribute('position', new BufferAttribute(v.water.pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 4, true)); g.setAttribute('light', new BufferAttribute(light, 4, true)); g.setIndex(new BufferAttribute(v.water.idx, 1));
      this.extras.push(new Mesh(g, this.ripples));
    }
  }
  private clouds(haze: Color, start: number, count: number) {
    const low = start > 0, q = new Color(), white = new Color('#ffffff');
    const rnd = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); }, pos: number[] = [], col: number[] = [], idx: number[] = [];
    const face = (pts: number[][], s: number, t: number) => { const n = pos.length / 3; for (const v of pts) { pos.push(...v); q.copy(haze).lerp(white, s).multiplyScalar(t).toArray(col, col.length); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    for (let i = start; i < start + count; i++) {
      const turn = i * 2.39996, r = low ? 310 + rnd(i) * 180 : 420 + rnd(i) * 700;
      const x = Math.cos(turn) * r, z = Math.sin(turn) * r, y = low ? 44 + rnd(i + 50) * 50 : 150 + rnd(i + 50) * 150;
      const k = 1 + rnd(i + 99) * 1.4, height = low ? k * 0.42 : k, s = low ? 0.52 : 0.9 - (r - 420) / 700 * 0.55;
      for (const [w, h, d, dx, dy, dz] of [[52, 9, 30, 0, 0, 0], [30, 9, 22, 8, 9, 2], [26, 7, 20, -22, 3, 8], [14, 6, 12, 4, 18, 0], [24, 6, 18, 28, 2, -6]]) {
        const x0 = x + (dx - w / 2) * k, x1 = x0 + w * k, y0 = y + dy * height, y1 = y0 + h * height, z0 = z + (dz - d / 2) * k, z1 = z0 + d * k;
        face([[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], s, 1); face([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], s, 0.88);
        face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], s, 0.98); face([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], s, 0.92);
        face([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], s, 0.94); face([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], s, 1);
      }
    }
    const cg = new BufferGeometry();
    cg.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); cg.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); cg.setIndex(idx);
    return new Mesh(cg, new MeshBasicMaterial({ vertexColors: true, fog: false, transparent: low, depthWrite: !low, opacity: low ? 0.46 : 1 }));
  }
  /** Goes with the camera, so the sky is never any nearer. */
  private distant: (Mesh | Points)[] = [];
  private country: Country | null = null;
  /** The sun's shadows are drawn once. */
  private sunlight() { this.sun.shadow.needsUpdate = true; this.gl.shadowMap.needsUpdate = true; }
  private night = false; private watching = false; private vision: Vision = EYES;
  /** Stars, at the same places every night. */
  private stars() {
    const at: number[] = [];
    for (let i = 0; i < 260; i++) {
      const a = i * 2.39996, y = 0.06 + (Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1 * 0.92, r = Math.sqrt(1 - y * y);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      // Leave a gap for the moon.
      if (x * seen.sun.value.x + y * seen.sun.value.y + z * seen.sun.value.z < 0.997) at.push(x * 1400, y * 1400, z * 1400);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
    return new Points(g, new PointsMaterial({ color: '#8f9bb8', size: 2, sizeAttenuation: false, fog: false }));
  }
  /** Changes what it is looked at with. By day it is always bare eyes. */
  look(v: Vision) {
    this.vision = v = this.night ? v : EYES;
    seen.vision.value = v;
    const [sky, sun] = LIT[!this.night ? 'day' : v === SCOPE ? 'scope' : this.watching ? 'watching' : 'night'];
    this.sky.intensity = sky; this.sun.intensity = sun;
    if (this.night) (this.scene.background as Color).set(v === SCOPE ? '#03240c' : v === THERMAL ? '#07090b' : NIGHT.sky), (this.scene.fog as Fog).color.set(v === SCOPE ? '#1c2c22' : NIGHT.sky);
    // Bare eyes see little further than a bright light reaches. The scope and the binoculars see through the dark, and whoever is watching sees more.
    if (this.night) { const f = this.scene.fog as Fog, short = v === EYES && !this.watching; f.near = short ? 12 : 25; f.far = short ? 65 : 130; }
    for (const m of this.heavens) m.visible = v === EYES || v === SCOPE && m instanceof Points;
  }
  /** Every light that is on. */
  shine(all: readonly Beam[]) { if (this.world) this.beams?.show(this.world, all, this.cam.position, this.vision); this.torch = all.some(b => b.mine); }
  private torch = false;
  private clearWorld() {
    this.beams?.dispose(this.scene); this.beams = null; this.heavens = [];
    for (const m of [...this.land, ...this.extras]) { this.scene.remove(m); m.geometry.dispose(); if (m.material !== this.ripples) (m.material as Material).dispose(); }
    this.land = []; this.extras = []; this.distant = []; this.country = null;
  }
  clearPaint() { this.paint.clear(); }
  private tmp = new Float32Array(4);
  /** Leaves paint on whatever is there. */
  splat(seed: number, at: readonly number[], n: readonly number[], c: string, fresh = true) {
    const w = this.world;
    if (!w) return;
    // Not out where the land isn't the flat that balls land on.
    if (this.country && this.country.out(at[0], at[2]) > 0.2 && this.country.block(at[0], at[2], 1)) return;
    lightAt(w, at[0] + n[0] * 0.1, at[1] + n[1] * 0.1, at[2] + n[2] * 0.1, this.tmp);
    const base = rgb(c), list: number[] = [];
    // Darker round the edge and a touch lighter inside, so it shows even on its own colour.
    const edge = base.map(v => v * 0.8), col = base.map(v => v + (1 - v) * 0.06);
    const s = squares(w, this.deco, seed, at, n, (x, y, z, rim) => { list.push(x, y, z, +rim); });
    this.paint.begin();
    for (let i = 0; i < list.length; i += 4) {
      const x = list[i], y = list[i + 1], z = list[i + 2], rim = list[i + 3];
      // A broken highlight on the upper edge, or the sunward edge on level ground.
      const up = Math.abs(n[1]) > 0.5 ? z - at[2] : y - at[1], across = Math.abs(n[0]) > 0.5 ? z - at[2] : x - at[0];
      const gloss = rim ? (up > s && across < 0.5 * s ? 0.42 : 0) : 0.055;
      this.paint.square(x, y, z, s, n, rim ? edge : col, this.tmp, fresh ? gloss : 0);
    }
    this.paint.end();
  }
  /** Light where something is, for drawing it. */
  light(x: number, y: number, z: number, out: Float32Array) { if (!this.world) return; lightAt(this.world, x, y, z, out); for (let i = 0; i < 3; i++) out[i] *= 0.5; }
  private sunshine = 1;
  render(dt: number, showHands: boolean, width: number, height: number) {
    if (this.lost || !this.world || !width || !height) return;
    const q = this.quality, saver = saving();
    q.frame(dt, this.lighting, saver, devicePixelRatio || 1);
    if (this.ratio !== q.ratio) { this.ratio = q.ratio; this.w = 0; }
    // Ease in without recompiling materials. Drop the extra shadow samples immediately on slow frames.
    const step = Math.min(1, dt * 5);
    seen.glow.value = saver ? 0 : seen.glow.value + ((q.level === 'Low' ? 0 : 1) - seen.glow.value) * step;
    const high = q.level === 'High' && !this.night;
    seen.detail.value = high ? seen.detail.value + (1 - seen.detail.value) * step : 0;
    this.sun.shadow.radius = 1.25 + 0.3 * seen.glow.value;
    this.paint.elapsed.value += dt;
    if (!still()) {
      this.time.value = (this.time.value + dt) % 6400;
      if (!saver && !this.night) seen.drift.value += dt;
    }
    if (width !== this.w || height !== this.h) { this.w = width; this.h = height; this.gl.setPixelRatio(this.ratio); this.gl.setSize(width, height, false); this.cam.aspect = this.nearCam.aspect = width / height; this.nearCam.fov = width < height ? 74 : 62; this.nearCam.updateProjectionMatrix(); }
    this.cam.updateProjectionMatrix();
    seen.grain.value = still() ? 0 : Math.floor(performance.now() / 50) % 97;
    this.gl.info.reset(); this.gl.clear();
    this.things.end(); this.shades.end(); this.ghosts.end();
    for (const m of this.distant) { m.position.copy(this.cam.position); m.updateMatrix(); }
    this.gl.render(this.scene, this.cam);
    this.paint.sent();
    if (!showHands) return;
    const p = this.cam.position;
    this.sunshine += ((sunny(this.world, p.x, p.y, p.z) ? 1 : 0) - this.sunshine) * Math.min(1, dt * 9);
    const [sky, sun] = LIT[this.night ? 'night' : 'day'];
    this.nearSun.intensity = sun * this.sunshine; this.nearSky.intensity = sky + (this.torch ? 0.25 : 0);
    this.nearCam.rotation.copy(this.cam.rotation);
    this.hands.end();
    this.gl.clearDepth();
    this.gl.render(this.near, this.nearCam);
  }
  /** Where Elimination's ring is now, or null for none. */
  ring(q: { x: number; z: number; r: number; closing: boolean } | null) {
    const m = this.wall, w = this.world;
    m.visible = !!q && !!w && q.r > 0.05;
    if (!m.visible || !q || !w) return;
    // Faint while it holds still, so it doesn't colour the whole sky for most of the match.
    (m.material as MeshBasicMaterial).opacity = q.closing ? 0.3 : 0.1;
    const lo = -12, hi = w.ceiling + 40;
    m.position.set(q.x, (lo + hi) / 2, q.z); m.scale.set(q.r, hi - lo, q.r);
  }
  /** For the map pictures (maps/picture.ts), which push the fog back. The game never uses it. */
  get stage() { return this.scene; }
  stats() { return { calls: this.gl.info.render.calls, triangles: this.gl.info.render.triangles, geometries: this.gl.info.memory.geometries, textures: this.gl.info.memory.textures, ratio: this.ratio, lighting: this.quality.level }; }
  dispose() {
    this.clearWorld();
    this.wall.geometry.dispose(); (this.wall.material as Material).dispose();
    this.things.dispose(); this.hands.dispose(); this.shades.dispose(); this.ghosts.dispose(); this.paint.dispose(); this.ripples.dispose();
    this.sun.dispose(); this.nearSun.dispose();
    this.gl.dispose(); this.gl.forceContextLoss();
  }
}
