// Deep water: where its surface is, whether the camera is under it, and how light goes through it, for every material
// on the field. Only a world with deep water turns any of this on. All it needs of where the surface is comes from
// `sea.level` and the swell (water.ts).
import { isSea } from './bake.ts';
import { groundAt, type Bounds, type World } from './world.ts';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix3,
  NearestFilter,
  type PerspectiveCamera,
  RedFormat,
  RepeatWrapping,
  RGFormat,
  type Texture,
  Vector3,
  Vector4,
} from 'three';
import { bent, waves } from './water.ts';

/**
 * The eye is above the water, below it (or in a room of air down there), or so near the surface that each pixel must
 * ask.
 */
export const ABOVE = 0;
export const BELOW = 1;
export const CROSSING = 2;
/** How many dry rooms the graphics card is told of at a time. */
const ROOMS = 10;
/**
 * How far ahead of the eye the lens is that the surface cuts across, and how near the surface that can happen, in
 * metres.
 */
const LENS = 0.22;
const NEAR = 0.42;

/** Shared by every material, as `seen` is. */
const uniforms = {
  seaLevel: { value: -1e9 },
  seaHigh: { value: -1e9 },
  seaMode: { value: ABOVE as number },
  seaTime: { value: 0 },
  seaRooms: { value: 0 },
  seaEye: { value: new Vector3() },
  seaSun: { value: new Vector3(0, 1, 0) },
  seaLens: { value: new Matrix3() },
  seaMap: { value: new Vector4(1, 1, 1, 1) },
  seaWet: { value: null as Texture | null },
  seaNet: { value: null as DataTexture | null },
  // How deep it is at rest, and where, whatever a game does with the rest of it.
  seaBed: { value: null as DataTexture | null },
  seaFence: { value: new Vector4(1, 1, 1, 1) },
  seaRoomLo: { value: Array.from({ length: ROOMS }, () => new Vector3()) },
  seaRoomHi: { value: Array.from({ length: ROOMS }, () => new Vector3()) },
  // What the water itself looks like: lit from above, and glowing all round whoever is in it.
  seaBody: { value: new Vector3() },
  seaBank: { value: new Vector3() },
  seaSand: { value: new Vector3() },
  seaGlow: { value: new Vector3() },
  seaLight: { value: new Color() },
  seaOpen: { value: 1 },
  seaDay: { value: 1 },
  seaNight: { value: 0 },
  seaHorizon: { value: new Color() },
};
export const sea = {
  /**
   * Set while a world with deep water is up. Materials made or compiled then know about it, and others are as if it did
   * not exist.
   */
  on: false,
  uniforms,
  level: uniforms.seaLevel,
  mode: uniforms.seaMode,
  eye: uniforms.seaEye,
};
/** For a material's program key: the same material is a different program where there is a sea. */
export const seaKey = () => (sea.on ? '+sea' : '');

/** How high the swell stands over open water, as `swell` in water.ts. */
function swellAt(x: number, z: number, t: number) {
  const [u, v] = bent(x, z);
  let y = 0;
  for (const [h, a, b, speed] of waves) y += h * Math.sin(u * a + v * b - t * speed);
  return y;
}
/** Where the surface is just now over open water. */
export const surfaceAt = (x: number, z: number) => uniforms.seaLevel.value + swellAt(x, z, uniforms.seaTime.value);

/** By how much more solid the foot of `curtain` is than the rest. */
export const FOOT = 2.5;
/**
 * The ring's wall over a sea, a metre across and as tall as it is. Seen through from the air an even tint is only a sea
 * of another colour, so it hangs in folds, and has a bright foot along the water. Above where anyone stands it thins
 * out to nothing, or it would colour half the sky.
 */
export function curtain(level: number, lo: number, hi: number) {
  const top = level + 34;
  const up = (t: number) => top + (hi - top) * t;
  const rows = [
    [lo, 1],
    [level - 0.9, 1],
    [level - 0.6, FOOT],
    [level + 1.4, FOOT],
    [level + 1.9, 1],
    [top, 1],
    [up(0.25), 0.45],
    [up(0.6), 0.12],
    [hi, 0],
  ];
  const n = 160;
  const pos = new Float32Array(rows.length * (n + 1) * 3);
  const tint = new Float32Array(rows.length * (n + 1) * 4).fill(1);
  const idx: number[] = [];
  rows.forEach(([y, k], j) => {
    for (let i = 0; i <= n; i++) {
      const o = j * (n + 1) + i;
      const a = (i / n) * Math.PI * 2;
      pos.set([Math.sin(a), y, Math.cos(a)], o * 3);
      tint[o * 4 + 3] = Math.min(1, (k * (i % 2 ? 1.3 : 0.7)) / FOOT);
      if (i < n && j < rows.length - 1) idx.push(o, o + 1, o + n + 1, o + 1, o + n + 2, o + n + 1);
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('color', new BufferAttribute(tint, 4));
  g.setIndex(idx);
  return g;
}

/** One texel to a metre: whether the sea covers it, and how deep it is there, in tenths of a metre. */
function wetMap(w: World, level: number) {
  const data = new Uint8Array(w.w * w.d * 2);
  const h = w.terrain.h;
  for (const q of w.water) {
    if (!isSea(level, q)) continue;
    const i0 = Math.max(0, Math.round(q.x0 + w.w / 2));
    const i1 = Math.min(w.w, Math.round(q.x1 + w.w / 2));
    const k0 = Math.max(0, Math.round(q.z0 + w.d / 2));
    const k1 = Math.min(w.d, Math.round(q.z1 + w.d / 2));
    for (let k = k0; k < k1; k++) {
      for (let i = i0; i < i1; i++) {
        const c = k * w.w + i;
        if (h[c] < level) {
          data[c * 2] = 255;
          data[c * 2 + 1] = Math.min(255, Math.round((level - h[c]) * 10));
        }
      }
    }
  }
  const t = new DataTexture(data, w.w, w.d, RGFormat);
  t.unpackAlignment = 1;
  t.minFilter = t.magFilter = NearestFilter;
  t.needsUpdate = true;
  return t;
}

/**
 * The net of bright lines the swell throws on the bed: light let down through rippled water, and counted where it
 * lands. It repeats.
 */
function causticNet(size = 256) {
  const n = size * 2;
  const turn = Float32Array.from({ length: 4096 }, (_, i) => Math.sin((i / 4096) * Math.PI * 2));
  const sum = new Float32Array(size * size);
  // Whole waves across the tile in x and z, how steep, and where they start.
  const ripples = [
    [3, 1, 1],
    [-2, 3, 1],
    [1, -4, 0.9],
    [4, 3, 0.75],
    [-5, 2, 0.7],
    [2, 6, 0.55],
    [6, -4, 0.5],
    [-7, -3, 0.42],
    [5, 7, 0.36],
    [-3, 8, 0.34],
    [9, 2, 0.28],
    [-8, 6, 0.26],
  ];
  const slopes = ripples.map(([a, b, s], i) => {
    const l = Math.hypot(a, b);
    return [(a * 4096) / n, (b * 4096) / n, (a / l) * s, (b / l) * s, i * 1571 + 300];
  });
  const reach = size * 0.034;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      let dx = 0;
      let dz = 0;
      for (const [a, b, u, v, p] of slopes) {
        const c = turn[(a * i + b * j + p) & 4095];
        dx += u * c;
        dz += v * c;
      }
      const x = i / 2 + dx * reach + size;
      const z = j / 2 + dz * reach + size;
      const x0 = Math.floor(x);
      const z0 = Math.floor(z);
      const fx = x - x0;
      const fz = z - z0;
      const m = size - 1;
      const r0 = (z0 & m) * size;
      const r1 = ((z0 + 1) & m) * size;
      const c0 = x0 & m;
      const c1 = (x0 + 1) & m;
      sum[r0 + c0] += (1 - fx) * (1 - fz);
      sum[r0 + c1] += fx * (1 - fz);
      sum[r1 + c0] += (1 - fx) * fz;
      sum[r1 + c1] += fx * fz;
    }
  }
  // Four rays to a texel, so a quarter of the count is 1 on average. Bright lines run to several times that.
  const data = new Uint8Array(size * size);
  for (let i = 0; i < data.length; i++) data[i] = Math.min(255, (sum[i] / 4) * 51);
  const t = new DataTexture(data, size, size, RedFormat);
  t.unpackAlignment = 1;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/**
 * Boxes that touch no other, so that how much of a line is in air is the sum over them. Where two overlap, the later
 * loses the part they share.
 */
export function apart(airs: readonly Bounds[]): Bounds[] {
  let out: Bounds[] = [];
  for (const a of airs) {
    let left: Bounds[] = [a];
    for (const b of out)
      left = left.flatMap(q => {
        if (q.x0 >= b.x1 || q.x1 <= b.x0 || q.y0 >= b.y1 || q.y1 <= b.y0 || q.z0 >= b.z1 || q.z1 <= b.z0) return [q];
        const parts: Bounds[] = [];
        const m = { ...q };
        if (m.x0 < b.x0) {
          parts.push({ ...m, x1: b.x0 });
          m.x0 = b.x0;
        }
        if (m.x1 > b.x1) {
          parts.push({ ...m, x0: b.x1 });
          m.x1 = b.x1;
        }
        if (m.y0 < b.y0) {
          parts.push({ ...m, y1: b.y0 });
          m.y0 = b.y0;
        }
        if (m.y1 > b.y1) {
          parts.push({ ...m, y0: b.y1 });
          m.y1 = b.y1;
        }
        if (m.z0 < b.z0) {
          parts.push({ ...m, z1: b.z0 });
          m.z0 = b.z0;
        }
        if (m.z1 > b.z1) {
          parts.push({ ...m, z0: b.z1 });
          m.z1 = b.z1;
        }
        return parts;
      });
    out = out.concat(left);
  }
  return out;
}

/**
 * The sea while it is on the move, for a game that moves it. For the graphics card, a picture of four numbers over the
 * ground from `x`, `z`, `w` by `d` metres: whether water covers it, how far above the sea's level at rest it stands,
 * how damp it is where water has been and gone, and how high up from that level.
 */
export type Flow = {
  map: Texture;
  x: number;
  z: number;
  w: number;
  d: number;
  /** As high as any of it is, or has been where it is still damp. */ high: number;
  /** The surface at a spot, or null where it is dry. */ top(x: number, z: number): number | null;
  /** How far whatever floats there is above where it would be at rest, however far out. */ rise(
    x: number,
    z: number,
  ): number;
};

/** The sea of the world that is up: its maps for the graphics card, and where the eye is in it. */
export class Sea {
  readonly level: number;
  /** Whether the camera is in the water: not in a room of air under it. */
  under = false;
  /** Whether it is in one of those. */
  dry = false;
  private w: World;
  private wet: DataTexture;
  private net = causticNet();
  private airs: Bounds[];
  private far: Float64Array;
  /** What the bed is like all round by the fence, on average. */
  private readonly sand = new Color(0, 0, 0);
  private moving: Flow | null = null;
  /** Uniform tide, in metres relative to the level of the baked water. */
  offset = 0;
  constructor(w: World, level: number) {
    this.w = w;
    this.level = level;
    this.wet = wetMap(w, level);
    this.shoal();
    this.airs = apart(w.airs ?? []);
    this.far = new Float64Array(this.airs.length);
    const u = uniforms;
    u.seaLevel.value = level;
    u.seaNet.value = this.net;
    u.seaSun.value.set(...w.sun);
    u.seaBed.value = this.wet;
    u.seaFence.value.set(w.w / 2, w.d / 2, 1 / w.w, 1 / w.d);
    u.seaMode.value = ABOVE;
    u.seaOpen.value = 1;
    this.flow(null);
  }
  /** Has it go by where a game says the water is, until told that it lies as it always does. */
  flow(f: Flow | null) {
    const u = uniforms;
    const { w, d } = this.w;
    this.moving = f;
    u.seaWet.value = f?.map ?? this.wet;
    u.seaHigh.value = f ? Math.max(f.high, this.level + 0.01) : this.level;
    if (f) u.seaMap.value.set(-f.x, -f.z, 1 / f.w, 1 / f.d);
    else u.seaMap.value.set(w / 2, d / 2, 1 / w, 1 / d);
  }
  /** A falling tide only translates the existing sea. It needs no new geometry or height texture. */
  tide(offset: number) {
    this.offset = offset;
    uniforms.seaLevel.value = uniforms.seaHigh.value = this.level + offset;
  }
  /** What floats on the moving sea comes to rest on the bed in the shallows. */
  rise(x: number, z: number) {
    return Math.min(0, Math.max(this.offset, groundAt(this.w, x, z) - this.level));
  }
  private shoal() {
    const {
      w,
      d,
      terrain: { cap },
    } = this.w;
    const all = this.sand;
    const one = new Color();
    const wet = this.wet.image.data as Uint8Array;
    let n = 0;
    for (let k = 0; k < d; k += 2) {
      for (let i = 0; i < w; i += k === 0 || k >= d - 2 ? 2 : w - 1) {
        const c = k * w + i;
        if (wet[c * 2]) {
          all.add(one.set(cap[c]));
          n++;
        }
      }
    }
    all.multiplyScalar(1 / Math.max(1, n));
  }
  /** Whether the sea covers this column. Beyond the fence it is as at the fence. */
  covers(x: number, z: number) {
    const { w, d } = this.w;
    const i = Math.max(0, Math.min(w - 1, Math.floor(x + w / 2)));
    const k = Math.max(0, Math.min(d - 1, Math.floor(z + d / 2)));
    return (this.wet.image.data as Uint8Array)[(k * w + i) * 2] > 0;
  }
  /** Where the eye is, before anything is drawn. `time` is the swell's clock. */
  look(cam: PerspectiveCamera, time: number) {
    const u = uniforms;
    const { x, y, z } = cam.position;
    u.seaTime.value = time;
    u.seaEye.value.copy(cam.position);
    const still = this.covers(x, z) ? this.level + this.offset : null;
    const top = this.moving ? this.moving.top(x, z) : still;
    const over = top === null ? Infinity : y - top - swellAt(x, z, time);
    const dry = this.airs.some(a => x > a.x0 && x < a.x1 && y > a.y0 && y < a.y1 && z > a.z0 && z < a.z1);
    this.under = over < 0 && !dry;
    this.dry = over < 0 && dry;
    const side = over < 0 ? BELOW : ABOVE;
    u.seaMode.value = !dry && Math.abs(over) < NEAR ? CROSSING : side;
    if (u.seaMode.value === ABOVE) return;
    this.rooms(cam);
  }
  /** From a pixel to the point of the lens it looks through, from the eye. */
  lens(cam: PerspectiveCamera, width: number, height: number) {
    const p = cam.projectionMatrix.elements;
    const m = cam.matrixWorld.elements;
    const e = uniforms.seaLens.value.elements;
    const ax = LENS / p[0];
    const ay = LENS / p[5];
    const sx = (2 * ax) / width;
    const sy = (2 * ay) / height;
    for (let i = 0; i < 3; i++) {
      e[i] = m[i] * sx;
      e[3 + i] = m[4 + i] * sy;
      e[6 + i] = -m[i] * ax - m[4 + i] * ay - m[8 + i] * LENS;
    }
  }
  /** The nearest rooms, but for those wholly behind the eye, which no line of sight goes through. */
  private rooms(cam: PerspectiveCamera) {
    const { airs, far } = this;
    const u = uniforms;
    const { x, y, z } = cam.position;
    const m = cam.matrixWorld.elements;
    const ax = -m[8];
    const ay = -m[9];
    const az = -m[10];
    for (let i = 0; i < airs.length; i++) {
      const a = airs[i];
      if (
        ax * ((ax > 0 ? a.x1 : a.x0) - x) + ay * ((ay > 0 ? a.y1 : a.y0) - y) + az * ((az > 0 ? a.z1 : a.z0) - z) <=
        0
      ) {
        far[i] = Infinity;
        continue;
      }
      const dx = Math.max(a.x0 - x, 0, x - a.x1);
      const dy = Math.max(a.y0 - y, 0, y - a.y1);
      const dz = Math.max(a.z0 - z, 0, z - a.z1);
      far[i] = dx * dx + dy * dy + dz * dz;
    }
    let n = 0;
    for (; n < ROOMS; n++) {
      let best = -1;
      for (let i = 0; i < airs.length; i++) {
        if (far[i] < 60 * 60 && (best < 0 || far[i] < far[best])) best = i;
      }
      if (best < 0) break;
      const a = airs[best];
      far[best] = Infinity;
      u.seaRoomLo.value[n].set(a.x0, a.y0, a.z0);
      u.seaRoomHi.value[n].set(a.x1, a.y1, a.z1);
    }
    u.seaRooms.value = n;
  }
  /**
   * How the water is coloured and lit. `light` is what daylight on a level white sheet comes to, `glare` how much of
   * the sun itself shines in, 0 to 1, and `dark` is by night.
   */
  colour(deep: Color, shallow: Color, light: Color, glare: number, dark: boolean) {
    const u = uniforms;
    const mix = (t: number) => (k: 'r' | 'g' | 'b') => (deep[k] + (shallow[k] - deep[k]) * t) * light[k];
    const body = mix(0.11);
    const bank = mix(0.55);
    const glow = mix(0.3);
    const own = dark ? SHINES : NONE;
    u.seaBody.value.set(body('r'), body('g'), body('b'));
    u.seaBank.value.set(bank('r'), bank('g'), bank('b'));
    u.seaGlow.value.set(glow('r') + own[0], glow('g') + own[1], glow('b') + own[2]);
    u.seaDay.value = glare;
    u.seaNight.value = dark ? 1 : 0;
    u.seaLight.value.copy(light);
    u.seaSand.value.set(this.sand.r * light.r, this.sand.g * light.g, this.sand.b * light.b);
  }
  dispose() {
    this.wet.dispose();
    this.net.dispose();
    uniforms.seaLevel.value = uniforms.seaHigh.value = -1e9;
    uniforms.seaMode.value = ABOVE;
    uniforms.seaRooms.value = 0;
    uniforms.seaWet.value = uniforms.seaBed.value = uniforms.seaNet.value = null;
  }
}

/** By night the water has a faint light of its own, or nobody would find their way. */
const SHINES = [0.003, 0.0185, 0.031];
const NONE = [0, 0, 0];

const vec = (...n: number[]) => `vec3(${n.map(v => v.toFixed(4)).join(', ')})`;
/**
 * What a metre of water takes of each colour: sideways to whoever is in it, from the light coming down, and of the bed
 * seen from above.
 */
const TAKES = vec(0.098, 0.066, 0.056);
const DIMS = vec(0.052, 0.026, 0.017);
const HIDES = vec(0.46, 0.105, 0.08);

/** Where the water is, for either shader. */
export const SEA_WHERE = `
uniform highp float seaLevel, seaHigh, seaTime, seaOpen, seaDay, seaNight;
uniform highp int seaMode, seaRooms;
uniform highp vec3 seaEye, seaSun;
uniform highp vec3 seaBody, seaBank, seaGlow, seaLight;
uniform highp vec3 seaRoomLo[${ROOMS}], seaRoomHi[${ROOMS}];
uniform highp vec4 seaMap;
uniform sampler2D seaWet, seaNet;
// Whether water covers this, how far above its level at rest it is, how damp what it has left is and how high up. Only a sea on the move has more than the first.
vec4 seaOver(vec2 p) { return textureLod(seaWet, (p + seaMap.xy) * seaMap.zw, 0.); }
bool seaMoves() { return seaHigh > seaLevel; }
float seaTop(vec2 p) {
  p += .67 * sin(p.yx * vec2(.52, .43) + p * vec2(.17, -.21));
  return seaLevel + ${waves.map(([h, x, z, speed]) => `${h} * sin(dot(p, vec2(${x}, ${z})) - seaTime * ${speed})`).join(' + ')};
}
bool seaCovers(vec2 p) { return seaOver(p).r > .5; }
// The same, wherever a game has put the water.
float seaRoof(vec2 p) { return seaTop(p) + (seaMoves() ? seaOver(p).g : 0.); }
bool seaInRoom(vec3 p) {
  for (int i = 0; i < seaRooms; i++) if (all(greaterThan(p, seaRoomLo[i])) && all(lessThan(p, seaRoomHi[i]))) return true;
  return false;
}
`;
/** Whether a pixel looks out from under water, for a fragment shader, after `SEA_WHERE`. */
const SEA_LENS = `uniform highp mat3 seaLens;
bool seaBelow() {
  if (seaMode != ${CROSSING}) return seaMode == ${BELOW};
  vec3 p = seaEye + seaLens * vec3(gl_FragCoord.xy, 1.);
  float top = seaTop(p.xz);
  if (seaMoves()) { vec4 over = seaOver(p.xz); return over.r > .5 && p.y < top + over.g; }
  return p.y < top;
}`;
/** How much of the way to a point is water, not rooms of air. */
const SEA_RUN = `float seaRun(vec3 ray, float far) {
  float run = far;
  vec3 per = 1. / (ray + vec3(equal(ray, vec3(0.))) * 1e-6);
  for (int i = 0; i < seaRooms; i++) {
    vec3 a = (seaRoomLo[i] - seaEye) * per, b = (seaRoomHi[i] - seaEye) * per, lo = min(a, b), hi = max(a, b);
    run -= max(0., min(min(hi.x, far), min(hi.y, hi.z)) - max(max(lo.x, 0.), max(lo.y, lo.z)));
  }
  return max(0., run);
}`;
/**
 * For the fragment shader of anything that can be under water, or seen from there. In its `main`:
 *   bool below = seaBelow();                       // this pixel looks out from under water
 *   if (seaWets(p + normal * .3)) seaLit(p, beam, fill);   // sun and sky on it, dimmed, with the net of light
 *   col = seaSeen(col, p, below);                  // linear colour, seen through whatever water is between
 */
export const SEA = `${SEA_WHERE}
uniform vec3 seaHorizon;
${SEA_LENS}
bool seaWets(vec3 p) {
  if (p.y >= seaHigh) return false;
  vec4 over = seaOver(p.xz);
  return over.r > .5 && (!seaMoves() || p.y < seaLevel + over.g);
}
// Two nets drift across each other. Only where both are bright is there a line, so they flicker and join as real ones do.
float seaNetAt(vec2 p) {
  float a = texture2D(seaNet, p * .13 + seaTime * vec2(.013, .009)).r, b = texture2D(seaNet, p.yx * vec2(-.117, .117) + seaTime * vec2(-.011, .014)).r;
  return min(a, b) * 5.;
}
// The same water lets the light through in broad beams, that shift slowly.
float seaBeam(vec2 p) {
  float a = textureLod(seaNet, p * .037 + seaTime * vec2(.0021, .0014), 2.).r, b = textureLod(seaNet, p.yx * vec2(-.031, .031) + seaTime * vec2(-.0017, .0023), 2.).r;
  return smoothstep(.6, 1.5, (a + b) * 2.5);
}
void seaLit(vec3 p, inout vec3 beam, inout vec3 fill) {
  float down = max(0., seaLevel - p.y);
  vec3 dim = exp(-down * ${DIMS});
  // Sharp a little way down, and lost in the blur of the water further on.
  float sharp = smoothstep(0., .9, down) * (1. - .8 * smoothstep(5., 17., down));
  vec2 from = p.xz + seaSun.xz / max(.3, seaSun.y) * down;
  float net = seaNetAt(from);
  beam *= dim * mix(1., .55 + 1.3 * net, sharp);
  if (seaMode == ${BELOW}) beam *= mix(1., .78 + .75 * seaBeam(from), smoothstep(1., 4., down));
  // The water glows as well, from every side, so what the sun can't reach is never black, and colours show.
  fill *= mix(dim, vec3(1., 1.16, 1.6), .5) * (1. + .35 * smoothstep(1., 8., down));
  // Looked down on, the sides of the bed's steps would be a scatter of dark teeth. The water spreads the sun on to them too.
  if (seaMode != ${BELOW}) fill = max(fill, (seaLight * dim * .72 - beam) * smoothstep(0., 1., down));
  // The moon hardly reaches the bed, but its net does, on the water's own light.
  if (seaNight > .5) fill += seaGlow * (.3 + .7 * dim) * (1.5 + 1.5 * net * sharp);
}
// Light through \`run\` metres of water along \`ray\` from the eye, and the glow of the water itself, brighter towards the surface and the sun.
vec3 seaThrough(vec3 col, vec3 ray, float run) {
  float down = max(0., seaLevel - seaEye.y);
  // The first few metres are clear, so that coral keeps its colours.
  run = run * run / (run + 5.);
  vec3 gone = ${TAKES}, fall = gone - ${DIMS} * ray.y * .72;
  float ahead = max(0., dot(ray, seaSun));
  float sun = ahead * ahead; sun *= sun; sun = .55 * sun + 1.1 * sun * sun * sun;
  vec3 glow = seaGlow * exp(-down * ${DIMS}) * (gone / fall) * (1. - exp(-fall * run));
  return col * exp(-gone * run) + glow * seaOpen * (.86 + sun * (.35 + .65 * seaDay) * exp(-down * .05));
}
${SEA_RUN}
// Nothing of it will show: it is too far through the water, or above the surface, which is drawn over it.
bool seaLost(vec3 p) {
  vec3 ray = p - seaEye;
  return dot(ray, ray) > 9000. || !seaMoves() && seaMode == ${BELOW} && p.y > seaLevel + .15 && seaCovers(seaEye.xz + ray.xz * ((seaLevel - seaEye.y) / ray.y));
}
// Seen across the surface so flat that it is all sky. No use in lighting the bed there.
bool seaHidden(vec3 p) {
  vec3 ray = p - seaEye;
  return !seaMoves() && p.y < seaLevel - .02 && seaEye.y > seaLevel && ray.y * ray.y < .0081 * dot(ray, ray) && seaCovers(p.xz - ray.xz * ((seaLevel - p.y) / -ray.y));
}
vec3 seaSeen(vec3 col, vec3 p, bool below) {
  vec3 ray = p - seaEye;
  if (below) {
    float far = length(ray);
    ray /= max(.001, far);
    return seaThrough(col, ray, seaRun(ray, far));
  }
  // From above, light comes up more steeply than it leaves, so even far out the bed is only half as far again as it is deep.
  float depth = seaLevel - p.y;
  if (seaMoves()) {
    if (p.y >= seaHigh) return col;
    vec4 over = seaOver(p.xz);
    depth += over.g;
    if (over.r < .5 || depth <= 0.) return col;
  } else if (depth <= 0. || seaEye.y <= seaLevel || !seaCovers(p.xz - ray.xz * (depth / -ray.y))) return col;
  float up = ray.y * ray.y / dot(ray, ray);
  // Turquoise over the sand banks, and blue where it is deep.
  float run = depth / sqrt(1. - .5625 * (1. - up));
  return mix(mix(seaBank, seaBody, 1. - exp(-run * .2)), col, exp(-run * ${HIDES}));
}
// Ground and walls that water has been over and left: dark, with the sky shining on them, and in pools where it is flat. For what stands still: people dry sooner.
vec3 seaDamp(vec3 col, vec3 p, float flat_) {
  if (!seaMoves() || p.y >= seaHigh) return col;
  vec4 over = seaOver(p.xz + vec2(.6) * (seaNetAt(p.xz * .4) - 1.));
  float damp = over.b * (1. - smoothstep(-.1, .15, p.y - seaLevel - over.a));
  // Under a film of water it is as dark, and what shines is the water. Deeper than that the water does the rest.
  float film = over.r > .5 ? seaLevel + over.g - p.y : 0.;
  damp *= 1. - smoothstep(.08, .6, film);
  if (damp <= 0.) return col;
  vec3 ray = normalize(p - seaEye);
  float low = 1. + min(0., ray.y); low *= low;
  float pool = sin(p.x * .9 + 1.3 * sin(p.z * .7)) * sin(p.z * .8 + 1.7 * sin(p.x * .6)) + .35 * sin(p.x * 2.7 + p.z * 1.9);
  pool = smoothstep(.42, .5, pool * damp) * step(.7, flat_);
  col *= 1. - damp * vec3(.44, .40, .34);
  if (film > 0.) return col;
  return mix(col, seaHorizon * vec3(.62, .84, 1.) * (.55 + .45 * seaDay), damp * max(0., flat_) * low * mix(.16 + .3 * low * low, .7, pool));
}
`;

/**
 * The surface from beneath: a bright round window of sky overhead, broken up by the swell, and past its edge a mirror
 * of the deep.
 */
export const CEILING = `
uniform vec3 seaSand;
uniform sampler2D seaBed;
uniform highp vec4 seaFence;
// The last stretch of clear water before the fixed sheet offshore.
float offshore(vec3 p) {
  vec2 margin = seaFence.xy - abs(p.xz);
  return seaMoves() ? 0. : 1. - smoothstep(0., 18., min(margin.x, margin.y));
}
// How deep it is at rest, as at the fence beyond that.
float seaDepth(vec2 p) { return textureLod(seaBed, (p + seaFence.xy) * seaFence.zw, 0.).g * 25.5; }
// The surface out beyond the fence, where no bed is drawn to be seen through it: as it would be. col is what shines on it, and slant is 1 looking across it.
vec3 seaBeyond(vec3 col, vec3 p, float slant) {
  if (slant > .8) return col;
  // By how deep it is at the nearest of the fence, evening out as seabed.ts has it.
  vec2 off = max(vec2(0.), abs(p.xz) - seaFence.xy);
  float away = length(off), t = min(1., away / 50.), wide = 2. + .4 * away;
  float depth = 13.;
  if (t < 1.) {
    depth = .25 * (seaDepth(p.xz + vec2(wide)) + seaDepth(p.xz - vec2(wide)) + seaDepth(p.xz + vec2(wide, -wide)) + seaDepth(p.xz + vec2(-wide, wide)));
    depth = mix(depth, 13., t * t * (3. - 2. * t));
  }
  vec3 ray = p - seaEye, dim = exp(-depth * ${DIMS});
  float up = ray.y * ray.y / dot(ray, ray), run = depth / sqrt(1. - .5625 * (1. - up));
  vec3 bed = seaSand * mix(mix(dim, vec3(1., 1.16, 1.6), .5) * 1.3, dim * 1.2, .56 * seaDay);
  vec3 under = mix(mix(seaBank, seaBody, 1. - exp(-run * .2)), bed, exp(-run * ${HIDES}));
  return mix(under, col, mix(mix(.12, .46, smoothstep(.3, 10., depth)), 1., min(1., slant * 1.25)));
}
vec3 seaCeiling(vec3 p, vec3 ray, float far, vec3 high) {
  float fine = 1. - smoothstep(9., 34., far);
  vec2 q = mix(p.xz, (floor(p.xz * 7.) + .5) / 7., step(far, 26.)), slow = q + .5 * sin(q.yx * .9 + seaTime * .5);
  float t = seaTime;
  // Slopes of the long swell, then of the wind on it.
  vec2 lean = vec2(.62, .2) * .13 * cos(dot(slow, vec2(1.12, .46)) - t * 1.9) + vec2(.3, -.9) * .12 * cos(dot(slow, vec2(.65, -1.64)) - t * 2.3)
            + fine * (vec2(.9, .3) * .12 * cos(dot(slow, vec2(4.1, 1.3)) - t * 3.1) + vec2(-.4, .9) * .11 * cos(dot(slow, vec2(-2.3, 5.2)) + t * 2.7));
  vec3 n = normalize(vec3(lean.x, -1., lean.y)), out_ = refract(ray, n, 1.333);
  vec3 back = reflect(ray, n); back.y = -abs(back.y);
  vec3 mirror = seaThrough(vec3(0.), back, 45.) * 1.12;
  float net = seaNetAt(p.xz * .8 + lean * 2.);
  mirror += seaGlow * seaOpen * .16 * net * fine;
  if (out_.y <= 0.) return mirror;
  float edge = 1. - out_.y; edge *= edge; edge *= edge;
  vec3 sky = mix(seaHorizon, high, smoothstep(0., .75, out_.y)) * (1.12 + .1 * net * fine);
  // The sun, smeared by the waves into a patch of glare with a hard white middle.
  float d = max(0., 1. - dot(normalize(ray + vec3(lean.x, 0., lean.y) * .55), seaSun));
  sky += seaDay * vec3(1., .95, .78) * (1.6 * exp(-d * 420.) + .55 * exp(-d * 60.) + .22 * exp(-d * 11.));
  return mix(sky, mirror, edge * .9);
}
`;
