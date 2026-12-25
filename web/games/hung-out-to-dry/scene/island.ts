// The land, its trees and the sea round it, worked out once and kept for rematches.
import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  DataUtils,
  HalfFloatType,
  InstancedMesh,
  LinearFilter,
  Mesh,
  Object3D,
  PlaneGeometry,
  RedFormat,
  ShaderMaterial,
  Sphere,
  Vector4,
  type Material,
  type Scene,
  type Vector3,
} from 'three';
import * as look from './look.ts';
import * as L from '../land.ts';
import { CLOUDS, HEAVEN, TONE, UNDER, painted, weather } from './paint.ts';
import { V } from '../plane/parts.ts';
import { FIELDS, Marks } from './grounds.ts';

/** The land is drawn in squares of so many cells, coarser further off. */
const PER = 50;
const SQUARES = L.CELLS / PER;
/**
 * Within this it is drawn with every corner it has, and trees with every branch. They are eased into their plainer
 * selves before they get there, so nothing is seen to change.
 */
const FINE = 210;
const LEAFY = 150;
export type Built = {
  land: { geo: BufferGeometry; fine: BufferAttribute; rough: BufferAttribute; box: Box3 }[];
  trees: Float32Array;
  heights: DataTexture;
  shade: DataTexture;
  marks: Marks;
};
let built: Built | null = null;
/** Numbers to a tree: where it is, how big, which way round, how light, and a number of its own. */
const TREE = 7;

/** Where the land keeps the sun off itself, softly, by walking from each place toward it. */
function* shadow(): Generator<number, DataTexture> {
  const M = L.CELLS;
  const d = new Uint8Array(M * M);
  const l = Math.hypot(...look.SUN);
  const [sx, sy, sz] = look.SUN.map(n => n / l);
  const rise = sy / Math.hypot(sx, sz);
  const fx = sx / Math.hypot(sx, sz);
  const fz = sz / Math.hypot(sx, sz);
  for (let j = 0; j < M; j++) {
    for (let i = 0; i < M; i++) {
      const x = ((i + 0.5) / M - 0.5) * L.SIZE;
      const z = ((j + 0.5) / M - 0.5) * L.SIZE;
      const y = Math.max(0, L.ground(x, z)) + 0.6;
      let light = 1;
      for (let t = 5; t < 620 && light > 0; t *= 1.11) {
        const up = y + t * rise;
        if (up > 345) break;
        light = Math.min(light, 0.5 + (up - L.ground(x + fx * t, z + fz * t)) / (t * 0.09 + 2.5));
      }
      d[j * M + i] = Math.max(0, Math.min(1, light)) * 255;
    }
    if (j % 16 === 0) yield 0.75 + (0.15 * j) / M;
  }
  const tex = new DataTexture(d, M, M, RedFormat);
  tex.minFilter = tex.magFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
/**
 * Works out the ground, its light and where the trees are, a little at a time. Says how far it has got. Kept for
 * rematches.
 */
export function* build(): Generator<number, Built> {
  if (built) return built;
  const land: Built['land'] = [];
  const n = PER + 1;
  for (let sj = 0; sj < SQUARES; sj++) {
    for (let si = 0; si < SQUARES; si++) {
      const pos: number[] = [];
      const nor = new Int8Array(n * n * 4);
      let top = -99;
      let low = 999;
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          const a = si * PER + i;
          const b = sj * PER + j;
          const y = L.corner(a, b);
          const e = (p: number) => Math.max(0, Math.min(L.CELLS, p));
          top = Math.max(top, y);
          low = Math.min(low, y);
          const nx = L.corner(e(a - 1), b) - L.corner(e(a + 1), b);
          const nz = L.corner(a, e(b - 1)) - L.corner(a, e(b + 1));
          const l = Math.hypot(nx, 2 * L.STEP, nz);
          pos.push(a * L.STEP - L.HALF, y, b * L.STEP - L.HALF);
          nor.set([(nx / l) * 127, ((2 * L.STEP) / l) * 127, (nz / l) * 127, 0], (j * n + i) * 4);
        }
      }
      yield ((sj * SQUARES + si) / SQUARES / SQUARES) * 0.7;
      if (top < -1.5) continue;
      // A skirt round the edge hides where a fine square meets a coarse one.
      const rim: number[] = [];
      for (let i = 0; i < PER; i++) rim.push(i);
      for (let j = 0; j < PER; j++) rim.push(j * n + PER);
      for (let i = PER; i > 0; i--) rim.push(PER * n + i);
      for (let j = PER; j > 0; j--) rim.push(j * n);
      const N = n * n;
      const all = new Float32Array((N + rim.length) * 3);
      const facing = new Int8Array((N + rim.length) * 4);
      all.set(pos);
      facing.set(nor);
      rim.forEach((r, i) => {
        all.set([pos[r * 3], pos[r * 3 + 1] - 9, pos[r * 3 + 2]], (N + i) * 3);
        facing.set(nor.subarray(r * 4, r * 4 + 4), (N + i) * 4);
      });
      // Where each corner would be, and how it would face, were every other one left out.
      const plain = new Float32Array(N + rim.length);
      const plainly = new Int8Array(facing);
      const Y = (i: number, j: number) => pos[(j * n + i) * 3 + 1];
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          const k = j * n + i;
          const i0 = i & ~1;
          const j0 = j & ~1;
          const odd = i & 1;
          const down = j & 1;
          let a = k;
          let b = k;
          if (odd && down) {
            if (Math.abs(Y(i0, j0) - Y(i0 + 2, j0 + 2)) < Math.abs(Y(i0 + 2, j0) - Y(i0, j0 + 2))) {
              a = j0 * n + i0;
              b = a + 2 * n + 2;
            } else {
              a = j0 * n + i0 + 2;
              b = a + 2 * n - 2;
            }
          } else if (odd) {
            a = k - 1;
            b = k + 1;
          } else if (down) {
            a = k - n;
            b = k + n;
          }
          plain[k] = (pos[a * 3 + 1] + pos[b * 3 + 1]) / 2;
          for (let q = 0; q < 3; q++) plainly[k * 4 + q] = (nor[a * 4 + q] + nor[b * 4 + q]) / 2;
        }
      }
      rim.forEach((r, i) => {
        plain[N + i] = plain[r] - 9;
        plainly.set(plainly.subarray(r * 4, r * 4 + 4), (N + i) * 4);
      });
      const faces = (s: number) => {
        const f: number[] = [];
        const y = (k: number) => pos[k * 3 + 1];
        const wet = (...of: number[]) => of.every(k => all[k * 3 + 1] < -1 && plain[k] < -1);
        for (let j = 0; j < PER; j += s) {
          for (let i = 0; i < PER; i += s) {
            // Folded along whichever way is flatter, so slopes across the squares have no teeth.
            const a = j * n + i;
            const b = a + s;
            const c = a + s * n;
            const d = c + s;
            // Nothing shows through the sea, so what is under it is left out.
            if (wet(a, b, c, d)) continue;
            if (Math.abs(y(a) - y(d)) < Math.abs(y(b) - y(c))) f.push(a, c, d, a, d, b);
            else f.push(a, c, b, b, c, d);
          }
        }
        for (let i = 0; i < rim.length; i += s) {
          const j = (i + s) % rim.length;
          if (wet(rim[i], rim[j])) continue;
          f.push(rim[i], rim[j], N + i, rim[j], N + j, N + i);
        }
        return new BufferAttribute(new Uint16Array(f), 1);
      };
      const geo = new BufferGeometry();
      geo.setAttribute('position', new BufferAttribute(all, 3));
      geo.setAttribute('normal', new BufferAttribute(facing, 4, true));
      geo.setAttribute('plain', new BufferAttribute(plain, 1));
      geo.setAttribute('plainly', new BufferAttribute(plainly, 4, true));
      geo.boundingBox = new Box3(V(pos[0], low - 9, pos[2]), V(pos[(N - 1) * 3], top, pos[(N - 1) * 3 + 2]));
      geo.boundingSphere = geo.boundingBox.getBoundingSphere(new Sphere());
      land.push({ geo, fine: faces(1), rough: faces(2), box: geo.boundingBox });
    }
  }
  const shade = yield* shadow();
  const r = L.rng(31);
  const trees: number[] = [];
  const marks = new Marks();
  const homes = [
    ...L.houses().map(h => ({ x: h.x, z: h.z, r: 6 })),
    ...L.stouts().map(s => ({ x: s.x, z: s.z, r: s.r + 5 })),
    ...L.strung().flatMap(s => [s.a, s.b].map(([x, , z]) => ({ x, z, r: 4 }))),
    ...[-1, 1].map(s => ({ x: L.BRIDGE.x + s * (L.BRIDGE.reach - 3), z: L.BRIDGE.z, r: 6 })),
  ];
  for (let i = 0; i < 70000 && trees.length < 11000 * TREE; i++) {
    const x = (r() - 0.5) * 1100;
    const z = 450 - r() * 950;
    const y = L.ground(x, z);
    const a = r();
    const b = r();
    const c = r();
    if (i % 8000 === 0) yield 0.9 + (0.07 * i) / 70000;
    if (
      y < 4 ||
      y > 95 ||
      Math.abs(L.ground(x + 2, z) - y) + Math.abs(L.ground(x, z + 2) - y) > 3.6 ||
      L.lumps(x * 0.02, (z - 560) * 0.02) < 0.44 ||
      marks.bare(x, z) ||
      homes.some(h => Math.abs(h.x - x) < h.r && Math.abs(h.z - z) < h.r)
    )
      continue;
    trees.push(x, y, z, 0.6 + a * 0.8, b * 6, 0.75 + c * 0.4, i);
  }
  const M = 400;
  const d = new Uint16Array(M * M);
  for (let j = 0; j < M; j++) {
    for (let i = 0; i < M; i++)
      d[j * M + i] = DataUtils.toHalfFloat(L.ground(((i + 0.5) / M - 0.5) * L.SIZE, ((j + 0.5) / M - 0.5) * L.SIZE));
  }
  const heights = new DataTexture(d, M, M, RedFormat, HalfFloatType);
  heights.minFilter = heights.magFilter = LinearFilter;
  heights.needsUpdate = true;
  yield 0.97;
  return (built = { land, trees: new Float32Array(trees), heights, shade, marks });
}
/** Sand by the water, then grass, rock where it is steep, and snow on high ledges. Then what is marked on it. */
const GROUND = `float wide = texture2D(noise, vAt.xz * .0063).r - .48, q = wide * .75 + (texture2D(noise, vAt.zx * .021).r - .48) * .4, ny = normalize(vUp).y, fine = texture2D(noise, vAt.xz * .075).r - .48, turned = smoothstep(.3, -.2, dot(normalize(vUp), toSun));
vec3 k = mix(land[1], land[2], smoothstep(-.2, .2, q)); k *= 1. - .2 * smoothstep(.03, .07, texture2D(noise, vAt.xz * .043 + .3).r - .53) * smoothstep(.75, .9, ny);
vec3 rock = land[3] * (.78 + .46 * texture2D(noise, vec2((vAt.x + vAt.z * 1.3) * .011, vAt.y * .0035)).r); // Heather grows in the grass here and there. Rock is streaked the way it falls.
float seen = smoothstep(420., 90., length(vViewPosition)), streak = texture2D(noise, vec2((vAt.x - vAt.z * .8) * .041, vAt.y * .005 + (vAt.x + vAt.z) * .004)).r - .48, chip = texture2D(noise, vec2((vAt.x + vAt.z * .7) * .034 + .2, vAt.y * .009 + vAt.z * .006)).r - .48;
k = mix(k, vec3(.34, .19, .2), smoothstep(.04, .07, fine + wide * .7 - .125) * .4 * smoothstep(-.1, .3, dot(normalize(vUp), toSun)));
rock *= 1. + (streak > 0. ? .13 : -.17) * smoothstep(.01, .09, abs(streak)) * seen * (1. - turned);
float bare = smoothstep(.75, .69, ny + q * .15 + fine * .13); k = mix(k, rock, bare); float lies = smoothstep(105., 135., vAt.y + q * 60.) * smoothstep(.44, .82, ny); float white = smoothstep(.42, .56, lies + (fine * .55 + streak * 1.2 + chip * .9) * smoothstep(0., .3, lies)); k = mix(k, land[4], white);
vec4 mark = texture2D(marks, vAt.xz / ${L.SIZE.toFixed(1)} + .5);
if (mark.a > .5) {
  // Rows, whichever way this field runs.
  int f = int(mark.b / mark.a * 4.25 + .5) - 1; vec4 at = fields[f]; vec2 p = vec2((vAt.x - at.x) * at.z - (vAt.z - at.y) * at.w, (vAt.x - at.x) * at.w + (vAt.z - at.y) * at.z);
  float rows = smoothstep(-.35, .35, sin(p.y * (f == 1 ? 5.2 : f == 0 ? 3.1 : 2.1) + fine * 3.));
  vec3 crop = f == 0 ? mix(vec3(.24, .12, .09), vec3(.13, .3, .09), rows) : f == 1 ? mix(vec3(.62, .36, .07), vec3(.86, .56, .15), rows) : f == 2 ? mix(vec3(.4, .4, .1), vec3(.56, .5, .15), rows) : k * mix(vec3(.94), vec3(1.04), smoothstep(0., .1, fine));
  k = mix(k, crop, .9);
}
// Wind goes over the grass in long waves, twice as plain in a field, and planes flying low press it down as they pass.
float air = smoothstep(.0, .09, texture2D(noise, vec2(dot(vAt.xz, vec2(.9, .42)) * .0065 + time * .05, dot(vAt.xz, vec2(-.42, .9)) * .017)).r - .49) * seen * (mark.a > .5 ? .2 : .09);
float pressed = 0.; for (int i = 0; i < 4; i++) { vec2 b = vAt.xz - gusts[i].xz; pressed += exp(-dot(b, b) / 110.) * smoothstep(26., 6., gusts[i].y - vAt.y) * gusts[i].w; }
air += pressed * (.12 + .3 * smoothstep(0., .06, texture2D(noise, vAt.xz * .11 + time * vec2(.3, .2)).r - .48));
k *= 1. + air * (1. - bare);
k = mix(k, vec3(.6, .4, .24), smoothstep(.76, .84, mark.r + fine * .16) * .8);
k = mix(land[0], k, smoothstep(1.2, 2., vAt.y - q * 3.));
// Slopes that face away from the sun go to plum, rock most of all. They still face one half of the sky or the other, which is what gives them a shape there: planes of mauve and of deep plum, that meet along cracks. Haze brings the mauve out from afar, so near by it is lighter to begin with.
float crag = texture2D(noise, vec2((vAt.x * .8 - vAt.z) * .017, vAt.y * .0042 + vAt.x * .002) + .6).r - .48;
float bulk = texture2D(noise, vec2((vAt.x * .4 + vAt.z) * .0062, vAt.y * .0026) + .3).r - .48; // Each of these runs another way, or they would all be a smear on a cliff that faces the wrong one.
float face = dot(normalize(vUp), vec3(.5, .35, -.72)) * .3 + bulk * 1.5 + crag * 1.6 + (streak * 1.1 + chip * .6) * seen, lit = smoothstep(.24, .33, face), plane = smoothstep(-.07, .07, face) * .72 + lit * .28;
k *= mix(vec3(1.), mix(mix(vec3(.86, .85, .92), vec3(.98, .94, .98), plane), mix(vec3(.74, .68, .77), vec3(1.3, 1.08, 1.02) * (1. + .32 * seen * lit), plane), smoothstep(.76, .67, ny)), turned * (1. - white));
k *= mix(vec3(1.), mix(vec3(.76, .77, .95), vec3(1.1, 1.08, 1.05), plane), white * (.6 + .4 * turned)); // Snow is blown into drifts, with blue in their hollows.
diffuseColor.rgb = k * (1. + (q * .35 + fine * .3) * (1. - .6 * turned));
// Where the sun is, a plane is in its way.
diffuseColor.rgb *= mix(vec3(1.), vec3(.46, .4, .6), under(vAt, fine * .9) * (1. - turned) * smoothstep(.12, .88, texture2D(shade, vAt.xz / ${L.SIZE.toFixed(1)} + .5).r));
// Water coming down, in strands that run with it, faster the steeper it is, and part around the rock. From far off it is one soft ribbon, as strands would be scratches there.
if (mark.g > .02) {
  float close = smoothstep(420., 160., length(vViewPosition)), steep = smoothstep(.1, .6, 1. - ny), across = vAt.x + vAt.z, wave = texture2D(noise, vec2(vAt.y * .016 + across * .006, across * .009)).r - .48, part = texture2D(noise, vec2(mark.g * .55 + across * .012, vAt.y * mix(.05, .007, steep) + time * .012)).r - .48;
  float wet = mark.g + wave * mix(.5, .3, steep) + part * mix(.3, .8, steep) * mix(.25, 1., close) + (texture2D(noise, vAt.xz * .2 + vAt.y * .013).r - .48) * .2;
  float run = texture2D(noise, vec2(mark.g * .9 + across * .02, vAt.y * mix(.03, .008, steep) + time * mix(.06, .2, steep))).r;
  diffuseColor.rgb = mix(diffuseColor.rgb * (1. - .3 * smoothstep(.12, .3, wet) * (1. - turned)), mix(vec3(.3, .46, .62), vec3(1., .93, .84), smoothstep(.36, .5, run + (wet - .62) * .35)), smoothstep(.42, mix(.62, .5, close), wet) * mix(.7, 1., close));
}`;

/**
 * Each skirt of branches: how wide, how tall, and how high its middle is. From far off there are only two, with three
 * corners each.
 */
const NEARBY = [
  [1.55, 4, 2.6],
  [1.2, 3.4, 4.3],
  [0.78, 2.9, 6],
];
const DISTANT = [
  [1.85, 4.7, 2.9],
  [1.3, 4.1, 5.4],
];
/** A pine, and where each corner of it is from far off, so it can turn into that. */
function pine(near: boolean) {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  const far: number[] = [];
  const col: number[] = [];
  const sides = near ? 8 : 3;
  // How far out a skirt with three corners is, that way.
  const third = Math.PI / 3;
  const three = (a: number) => 0.5 / Math.cos((a % (third * 2)) - third);
  (near ? NEARBY : DISTANT).forEach(([w, h, y], n) => {
    const [fw, fh, fy] = DISTANT[near ? n >> 1 : n];
    const from = pos.length / 3;
    const l = Math.hypot(h, w);
    for (let i = 0; i < sides; i++) {
      // Every other branch hangs lower and shorter.
      const a = (i / sides) * Math.PI * 2;
      const r = near ? w * (i % 2 ? 0.86 : 1.05) : w;
      const s = fw * three(a);
      pos.push(Math.cos(a) * r, y - h / 2 + (near ? (i % 2 ? 0.28 : -0.12) : 0), Math.sin(a) * r);
      nor.push((Math.cos(a) * h) / l, w / l, (Math.sin(a) * h) / l);
      far.push(Math.cos(a) * s, fy - fh / 2, Math.sin(a) * s);
      col.push(near ? 1.1 : 1);
    }
    for (let i = 0; i < sides; i++) {
      const a = ((i + 0.5) / sides) * Math.PI * 2;
      pos.push(0, y + h / 2, 0);
      nor.push((Math.cos(a) * h) / l, w / l, (Math.sin(a) * h) / l);
      far.push(0, fy + fh / 2, 0);
      col.push(near && n < 2 ? 0.62 : 1);
      idx.push(from + i, from + sides + i, from + ((i + 1) % sides));
    }
  });
  if (near) {
    for (let i = 0; i < 3; i++) {
      const n = pos.length / 3;
      for (const [a, y] of [
        [i, -0.8],
        [i + 1, -0.8],
        [i, 1.4],
        [i + 1, 1.4],
      ]) {
        const t = (a / 3) * Math.PI * 2;
        pos.push(Math.cos(t) * 0.22, y, Math.sin(t) * 0.22);
        nor.push(Math.cos(t), 0, Math.sin(t));
        far.push(0, 1, 0);
        col.push(-1);
      }
      idx.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('far', new BufferAttribute(new Float32Array(far), 3));
  g.setAttribute('deep', new BufferAttribute(new Float32Array(col), 1));
  g.setIndex(idx);
  return g;
}
/** Only the ones this near, or only the ones further. Near ones sway in the wind, and more under a plane. */
const leaves = (near: boolean) => ({
  head: `attribute vec3 far; attribute float deep; varying float vDeep; uniform float time; uniform vec4 gusts[4];`,
  vertex: `vec3 root = instanceMatrix[3].xyz; float off = distance(root, cameraPosition); vDeep = deep;
${
  near
    ? `if (off > ${LEAFY.toFixed(1)}) transformed = vec3(0.); else {
  float ease = smoothstep(${(LEAFY - 55).toFixed(1)}, ${(LEAFY - 5).toFixed(1)}, off); transformed = mix(transformed, far, ease); vDeep = mix(deep, 1., ease);
  float t = time * 1.3 + root.x * .06 + root.z * .045, up = position.y * position.y * .02; vec2 w = vec2(sin(t) + .5 * sin(t * 2.3 + root.x), .6 * cos(t * .8) + .3 * sin(t * 1.9)) * .16;
  for (int i = 0; i < 4; i++) { vec2 b = root.xz - gusts[i].xz; float g = exp(-dot(b, b) / 170.) * smoothstep(30., 8., gusts[i].y - root.y) * gusts[i].w; w += (normalize(b + .01) * 1.1 + vec2(sin(time * 17. + root.x), cos(time * 15. + root.z)) * .4) * g; }
  transformed += transpose(mat3(instanceMatrix)) * vec3(w.x, -dot(w, w) * .1, w.y) * up * (1. - ease) / dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz);
}`
    : `if (off < ${LEAFY.toFixed(1)}) transformed = vec3(0.);`
}`,
  pixel: 'varying float vDeep;',
  tint: 'diffuseColor.rgb = vDeep < 0. ? vec3(.2, .1, .07) : diffuseColor.rgb * vDeep;',
});
/** All of it in a scene. */
export class Island {
  private land: { mesh: Mesh; of: Built['land'][number] }[] = [];
  /** By the square they stand in: small squares for the near ones, and big for the far. */
  readonly woods: InstancedMesh[] = [];
  private near: InstancedMesh[] = [];
  private trash: { dispose(): void }[] = [];
  constructor(scene: Scene, b: Built, noise: DataTexture, time: { value: number }) {
    const { trash } = this;
    const shade = { value: b.shade };
    const mat = painted({
      shade,
      uniforms: {
        noise: { value: noise },
        time,
        gusts: weather.gusts,
        noses: weather.noses,
        marks: { value: b.marks.tex },
        fields: { value: FIELDS.map(f => new Vector4(f.x, f.z, Math.cos(f.yaw), Math.sin(f.yaw))) },
        land: { value: look.LAND.map(c => new Color(c)) },
      },
      head: 'attribute float plain; attribute vec4 plainly; varying vec3 vUp;',
      normal: `float ease = smoothstep(${(FINE - 80).toFixed(1)}, ${(FINE - 10).toFixed(1)}, distance(position, cameraPosition)); objectNormal = mix(objectNormal, plainly.xyz, ease); vUp = objectNormal;`,
      vertex: 'transformed.y = mix(position.y, plain, ease);',
      pixel: `varying vec3 vUp; uniform sampler2D noise, marks; uniform vec3 land[5]; uniform vec4 fields[${FIELDS.length}], gusts[4]; uniform vec2 noses[4]; uniform float time; ${UNDER}`,
      tint: GROUND,
    });
    trash.push(mat);
    for (const of of b.land) {
      const g = new BufferGeometry();
      for (const k of ['position', 'normal', 'plain', 'plainly'] as const) g.setAttribute(k, of.geo.attributes[k]);
      g.boundingSphere = of.geo.boundingSphere;
      g.setIndex(of.rough);
      const m = new Mesh(g, mat);
      m.receiveShadow = true;
      this.land.push({ mesh: m, of });
      scene.add(m);
      trash.push(g);
    }
    const d = new Object3D();
    const c = new Color();
    const leaf = { time, gusts: weather.gusts };
    for (const near of [true, false]) {
      const g = pine(near);
      const m = painted({ shade, uniforms: leaf, ...leaves(near) });
      const across = near ? 12 : 4;
      const squares = new Map<number, number[]>();
      trash.push(g, m);
      for (let i = 0; i < b.trees.length; i += TREE) {
        const k =
          Math.floor(((b.trees[i + 2] + L.HALF) / L.SIZE) * across) * across +
          Math.floor(((b.trees[i] + L.HALF) / L.SIZE) * across);
        const at = squares.get(k);
        if (at) at.push(i);
        else squares.set(k, [i]);
      }
      for (const list of squares.values()) {
        const mesh = new InstancedMesh(g, m, list.length);
        list.forEach((o, i) => {
          const [x, y, z, k, turn, light, own] = b.trees.subarray(o, o + TREE);
          const odd = (n: number) => ((own * n) % 1) - 0.5;
          // Some lean, some are thin and some are stout.
          d.position.set(x, y, z);
          d.rotation.set(odd(0.618) * 0.16, turn, odd(0.414) * 0.16);
          const slim = 1 + odd(0.732) * 0.5;
          d.scale.set(k * slim, k * (1.12 - odd(0.732) * 0.4), k * slim);
          d.updateMatrix();
          mesh.setMatrixAt(i, d.matrix);
          mesh.setColorAt(i, c.set(look.TREES[own % 3]).multiplyScalar(light));
        });
        mesh.computeBoundingSphere();
        mesh.receiveShadow = true;
        mesh.castShadow = !near;
        scene.add(mesh);
        this.woods.push(mesh);
        if (near) this.near.push(mesh);
        trash.push(mesh);
      }
    }
    const water = new Mesh(
      new PlaneGeometry(9000, 9000),
      new ShaderMaterial({
        uniforms: {
          ...weather,
          hm: { value: b.heights },
          noise: { value: noise },
          time,
          sun: { value: V(...look.SUN).normalize() },
          sc: { value: new Color(look.LIGHT.sun) },
          deep: { value: new Color(look.WATER.deep) },
          shal: { value: new Color(look.WATER.shallow) },
          haze: { value: new Color(look.LIGHT.haze) },
          rose: { value: new Color(look.LIGHT.rose) },
          top: { value: new Color(look.LIGHT.top) },
          foam: { value: new Color(look.WATER.foam) },
        },
        vertexShader:
          'varying vec3 w; void main() { w = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
        fragmentShader: `${TONE}${CLOUDS}${HEAVEN}
varying vec3 w; uniform sampler2D hm, noise; uniform vec4 gusts[4]; uniform vec2 noses[4]; ${UNDER}
uniform vec3 sun, sc, deep, shal, haze, rose, top, foam; uniform float time;
float lumps(vec2 p) { return texture2D(noise, p).r * .6 + texture2D(noise, mat2(.8, .6, -.6, .8) * p * 1.73 + .31).r * .4; }
void main() {
  float d = distance(w, cameraPosition); vec2 u = w.xz / ${L.SIZE.toFixed(1)} + .5; vec2 e = abs(u - .5);
  float h = max(e.x, e.y) > .495 ? ${L.DEEP.toFixed(1)} : texture2D(hm, u).r, k = 1. / (1. + d * .004);
  vec2 q = w.xz * .02 + time * vec2(.004, .006); float s = .0125, a = lumps(q), bx = lumps(q + vec2(s, 0.)), bz = lumps(q + vec2(0., s));
  vec3 n = normalize(vec3((a - bx) * 2.4 * k, 1., (a - bz) * 2.4 * k)), v = normalize(cameraPosition - w); float fr = .04 + .79 * pow(1. - max(dot(n, v), 0.), 5.);
  float cl = clouded(w); vec3 c = mix(deep, shal, smoothstep(-20., -1., h) * .85) * (1. - .22 * cl) * (1. + (a - .47) * .7 * smoothstep(600., 100., d)); c += sc * 1.2 * (1. - .85 * cl) * pow(max(dot(reflect(-v, n), sun), 0.), 130.);
  float f = smoothstep(-3.2, -.3, h + (lumps(w.xz * .015 + time * .006) - .5) * 5. + sin(time * .8) * .25);
  vec3 r = reflect(-v, n); r.y = abs(r.y) + .16; c = mix(toned(c), heaven(r), fr); c = mix(c, toned(mix(rose, top, .38)), .13 + smoothstep(300., 1500., d) * .67);
  c *= 1. - .4 * under(vec3(w.x, 0., w.z), (a - .47) * 1.6);
  c = mix(c, toned(foam), f * .8); c = mix(c, toned(haze), min(1., aerial(d) + valleyMist(w, d))); gl_FragColor = vec4(mix(c, heaven(vec3(-v.x, 0., -v.z)), max(smoothstep(.1, .012, v.y) * smoothstep(400., 1500., d), smoothstep(2000., 4300., d))), .95);
}`,
      }),
    );
    water.rotation.x = -Math.PI / 2;
    scene.add(water);
    trash.push(water.geometry, water.material as Material);
  }
  /** Finer nearer the camera. */
  update(p: Vector3) {
    for (const { mesh, of } of this.land) {
      const want = of.box.distanceToPoint(p) < FINE ? of.fine : of.rough;
      if (mesh.geometry.index !== want) mesh.geometry.setIndex(want);
    }
    for (const w of this.near) {
      const s = w.boundingSphere!;
      w.visible = s.center.distanceTo(p) < s.radius + LEAFY;
    }
  }
  dispose() {
    for (const t of this.trash) t.dispose();
  }
}
