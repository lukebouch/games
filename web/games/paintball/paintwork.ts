// Paint on the field: every splash's rectangles in one mesh, with what newer paint hides taken away.
import { BufferAttribute, BufferGeometry, Mesh, MeshLambertMaterial, type Material } from 'three';
import { PAINT_KEPT } from './rules.ts';
import { plane, PX, seedOf, SHAPE, type Tile } from './splat.ts';
import { centreOf, Cover, type Entry, type Part } from './cover.ts';
import { lit, seen } from './shading.ts';

/** Rectangles of paint. A splash is about 6, more where it wraps trim. Paint wholly hidden under newer paint is taken away and partly hidden paint cut down to what shows,
 * so this holds the paint that can be seen. Only when it is full does the oldest go to make room. */
const SQUARES = PAINT_KEPT * 8;
/** Seconds until a splash has stopped growing and dripping, and what it hides can go. */
const SETTLE = 2;
/** The deepest part of a fresh splat has lost its sheen by this age. */
export const DRY = 15;
/** How to draw a splash's rectangles again when they are cut down or moved to another depth. */
type Splat = { face: ReturnType<typeof plane>; centre: number[]; col: readonly number[]; light: number[]; shape: number[]; radius: number; settled: number; slots: Map<Part, number[]>; entry?: Entry<Splat> };
export class Paintwork {
  readonly mesh: Mesh;
  private geo = new BufferGeometry();
  private pos = new BufferAttribute(new Float32Array(SQUARES * 12), 3);
  private nor = new BufferAttribute(new Int8Array(SQUARES * 16), 4, true);
  private col = new BufferAttribute(new Uint16Array(SQUARES * 16), 4, true);
  private lights = new BufferAttribute(new Uint8Array(SQUARES * 16), 4, true);
  // Where on the shape, and the fleck's radius (zero for a full splash).
  private local = new BufferAttribute(new Float32Array(SQUARES * 12), 3);
  // Seed, birth time and the two drips' lengths.
  private shape = new BufferAttribute(new Float32Array(SQUARES * 16), 4);
  private get all() { return [this.pos, this.nor, this.col, this.lights, this.local, this.shape]; }
  readonly wet = { value: false };
  readonly elapsed = { value: 0 };
  private cover = new Cover<Splat>();
  /** Oldest first. */
  private splats = new Set<Splat>();
  private free: number[] = []; private top = 0; private active = new Uint8Array(SQUARES);
  private dirty = new Set<number>();
  /** What a splash hid, to take away or cut down once it has settled. */
  private waiting: { at: number; gone: Splat[]; cut: Part[] }[] = [];
  constructor() {
    const idx = new Uint32Array(SQUARES * 6);
    for (let i = 0; i < SQUARES; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    this.geo.setIndex(new BufferAttribute(idx, 1));
    this.geo.setAttribute('position', this.pos); this.geo.setAttribute('normal', this.nor); this.geo.setAttribute('color', this.col); this.geo.setAttribute('light', this.lights);
    this.geo.setAttribute('local', this.local); this.geo.setAttribute('shape', this.shape);
    const m = lit(new MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })), before = m.onBeforeCompile;
    m.onBeforeCompile = (s, gl) => {
      before.call(m, s, gl);
      s.uniforms.elapsed = this.elapsed; s.uniforms.wet = this.wet; s.uniforms.ultra = seen.ultra;
      // Flat, so the seed comes through exactly.
      const decl = `#include <common>
varying vec2 vAt;
flat varying float vFleck;
flat varying vec4 vShape;`;
      s.vertexShader = s.vertexShader.replace('#include <common>', decl + `
attribute vec3 local;
attribute vec4 shape;
uniform float elapsed;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
vAt = local.xy; vFleck = local.z;
vShape = vec4(shape.x, elapsed - shape.y, shape.zw);`);
      // The snapped outline must agree with Cover on every setting. Ultra samples the
      // continuous shape too, so the lip follows the fingers, droplets and moving drips.
      s.fragmentShader = s.fragmentShader.replace('#include <common>', decl + SHAPE + `
uniform bool wet, ultra;
const float PX = ${PX};
vec2 paintAt(vec2 p, float age) {
  return vFleck > 0.0 ? fleckAt(p, vFleck, age)
    : shapeAt(p, uint(vShape.x + 0.5), age, vShape.zw);
}`)
        .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
float age = vShape.y;
vec2 at = (floor(vAt / PX) + 0.5) * PX;
vec2 found = paintAt(at, age);
// Thin flecks dry first. The deep centre keeps its sheen after the rim goes matte.
float thickness = smoothstep(0., .12, -found.x);
float gloss = ultra ? 1. - smoothstep(1. + 2. * thickness, mix(8., ${DRY.toFixed(1)}, thickness), age)
                    : 1. - smoothstep(.5, 6., age);
bool liquid = ultra && vision < 0.5 && gloss > 0.0;
if (liquid) {
  // A thick bead at the perimeter, a flatter pool inside. Take the slope in view
  // space before discarding, while neighbouring fragments still have heights.
  float depth = -paintAt(vAt, age).x;
  float height = 0.014 * smoothstep(-0.018, 0.035, depth) + 0.009 * smoothstep(0., 0.16, depth);
  // A damped ripple runs out from impact, leaving small ridges in the pool.
  float r = length(vAt);
  float ripple = sin(85. * r - age * 32.) * exp(-4. * age - 14. * abs(r - .65 * age));
  float ridges = sin(vAt.x * 43. + sin(vAt.y * 29.)) * sin(vAt.y * 62. + vShape.x);
  float fine = 1. - smoothstep(.01, .04, length(fwidth(vAt)));
  height += fine * smoothstep(0., .04, depth) * (.006 * ripple + .0013 * ridges);
  vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
  vec3 a = cross(dy, normal), b = cross(normal, dx);
  vec3 slope = (a * dFdx(height) + b * dFdy(height)) / max(dot(dx, a), 1.e-10);
  normal = normalize(normal - gloss * slope);
}
if (found.x >= 0.0) discard;
// Flecks are too small for an edge.
if (vFleck == 0.0 && found.x > -PX * 0.75) diffuseColor.rgb *= 0.64;
else if (!wet && found.y < 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), mix(0.45, 0.9, 1.0 - smoothstep(0.5, 5.0, age)));`)
        .replace('#include <opaque_fragment>', `outgoingLight = day ? mix(outgoingLight, diffuseColor.rgb, 0.85) : max(outgoingLight, diffuseColor.rgb * 0.1);
if (liquid) {
  vec3 eye = normalize(vViewPosition);
  vec3 ray = reflect(-eye, normal);
  float rim = pow(1.0 - clamp(dot(normal, eye), 0.0, 1.0), 4.0);
  float facing = max(0., dot(ray, mat3(viewMatrix) * sun));
  float glint = .45 * pow(facing, 24.) + 2.4 * pow(facing, 220.);
  vec3 sky = getHemisphereLightIrradiance(hemisphereLights[0], ray) * (vLight.a * RECIPROCAL_PI);
  // Actual direct light includes shadowing and flashlights. Avoid a white highlight in darkness.
  vec3 incident = reflectedLight.directDiffuse / max(diffuseColor.rgb, vec3(0.012));
  // Reflect the same moving banks as the sky, with a single soft lookup
  // for the blurred reflection on curved paint.
  vec3 worldRay = ray * mat3(viewMatrix);
  if (day && worldRay.y > .05) {
    vec3 p = cameraPosition - vViewPosition * mat3(viewMatrix);
    float overcast = cloudCover(p, worldRay);
    sky += mix(vec3(.06, .22, .48), vec3(.94, .96, 1.), overcast)
         * vLight.a * smoothstep(.05, .3, worldRay.y);
  }
  vec3 reflection = (sky + 2.0 * lamps * vLight.rgb) * (.13 + .76 * rim);
  reflection += incident * (day ? 1.65 * glint : 0.65 * pow(max(0., dot(ray, eye)), 32.));
  if (found.y < 0.0) reflection += 0.5 * (sky + incident);
  outgoingLight *= 1. - gloss * (.12 + .18 * (1. - thickness) + .22 * rim);
  outgoingLight += reflection * gloss;
} else if (wet && !ultra) {
  // A raised meniscus around each splat. The glint follows the eye and fades as paint dries.
  vec3 eye = normalize(vViewPosition);
  vec3 lightDir = mat3(viewMatrix) * sun;
  float edge = 1.0 - smoothstep(0.0, PX * 1.6, -found.x);
  vec3 face = abs(normal * mat3(viewMatrix));
  vec3 bulge = mat3(viewMatrix) * (face.x > 0.5 ? vec3(0.0, at.y, at.x) :
    face.y > 0.5 ? vec3(at.x, 0.0, at.y) : vec3(at, 0.0));
  vec3 n = normalize(normal + bulge * (0.85 + 1.5 * edge));
  float glint = pow(max(0.0, dot(n, normalize(lightDir + eye))), 48.0);
  float rim = pow(1.0 - clamp(dot(n, eye), 0.0, 1.0), 3.0);
  outgoingLight *= 1.0 - gloss * (0.12 + 0.24 * edge);
  outgoingLight += gloss * (vec3(1.0, 0.93, 0.8) * glint * 1.2 + vec3(0.68, 0.86, 1.0) * rim * 0.7);
  if (found.y < 0.0) outgoingLight = mix(outgoingLight, vec3(1.0), 0.65 * gloss);
}
#include <opaque_fragment>`);
    };
    this.mesh = new Mesh(this.geo, m);
    this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 1;
    this.geo.setDrawRange(0, 0);
  }
  clear() {
    this.cover.clear(); this.splats.clear(); this.free = []; this.top = 0; this.active.fill(0); this.dirty.clear(); this.waiting = [];
    this.elapsed.value = 0; this.geo.setDrawRange(0, 0);
  }
  /** Rectangles of one splash, with how far it has to drip and, for a fleck, its width. `born` is on `elapsed`. */
  add(tiles: readonly Tile[], at: readonly number[], n: readonly number[], seed: number, drips: readonly number[], fleck: number, col: readonly number[], light: ArrayLike<number>, born: number) {
    while (this.room() < tiles.length && this.splats.size) this.remove(this.splats.values().next().value!);
    const face = plane(n), s: Splat = { face, centre: centreOf(tiles, at, face, fleck), col, light: Array.from(light), shape: [seedOf(seed), born, drips[0], drips[1]], radius: fleck / 2, settled: born + SETTLE, slots: new Map() };
    const { entry, buried, shrunk, moved } = this.cover.add(s, { tiles, at, n, seed, drips, fleck });
    s.entry = entry; this.splats.add(s);
    for (const part of entry.parts) this.place(s, part, part.tiles);
    for (const part of moved) this.deepen(part);
    if (buried.length || shrunk.length) this.waiting.push({ at: s.settled, gone: buried, cut: shrunk });
  }
  /** Takes away and cuts down what settled paint hides. */
  tidy() {
    const now = this.elapsed.value;
    if (!this.waiting.some(w => w.at <= now)) return;
    const due = this.waiting.filter(w => w.at <= now);
    this.waiting = this.waiting.filter(w => w.at > now);
    for (const w of due) for (const s of w.gone) this.remove(s);
    // Paint still growing over a part might not reach where it will, so what is under it stays for now. It is cut again once that settles.
    for (const w of due) for (const part of w.cut) {
      const s = (part.entry as Entry<Splat>).tag, old = s.slots.get(part);
      if (!old || !this.splats.has(s)) continue;
      const tiles = this.cover.trim(part, over => over.tag.settled > now);
      if (!tiles || tiles.length > old.length + this.room()) continue;
      for (const i of old) this.release(i);
      this.place(s, part, tiles);
    }
  }
  private room() { return this.free.length + SQUARES - this.top; }
  private remove(s: Splat) {
    if (!this.splats.delete(s)) return;
    this.cover.drop(s.entry!);
    for (const slots of s.slots.values()) for (const i of slots) this.release(i);
  }
  /** Out of sight, for the next splash to use. */
  private release(i: number) {
    (this.pos.array as Float32Array).fill(0, i * 12, i * 12 + 12);
    this.active[i] = 0;
    this.free.push(i); this.dirty.add(i);
  }
  private place(s: Splat, part: Part, tiles: readonly Tile[]) {
    const slots: number[] = [];
    for (const t of tiles) {
      const i = this.free.pop() ?? this.top++;
      this.active[i] = 1;
      this.tile(i, t, s, part.layer); slots.push(i);
    }
    s.slots.set(part, slots);
  }
  /** To its part's new layer. */
  private deepen(part: Part) {
    const s = (part.entry as Entry<Splat>).tag, slots = s.slots.get(part);
    if (!slots) return;
    const { ax, sign } = part.face, P = this.pos.array as Float32Array, off = Paintwork.offset(part.layer);
    part.tiles.forEach((t, k) => { const i = slots[k]; for (let j = 0; j < 4; j++) P[(i * 4 + j) * 3 + ax] = t.p[ax] + sign * off; this.dirty.add(i); });
  }
  /** Newer paint sits a little further out, so it is drawn over older. */
  private static offset(layer: number) { return 0.006 + layer * 0.0007; }
  private tile(i: number, { p, w, h }: Tile, s: Splat, layer: number) {
    const { ax, sign, u, v } = s.face, flip = (sign > 0) !== (ax === 2), at = s.centre, c = s.col, l = s.light, shape = s.shape;
    const off = Paintwork.offset(layer), P = this.pos.array as Float32Array;
    for (let k4 = 0; k4 < 4; k4++) {
      const right = (k4 === 1 || k4 === 2) !== flip, top = k4 > 1;
      const a = (right ? 1 : -1) * w / 2, b = (top ? 1 : -1) * h / 2;
      const j = i * 4 + k4, o = j * 3, q = j * 4;
      P[o + ax] = p[ax] + sign * off; P[o + u] = p[u] + a; P[o + v] = p[v] + b;
      for (let k = 0; k < 3; k++) { (this.nor.array as Int8Array)[q + k] = k === ax ? sign * 127 : 0; (this.col.array as Uint16Array)[q + k] = c[k] * 65535; }
      (this.col.array as Uint16Array)[q + 3] = 65535;
      this.local.setXYZ(j, p[u] + a - at[u], p[v] + b - at[v], s.radius);
      this.shape.setXYZW(j, shape[0], shape[1], shape[2], shape[3]);
      for (let k = 0; k < 4; k++) (this.lights.array as Uint8Array)[q + k] = Math.min(255, l[k] * (k < 3 ? 127 : 255));
    }
    this.dirty.add(i);
  }
  /** Sends what changed to the graphics card, in as few runs as it takes. */
  flush() {
    if (!this.dirty.size) return;
    const d = [...this.dirty].sort((a, b) => a - b);
    this.dirty.clear();
    for (let k = 0; k < d.length;) {
      let e = k;
      while (e + 1 < d.length && d[e + 1] === d[e] + 1) e++;
      for (const q of this.all) { q.addUpdateRange(d[k] * 4 * q.itemSize, (d[e] - d[k] + 1) * 4 * q.itemSize); q.needsUpdate = true; }
      k = e + 1;
    }
    let high = this.top;
    while (high > 0 && !this.active[high - 1]) high--;
    this.geo.setDrawRange(0, high * 6);
  }
  /** Once the card has them. */
  sent() { for (const q of this.all) q.clearUpdateRanges(); }
  dispose() { this.geo.dispose(); (this.mesh.material as Material).dispose(); }
}
