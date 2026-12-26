// Paint on the field: every splash's rectangles in one mesh, with what newer paint hides taken away. Or water, for a
// game played with that: the same splashes as dark wet patches that dry.
import {
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DstColorFactor,
  Mesh,
  MeshLambertMaterial,
  ShaderMaterial,
  ZeroFactor,
  type Material,
} from 'three';
import { PAINT_KEPT } from './numbers.ts';
import { plane, PX, seedOf, SHAPE, type Tile } from './splat.ts';
import { centreOf, Cover, type Entry, type Part } from './cover.ts';
import { lit } from './shading.ts';
import { style } from './style.ts';

/**
 * Rectangles of paint. A splash is about 6, more where it wraps trim. Paint wholly hidden under newer paint is taken
 * away and partly hidden paint cut down to what shows,
 * so this holds the paint that can be seen. Only when it is full does the oldest go to make room.
 */
const SQUARES = PAINT_KEPT * 8;
/** Seconds until a splash has stopped growing and dripping, and what it hides can go. */
const SETTLE = 2;
/** The deepest part of a fresh splat has lost its sheen by this age. */
export const DRY = 15;
/** Seconds until a wet patch has dried and is gone, and until one is as wide as it gets. */
export const WET_FOR = 20;
export const SETTLED = 0.9;
/**
 * Which pixels are still wet, and how much. All of it is dry by the same age, or an older patch would show again where
 * a newer one had gone.
 */
const WET_SHAPE = /* glsl */ `#include <normal_fragment_begin>
float age = vShape.y;
vec2 at = (floor(vAt / PX) + 0.5) * PX;
vec2 found = paintAt(at, age);
if (found.x >= 0.0) discard;
float left = 1.0 - smoothstep(mix(8.0, 13.0, smoothstep(0.0, 0.12, -found.x)), ${WET_FOR.toFixed(1)}, age);
if (left <= 0.0) discard;
// Lit as if it were white, to know how much light there is to shine.
diffuseColor.rgb = vec3(1.0);`;
/** Darkens what is under it, and shines for a moment. */
const WET_LIGHT = /* glsl */ `{
  // By what really falls here, as a midnight with a sky of its own is still lit the way a day is.
  vec3 here = clamp(outgoingLight, vec3(0.02), vec3(1.1));
  float fresh = 1.0 - smoothstep(0.2, 3.0, age), edge = vFleck == 0.0 && found.x > -PX * 0.75 ? 1.0 : 0.0, dark = 0.42 * left;
  vec3 eye = normalize(vViewPosition);
  float bright = fresh * (edge * 0.24 + 0.5 * pow(1.0 - clamp(dot(normal, eye), 0.0, 1.0), 3.0));
  vec3 shine = vec3(0.45, 0.82, 1.0);
  if (found.y < 0.0) { bright = max(bright, 0.75 * fresh); shine = vec3(0.86, 0.97, 1.0); }
  if (wet) bright += fresh * 0.8 * pow(max(0.0, dot(normal, normalize(mat3(viewMatrix) * sun + eye))), 40.0);
  bright = min(bright, 0.85);
  diffuseColor.a = dark + bright - dark * bright;
  outgoingLight = here * (vec3(0.02, 0.10, 0.20) * dark * (1.0 - bright) + shine * bright) / max(diffuseColor.a, 0.001);
}
#include <opaque_fragment>`;
/**
 * The same for a look of its own: the ground beneath a flat shade darker, cut out with a smooth edge that draws in as
 * it dries.
 */
const flatWet = (paint: Pick<Paintwork, 'elapsed'>) =>
  new ShaderMaterial({
    blending: CustomBlending,
    blendSrc: DstColorFactor,
    blendDst: ZeroFactor,
    blendSrcAlpha: ZeroFactor,
    blendDstAlpha: DstColorFactor,
    uniforms: { elapsed: paint.elapsed },
    vertexShader: `attribute vec3 local;
attribute vec4 shape;
uniform float elapsed;
varying vec2 vAt;
varying float vFar;
flat varying float vFleck;
flat varying vec4 vShape;
void main() {
  vAt = local.xy; vFleck = local.z; vShape = vec4(shape.x, elapsed - shape.y, shape.zw);
  vec4 at = viewMatrix * vec4(position, 1.); vFar = -at.z; gl_Position = projectionMatrix * at;
  // A little nearer than it is, by a share of how far off it is, or it would flicker through what it lies on.
  gl_Position.z += projectionMatrix[3][2] * .0024;
}`,
    fragmentShader: `varying vec2 vAt;
varying float vFar;
flat varying float vFleck;
flat varying vec4 vShape;
${SHAPE}
void main() {
  float age = vShape.y, edge = vFleck > 0. ? fleckAt(vAt, vFleck, age).x : shapeAt(vAt, uint(vShape.x + .5), age, vShape.zw).x;
  // A little wider than the rest of the game has it, which goes by whole squares, so that nothing of an older one shows round it.
  if (edge >= ${(PX * 0.4).toFixed(4)} - .34 * smoothstep(${(WET_FOR * 0.45).toFixed(1)}, ${WET_FOR.toFixed(1)}, age)) discard;
  gl_FragColor = vec4(mix(age < ${(WET_FOR * 0.6).toFixed(1)} ? vec3(.68, .75, .82) : vec3(.82, .87, .91), vec3(1.), floor(smoothstep(60., 200., vFar) * 3. + .5) / 3.), 1.);
}`,
  });
/** How to draw a splash's rectangles again when they are cut down or moved to another depth. */
type Splat = {
  face: ReturnType<typeof plane>;
  centre: number[];
  col: readonly number[];
  light: number[];
  shape: number[];
  radius: number;
  settled: number;
  slots: Map<Part, number[]>;
  entry?: Entry<Splat>;
};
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
  private get all() {
    return [this.pos, this.nor, this.col, this.lights, this.local, this.shape];
  }
  readonly wet = { value: false };
  readonly elapsed = { value: 0 };
  /** How much of it rain has washed out where it lies in the open, 0 to 1. */
  readonly wash = { value: 0 };
  private cover = new Cover<Splat>();
  /** Oldest first. */
  private splats = new Set<Splat>();
  private free: number[] = [];
  private top = 0;
  private active = new Uint8Array(SQUARES);
  private dirty = new Set<number>();
  /** What a splash hid, to take away or cut down once it has settled. */
  private waiting: { at: number; gone: Splat[]; cut: Part[] }[] = [];
  readonly watery: boolean;
  private readonly settle: number;
  /** Everything it is drawn with. */
  readonly materials: Material[];
  constructor(watery = false) {
    this.watery = watery;
    this.settle = watery ? SETTLED : SETTLE;
    const idx = new Uint32Array(SQUARES * 6);
    for (let i = 0; i < SQUARES; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    this.geo.setIndex(new BufferAttribute(idx, 1));
    this.geo.setAttribute('position', this.pos);
    this.geo.setAttribute('normal', this.nor);
    this.geo.setAttribute('color', this.col);
    this.geo.setAttribute('light', this.lights);
    this.geo.setAttribute('local', this.local);
    this.geo.setAttribute('shape', this.shape);
    const m = this.material();
    this.mesh = new Mesh(this.geo, m);
    this.materials = [m];
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 1;
    if (watery) {
      // Only the newest patch at each spot shows, so that where a stream plays is one wet place and not a pile of
      // darker and darker ones. Depth is laid down for them all first, before anything else that can be seen through.
      m.transparent = true;
      m.depthWrite = false;
      const first = this.material(true);
      const under = new Mesh(this.geo, first);
      first.transparent = true;
      first.colorWrite = false;
      under.frustumCulled = false;
      under.renderOrder = -2;
      this.mesh.renderOrder = -1;
      this.mesh.add(under);
      this.materials.push(first);
    }
    this.geo.setDrawRange(0, 0);
  }
  private material(under = false): Material {
    if (style.now && this.watery) return flatWet(this);
    const m = lit(
      new MeshLambertMaterial({
        vertexColors: true,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    const before = m.onBeforeCompile;
    m.userData.ultra = { kind: 'paint', paint: this, under };
    m.onBeforeCompile = (s, gl) => {
      before.call(m, s, gl);
      s.uniforms.elapsed = this.elapsed;
      s.uniforms.wet = this.wet;
      s.uniforms.wash = this.wash;
      // Flat, so the seed comes through exactly.
      const decl = `#include <common>
varying vec2 vAt;
flat varying float vFleck;
flat varying vec4 vShape;`;
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          decl +
            `
attribute vec3 local;
attribute vec4 shape;
uniform float elapsed;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
vAt = local.xy; vFleck = local.z;
vShape = vec4(shape.x, elapsed - shape.y, shape.zw);`,
        );
      // The snapped outline must agree with Cover on every setting.
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          decl +
            SHAPE +
            `
uniform bool wet;
uniform float wash;
const float PX = ${PX};
vec2 paintAt(vec2 p, float age) {
  return vFleck > 0.0 ? fleckAt(p, vFleck, age)
    : shapeAt(p, uint(vShape.x + 0.5), age, vShape.zw);
}`,
        )
        .replace(
          '#include <normal_fragment_begin>',
          this.watery
            ? WET_SHAPE
            : `#include <normal_fragment_begin>
float age = vShape.y;
vec2 at = (floor(vAt / PX) + 0.5) * PX;
vec2 found = paintAt(at, age);
float gloss = 1. - smoothstep(.5, 6., age);
if (found.x >= 0.0) discard;
// Flecks are too small for an edge.
if (vFleck == 0.0 && found.x > -PX * 0.75) diffuseColor.rgb *= 0.64;
else if (!wet && found.y < 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), mix(0.45, 0.9, 1.0 - smoothstep(0.5, 5.0, age)));
if (wash > 0.0) {
  // It pales as the rain runs over it, in streaks down a wall and all over on the flat.
  float streak = abs((normal * mat3(viewMatrix)).y) > 0.5 ? 0.7 : 0.25 + 0.75 * step(0.55, fract(sin(floor(vAt.x / PX) * 12.9898 + mod(vShape.x, 97.0)) * 43758.5453));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.86, 0.9), 0.55 * wash * streak * smoothstep(0.3, 0.7, vLight.a) * smoothstep(1.5, 30.0, age));
}`,
        )
        .replace(
          '#include <opaque_fragment>',
          this.watery
            ? WET_LIGHT
            : `outgoingLight = day ? mix(outgoingLight, diffuseColor.rgb, 0.85) : max(outgoingLight, diffuseColor.rgb * 0.1);
if (wet) {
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
#include <opaque_fragment>`,
        );
    };
    return m;
  }
  clear() {
    this.cover.clear();
    this.splats.clear();
    this.free = [];
    this.top = 0;
    this.active.fill(0);
    this.dirty.clear();
    this.waiting = [];
    this.elapsed.value = this.wash.value = 0;
    this.geo.setDrawRange(0, 0);
  }
  /** Rectangles of one splash, with how far it has to drip and, for a fleck, its width. `born` is on `elapsed`. */
  add(
    tiles: readonly Tile[],
    at: readonly number[],
    n: readonly number[],
    seed: number,
    drips: readonly number[],
    fleck: number,
    col: readonly number[],
    light: ArrayLike<number>,
    born: number,
  ) {
    while (this.room() < tiles.length && this.splats.size) this.remove(this.splats.values().next().value!);
    const face = plane(n);
    const s: Splat = {
      face,
      centre: centreOf(tiles, at, face, fleck),
      col,
      light: Array.from(light),
      shape: [seedOf(seed), born, drips[0], drips[1]],
      radius: fleck / 2,
      settled: born + this.settle,
      slots: new Map(),
    };
    const { entry, buried, shrunk, moved } = this.cover.add(s, { tiles, at, n, seed, drips, fleck });
    s.entry = entry;
    this.splats.add(s);
    for (const part of entry.parts) this.place(s, part, part.tiles);
    for (const part of moved) this.deepen(part);
    if (buried.length || shrunk.length) this.waiting.push({ at: s.settled, gone: buried, cut: shrunk });
  }
  /** Takes away and cuts down what settled paint hides. */
  tidy() {
    const now = this.elapsed.value;
    // Oldest first, so the first that is still wet is where to stop.
    if (this.watery) {
      for (const s of this.splats) {
        if (s.shape[1] + WET_FOR > now) break;
        this.remove(s);
      }
    }
    if (!this.waiting.some(w => w.at <= now)) return;
    const due = this.waiting.filter(w => w.at <= now);
    this.waiting = this.waiting.filter(w => w.at > now);
    for (const w of due) {
      for (const s of w.gone) this.remove(s);
    }
    // Paint still growing over a part might not reach where it will, so what is under it stays for now. It is cut again
    // once that settles.
    for (const w of due) {
      for (const part of w.cut) {
        const s = (part.entry as Entry<Splat>).tag;
        const old = s.slots.get(part);
        if (!old || !this.splats.has(s)) continue;
        const tiles = this.cover.trim(part, over => over.tag.settled > now);
        if (!tiles || tiles.length > old.length + this.room()) continue;
        for (const i of old) this.release(i);
        this.place(s, part, tiles);
      }
    }
  }
  /** Water has washed off whatever is where `wet` says. */
  rinse(wet: (x: number, y: number, z: number) => boolean) {
    for (const s of this.splats) {
      if (wet(s.centre[0], s.centre[1], s.centre[2])) this.remove(s);
    }
  }
  private room() {
    return this.free.length + SQUARES - this.top;
  }
  private remove(s: Splat) {
    if (!this.splats.delete(s)) return;
    this.cover.drop(s.entry!);
    for (const slots of s.slots.values()) {
      for (const i of slots) this.release(i);
    }
  }
  /** Out of sight, for the next splash to use. */
  private release(i: number) {
    (this.pos.array as Float32Array).fill(0, i * 12, i * 12 + 12);
    this.active[i] = 0;
    this.free.push(i);
    this.dirty.add(i);
  }
  private place(s: Splat, part: Part, tiles: readonly Tile[]) {
    const slots: number[] = [];
    for (const t of tiles) {
      const i = this.free.pop() ?? this.top++;
      this.active[i] = 1;
      this.tile(i, t, s, part.layer);
      slots.push(i);
    }
    s.slots.set(part, slots);
  }
  /** To its part's new layer. */
  private deepen(part: Part) {
    const s = (part.entry as Entry<Splat>).tag;
    const slots = s.slots.get(part);
    if (!slots) return;
    const { ax, sign } = part.face;
    const P = this.pos.array as Float32Array;
    const off = Paintwork.offset(part.layer);
    part.tiles.forEach((t, k) => {
      const i = slots[k];
      for (let j = 0; j < 4; j++) P[(i * 4 + j) * 3 + ax] = t.p[ax] + sign * off;
      this.dirty.add(i);
    });
  }
  /** Newer paint sits a little further out, so it is drawn over older. */
  private static offset(layer: number) {
    return 0.006 + layer * 0.0007;
  }
  private tile(i: number, { p, w, h }: Tile, s: Splat, layer: number) {
    const { ax, sign, u, v } = s.face;
    const flip = sign > 0 !== (ax === 2);
    const at = s.centre;
    const c = s.col;
    const l = s.light;
    const shape = s.shape;
    const off = Paintwork.offset(layer);
    const P = this.pos.array as Float32Array;
    for (let k4 = 0; k4 < 4; k4++) {
      const right = (k4 === 1 || k4 === 2) !== flip;
      const top = k4 > 1;
      const a = ((right ? 1 : -1) * w) / 2;
      const b = ((top ? 1 : -1) * h) / 2;
      const j = i * 4 + k4;
      const o = j * 3;
      const q = j * 4;
      P[o + ax] = p[ax] + sign * off;
      P[o + u] = p[u] + a;
      P[o + v] = p[v] + b;
      for (let k = 0; k < 3; k++) {
        (this.nor.array as Int8Array)[q + k] = k === ax ? sign * 127 : 0;
        (this.col.array as Uint16Array)[q + k] = c[k] * 65535;
      }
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
      for (const q of this.all) {
        q.addUpdateRange(d[k] * 4 * q.itemSize, (d[e] - d[k] + 1) * 4 * q.itemSize);
        q.needsUpdate = true;
      }
      k = e + 1;
    }
    let high = this.top;
    while (high > 0 && !this.active[high - 1]) high--;
    this.geo.setDrawRange(0, high * 6);
  }
  /** Once the card has them. */
  sent() {
    for (const q of this.all) q.clearUpdateRanges();
  }
  dispose() {
    this.geo.dispose();
    for (const m of this.materials) m.dispose();
  }
}
