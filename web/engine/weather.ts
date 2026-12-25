// Weather moves in world space. The sky and the light on surfaces sample the same bank of clouds.
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  type Color,
  DataTexture,
  FloatType,
  LinearFilter,
  Mesh,
  RepeatWrapping,
  RGBAFormat,
  RGFormat,
  ShaderMaterial,
  type Vector3,
} from 'three';
import { GRASS } from './kit.ts';
import type { Box, World } from './world.ts';

function randomSequence(seed: number) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}

const ease = (t: number) => t * t * (3 - 2 * t);

export function cloudNoise() {
  // Two seamless scales of value noise. Bake the octaves once, so a ray step
  // can sample the whole bank with just a few bilinear lookups.
  const size = 256;
  const data = new Uint8Array(size * size * 2);
  const grid = Float32Array.from({ length: size * size }, randomSequence(431));
  function noise(x: number, y: number, n: number) {
    const u = (x * n) / size;
    const v = (y * n) / size;
    const i = Math.floor(u);
    const j = Math.floor(v);
    const t = ease(u - i);
    const s = ease(v - j);
    const row = (z: number) => grid[z * size + i] * (1 - t) + grid[z * size + ((i + 1) % n)] * t;
    return row(j) * (1 - s) + row((j + 1) % n) * s;
  }
  for (let y = 0, i = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const a = noise(x, y, 8);
      const b = noise(x, y, 16);
      const c = noise(x, y, 32);
      const d = noise(x, y, 64);
      data[i++] = 255 * (0.53 * a + 0.27 * b + 0.14 * c + 0.06 * d);
      data[i++] = 255 * (0.59 * c + 0.28 * d + 0.13 * noise(x, y, 128));
    }
  }
  const tex = new DataTexture(data, size, size, RGFormat);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.minFilter = tex.magFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Height, mist and the colour of grass growing there, if any, for each metre. */
type Ground = Float32Array;

/** Which metres a stretch along an axis `size` metres long covers the middle of. */
const middles = (from: number, to: number, size: number) =>
  [Math.max(0, Math.ceil(from + size / 2 - 0.5)), Math.min(size, to + size / 2 - 0.5)] as const;
/** Which it so much as touches. */
const touched = (from: number, to: number, size: number) =>
  [Math.max(0, Math.floor(from + size / 2 + 1e-6)), Math.min(size, to + size / 2 - 1e-6)] as const;

function soil(w: World, data: Ground) {
  const grasses = new Set<string>([...GRASS.flat(), ...w.backdrop.ground]);
  const mist = 0.36 + 0.36 * (w.backdrop.land?.mist ?? 0);
  for (let i = 0; i < w.terrain.h.length; i++) {
    const y = w.terrain.h[i];
    const c = w.terrain.cap[i];
    const colour = parseInt(c.slice(1), 16);
    const greener = ((colour >> 8) & 255) > colour >> 16;
    data[4 * i] = y;
    data[4 * i + 1] = mist / (1 + 0.08 * Math.max(0, y));
    if (grasses.has(c) && greener) data[4 * i + 2] = colour;
  }
}

function floods(w: World, data: Ground) {
  for (const q of w.water) {
    const [x0, x1] = middles(q.x0, q.x1, w.w);
    const [z0, z1] = middles(q.z0, q.z1, w.d);
    for (let z = z0; z < z1; z++) {
      for (let x = x0; x < x1; x++) {
        const i = 4 * (z * w.w + x);
        if (data[i] >= q.y) continue;
        data[i] = q.y;
        data[i + 1] = 1;
        data[i + 2] = 0;
      }
    }
  }
}

/** Nothing grows under what stands on the ground, and no mist lies in it. */
function buildings(w: World, data: Ground) {
  const { start, ids } = w.grid;
  for (let i = 0; i < w.w * w.d; i++) {
    const x = (i % w.w) - w.w / 2 + 0.5;
    const z = Math.floor(i / w.w) - w.d / 2 + 0.5;
    for (let j = start[i]; j < start[i + 1]; j++) {
      const b = w.boxes[ids[j]];
      if (b.hide || b.y1 < data[i * 4] || x < b.x0 || x >= b.x1 || z < b.z0 || z >= b.z1) continue;
      if (b.y0 < data[i * 4] + 0.25) data[i * 4 + 2] = 0;
      if (b.y1 > data[i * 4] + 0.4 && !b.breeze) data[i * 4 + 1] = 0;
    }
  }
}

/** Flat and wide enough to be a floor, and only for looks. */
const isPaving = (b: Box) =>
  !!b.deco &&
  !b.hide &&
  !b.breeze &&
  !(b.rx || b.ry || b.rz) &&
  b.y1 - b.y0 <= 0.25 &&
  b.x1 - b.x0 >= 0.6 &&
  b.z1 - b.z0 >= 0.6;

/**
 * Thin floors and paving are decoration, so the collision grid misses them. Clear every cell they touch, including
 * fractional strips along the walls.
 */
function paving(w: World, data: Ground) {
  for (const b of w.boxes) {
    if (!isPaving(b)) continue;
    const [x0, x1] = touched(b.x0, b.x1, w.w);
    const [z0, z1] = touched(b.z0, b.z1, w.d);
    for (let z = z0; z < z1; z++) {
      for (let x = x0; x < x1; x++) {
        const i = 4 * (z * w.w + x);
        if (b.y0 < data[i] + 0.25 && b.y1 > data[i]) data[i + 2] = 0;
      }
    }
  }
}

/**
 * A metre per texel. Mist collects over water and in open low ground. Keep grass out of the creek bed, buildings and
 * paving, even on a grassy map.
 */
export function weatherGround(w: World) {
  const data = new Float32Array(w.w * w.d * 4);
  soil(w, data);
  floods(w, data);
  buildings(w, data);
  paving(w, data);
  const tex = new DataTexture(data, w.w, w.d, RGBAFormat, FloatType);
  tex.needsUpdate = true;
  return tex;
}

export const CLOUDS = `
uniform sampler2D weatherMap;
uniform float drift;
// More cloud, less sun, less sky and more wind than on a fine day (heavens.ts).
uniform vec4 weather;
const float cloudBase = 96.;
vec2 weatherUV(vec2 p) {
  return (p - vec2(2.3, .82) * drift) / 680.;
}
// Project to the bulk of the layer. A soft penumbra leaves sky light in the shade.
float cloudCover(vec3 p, vec3 light) {
  vec2 uv = weatherUV(p.xz + (cloudBase + 10. - p.y) * light.xz / max(.1, light.y));
  return smoothstep(.455, .655, textureLod(weatherMap, uv, 0.).r + weather.x);
}
// A large softbox overhead. Direct light comes and goes, bounced light stays.
float cloudLight(vec3 p, vec3 light) {
  return 1. - .52 * cloudCover(p, light);
}`;

const BANK_VERTEX = `
attribute float loft;
uniform vec3 horizon, sun, shade, cream;
varying vec3 tint;
void main() {
  vec3 world = (modelMatrix * vec4(position, 1.)).xyz;
  vec3 dir = normalize(world - cameraPosition);
  vec3 face = mat3(modelMatrix) * normal;
  float halo = pow(max(0., dot(dir, sun)), 4.);
  float sunward = smoothstep(-.42, .72, dot(face, sun));
  float lit = clamp(.3 * loft + .18 + .58 * sunward + .17 * face.y, 0., 1.);
  tint = mix(shade, cream, lit) + halo * (cream * .45 + .12);
  tint = mix(tint, horizon, .08 + .48 * smoothstep(460., 1050., length(world)));
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
}`;

const BANK_FRAGMENT = `
varying vec3 tint;
uniform float opacity;
void main() {
  gl_FragColor = vec4(tint, opacity);
  #include <colorspace_fragment>
}`;

/** The corners of many boxes, for one mesh. `loft` is how high up its cloud each is, 0 to 1. */
class Puffs {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly loft: number[] = [];
  private readonly idx: number[] = [];
  private readonly cube = new BoxGeometry();

  /** One cloud, about `x`, `y`, `z`. Returns what adds a box to it, standing on `dy` with its middle at `dx`, `dz`. */
  cloud(x: number, y: number, z: number, { size, rise, turn }: { size: number; rise: number; turn: boolean }) {
    const v = this.cube.getAttribute('position');
    const n = this.cube.getAttribute('normal');
    return (dx: number, dy: number, dz: number, w: number, h: number, d: number) => {
      const start = this.loft.length;
      for (let j = 0; j < v.count; j++) {
        const u = v.getX(j);
        const t = v.getY(j) + 0.5;
        const a = v.getZ(j);
        this.pos.push(
          x + size * (turn ? dz + d * u : dx + w * u),
          y + size * rise * (dy + h * t),
          z + size * (turn ? dx + w * a : dz + d * a),
        );
        this.nor.push(n.getX(j), n.getY(j), n.getZ(j));
        this.loft.push(Math.min(1, (dy + h * t) / 24));
      }
      for (const j of this.cube.index!.array) this.idx.push(j + start);
    };
  }

  geometry() {
    this.cube.dispose();
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('loft', new BufferAttribute(new Float32Array(this.loft), 1));
    g.setIndex(this.idx);
    return g;
  }
}

/** Stack a few unequal puffs over a common base. `low` is mist below the ridges, thinner and flatter. */
function addCloud(puffs: Puffs, i: number, seed: number, low: boolean, random: () => number) {
  const angle = i * 2.39996 + seed * 0.31;
  const r = low ? 300 + random() * 170 : 410 + random() * 630;
  const y = low ? 43 + random() * 42 : 115 + random() * 195;
  const block = puffs.cloud(r * Math.cos(angle), y, r * Math.sin(angle), {
    size: 0.9 + random() * 1.75,
    rise: low ? 0.3 : 0.5 + random() * 0.96,
    turn: random() > 0.5,
  });
  const long = 46 + random() * 42;
  block(0, 0, 0, long, 6, 26);
  const stacks = low ? 2 : Math.floor(3 + random() * 3);
  for (let j = 0; j < stacks; j++) {
    const along = (j + 0.25 + random() * 0.5) / stacks - 0.5;
    const dx = long * along;
    const dz = (random() - 0.5) * 20;
    const w = 20 + random() * 14;
    const h = 6 + random() * (1 - Math.abs(along)) * 18;
    const d = 22 + random() * 17;
    const foot = 0.5 + random() * 4.5;
    block(dx, foot, dz, w, h, d);
    if (!low && h > 9) block(dx, foot + h, dz, w * 0.62, h * 0.42, d * 0.67);
  }
  if (!low && random() > 0.45) block(long * 0.7, 2, -4, 12 + random() * 14, 5, 16);
}

/**
 * Stepped cumulus for the presets below volumetric sky. Each bank is one draw. Face and height give each cloud a cool
 * belly, a sunlit side and a pale cap even as the bank circles the valley.
 */
export function cloudBank(
  sun: Vector3,
  horizon: Color,
  seed: number,
  count: number,
  low: boolean,
  tints: { shade: { value: Color }; cream: { value: Color } },
) {
  const random = randomSequence(413 + seed * 71 + (low ? 31 : 0));
  const puffs = new Puffs();
  for (let i = 0; i < count; i++) addCloud(puffs, i, seed, low, random);
  return new Mesh(
    puffs.geometry(),
    new ShaderMaterial({
      // Ultra draws volumetric clouds instead.
      userData: { ultra: { kind: 'hide' } },
      transparent: low,
      depthWrite: !low,
      uniforms: {
        shade: tints.shade,
        cream: tints.cream,
        horizon: { value: horizon },
        sun: { value: sun },
        opacity: { value: low ? 0.19 : 1 },
      },
      vertexShader: BANK_VERTEX,
      fragmentShader: BANK_FRAGMENT,
    }),
  );
}
