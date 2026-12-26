// The snow of an avalanche as it is drawn: in columns a metre square, like the ground it lies on, that heave and jostle
// while it runs and stand still in steps once it has set. And the crack it begins with.
import {
  BoxGeometry,
  BufferAttribute,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  MeshLambertMaterial,
} from 'three';
import { rgb } from '../../../kit/three/color.ts';
import { TICK } from '../../../shared/protocol.ts';
import { hash } from '../../../engine/kit.ts';
import { lit } from '../../../engine/shading.ts';
import type { World } from '../../../engine/world.ts';
import type { Break } from '../wave/look.ts';
import { CELL } from './flow.ts';
import { CRACK, SIDE, type Slide, type Still } from './slide.ts';

/**
 * The most columns there can be, and how far down into the ground each goes, in metres, so that nobody sees under it.
 */
const MOST = 14_000;
const ROOT = 0.35;
const WIDE = SIDE * CELL;
/** Less than this of it isn't drawn, in metres. */
const LEAST = 0.07;
const WHITE = rgb('#f6f9fd');
const BLUE = rgb('#bccde0');
const DIRT = rgb('#8d7f72');
const DARK = rgb('#54688a');
/** How fast the crack runs along the slope, in metres a second. */
const RUNS = 26;

export class Drift {
  readonly mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), lit(new MeshLambertMaterial()), MOST);
  /** How high it is drawn over the ground on every square metre. */
  private readonly up = new Float32Array(WIDE * WIDE);
  private readonly seeds = new Float32Array(WIDE * WIDE);
  /** Where it breaks open, along the top of the face: where, and how far from the middle. */
  private readonly crown: { x: number; z: number; far: number; turn: number }[] = [];
  private still = 0;
  private last = 0;
  /** Where its front is, for what flies off that. */
  readonly breaks: Break[] = [];
  /** How far down the hill its middle is from there, and how fast it goes on the whole, for the ears. */
  readonly heart = { x: 0, y: 0, z: 0, v: 0, much: 0 };
  private readonly s: Slide;
  private readonly w: World;
  private readonly x0: number;
  private readonly z0: number;
  constructor(w: World, s: Slide) {
    this.w = w;
    this.s = s;
    this.x0 = Math.round(s.x0 + w.w / 2);
    this.z0 = Math.round(s.z0 + w.d / 2);
    const { mesh } = this;
    const n = mesh.geometry.getAttribute('position').count;
    const light = new Float32Array(n * 4);
    for (let i = 3; i < light.length; i += 4) light[i] = 1;
    mesh.geometry.setAttribute('light', new BufferAttribute(light, 4));
    mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(MOST * 3), 3);
    for (const a of [mesh.instanceMatrix, mesh.instanceColor]) a.setUsage(DynamicDrawUsage);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    for (let k = 0; k < WIDE; k++) {
      for (let i = 0; i < WIDE; i++) this.seeds[k * WIDE + i] = hash(i + this.x0, k + this.z0, 611);
    }
    const { dx, dz, x, z } = s.face;
    for (let k = 1; k < SIDE - 1; k++) {
      for (let i = 1; i < SIDE - 1; i++) {
        const c = k * SIDE + i;
        if (!s.slab[c]) continue;
        // Along whichever sides of it look up the hill.
        for (const [p, q] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          if (!s.slab[c + p + q * SIDE] && p * dx + q * dz < -0.3) {
            const cx = s.x0 + (i + 0.5 + p / 2) * CELL;
            const cz = s.z0 + (k + 0.5 + q / 2) * CELL;
            this.crown.push({ x: cx, z: cz, far: Math.abs((cx - x) * -dz + (cz - z) * dx), turn: p ? 0 : 1 });
          }
        }
      }
    }
  }
  /**
   * `t` ticks since it cracked, or below 0 while it holds. `a` and `b` are the steps on either side of now, and `part`
   * how far it is from the one to the other.
   */
  draw(dt: number, t: number, a: Still, b: Still | null, part: number, high: Float64Array, calm: boolean) {
    const {
      mesh,
      up,
      seeds,
      s,
      w: {
        w: across,
        terrain: { h },
      },
      x0,
      z0,
      breaks,
      heart,
    } = this;
    const {
      flow: { i0, i1, k0, k1, bed },
    } = s;
    // What has set and been drawn so needs no drawing again.
    const running = (t >= 0 && !s.done) || (t >= CRACK && this.last < 60);
    if (!running && this.still > 2) return;
    this.still = running ? 0 : this.still + 1;
    this.last = s.done ? this.last + 1 : 0;
    const m = mesh.instanceMatrix.array as Float32Array;
    const col = mesh.instanceColor!.array as Float32Array;
    const e = this.still ? 1 : 1 - Math.exp(-dt * 13);
    const clock = t * TICK;
    const opening = t >= 0 && t < CRACK ? t / CRACK : 0;
    let n = 0;
    breaks.length = 0;
    heart.x = heart.y = heart.z = heart.v = heart.much = 0;
    const q = b ?? a;
    for (let k = Math.max(1, k0); k < Math.min(SIDE - 1, k1); k++) {
      for (let i = Math.max(1, i0); i < Math.min(SIDE - 1, i1); i++) {
        const c = k * SIDE + i;
        const deep = a.deep[c] * (1 - part) + q.deep[c] * part;
        const vx = q.vx[c];
        const vz = q.vz[c];
        const v = t < CRACK ? 0 : Math.sqrt(vx * vx + vz * vz);
        const moves = v > 0.55 && deep > 0.1;
        if (moves) {
          const much = deep * v;
          heart.x += (s.x0 + (i + 0.5) * CELL) * much;
          heart.z += (s.z0 + (k + 0.5) * CELL) * much;
          heart.y += bed[c] * much;
          heart.v += v * much;
          heart.much += much;
          // Its front, where there is none of it yet a little further the way it goes.
          if (v > 4 && breaks.length < 90 && deep > 0.25) {
            const ahead = c + Math.round(vx / v) + Math.round(vz / v) * SIDE;
            const front = q.deep[ahead] < 0.1;
            if (front || seeds[k * CELL * WIDE + i * CELL] < 0.05)
              breaks.push({
                x: s.x0 + (i + 0.5) * CELL,
                z: s.z0 + (k + 0.5) * CELL,
                vx,
                vz,
                hard: Math.min(1, v / 13) * (front ? 1 : 0.4),
                top: bed[c] + deep + 0.7,
                foot: bed[c],
                wall: false,
              } as Break);
          }
        }
        for (let j = 0; j < CELL * CELL; j++) {
          const p = i * CELL + (j % CELL);
          const r = k * CELL + (j >> 1);
          const here = r * WIDE + p;
          const o = (z0 + r) * across + x0 + p;
          const g = h[o];
          const seed = seeds[here];
          let want = high[o] - g;
          if (moves && want < 0.01) {
            // Between the four cells round it, as it is for whoever is in it.
            const e0 = j % CELL ? c : c - 1;
            const f0 = j >> 1 ? e0 : e0 - SIDE;
            const u = j % CELL ? 0.25 : 0.75;
            const y = j >> 1 ? 0.25 : 0.75;
            const at = (n: number) => bed[n] + a.deep[n] * (1 - part) + q.deep[n] * part;
            want = Math.min(
              (at(f0) * (1 - u) + at(f0 + 1) * u) * (1 - y) + (at(f0 + SIDE) * (1 - u) + at(f0 + SIDE + 1) * u) * y - g,
              deep * 1.8 + 0.1,
            );
            // It tumbles as it goes, a piece at a time.
            want += Math.min(0.5, v * 0.035) * Math.sin(clock * (4 + seed * 5) + seed * 40) * Math.min(1, deep * 1.5);
          }
          up[here] += (want - up[here]) * e;
          const tall = up[here];
          if (tall < LEAST || n >= MOST) continue;
          const a16 = n * 16;
          const tilt = moves ? Math.min(0.22, v * 0.02) : opening * opening * 0.1;
          const lean = Math.sin(clock * (3 + seed * 4) + seed * 90) * tilt;
          const over = Math.cos(clock * (2.5 + seed * 5) + seed * 50) * tilt;
          // Before it goes, the slab breaks up and creeps.
          const creep = opening && s.slab[c] ? opening * opening * opening * (0.3 + 0.7 * seed) : 0;
          m[a16] = 1;
          m[a16 + 1] = lean;
          m[a16 + 2] = 0;
          m[a16 + 3] = 0;
          m[a16 + 4] = -lean * 0.4;
          m[a16 + 5] = tall + ROOT;
          m[a16 + 6] = -over * 0.4;
          m[a16 + 7] = 0;
          m[a16 + 8] = 0;
          m[a16 + 9] = over;
          m[a16 + 10] = 1;
          m[a16 + 11] = 0;
          m[a16 + 12] = p + x0 - across / 2 + 0.5 + s.face.dx * creep;
          m[a16 + 13] = g + (tall - ROOT) / 2 - creep * 0.25;
          m[a16 + 14] = r + z0 - this.w.d / 2 + 0.5 + s.face.dz * creep;
          m[a16 + 15] = 1;
          // Mostly white, bluer where it is broken, and here and there a clod of the hill in it.
          const blue = moves
            ? 0.12 + 0.5 * Math.abs(Math.sin(clock * 3 + seed * 70)) * Math.min(1, v / 7)
            : s.slab[c] && !s.n
              ? 0.05 * seed
              : 0.24 * seed * seed;
          const dirt = !s.slab[c] && seed > 0.985 && s.n ? 0.6 : 0;
          const shade = 0.94 + 0.06 * seed;
          const o3 = n * 3;
          for (let x = 0; x < 3; x++) {
            const base = WHITE[x] + (BLUE[x] - WHITE[x]) * blue;
            col[o3 + x] = (base + (DIRT[x] - base) * dirt) * shade;
          }
          n++;
        }
      }
    }
    if (heart.much > 0) {
      heart.x /= heart.much;
      heart.y /= heart.much;
      heart.z /= heart.much;
      heart.v /= heart.much;
    }
    if (opening) n = this.crack(n, clock, m, col, high, calm);
    mesh.count = n;
    for (const [it, size] of [
      [mesh.instanceMatrix, 16],
      [mesh.instanceColor!, 3],
    ] as const) {
      it.clearUpdateRanges();
      it.addUpdateRange(0, n * size);
      it.needsUpdate = true;
    }
  }
  /** It runs from the middle of the top edge out to both sides, and gapes. */
  private crack(n: number, s: number, m: Float32Array, col: Float32Array, high: Float64Array, calm: boolean) {
    const {
      w: { w: across, d },
      crown,
    } = this;
    for (const c of crown) {
      const late = s - c.far / RUNS;
      if (late < 0 || n >= MOST) continue;
      const i = Math.floor(c.x + across / 2);
      const k = Math.floor(c.z + d / 2);
      const top = Math.max(high[k * across + i], high[k * across + i - 1], high[(k - 1) * across + i]);
      const gape = Math.min(1, late * 2.5) * (0.16 + 0.3 * Math.min(1, s / 2.4));
      const o = n * 16;
      const shake = calm ? 0 : Math.sin(s * 60 + c.far) * 0.02 * Math.max(0, 1 - late);
      m.fill(0, o, o + 16);
      m[o] = c.turn ? CELL * 1.06 : gape;
      m[o + 5] = 0.12;
      m[o + 10] = c.turn ? gape : CELL * 1.06;
      m[o + 12] = c.x + shake;
      m[o + 13] = top + 0.01;
      m[o + 14] = c.z + shake;
      m[o + 15] = 1;
      for (let x = 0; x < 3; x++) col[n * 3 + x] = DARK[x];
      n++;
    }
    return n;
  }
  /** Some of what had set has been cleared away. */
  stir() {
    this.last = Math.min(this.last, 20);
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshLambertMaterial).dispose();
    this.mesh.dispose();
  }
}
