// The sea while a great wave is about, in place of the still one: the water round and over the island from the
// simulation, and the open sea out to the horizon with the same wave coming in over it.
import {
  BufferAttribute,
  BufferGeometry,
  ClampToEdgeWrapping,
  DataTexture,
  DataUtils,
  DoubleSide,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NearestFilter,
  RepeatWrapping,
  RGBAFormat,
  Vector2,
  Vector4,
  type Color,
  type Material,
  type Vector3,
} from 'three';
import { intoSky } from '../../../engine/far/look.ts';
import { water } from '../../../engine/shading.ts';
import type { Place } from '../../../engine/ultra/context.ts';
import type { Reflection } from '../../../engine/reflection.ts';
import type { Ripples } from '../../../engine/water.ts';
import type { Bed } from './bed.ts';
import { CELL } from './water.ts';
import type { Frame } from './look.ts';
import { BACK, LONG } from './wave.ts';

/** What the still sea is made of, so that this one matches it. */
export type Stuff = {
  time: { value: number };
  ripples: Ripples;
  sky: Color;
  reflection?: Reflection;
  /** Whether what is under it shows through. */ clear: boolean;
  /** Whether there are islands kilometres off past the open sea. */ far: boolean;
};
/**
 * Cells across a patch, and how far off each fineness is drawn, in metres, with the size of its squares. The finest is
 * only for where it breaks.
 */
const PATCH = 10;
const FINE = [
  [0.5, 60],
  [1, 130],
  [2, 300],
  [4, Infinity],
] as const;
/** How long a patch is, in metres. */
export const EDGE = PATCH * CELL;
/** Metres round the edge of the grid over which the open sea takes over. */
export const JOIN = 44;

/**
 * A breaker's outline, from its foot to its top: how far forward it reaches and how high, in heights of the wave. The
 * face is hollow, the lip is thrown out ahead of it and comes down at the tip.
 * In between, it is where the water would be anyway for the front of a wave WIDE heights long.
 */
const OUTLINE = [
  [0, 1.0, 0],
  [0.1, 0.42, 0.06],
  [0.24, 0.06, 0.24],
  [0.4, -0.04, 0.5],
  [0.54, 0.06, 0.8],
  [0.64, 0.34, 1.08],
  [0.73, 0.78, 1.16],
  [0.81, 1.08, 0.94],
  [0.86, 0.86, 1.24],
  [0.92, 0.3, 1.34],
  [1, -0.85, 1.06],
] as const;
const WIDE = 2.4;
/** The same as offsets to where the water would be, in a row of a picture. */
function outline() {
  const n = 64;
  const data = new Uint16Array(n * 4);
  for (let i = 0; i < n; i++) {
    const q = i / (n - 1);
    const j = Math.max(
      1,
      OUTLINE.findIndex(p => p[0] >= q),
    );
    const a = OUTLINE[j - 1];
    const b = OUTLINE[j];
    const t = (q - a[0]) / (b[0] - a[0]);
    const u = t * t * (3 - 2 * t);
    data[i * 4] = DataUtils.toHalfFloat(a[1] + (b[1] - a[1]) * u - WIDE * (0.5 - q));
    data[i * 4 + 1] = DataUtils.toHalfFloat(a[2] + (b[2] - a[2]) * u);
  }
  return picture(data, n, 1);
}
function picture(data: Uint16Array, w: number, h: number) {
  const t = new DataTexture(data, w, h, RGBAFormat, HalfFloatType);
  t.minFilter = t.magFilter = LinearFilter;
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}
/**
 * Foam as it lies on water: webs of it round open holes, one number for how much foam it takes to show there, and one
 * of plain noise. It repeats every LACE metres.
 */
export const LACE = 32;
function lace() {
  const n = 192;
  const cells = 22;
  const data = new Uint8Array(n * n * 4);
  const at: number[] = [];
  let s = 7;
  const rnd = () => {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0;
    return ((s ^ (s >>> 13)) >>> 0) / 2 ** 32;
  };
  const grid = (m: number) => {
    const v = Array.from({ length: m * m }, rnd);
    return (x: number, y: number) => {
      const p = x * m;
      const q = y * m;
      const i = Math.floor(p);
      const k = Math.floor(q);
      const a = p - i;
      const b = q - k;
      const u = a * a * (3 - 2 * a);
      const w = b * b * (3 - 2 * b);
      const g = (e: number, f: number) => v[(((f % m) + m) % m) * m + (((e % m) + m) % m)];
      return (g(i, k) * (1 - u) + g(i + 1, k) * u) * (1 - w) + (g(i, k + 1) * (1 - u) + g(i + 1, k + 1) * u) * w;
    };
  };
  for (let i = 0; i < cells * cells; i++)
    at.push(((i % cells) + rnd()) / cells, (Math.floor(i / cells) + rnd()) / cells);
  const wide = grid(9);
  const fine = grid(40);
  const warp = grid(16);
  const bend = grid(17);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const p = (x + 0.5) / n + (warp(x / n, y / n) - 0.5) * 0.05;
      const q = (y + 0.5) / n + (bend(x / n, y / n) - 0.5) * 0.05;
      const i = Math.floor(p * cells);
      const k = Math.floor(q * cells);
      let a = 9;
      let b = 9;
      for (let f = k - 2; f <= k + 2; f++) {
        for (let e = i - 2; e <= i + 2; e++) {
          const o = (((f + cells) % cells) * cells + ((e + cells) % cells)) * 2;
          const dx = at[o] + (e < 0 ? -1 : e >= cells ? 1 : 0) - p;
          const dy = at[o + 1] + (f < 0 ? -1 : f >= cells ? 1 : 0) - q;
          const d = Math.sqrt(dx * dx + dy * dy) * cells;
          if (d < a) {
            b = a;
            a = d;
          } else if (d < b) b = d;
        }
      }
      const web = Math.max(0, 1 - (b - a) * 2.1);
      const o = (y * n + x) * 4;
      data[o] = 255 * Math.min(1, Math.max(0, 0.52 * web + 0.33 * wide(x / n, y / n) + 0.25 * fine(x / n, y / n)));
      data[o + 1] = 255 * fine(x / n, y / n);
      data[o + 2] = 255 * wide(y / n, x / n);
      data[o + 3] = 255;
    }
  }
  const t = new DataTexture(data, n, n, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = NearestFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** Everything the shaders read, WebGL's here and Ultra's in ultra.ts. */
export function uniforms(b: Bed) {
  const n = b.nx * b.nz * 4;
  const blank = () => picture(new Uint16Array(n), b.nx, b.nz);
  const far = () => picture(new Uint16Array(LONG * 3 * 4), LONG, 3);
  return {
    rise0: { value: blank() },
    rise1: { value: blank() },
    lean0: { value: blank() },
    lean1: { value: blank() },
    run0: { value: blank() },
    run1: { value: blank() },
    far0: { value: far() },
    far1: { value: far() },
    curl: { value: outline() },
    lace: { value: lace() },
    /** How far it is from the one step to the next. */ part: { value: 0 },
    way: { value: new Vector2(1, 0) },
    /** How far along it the crest is. */ crest: { value: 0 },
    /** The grid's northwest corner and its size, in metres. */ grid: {
      value: new Vector4(b.x0, b.z0, b.nx * CELL, b.nz * CELL),
    },
    size: { value: new Vector2(b.nx, b.nz) },
    sea: { value: b.sea },
    /** How much of it there is, from the still sea to all of it. */ all: { value: 1 },
  };
}
export type Uniforms = ReturnType<typeof uniforms>;

const PARS = `
uniform sampler2D rise0, rise1, lean0, lean1, run0, run1, far0, far1, curl;
uniform float part, sea, all, crest;
uniform vec2 way, size;
uniform vec4 grid;
varying vec4 vFoam; // How foamy, how deep, how far up a breaking front, and how hard it breaks.
varying vec4 vRun;  // Which way the water goes, and how far along and across the wave this is.
/** The smooth surface through the cells, from four of the card's own blends (a cubic B-spline). */
vec4 smoothly(sampler2D t, vec2 at) {
  vec2 p = at * size - .5, i = floor(p), f = p - i, o = 1. - f, f2 = f * f, o2 = o * o;
  vec2 a = o2 * o / 6. + (4. - 6. * f2 + 3. * f2 * f) / 6., b = 1. - a;
  vec2 l = (i - .5 + (4. - 6. * f2 + 3. * f2 * f) / 6. / a) / size, h = (i + 1.5 + f2 * f / 6. / b) / size;
  return a.y * (a.x * textureLod(t, l, 0.) + b.x * textureLod(t, vec2(h.x, l.y), 0.)) + b.y * (a.x * textureLod(t, vec2(l.x, h.y), 0.) + b.x * textureLod(t, h, 0.));
}
vec4 blended(sampler2D a, sampler2D b, vec2 at) { return mix(smoothly(a, at), smoothly(b, at), part); }
vec4 strip(float s, float row) { vec2 at = vec2(s, (row + .5) / 3.); return mix(textureLod(far0, at, 0.), textureLod(far1, at, 0.), part); }
`;
/** Where a spot on the still sea is now, and all there is to know of the water there. */
const SETUP = `
vec3 tide(vec2 p, float square) {
  vec2 uv = (p - grid.xy) / grid.zw;
  vec2 edge = min(p - grid.xy, grid.xy + grid.zw - p);
  float join = smoothstep(4., ${JOIN}., min(edge.x, edge.y));
  float s = dot(p, way), u = (s + ${BACK}.) / ${LONG * CELL}.;
  // Far out it is drawn taller than it is, or it would be lost in the haze.
  float tall = 1. + 2.1 * smoothstep(420., 1000., -s);
  vec4 rise = strip(u, 0.), lean = strip(u, 1.), run = strip(u, 2.);
  rise.x *= tall; lean.xy *= tall;
  if (join > 0.) { rise = mix(rise, blended(rise0, rise1, uv), join); lean = mix(lean, blended(lean0, lean1, uv), join); run = mix(run, blended(run0, run1, uv), join); }
  float wet = rise.y, y = rise.x / max(wet, .001), deep = rise.w / max(wet, .001), hard = length(lean.zw), q = 0.;
  // Beyond its edge the water dips under the ground, so that it ends in a rounded tongue.
  y = mix(run.z - 1.2, y, smoothstep(.04, .5, wet));
  vec3 to = vec3(p.x, y, p.y);
  if (hard > .02) {
    float foot = lean.x / hard, top = lean.y / hard, h = max(.1, top - foot);
    vec2 dir = lean.zw / hard, side = vec2(-dir.y, dir.x);
    // No breaker throws its lip out evenly all along.
    float ragged = dot(p, side), much = smoothstep(.08, .7, hard) * (.82 + .18 * sin(ragged * .21 + time * .9) * sin(ragged * .083 - time * .4));
    q = clamp((y - foot) / h, 0., 1.);
    vec2 c = textureLod(curl, vec2((q * 63. + .5) / 64., .5), 0.).xy;
    to.xz += dir * (h * much * c.x);
    to.y = mix(y, foot + h * c.y, much);
  }
  to.y = to.y * all + sea;
  vFoam = vec4(rise.z / max(wet, .001), max(0., deep), q, hard) * vec4(all, 1., 1., all);
  vRun = vec4(run.xy / max(wet, .001) * all, s, dot(p, vec2(-way.y, way.x)));
  float open = clamp(deep / .7, 0., 1.);
  shallows = 1. - max(0., deep) / .7;
  channel = vec4(0., 0., 0., open * (1. - smoothstep(1., 4., square)) * (1. - .7 * hard));
  return to;
}
`;
/** Foam, and the light that comes through a wall of water, over the still sea's own colours. */
const COVER = `
{
  float fast = length(vRun.xy), hard = vFoam.w, q = vFoam.z;
  float age = time * .3, a0 = fract(age), a1 = fract(age + .5);
  vec2 spot = pixel(vWater.xz), off = vRun.xy * 3.3;
  // The same foam twice, each carried along with the water and faded out as it is taken back.
  vec4 f0 = texture2D(lace, (spot - off * (a0 - .5)) / LACE), f1 = texture2D(lace, (spot - off * (a1 - .5)) / LACE + .37);
  vec4 f = mix(f0, f1, abs(a0 * 2. - 1.));
  // Up a face the light comes through, greener the nearer the lip, with foam drawn up it in streaks.
  float breaking = smoothstep(.06, .3, hard), steep = 1. - smoothstep(.7, .93, up.y), face = breaking * steep * smoothstep(.02, .12, q) * (1. - smoothstep(.8, .88, q));
  vec3 glass = mix(deep * .8, vec3(.03, .5, .47), smoothstep(.1, .7, q));
  glass = mix(glass, vec3(.16, .78, .66), smoothstep(.45, .8, q));
  diffuseColor.rgb = mix(diffuseColor.rgb, glass, .92 * face);
  vec4 drawn = texture2D(lace, vec2(pixel(vRun.ww).x * .043, q * .11 - time * .13));
  float streak = smoothstep(.6, .76, drawn.r + .2 * q - .1) * face;
  float crest = smoothstep(.6, .68, q + .34 * (drawn.b - .5) + .2 * (f.g - .5) + .1 * (drawn.r - .5)) * breaking, toe = (1. - smoothstep(.02, .10, q + .06 * (f.g - .5))) * smoothstep(.25, .6, hard) * step(.0005, q);
  float much = clamp(max(vFoam.x * (1. - face), max(crest * .95, toe * .85)), 0., 1.), least = 1.0 - .74 * much;
  float web = smoothstep(least, least + .1, f.r) * step(.05, much), cover = max(max(web, crest), .8 * streak);
  // The last of it running up or off a beach is all lace, with the sand between.
  float thin = 1. - smoothstep(.04, .3, vFoam.y);
  cover = max(cover, thin * step(.5, f.r));
  if (vFoam.y < .16 && f.r + .5 * f.g < .72 - 2.6 * vFoam.y) discard;
  // Water that has been over land is brown with it.
  float mud = (1. - smoothstep(.2, 2.6, vFoam.y)) * smoothstep(.8, 4., fast);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.30, .40, .33), .5 * mud);
  vec3 froth = mix(vec3(.42, .62, .70), vec3(.80, .88, .90), bands(.2 + .55 * f.g + .55 * smoothstep(least, least + .35, f.r), 4.));
  // The sun is behind the lip more often than not, and what comes through it is blue.
  froth *= mix(vec3(1.), vec3(.80, .97, 1.), breaking * steep);
  diffuseColor.rgb = mix(diffuseColor.rgb, froth, bands(clamp(cover, 0., 1.), 4.));
  foam = cover * .4;
  // Foam, mud and a wall of water hide what is under them.
  solid = max(max(bands(clamp(cover, 0., 1.), 4.), face), max(.6 * mud, .75 * breaking));
}
`.replaceAll('LACE', `${LACE}.`);

/** The still sea's own material, taught where the wave has put the water and what foam lies on it. */
function skin(stuff: Stuff, u: Uniforms, fast: boolean, open: boolean) {
  const m = water(
    stuff.time,
    stuff.ripples,
    stuff.sky,
    fast,
    fast ? undefined : stuff.reflection,
    stuff.clear ? (open ? 'far' : 'clear') : undefined,
  );
  const before = m.onBeforeCompile;
  const key = m.customProgramCacheKey();
  m.side = DoubleSide;
  m.customProgramCacheKey = () => `${key}-wave${open ? '-open' : ''}`;
  // What Ultra needs is fetched when it is first drawn with that (`Sea.ultra`).
  if (!fast)
    m.userData.ultra = {
      ...m.userData.ultra,
      kind: 'hide',
      open,
      y: u.sea.value,
      ...(open ? { reflection: undefined } : {}),
    };
  m.onBeforeCompile = (s, gl) => {
    before.call(m, s, gl);
    Object.assign(s.uniforms, u, { time: stuff.time });
    s.vertexShader = s.vertexShader
      .replace('attribute float shallows;', 'float shallows;')
      .replace('attribute vec4 channel;', 'vec4 channel;')
      .replace('attribute vec4 light;', 'const vec4 light = vec4(0., 0., 0., 1.);')
      .replace(
        'void main() {',
        `${s.vertexShader.includes('uniform float time') ? '' : 'uniform float time;'}\nattribute vec4 spot;${PARS}${SETUP}\nvoid main() {`,
      )
      .replace(
        '#include <begin_vertex>',
        open
          ? 'vec2 still = way * (position.x + crest) + vec2(-way.y, way.x) * position.z;\nvec3 transformed = tide(still, 9.);'
          : `vec3 transformed = tide(position.xz + spot.xy, spot.z);\ntransformed.y += position.y * mod(floor(spot.w / (position.x <= 0. ? 1. : position.x >= ${EDGE}. ? 2. : position.z <= 0. ? 4. : 8.)), 2.);`,
      )
      .replace('swell(position.xz)', 'swell(transformed.xz)');
    s.fragmentShader = s.fragmentShader
      .replace(
        'void main() {',
        `uniform sampler2D lace;\nuniform vec4 grid;\nvarying vec4 vFoam, vRun;\nvoid main() {${
          open
            ? `
vec2 inside = abs(vWater.xz - grid.xy - .5 * grid.zw) - .5 * grid.zw + 6.;
if (max(inside.x, inside.y) < 0.) discard;`
            : ''
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `${fast ? 'float foam = 0.;\nvec3 up = normalize(cross(dFdx(vWater.xyz), dFdy(vWater.xyz)));\nif (up.y < 0.) up = -up;' : ''}\nfloat solid = 0.;${COVER}\n#include <normal_fragment_maps>`,
      )
      .replace('float solid = mix(', 'float hidden = solid;\nsolid = mix(')
      .replace('diffuseColor.a = solid;', 'diffuseColor.a = max(solid, hidden);')
      .replace(
        'outgoingLight = seaBeyond(outgoingLight, vWater.xyz, g2);',
        'outgoingLight = mix(seaBeyond(outgoingLight, vWater.xyz, g2), outgoingLight, solid);',
      );
  };
  return open && stuff.far ? intoSky(m, stuff.sky) : m;
}

/**
 * A square of patches' worth of water, `step` metres to a square, with a skirt to let down from any of its edges to
 * hide the join with a coarser one. `spot` has where it goes, how big its squares are, and which edges: 1 west, 2 east,
 * 4 north, 8 south.
 */
function square(step: number, most: number) {
  const size = PATCH * CELL;
  const n = size / step;
  const pos: number[] = [];
  const idx: number[] = [];
  const g = new InstancedBufferGeometry();
  for (let k = -1; k <= n + 1; k++) {
    for (let i = -1; i <= n + 1; i++) {
      const out = i < 0 || k < 0 || i > n || k > n;
      pos.push(Math.min(n, Math.max(0, i)) * step, out ? -0.8 : 0, Math.min(n, Math.max(0, k)) * step);
    }
  }
  const w = n + 3;
  for (let k = 0; k < n + 2; k++) {
    for (let i = 0; i < n + 2; i++) {
      const a = k * w + i;
      idx.push(a, a + w, a + w + 1, a, a + w + 1, a + 1);
    }
  }
  flat(g, pos);
  g.setIndex(idx);
  const spot = new InstancedBufferAttribute(new Float32Array(most * 4), 4);
  g.setAttribute('spot', spot);
  g.instanceCount = 0;
  return { g, spot };
}
function flat(g: BufferGeometry, pos: number[]) {
  const nor = new Int8Array((pos.length / 3) * 4);
  for (let i = 1; i < nor.length; i += 4) nor[i] = 127;
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(nor, 4, true));
}
/**
 * The open sea in rows along the wave, close together about its crest and wide apart elsewhere. x is along the way it
 * goes, from the crest, and z across.
 */
function ocean() {
  const near: number[] = [];
  const pos: number[] = [];
  const idx: number[] = [];
  const g = new BufferGeometry();
  for (let s = 0, d = 2.5; s < 6000; s += d, d = s < 70 ? 2.5 : d * 1.16) near.push(s);
  const rows = [
    ...near
      .slice(1)
      .reverse()
      .map(s => -s),
    ...near,
  ];
  const cols = [-6000, -2600, -1500, ...Array.from({ length: 41 }, (_, i) => -1000 + i * 50), 1500, 2600, 6000];
  for (const s of rows) {
    for (const c of cols) pos.push(s, 0, c);
  }
  for (let r = 0; r + 1 < rows.length; r++) {
    for (let c = 0; c + 1 < cols.length; c++) {
      const a = r * cols.length + c;
      const b = a + cols.length;
      idx.push(a, a + 1, b + 1, a, b + 1, b);
    }
  }
  flat(g, pos);
  g.setIndex(idx);
  return g;
}

export class Sea {
  readonly meshes: Mesh[] = [];
  readonly u: Uniforms;
  private readonly squares: ReturnType<typeof square>[] = [];
  private readonly bed: Bed;
  private readonly wide: Mesh;
  private readonly made: Material[][] = [];
  /** Patches with water in them after the last step, and those where it breaks. */
  private readonly wet: Uint8Array;
  private readonly rough: Uint8Array;
  private readonly px: number;
  private readonly pz: number;
  /** How fine each patch is, or -1 where none is drawn. */
  private readonly fine: Int8Array;
  /** Where the water is and has been, for everything that is under it or wet from it. */
  readonly map: DataTexture;
  private readonly told: Uint16Array;
  private plain = false;
  constructor(b: Bed, stuff: Stuff) {
    this.bed = b;
    this.u = uniforms(b);
    this.px = Math.ceil((b.nx - 1) / PATCH);
    this.pz = Math.ceil((b.nz - 1) / PATCH);
    this.wet = new Uint8Array(this.px * this.pz);
    this.rough = new Uint8Array(this.px * this.pz);
    this.fine = new Int8Array(this.px * this.pz);
    this.told = new Uint16Array(b.nx * b.nz * 4);
    this.map = picture(this.told, b.nx, b.nz);
    this.made = [false, true].map(fast => [skin(stuff, this.u, fast, false), skin(stuff, this.u, fast, true)]);
    for (const [step] of FINE) {
      const s = square(step, this.px * this.pz);
      const m = new Mesh(s.g, this.made[0][0]);
      this.squares.push(s);
      this.meshes.push(m);
    }
    this.wide = new Mesh(ocean(), this.made[0][1]);
    this.meshes.push(this.wide);
    for (const m of this.meshes) {
      m.frustumCulled = false;
      m.receiveShadow = true;
      m.renderOrder = stuff.clear && m !== this.wide ? -1 : 1;
      m.matrixAutoUpdate = false;
      m.userData.water = true;
    }
    this.wide.matrixAutoUpdate = true;
  }
  /** Gets it ready for Ultra to draw. Whether it is. */
  ultra(time: { value: number }) {
    if (this.taught === undefined) {
      this.taught = false;
      import('./ultra.ts').then(
        ({ moved }) => {
          for (const m of this.made[0]) {
            const r = m.userData.ultra as { open: boolean };
            m.userData.ultra = { ...r, kind: 'water', moved: (place?: Place) => moved(this.u, time, r.open, place) };
          }
          this.taught = true;
          // Without it the sea stays as it always is.
        },
        () => {},
      );
    }
    return !!this.taught;
  }
  private taught?: boolean;
  /** Takes in a step as the later of the two it goes between. */
  take(f: Frame, far: Frame, level: Float32Array, breaks: readonly { x: number; z: number }[]) {
    const {
      u,
      bed: { nx, nz, x0, z0 },
      wet,
      rough,
      px,
      pz,
    } = this;
    for (const k of ['rise', 'lean', 'run'] as const) {
      const was = u[`${k}0`].value;
      u[`${k}0`].value = u[`${k}1`].value;
      u[`${k}1`].value = was;
      was.image.data = f[k];
      was.needsUpdate = true;
    }
    const was = u.far0.value;
    const data = was.image.data as unknown as Uint16Array;
    u.far0.value = u.far1.value;
    u.far1.value = was;
    data.set(far.rise, 0);
    data.set(far.lean, LONG * 4);
    data.set(far.run, LONG * 8);
    was.needsUpdate = true;
    wet.fill(0);
    rough.fill(0);
    for (let k = 0; k < nz; k++) {
      for (let i = 0; i < nx; i++) {
        if (level[k * nx + i] > -999) {
          // The curve through the cells reaches one farther.
          for (
            let q = Math.floor(Math.max(0, k - 2) / PATCH);
            q <= Math.min(pz - 1, Math.floor((k + 1) / PATCH));
            q++
          ) {
            for (
              let p = Math.floor(Math.max(0, i - 2) / PATCH);
              p <= Math.min(px - 1, Math.floor((i + 1) / PATCH));
              p++
            )
              wet[q * px + p] = 1;
          }
          const p = Math.floor(i / PATCH) * PATCH + PATCH - 3;
          if (i < p) i = p;
        }
      }
    }
    for (const b of breaks) {
      for (const dx of [-12, 12]) {
        for (const dz of [-12, 12]) {
          const p = Math.floor((b.x + dx - x0 - CELL / 2) / CELL / PATCH);
          const q = Math.floor((b.z + dz - z0 - CELL / 2) / CELL / PATCH);
          if (p >= 0 && q >= 0 && p < px && q < pz) rough[q * px + p] = 1;
        }
      }
    }
  }
  /**
   * How the water stands now, and how damp and how high up it has left what it has been over, cell by cell. `damp` goes
   * from 0 to 1.
   */
  tell(level: Float32Array, damp: Float32Array, mark: Float32Array) {
    const {
      told,
      bed: { nx, nz, sea },
    } = this;
    for (let k = 0, c = 0; k < nz; k++) {
      for (let i = 0; i < nx; i++, c++) {
        const o = c * 4;
        const wet = level[c] > -999;
        let y = wet ? level[c] - sea : 0;
        if (!wet) {
          // As high as next to it, so that the blend from cell to cell doesn't sink towards the edge.
          let of = 0;
          if (i > 0 && level[c - 1] > -999) {
            y += level[c - 1] - sea;
            of++;
          }
          if (i + 1 < nx && level[c + 1] > -999) {
            y += level[c + 1] - sea;
            of++;
          }
          if (k > 0 && level[c - nx] > -999) {
            y += level[c - nx] - sea;
            of++;
          }
          if (k + 1 < nz && level[c + nx] > -999) {
            y += level[c + nx] - sea;
            of++;
          }
          if (of) y /= of;
        }
        told[o] = wet ? 15360 : 0;
        told[o + 1] = DataUtils.toHalfFloat(y);
        told[o + 2] = DataUtils.toHalfFloat(damp[c]);
        told[o + 3] = DataUtils.toHalfFloat(mark[c]);
      }
    }
    this.map.needsUpdate = true;
  }
  /** Before each frame: which patches are in sight, how fine, and where the crest of the open sea is. */
  show(eye: Vector3, sees: (x: number, y: number, z: number, r: number) => boolean, crest: number, plain: boolean) {
    const {
      squares,
      bed: { x0, z0 },
      px,
      pz,
      wet,
      rough,
      fine,
    } = this;
    const size = PATCH * CELL;
    if (plain !== this.plain) {
      this.plain = plain;
      for (const m of this.meshes) {
        m.material = this.made[plain ? 1 : 0][m === this.wide ? 1 : 0];
        m.receiveShadow = !plain;
      }
    }
    for (const s of squares) s.g.instanceCount = 0;
    fine.fill(-1);
    for (let q = 0; q < pz; q++) {
      for (let p = 0; p < px; p++) {
        if (!wet[q * px + p]) continue;
        const x = x0 + CELL / 2 + p * size;
        const z = z0 + CELL / 2 + q * size;
        if (!sees(x + size / 2, 2, z + size / 2, 34)) continue;
        const d = Math.hypot(
          Math.max(0, Math.abs(eye.x - x - size / 2) - size / 2),
          Math.max(0, Math.abs(eye.z - z - size / 2) - size / 2),
          Math.max(0, eye.y - 12),
        );
        fine[q * px + p] = FINE.findIndex(([step, far]) => d < far && (step >= (plain ? 2 : 1) || !!rough[q * px + p]));
      }
    }
    for (let q = 0; q < pz; q++) {
      for (let p = 0; p < px; p++) {
        const c = q * px + p;
        const n = fine[c];
        if (n < 0) continue;
        // Only where the next one is coarser: the water is clear, and a skirt shows through it.
        const s = squares[n];
        const edges =
          (p > 0 && fine[c - 1] > n ? 1 : 0) +
          (p + 1 < px && fine[c + 1] > n ? 2 : 0) +
          (q > 0 && fine[c - px] > n ? 4 : 0) +
          (q + 1 < pz && fine[c + px] > n ? 8 : 0);
        s.spot.setXYZW(s.g.instanceCount++, x0 + CELL / 2 + p * size, z0 + CELL / 2 + q * size, FINE[n][0], edges);
      }
    }
    for (const [i, s] of squares.entries()) {
      this.meshes[i].visible = s.g.instanceCount > 0;
      if (s.g.instanceCount) {
        s.spot.clearUpdateRanges();
        s.spot.addUpdateRange(0, s.g.instanceCount * 4);
        s.spot.needsUpdate = true;
      }
    }
    this.u.crest.value = crest;
  }
  dispose() {
    for (const m of this.meshes) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    for (const m of this.made.flat()) m.dispose();
    this.map.dispose();
    for (const v of Object.values(this.u)) (v.value as Partial<DataTexture>).dispose?.();
  }
}
