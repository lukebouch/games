// The cloud of powder an avalanche throws up: snow in air, heavy enough to run down the hill ahead of the rest and
// spread out at the bottom, and light enough to boil up as it goes and hang there afterwards. How it goes is worked out
// here on a coarse grid, for looks only, so nobody has to agree about it. How it looks is a veil (engine/veil.ts).
import {
  ClampToEdgeWrapping,
  type Data3DTexture,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  RGBAFormat,
  Vector4,
} from 'three';
import { seen } from '../../../engine/shading.ts';
import type { Veil } from '../../../engine/veil.ts';
import { CELL } from './flow.ts';
import { white, type Puffs } from './puffs.ts';
import { SIDE, type Slide, type Still } from './slide.ts';

/** Cells each way, and how wide each is, in metres. The snow itself has two to each of these. */
const N = SIDE / 2;
const WIDE = CELL * 2;
/** Seconds between two steps of it. */
const STEP = 1 / 30;
/**
 * How hard it is pulled down a slope, and what slows it, for each second; how fast it is drawn along by the snow under
 * it.
 */
const FALLS = 5.2;
const DRAGS = 0.34;
const GRIPS = 2.6;
/** How quickly it boils up, as a share of how fast it goes, and how high it can get, in metres. */
const BOILS = 0.34;
const HIGHEST = 33;
/** How much faster it boils up in front, where it runs into still air. */
const HEADS = 2.6;
/** Seconds it takes to thin out by two thirds while it still goes, and once it doesn't. */
const HANGS = 11;
const SETTLES = 3.4;
/** How much of it is left behind as haze, for each second, and seconds until that has thinned by two thirds. */
const LEAVES = 0.5;
const LINGERS = 17;
/** Seconds after which what it is made of has gone round once, as drawn. */
const ROUND = 2.6;

const CODE = `
// How far up the ground, how high the powder stands there, how much there is of it, and how much haze it has left behind.
vec4 lies(vec3 p) {
  return textureLod(puff, (p.xz - grid.xy) / grid.z, 0.);
}
// How much of it is in the air there, how light it is for its heaps, how far up in it that is, and how nearly it has come to rest.
vec4 stuff(vec3 p, vec4 f) {
  float h = p.y - f.x;
  if (f.z < .012 || h > f.y * 1.5 + 1. || h < -9.) {
    return vec4(0., .5, 0., 1.);
  }
  vec4 goes = textureLod(drift, (p.xz - grid.xy) / grid.z, 0.);
  // The same heaps twice, each carried along for a while and swallowed by the other as it is taken back, so that they swell and go under. They roll over forward as they go.
  float a0 = fract(clock.x);
  float a1 = fract(clock.x + .5);
  float w1 = abs(a0 * 2. - 1.);
  float g0 = clamp(2.4 - 2.4 * w1, 0., 1.);
  float g1 = clamp(2.4 * w1, 0., 1.);
  vec3 q = vec3(p.x, (p.y - f.x * .6) * 1.1 - clock.y, p.z);
  vec3 off = vec3(goes.x, -abs(goes.z), goes.y) * (clock.z * (.75 + .5 * clamp(h / max(f.y, 1.), 0., 1.)));
  float n0 = textureLod(noise, (q - off * (a0 - .5)) / 74., 0.).y;
  float n1 = textureLod(noise, (q - off * (a1 - .5)) / 74. + vec3(.37, .11, .59), 0.).y;
  float heap = max(n0 * g0, n1 * g1);
  float f0 = textureLod(noise, (q - off * (a0 - .5)) / 23., 0.).y;
  float f1 = textureLod(noise, (q - off * (a1 - .5)) / 23. + vec3(.71, .23, .05), 0.).y;
  float fine = max(f0 * g0, f1 * g1);
  float body = clamp((heap * .68 + fine * .32 - .52) * 2.5, 0., 1.);
  // Each heap stands well up out of the next, and is as steep as a wall.
  float top = f.y * (.45 + .95 * body);
  float edge = clamp((top - h) / (.4 + f.y * .045), 0., 1.);
  // It is as thick as a wall right to its edge, which is made of heaps as well, and goes to rags and thins only where it comes to rest.
  float rest = 1. - smoothstep(.6, 3., goes.z);
  float much = clamp((f.z - .04 - (1. - body) * (.17 + .4 * rest)) * mix(5., 1.7, rest), 0., 1.) * (1. - .45 * rest);
  return vec4(edge * much, body, clamp(h / max(f.y * 1.1, 1.), 0., 1.), rest);
}
vec4 veil(vec3 eye, vec3 way, float far, float dither) {
  vec3 sum = vec3(0.);
  float left = 1.;
  vec3 turn = vec3(1., 1., 1.) / (way + vec3(.00001, .00001, .00001));
  vec3 a = (low.xyz - eye) * turn;
  vec3 b = (high.xyz - eye) * turn;
  vec3 near3 = min(a, b);
  vec3 far3 = max(a, b);
  float t = max(max(near3.x, near3.y), max(near3.z, 0.));
  float end = min(min(far3.x, far3.y), min(far3.z, far));
  if (t > end) {
    return vec4(0., 0., 0., 0.);
  }
  // Whoever is in it has light from all round, thrown back and forth, and it is as bright in there as fog in the sun.
  vec4 here = lies(eye);
  float within = clamp(here.z * 2.5, 0., 1.) * clamp((here.x + here.y * 1.3 - eye.y) / 3. + .3, 0., 1.);
  vec3 dusk = mix(shade.xyz, lit.xyz * vec3(.84, .88, .94), within * .72);
  float pace = 1.6 + t * .006;
  t += pace * dither;
  for (int i = 0; i < STEPS; i++) {
    if (t > end || left < .015) {
      break;
    }
    vec3 p = eye + way * t;
    vec4 f = lies(p);
    float up = p.y - f.x;
    float over = min(up - f.y * 1.5 - 1., max(up - 13., .3 - f.w * 20.));
    if (f.z < .012) {
      over = max(up - 13., 5. - f.w * 400.);
    }
    pace = 1.5 + t * .009;
    if (over > 1.) {
      t += clamp(over * .55, pace * 1.3, 11.);
    } else {
      // Thinner about their own head, so that whoever is in it still sees what is next to them.
      float close = .14 + .86 * smoothstep(1., 16., t);
      vec4 s = stuff(p, f);
      if (s.x > .004) {
        // What of the sun gets there, from how much more there is a little way toward it, and further on.
        vec3 on = p + sun.xyz * (2. + f.y * .11);
        vec3 on2 = p + sun.xyz * (5. + f.y * .42);
        vec4 s1 = stuff(on, lies(on));
        vec4 s2 = stuff(on2, lies(on2));
        float light = exp(-s1.x * 1.7 - s2.x * 1.5) * (.35 + .65 * s.z);
        // Each heap has a side to the sun and one away from it, and between them it is dark.
        float side = clamp(.5 + (s.y - s1.y) * 2.8, 0., 1.);
        float folds = smoothstep(lit.w, lit.w + .34, s.y);
        float bright = clamp(light * (.1 + .3 * folds + .8 * side), 0., 1.);
        vec3 dark = dusk * (mix(.4 + .6 * smoothstep(0., .8, s.z), 1., within * .75) * (.74 + .26 * folds));
        vec3 col = mix(dark, lit.xyz, bright);
        // What has come to rest is colder, with less of the sun in it.
        col = mix(col, mix(dusk * (.8 + .35 * s.z), lit.xyz, .22 + .2 * bright), s.w * .65);
        col = mix(col, air.xyz, clamp((t - haze.x) / haze.y, 0., 1.) * haze.z);
        float hides = 1. - exp(-s.x * 1.05 * pace * close);
        sum += col * (hides * left);
        left *= 1. - hides;
      }
      // What hangs over where it has been.
      float hang = f.w * clamp((13. - up) / 9., 0., 1.) * smoothstep(-6., 0., up);
      if (hang > .01) {
        float wisp = textureLod(noise, vec3(p.x + clock.y * .5, p.y * 2., p.z) / 73., 0.).x;
        float hides = 1. - exp(-hang * (.25 + 1.3 * wisp) * .03 * pace * close);
        sum += mix(dusk * 1.1 + lit.xyz * .3, air.xyz, .35) * (hides * left);
        left *= 1. - hides;
      }
      t += pace;
    }
  }
  // Its shadow on whatever is behind it, which is what tells how high it stands.
  vec3 g = eye + way * far;
  float hid = 0.;
  for (int i = 1; i < 4; i++) {
    vec3 on = g + sun.xyz * (float(i) * float(i) * 3.4);
    vec4 f = lies(on);
    hid += clamp((f.x + f.y * .95 - on.y) / 4., 0., 1.) * clamp(f.z * 1.5, 0., 1.);
  }
  float dims = shade.w * (1. - exp(-hid * 1.4)) * (1. - within);
  sum += dusk * (.3 * dims * left);
  left *= 1. - dims;
  return vec4(sum, 1. - left);
}`;
const NUMBERS = ['grid', 'low', 'high', 'clock', 'sun', 'lit', 'shade', 'air', 'haze'] as const;

const picture = () => {
  const t = new DataTexture(new Uint16Array(N * N * 4), N, N, RGBAFormat, HalfFloatType);
  t.minFilter = t.magFilter = LinearFilter;
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
};
/**
 * What there is of it over each cell: how much, how high it stands, which way it goes, in metres a second east and
 * south, and how much haze it has left behind.
 */
type Air = { much: Float32Array; tall: Float32Array; u: Float32Array; v: Float32Array; hung: Float32Array };
const cells = () => new Float32Array(N * N);
const air = (): Air => ({ much: cells(), tall: cells(), u: cells(), v: cells(), hung: cells() });
/** What there is in the four cells beside one, on the whole. */
const round = (l: Float32Array, c: number) => (l[c - 1] + l[c + 1] + l[c - N] + l[c + N]) / 4;

export class Powder implements Veil {
  readonly code = CODE;
  on = false;
  readonly numbers = Object.fromEntries(NUMBERS.map(k => [k, { value: new Vector4() }])) as Record<
    (typeof NUMBERS)[number],
    { value: Vector4 }
  >;
  readonly pictures: { noise: { value: Data3DTexture }; puff: { value: DataTexture }; drift: { value: DataTexture } };
  /** The ground under each cell, what is over it now, and what will be after the next step. */
  private readonly bed = new Float32Array(N * N);
  private now = air();
  private next = air();
  /** Where `read` reads: the first of four cells, and how much of each of them. */
  private from = 0;
  private nw = 0;
  private ne = 0;
  private sw = 0;
  private se = 0;
  private owed = 0;
  private time = 0;
  private x0 = 0;
  private z0 = 0;
  /** Whether there is any of it left. */
  alive = false;
  constructor(noise: Data3DTexture) {
    this.pictures = { noise: { value: noise }, puff: { value: picture() }, drift: { value: picture() } };
  }
  /** Over that hill, with none of it yet. */
  start(s: Slide) {
    const { bed } = s.flow;
    this.x0 = s.x0;
    this.z0 = s.z0;
    this.owed = this.time = 0;
    this.alive = false;
    this.on = false;
    for (const l of Object.values(this.now)) l.fill(0);
    for (let k = 0; k < N; k++) {
      for (let i = 0; i < N; i++) {
        const c = k * 2 * SIDE + i * 2;
        this.bed[k * N + i] = (bed[c] + bed[c + 1] + bed[c + SIDE] + bed[c + SIDE + 1]) / 4;
      }
    }
    this.numbers.grid.value.set(s.x0, s.z0, N * WIDE, 0);
  }
  /** On by `dt` seconds, over the snow as it goes now, or null once that has set. */
  go(dt: number, a: Still | null) {
    this.time += dt;
    this.owed = Math.min(0.1, this.owed + dt);
    let done = false;
    for (; this.owed >= STEP; this.owed -= STEP) {
      this.step(a);
      done = true;
    }
    if (done) this.tell();
  }
  private step(a: Still | null) {
    if (a) this.stirUp(a);
    // Carried along by itself: each cell gets what was a step's way upwind of it.
    let any = 0;
    let hangs = 0;
    for (let k = 1; k < N - 1; k++) {
      for (let i = 1; i < N - 1; i++) {
        any += this.carry(i, k);
        hangs += this.next.hung[k * N + i];
      }
    }
    const was = this.now;
    this.now = this.next;
    this.next = was;
    this.alive = any > 0.25 || hangs > 6;
  }
  /** What the running snow under it throws up, and drags along with it. */
  private stirUp(a: Still) {
    const { much, tall, u, v } = this.now;
    for (let k = 1; k < N - 1; k++) {
      for (let i = 1; i < N - 1; i++) {
        let flux = 0;
        let vx = 0;
        let vz = 0;
        for (let j = 0; j < 4; j++) {
          const o = (k * 2 + (j >> 1)) * SIDE + i * 2 + (j & 1);
          const d = Math.min(1.4, a.deep[o]);
          const s = Math.sqrt(a.vx[o] ** 2 + a.vz[o] ** 2);
          const f = d > 0.1 ? d * Math.max(0, s - 3.2) : 0;
          flux += f;
          vx += a.vx[o] * f;
          vz += a.vz[o] * f;
        }
        if (flux <= 0) continue;
        const c = k * N + i;
        const e = Math.min(1, GRIPS * STEP * Math.min(1, flux / 5));
        // The faster it goes, the more it tears off.
        much[c] = Math.min(1.5, much[c] + flux * 0.2 * STEP);
        tall[c] = Math.max(tall[c], Math.min(5, 1.5 + flux * 0.16));
        u[c] += ((vx / flux) * 1.22 - u[c]) * e;
        v[c] += ((vz / flux) * 1.22 - v[c]) * e;
      }
    }
  }
  /** Works out one cell of `next`. How much there is in it. */
  private carry(i: number, k: number) {
    const { bed, now, next } = this;
    const { much, tall, u, v, hung } = now;
    const c = k * N + i;
    this.upwind(i - (u[c] * STEP) / WIDE, k - (v[c] * STEP) / WIDE);
    let m = this.read(much);
    let t = this.read(tall);
    let vx = this.read(u);
    let vz = this.read(v);
    const s = Math.sqrt(vx * vx + vz * vz);
    const near = round(much, c);
    // It spreads into the still air beside it, all the more where it is thick, and hauls that along.
    m += (near - m) * 0.055;
    vx += (round(u, c) - vx) * 0.07;
    vz += (round(v, c) - vz) * 0.07;
    if (near > 0.02) t += (Math.max(t, round(tall, c)) - t) * 0.06;
    if (m > 0.004) {
      const heavy = Math.min(1, m * 2);
      vx += ((bed[c - 1] - bed[c + 1]) / (2 * WIDE)) * FALLS * heavy * STEP * 2;
      vz += ((bed[c - N] - bed[c + N]) / (2 * WIDE)) * FALLS * heavy * STEP * 2;
      const slow = 1 / (1 + DRAGS * STEP * (1 + s * 0.06));
      vx *= slow;
      vz *= slow;
      // How much less there is a little way on than here: all of it at the front, and none behind that.
      const onI = Math.max(0, Math.min(N - 1, Math.round(i + (vx / (s + 0.1)) * 2.4)));
      const onK = Math.max(0, Math.min(N - 1, Math.round(k + (vz / (s + 0.1)) * 2.4)));
      const head = Math.max(0, Math.min(1, 1 - (much[onK * N + onI] / m) * 1.6));
      t = Math.min(HIGHEST, t + s * BOILS * (1 + HEADS * head) * STEP * Math.min(1, m * 5) * (1 - t / HIGHEST));
      m /= 1 + STEP / (s > 4 ? HANGS : SETTLES);
      if (s < 3) t += (Math.max(2, t * 0.7) - t) * 0.12 * STEP;
    } else {
      m = 0;
      t *= 0.97;
      vx *= 0.9;
      vz *= 0.9;
    }
    next.hung[c] = Math.min(
      1,
      (hung[c] + (round(hung, c) - hung[c]) * 0.05 + m * LEAVES * STEP) / (1 + STEP / LINGERS),
    );
    next.much[c] = m;
    next.tall[c] = t;
    next.u[c] = vx;
    next.v[c] = vz;
    return m;
  }
  /** Has `read` go by the four cells round a place, in cells across and down, and how near it is to each. */
  private upwind(across: number, down: number) {
    const p = Math.min(N - 1.01, Math.max(0, across));
    const q = Math.min(N - 1.01, Math.max(0, down));
    const i = Math.floor(p);
    const k = Math.floor(q);
    const x = p - i;
    const y = q - k;
    this.from = k * N + i;
    this.nw = (1 - x) * (1 - y);
    this.ne = x * (1 - y);
    this.sw = (1 - x) * y;
    this.se = x * y;
  }
  private read(l: Float32Array) {
    const o = this.from;
    return l[o] * this.nw + l[o + 1] * this.ne + l[o + N] * this.sw + l[o + N + 1] * this.se;
  }

  /** Puts it into the pictures it is drawn from, and works out the box that all of it is in. */
  private tell() {
    const { much, tall, u, v, hung } = this.now;
    const { bed, pictures } = this;
    const puff = pictures.puff.value.image.data as Uint16Array;
    const drift = pictures.drift.value.image.data as Uint16Array;
    const half = DataUtils.toHalfFloat;
    let i0 = N;
    let i1 = 0;
    let k0 = N;
    let k1 = 0;
    let low = Infinity;
    let high = -Infinity;
    for (let c = 0, o = 0; c < N * N; c++, o += 4) {
      puff[o] = half(bed[c]);
      puff[o + 1] = half(tall[c]);
      puff[o + 2] = half(Math.min(1, much[c]));
      puff[o + 3] = half(hung[c] < 0.02 ? 0 : hung[c]);
      drift[o] = half(u[c]);
      drift[o + 1] = half(v[c]);
      drift[o + 2] = half(Math.sqrt(u[c] * u[c] + v[c] * v[c]) * 0.35);
      if (much[c] < 0.01 && hung[c] < 0.02) continue;
      const i = c % N;
      const k = (c - i) / N;
      if (i < i0) i0 = i;
      if (i > i1) i1 = i;
      if (k < k0) k0 = k;
      if (k > k1) k1 = k;
      if (bed[c] < low) low = bed[c];
      const top = bed[c] + Math.max(13, much[c] < 0.01 ? 0 : tall[c] * 1.5);
      if (top > high) high = top;
    }
    pictures.puff.value.needsUpdate = pictures.drift.value.needsUpdate = true;
    this.on = this.alive && high > low;
    if (!this.on) return;
    const x0 = this.x0 + (i0 - 1) * WIDE;
    const x1 = this.x0 + (i1 + 2) * WIDE;
    const z0 = this.z0 + (k0 - 1) * WIDE;
    const z1 = this.z0 + (k1 + 2) * WIDE;
    // With room for its shadow, on the side away from the sun.
    const { x, y, z } = seen.sun.value;
    const long = 26 / Math.max(0.35, y);
    const { low: from, high: to } = this.numbers;
    from.value.set(x0 - Math.max(0, x) * long, low - 9, z0 - Math.max(0, z) * long, 0);
    to.value.set(x1 + Math.max(0, -x) * long, high + 1, z1 + Math.max(0, -z) * long, 0);
  }
  /**
   * In the light there is, seen as far as anyone can see. Ultra (`rich`) has a longer way from light to dark, and would
   * have it all one white.
   */
  show(near: number, far: number, rich: boolean) {
    const n = this.numbers;
    const own = rich
      ? { r: 0.29, g: 0.38, b: 0.54, lit: 1, folds: 0.3 }
      : { r: 0.62, g: 0.69, b: 0.82, lit: 0.88, folds: 0.26 };
    const { cream, shade, air, sun, weather } = seen;
    const dim = Math.min(1, 0.45 + 0.55 * weather.value.y);
    n.clock.value.set((this.time / ROUND) % 1, (this.time * 0.9) % 4096, ROUND, 0);
    n.sun.value.set(sun.value.x, Math.max(0.35, sun.value.y), sun.value.z, 0);
    n.lit.value
      .set((cream.value.r + dim * 0.95) / 2, (cream.value.g + dim * 0.97) / 2, (cream.value.b + dim) / 2, 0)
      .multiplyScalar(own.lit)
      .setW(own.folds);
    n.shade.value.set(shade.value.r * own.r, shade.value.g * own.g, shade.value.b * own.b, 0.52 * weather.value.y);
    n.air.value.set(air.value.r, air.value.g, air.value.b, 0);
    n.haze.value.set(near, Math.max(60, far - near) * 1.4, 0.7, 0);
  }
  /** The same in blocks, for screens that can't have a veil. */
  puff(puffs: Puffs, sees: (x: number, y: number, z: number, r: number) => boolean) {
    const { much, tall } = this.now;
    puffs.begin();
    for (let k = 0; k < N; k++) {
      for (let i = 0; i < N; i++) {
        const c = k * N + i;
        if (much[c] <= 0.06) continue;
        // Two to each patch of it: a big one low down, and a small one over that.
        for (let j = 0; j < 2; j++) {
          const seed = i * 7.3 + k * 3.1 + j * 2.2;
          const a = this.time * (0.8 + j * 0.5) + seed;
          const size = Math.min(3.6, 0.8 + tall[c] * 0.26) * Math.min(1, much[c] * 3) * (1 - j * 0.4);
          const y = this.bed[c] + tall[c] * (0.25 + j * 0.3 + 0.25 * Math.sin(seed));
          const x = this.x0 + (i + 0.5 + 0.5 * Math.sin(a)) * WIDE;
          const z = this.z0 + (k + 0.5 + 0.5 * Math.cos(a)) * WIDE;
          const light = 0.35 + j * 0.3 + 0.3 * Math.sin(seed * 1.7);
          if (sees(x, y, z, size)) puffs.add(x, y, z, size, a * 0.5, white(light));
        }
      }
    }
    puffs.end();
  }
  dispose() {
    this.pictures.puff.value.dispose();
    this.pictures.drift.value.dispose();
  }
}
