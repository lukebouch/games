// The cloud of powder an avalanche throws up: snow in air, heavy enough to run down the hill ahead of the rest and spread out at the bottom, and light enough to boil up as it goes and hang there afterwards. How it goes is worked out here on a coarse grid, for looks only, so nobody has to agree about it. How it looks is a veil (paintball/veil.ts).
import { ClampToEdgeWrapping, type Data3DTexture, DataTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat, Vector4 } from 'three';
import { seen } from '../../paintball/shading.ts';
import type { Veil } from '../../paintball/veil.ts';
import { CELL } from './flow.ts';
import type { Puffs } from './puffs.ts';
import { SIDE, type Slide, type Still } from './slide.ts';

/** Cells each way, and how wide each is, in metres. The snow itself has two to each of these. */
const N = SIDE / 2, WIDE = CELL * 2;
/** Seconds between two steps of it. */
const STEP = 1 / 30;
/** How hard it is pulled down a slope, and what slows it, for each second; how fast it is drawn along by the snow under it. */
const FALLS = 5.2, DRAGS = 0.34, GRIPS = 2.6;
/** How quickly it boils up, as a share of how fast it goes, and how high it can get, in metres. */
const BOILS = 0.3, HIGHEST = 27;
/** Seconds it takes to thin out by two thirds while it still goes, and once it doesn't. */
const HANGS = 11, SETTLES = 3.4;
/** Seconds after which what it is made of has gone round once, as drawn. */
const ROUND = 2.6;

const CODE = `
// How much of it is in the air there. The second number is how light it is for its heaps, and the third how far up in it that is.
vec3 stuff(vec3 p) {
  vec2 at = (p.xz - grid.xy) / grid.z;
  vec4 f = textureLod(puff, at, 0.);
  float h = p.y - f.x;
  if (f.z < .012 || h > f.y * 1.45 + 1. || h < -9.) {
    return vec3(0., .5, 0.);
  }
  vec4 goes = textureLod(drift, at, 0.);
  // The same heaps twice, each carried along for a while and faded out as it is taken back.
  float a0 = fract(clock.x);
  float a1 = fract(clock.x + .5);
  vec3 q = vec3(p.x, (p.y - f.x * .6) * 1.15 - clock.y, p.z);
  vec3 off = vec3(goes.x, -abs(goes.z), goes.y) * clock.z;
  float n0 = textureLod(noise, (q - off * (a0 - .5)) / 41., 0.).y;
  float n1 = textureLod(noise, (q - off * (a1 - .5)) / 41. + vec3(.37, .11, .59), 0.).y;
  float heap = mix(n0, n1, abs(a0 * 2. - 1.));
  float f0 = textureLod(noise, (q - off * (a0 - .5)) / 12.5, 0.).y;
  float f1 = textureLod(noise, (q - off * (a1 - .5)) / 12.5 + vec3(.71, .23, .05), 0.).y;
  float fine = mix(f0, f1, abs(a0 * 2. - 1.));
  float body = heap * .64 + fine * .36;
  float top = f.y * (.3 + 1.1 * body);
  float edge = clamp((top - h) / (.5 + f.y * .09), 0., 1.);
  // Where there is less of it, it goes to rags rather than to mist.
  float much = clamp(f.z * 1.5 - (1. - body) * .55, 0., 1.);
  return vec3(edge * much, body, clamp(h / max(top, 1.), 0., 1.));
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
  float pace = 1.6 + t * .006;
  t += pace * dither;
  for (int i = 0; i < STEPS; i++) {
    if (t > end || left < .015) {
      break;
    }
    vec3 p = eye + way * t;
    vec4 f = textureLod(puff, (p.xz - grid.xy) / grid.z, 0.);
    float over = p.y - f.x - f.y * 1.45 - 1.;
    pace = 1.5 + t * .009;
    if (over > 1. || f.z < .012) {
      t += clamp(over * .55, pace * 1.3, 11.);
    } else {
      vec3 s = stuff(p);
      if (s.x > .004) {
        // What of the sun gets there, from how much more there is a little way toward it.
        vec3 up = stuff(p + sun.xyz * (2.2 + f.y * .13));
        float light = exp(-2.4 * up.x) * (.4 + .6 * s.z);
        float folds = smoothstep(lit.w, lit.w + .3, s.y);
        vec3 col = mix(shade.xyz, lit.xyz, clamp(light * (.28 + .72 * folds) + folds * .2, 0., 1.)) * (.7 + .3 * smoothstep(0., .6, s.z));
        col = mix(col, air.xyz, clamp((t - haze.x) / haze.y, 0., 1.) * haze.z);
        // Thinner about their own head, so that whoever is in it still sees what is next to them.
        float hides = 1. - exp(-s.x * .62 * pace * (.14 + .86 * smoothstep(1., 16., t)));
        sum += col * (hides * left);
        left *= 1. - hides;
      }
      t += pace;
    }
  }
  return vec4(sum, 1. - left);
}`;
const NUMBERS = ['grid', 'low', 'high', 'clock', 'sun', 'lit', 'shade', 'air', 'haze'] as const;

const picture = () => {
  const t = new DataTexture(new Uint16Array(N * N * 4), N, N, RGBAFormat, HalfFloatType);
  t.minFilter = t.magFilter = LinearFilter; t.wrapS = t.wrapT = ClampToEdgeWrapping; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
};
export class Powder implements Veil {
  readonly code = CODE; on = false;
  readonly numbers = Object.fromEntries(NUMBERS.map(k => [k, { value: new Vector4() }])) as Record<typeof NUMBERS[number], { value: Vector4 }>;
  readonly pictures: { noise: { value: Data3DTexture }; puff: { value: DataTexture }; drift: { value: DataTexture } };
  /** The ground under each cell, and what is over it: how much there is, how high it stands, and which way it goes. */
  private readonly bed = new Float32Array(N * N);
  private much = new Float32Array(N * N); private tall = new Float32Array(N * N); private u = new Float32Array(N * N); private v = new Float32Array(N * N);
  private spare = [0, 1, 2, 3].map(() => new Float32Array(N * N));
  private owed = 0; private time = 0; private x0 = 0; private z0 = 0;
  /** Whether there is any of it left. */
  alive = false;
  constructor(noise: Data3DTexture) { this.pictures = { noise: { value: noise }, puff: { value: picture() }, drift: { value: picture() } }; }
  /** Over that hill, with none of it yet. */
  start(s: Slide) {
    const { bed } = s.flow;
    this.x0 = s.x0; this.z0 = s.z0; this.owed = this.time = 0; this.alive = false; this.on = false;
    for (const l of [this.much, this.tall, this.u, this.v]) l.fill(0);
    for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) { const c = k * 2 * SIDE + i * 2; this.bed[k * N + i] = (bed[c] + bed[c + 1] + bed[c + SIDE] + bed[c + SIDE + 1]) / 4; }
    this.numbers.grid.value.set(s.x0, s.z0, N * WIDE, 0);
  }
  /** On by `dt` seconds, over the snow as it goes now, or null once that has set. */
  go(dt: number, a: Still | null) {
    this.time += dt; this.owed = Math.min(0.1, this.owed + dt);
    let done = false;
    for (; this.owed >= STEP; this.owed -= STEP) { this.step(a); done = true; }
    if (done) this.tell();
  }
  private step(a: Still | null) {
    const { bed, much, tall, u, v, spare: [m2, t2, u2, v2] } = this;
    if (a) for (let k = 1; k < N - 1; k++) for (let i = 1; i < N - 1; i++) {
      const c = k * N + i;
      let flux = 0, vx = 0, vz = 0;
      for (let j = 0; j < 4; j++) { const o = (k * 2 + (j >> 1)) * SIDE + i * 2 + (j & 1), d = Math.min(1.4, a.deep[o]), s = Math.sqrt(a.vx[o] ** 2 + a.vz[o] ** 2), f = d > 0.1 ? d * Math.max(0, s - 3.2) : 0; flux += f; vx += a.vx[o] * f; vz += a.vz[o] * f; }
      if (flux <= 0) continue;
      vx /= flux; vz /= flux;
      const e = Math.min(1, GRIPS * STEP * Math.min(1, flux / 5));
      // The faster it goes, the more it tears off.
      much[c] = Math.min(1.5, much[c] + flux * 0.2 * STEP); tall[c] = Math.max(tall[c], Math.min(5, 1.5 + flux * 0.16));
      u[c] += (vx * 1.22 - u[c]) * e; v[c] += (vz * 1.22 - v[c]) * e;
    }
    // Carried along by itself: each cell gets what was a step's way upwind of it.
    let any = 0;
    for (let k = 1; k < N - 1; k++) for (let i = 1; i < N - 1; i++) {
      const c = k * N + i, p = Math.min(N - 1.01, Math.max(0, i - u[c] * STEP / WIDE)), q = Math.min(N - 1.01, Math.max(0, k - v[c] * STEP / WIDE)), pi = Math.floor(p), qi = Math.floor(q), x = p - pi, y = q - qi, o = qi * N + pi, w0 = (1 - x) * (1 - y), w1 = x * (1 - y), w2 = (1 - x) * y, w3 = x * y;
      const of = (l: Float32Array) => l[o] * w0 + l[o + 1] * w1 + l[o + N] * w2 + l[o + N + 1] * w3, round = (l: Float32Array) => (l[c - 1] + l[c + 1] + l[c - N] + l[c + N]) / 4;
      let m = of(much), t = of(tall), a0 = of(u), b0 = of(v);
      const s = Math.sqrt(a0 * a0 + b0 * b0), near = round(much);
      // It spreads into the still air beside it, all the more where it is thick, and hauls that along.
      m += (near - m) * 0.055; a0 += (round(u) - a0) * 0.07; b0 += (round(v) - b0) * 0.07; if (near > 0.02) t += (Math.max(t, round(tall)) - t) * 0.06;
      if (m > 0.004) {
        const heavy = Math.min(1, m * 2);
        a0 += (bed[c - 1] - bed[c + 1]) / (2 * WIDE) * FALLS * heavy * STEP * 2; b0 += (bed[c - N] - bed[c + N]) / (2 * WIDE) * FALLS * heavy * STEP * 2;
        const slow = 1 / (1 + DRAGS * STEP * (1 + s * 0.06)); a0 *= slow; b0 *= slow;
        t = Math.min(HIGHEST, t + s * BOILS * STEP * Math.min(1, m * 5) * (1 - t / HIGHEST)); m /= 1 + STEP / (s > 4 ? HANGS : SETTLES);
        if (s < 3) t += (Math.max(2, t * 0.7) - t) * 0.12 * STEP;
        any += m;
      } else { m = 0; t *= 0.97; a0 *= 0.9; b0 *= 0.9; }
      m2[c] = m; t2[c] = t; u2[c] = a0; v2[c] = b0;
    }
    this.spare = [much, tall, u, v]; this.much = m2; this.tall = t2; this.u = u2; this.v = v2;
    this.alive = any > 0.25;
  }
  private tell() {
    const { bed, much, tall, u, v, x0, z0, pictures: { puff: { value: puff }, drift: { value: drift } }, numbers } = this, p = puff.image.data as Uint16Array, d = drift.image.data as Uint16Array, half = DataUtils.toHalfFloat;
    let i0 = N, i1 = 0, k0 = N, k1 = 0, low = Infinity, high = -Infinity;
    for (let c = 0, o = 0; c < N * N; c++, o += 4) {
      p[o] = half(bed[c]); p[o + 1] = half(tall[c]); p[o + 2] = half(Math.min(1, much[c])); d[o] = half(u[c]); d[o + 1] = half(v[c]); d[o + 2] = half(Math.sqrt(u[c] * u[c] + v[c] * v[c]) * 0.35);
      if (much[c] < 0.01) continue;
      const i = c % N, k = (c - i) / N;
      if (i < i0) i0 = i; if (i > i1) i1 = i; if (k < k0) k0 = k; if (k > k1) k1 = k;
      if (bed[c] < low) low = bed[c]; if (bed[c] + tall[c] * 1.45 > high) high = bed[c] + tall[c] * 1.45;
    }
    puff.needsUpdate = drift.needsUpdate = true;
    this.on = this.alive && high > low;
    if (this.on) { numbers.low.value.set(x0 + (i0 - 1) * WIDE, low - 6, z0 + (k0 - 1) * WIDE, 0); numbers.high.value.set(x0 + (i1 + 2) * WIDE, high + 1, z0 + (k1 + 2) * WIDE, 0); }
  }
  /** In the light there is, seen as far as anyone can see. Ultra (`rich`) has a longer way from light to dark, and would have it all one white. */
  show(near: number, far: number, rich: boolean) {
    const n = this.numbers, own = rich ? { r: 0.26, g: 0.38, b: 0.6, lit: 1.16, folds: 0.4 } : { r: 0.6, g: 0.69, b: 0.85, lit: 1, folds: 0.32 }, { cream, shade, air, sun, weather } = seen, dim = Math.min(1, 0.45 + 0.55 * weather.value.y);
    n.clock.value.set(this.time / ROUND % 1, this.time * 0.9 % 4096, ROUND, 0);
    n.sun.value.set(sun.value.x, Math.max(0.35, sun.value.y), sun.value.z, 0);
    n.lit.value.set((cream.value.r + dim * 0.95) / 2, (cream.value.g + dim * 0.97) / 2, (cream.value.b + dim) / 2, 0).multiplyScalar(own.lit).setW(own.folds);
    n.shade.value.set(shade.value.r * own.r, shade.value.g * own.g, shade.value.b * own.b, 0);
    n.air.value.set(air.value.r, air.value.g, air.value.b, 0);
    n.haze.value.set(near, Math.max(60, far - near) * 1.4, 0.7, 0);
  }
  /** How thick it is round a spot, 0 to 1. */
  at(x: number, y: number, z: number) {
    const i = Math.floor((x - this.x0) / WIDE), k = Math.floor((z - this.z0) / WIDE);
    if (i < 0 || k < 0 || i >= N || k >= N) return 0;
    const c = k * N + i, h = y - this.bed[c];
    return h > this.tall[c] || h < -8 ? 0 : Math.min(1, this.much[c] * 1.5);
  }
  /** The same in blocks, for screens that can't have a veil. */
  puff(puffs: Puffs, sees: (x: number, y: number, z: number, r: number) => boolean) {
    puffs.begin();
    for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
      const c = k * N + i, m = this.much[c];
      // Two to each patch of it: a big one low down, and a small one over that.
      if (m > 0.06) for (let j = 0; j < 2; j++) {
        const seed = i * 7.3 + k * 3.1 + j * 2.2, a = this.time * (0.8 + j * 0.5) + seed, size = Math.min(3.6, 0.8 + this.tall[c] * 0.26) * Math.min(1, m * 3) * (1 - j * 0.4), y = this.bed[c] + this.tall[c] * (0.25 + j * 0.3 + 0.25 * Math.sin(seed)), x = this.x0 + (i + 0.5 + 0.5 * Math.sin(a)) * WIDE, z = this.z0 + (k + 0.5 + 0.5 * Math.cos(a)) * WIDE;
        if (sees(x, y, z, size)) puffs.add(x, y, z, size, a * 0.5, 0.35 + j * 0.3 + 0.3 * Math.sin(seed * 1.7), true);
      }
    }
    puffs.end();
  }
  dispose() { this.pictures.puff.value.dispose(); this.pictures.drift.value.dispose(); }
}
