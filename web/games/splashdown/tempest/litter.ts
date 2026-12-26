// What goes round in the twister, to look at: planks, hay, shingles, bits of fence, clods and leaves over land, and
// spray and a few surprised fish over water. And a cow. And, wherever you are, whatever is light enough blowing past
// you, the way the wind does.
import { MeshLambertMaterial, type Vector3 } from 'three';
import { Boxes } from '../../../kit/three/boxes.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { lit } from '../../../engine/shading.ts';
import { groundAt, type World } from '../../../engine/world.ts';
import { cow } from '../wildlife/beasts.ts';
import type { Pose } from '../wildlife/bones.ts';
import { CORE, CLOUD, WIDENS, leanAt, newWind, numbers, windAt, type Foot } from './wind.ts';

/** How many go round in it at the most, how many of those are big, and how many blow about close to you. */
const MOST = 420;
const BIG = 150;
const LEAVES = 170;
/** How far off the big and the small ones are drawn, in metres. */
const FAR = 330;
const NEAR = 150;
/** Half as long each way as the space round you that things blow about in, in metres. */
const ROOM = 17;
/** Wind that takes leaves along, and as much of it as there is a use for, in metres a second. */
const STIRS = 2.2;
const FULL = 15;

type Thing = (r: Rig, n: number) => void;
const PLANK = ['#8a5a34', '#a06a3d', '#6f4527'];
const LEAF = ['#4f8f3a', '#7fae45', '#c98a34', '#b5522f', '#8b6a3a'];
const LAND: readonly Thing[] = [
  (r, n) => r.box(2.4, 0.09, 0.3, PLANK[n % 3]),
  // A bit of somebody's fence.
  (r, n) =>
    r
      .box(2.1, 0.13, 0.07, PLANK[n % 3], 0, 0.28, 0)
      .box(2.1, 0.13, 0.07, PLANK[n % 3], 0, -0.12, 0)
      .box(0.14, 1.1, 0.12, '#5e3d24', -0.75, 0, 0.02)
      .box(0.14, 1.1, 0.12, '#5e3d24', 0.75, 0, 0.02),
  (r, n) => r.box(1.2, 0.8, 0.8, '#d9b24c').box(0.1, 0.84, 0.84, '#a9812f', n % 2 ? 0.3 : -0.3, 0, 0),
  (r, n) => r.box(0.6, 0.07, 0.8, n % 2 ? '#b0463a' : '#8f5a3c'),
  r =>
    r
      .box(0.75, 0.75, 0.75, '#b98550')
      .box(0.79, 0.12, 0.79, '#7f5530', 0, 0.26, 0)
      .box(0.79, 0.12, 0.79, '#7f5530', 0, -0.26, 0),
  (r, n) => r.box(0.45, 0.4, 0.5, n % 2 ? '#5b4632' : '#6f5a40'),
  // Half a young tree.
  (r, n) => r.box(0.22, 1.7, 0.22, '#6b4a2c', 0, -0.6, 0).box(1.2, 0.9, 1.2, n % 2 ? '#3f7d3a' : '#4f8f3a', 0, 0.6, 0),
  (r, n) => r.box(2.4, 0.09, 0.3, PLANK[(n + 1) % 3]),
];
const WATER: readonly Thing[] = [
  (r, n) => {
    const s = 0.4 + (n % 5) * 0.13;
    r.box(s, s, s, n % 2 ? '#f2fbff' : '#d5edf6');
  },
  (r, n) =>
    r
      .box(0.95, 0.4, 0.2, n % 2 ? '#f08a3c' : '#5b9bd1')
      .box(0.26, 0.5, 0.1, n % 2 ? '#d86d22' : '#3f7cb4', 0.55, 0, 0)
      .box(0.07, 0.09, 0.22, '#1d2430', -0.33, 0.06, 0),
];
const bigThing = (wet: boolean, n: number) => (wet ? WATER[n % 7 === 0 ? 1 : 0] : LAND[n % LAND.length]);
/** Seconds the cow takes to get as high as it goes, and how high that is, over the foot, in metres. */
const HOISTED = 9;
const HIGH = 15;

/**
 * What one does all by itself: how far out it goes round, how high it gets, how long that takes it, and where it began.
 */
type Own = { r: number; h: number; long: number; late: number; a: number; spin: number; n: number };
const own = numbers(90210);
const OWN: Own[] = Array.from({ length: MOST }, (_, n) => ({
  r: own(),
  h: own(),
  long: 5 + own() * 8,
  late: own(),
  a: own() * Math.PI * 2,
  spin: 1.5 + own() * 4,
  n: Math.floor(own() * 997),
}));

/** How a twister is just now: seconds since the cloud began to turn, its foot, and seconds since it found the cow. */
export type Storm = { s: number; foot: Foot; sinceCow: number };
type Sees = (x: number, y: number, z: number, r: number) => boolean;

export class Litter {
  private readonly stuff = lit(new MeshLambertMaterial());
  private readonly boxes = new Boxes(MOST + BIG * 3 + LEAVES + 60, this.stuff);
  private readonly near = new Float32Array(LEAVES * 5);
  private readonly wind = newWind();
  /** How many of what blows past you there are, eased. */
  private blown = 0;
  private readonly pose: Pose;
  get mesh() {
    return this.boxes.mesh;
  }
  constructor() {
    this.mesh.castShadow = false;
    this.boxes.light = [0, 0, 0, 1];
    this.near.fill(NaN);
    this.pose = {
      n: 0,
      look: 0,
      act: 0,
      rest: 0,
      v: 0,
      s: 0,
      off: 0,
      t: 0,
      gait: 2,
      go: 1,
      down: 0,
      lie: 0,
      alert: 0,
      warn: 0,
      spread: 0,
      turn: 0,
      lean: 0,
      climb: 0,
      floor: () => -40,
      wet: 0,
      coat: [],
      paint: () => '#fff',
      load: null,
      far: 0,
    };
  }
  /**
   * Where the cow is and which way round, `s` seconds after it was taken, or null once it isn't up there. The same
   * everywhere, so that everyone can point at it.
   */
  cow(foot: Foot, s: number, o: { x: number; y: number; z: number; a: number }) {
    if (foot.force < 0.35 || s < 0) return null;
    const u = Math.min(1, s / HOISTED);
    const h = 1.5 + (HIGH + 3 * Math.sin(s * 0.7)) * u * (2 - u);
    const k = leanAt(h);
    const r = (CORE + WIDENS * h) * foot.wide + 3.4 + 1.4 * Math.sin(s * 0.9);
    const a = s * 1.75;
    o.x = foot.x + foot.lx * k + Math.cos(a) * r;
    o.y = foot.y + h;
    o.z = foot.z + foot.lz * k + Math.sin(a) * r;
    o.a = a;
    return o;
  }
  /** `much` is 1, or less for those who asked for less. */
  draw(w: World, storm: Storm, dt: number, much: number, eye: Vector3, sees: Sees) {
    this.boxes.begin();
    this.drawRound(storm, much, eye, sees);
    this.drawCow(storm, eye, sees);
    this.drawPast(w, storm.foot, dt, much, eye);
    this.boxes.end();
  }
  /** What goes round in it. */
  private drawRound({ s, foot }: Storm, much: number, eye: Vector3, sees: Sees) {
    const { rig } = this.boxes;
    const count = Math.floor(MOST * Math.min(1, foot.force * 1.3) * much);
    for (let i = 0; i < count; i++) {
      const o = OWN[i];
      const big = i < BIG;
      const life = s / o.long + o.late;
      const u = life - Math.floor(life);
      // Up quickly, outward all the while, and back down.
      const top = big ? 6 + o.h * o.h * 46 : 4 + o.h * 62;
      const h = 0.4 + top * 4 * u * (1 - u) * (1.5 - u);
      const lean = leanAt(h);
      const r = ((CORE * 0.8 + WIDENS * h) * (0.8 + o.r * 1.1) + u * u * (4 + 15 * o.r)) * foot.wide;
      const core = CORE * foot.wide + 0.11 * h;
      const q = r / core;
      const a = o.a + ((s * (10.5 / core) * 2) / (1 + q * q)) * (0.8 + 0.3 * o.late);
      const x = foot.x + foot.lx * lean + Math.cos(a) * r;
      const z = foot.z + foot.lz * lean + Math.sin(a) * r;
      const y = foot.y + h;
      const d = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
      if (d > (big ? FAR : NEAR) || h > CLOUD * 0.6 || !sees(x, y, z, 1.5)) continue;
      rig
        .reset()
        .move(x, y, z)
        .ry(-a + s * o.spin * 0.6)
        .rx(s * o.spin)
        .rz(o.a + s * o.spin * 0.4)
        .scale(Math.min(1, u * 9, (1 - u) * 7) * (big ? 1 : 0.55));
      if (big) bigThing(foot.wet, o.n)(rig, o.n);
      else if (foot.wet) rig.box(0.4, 0.4, 0.4, '#eaf7fd');
      else rig.box(0.5, 0.05, 0.34, LEAF[o.n % 5]);
    }
  }
  private drawCow({ s, foot, sinceCow }: Storm, eye: Vector3, sees: Sees) {
    const c = this.cow(foot, sinceCow, at);
    if (!c || !sees(c.x, c.y, c.z, 3)) return;
    this.pose.t = s;
    this.pose.s = s * 5;
    this.pose.far = Math.hypot(c.x - eye.x, c.z - eye.z) > 60 ? 1 : 0;
    this.boxes.rig
      .reset()
      .move(c.x, c.y, c.z)
      .ry(-c.a)
      .rz(0.5 * Math.sin(s * 1.3))
      .rx(0.7 * Math.sin(s * 0.8))
      .ry(s * 0.9);
    cow(this.boxes.rig, this.pose);
  }
  /**
   * Leaves, straw and bits of paper going by, which is how to tell where it is and which way it draws before it is
   * anywhere near.
   */
  private drawPast(w: World, foot: Foot, dt: number, much: number, eye: Vector3) {
    const {
      near,
      wind,
      boxes: { rig },
    } = this;
    windAt(foot, eye.x, eye.y, eye.z, wind);
    this.blown += (Math.min(1, Math.max(0, (wind.v - STIRS) / (FULL - STIRS))) - this.blown) * Math.min(1, dt * 1.5);
    const n = Math.floor(LEAVES * Math.sqrt(this.blown) * much);
    const step = Math.min(dt, 0.05);
    for (let i = 0; i < LEAVES; i++) {
      const o = i * 5;
      if (i >= n) {
        near[o] = NaN;
        continue;
      }
      if (!(
        Math.abs(near[o] - eye.x) < ROOM + 3 &&
        Math.abs(near[o + 2] - eye.z) < ROOM + 3 &&
        Math.abs(near[o + 1] - eye.y) < ROOM
      )) {
        near[o] = eye.x + (Math.random() - 0.5) * 2 * ROOM;
        near[o + 2] = eye.z + (Math.random() - 0.5) * 2 * ROOM;
        near[o + 1] = Math.max(groundAt(w, near[o], near[o + 2]), foot.y - 1) + Math.random() ** 2 * 8 + 0.1;
        near[o + 3] = Math.random() * 9;
        near[o + 4] = 0;
      }
      windAt(foot, near[o], near[o + 1], near[o + 2], wind);
      // They flutter: up and down, and never quite as fast as the wind.
      near[o + 3] += step * (2 + wind.v * 0.5);
      near[o + 4] = Math.min(1, near[o + 4] + step * 3);
      const x = (near[o] += wind.x * 0.8 * step);
      const z = (near[o + 2] += wind.z * 0.8 * step);
      const floor = groundAt(w, x, z);
      const y = (near[o + 1] = Math.max(
        floor + 0.06,
        near[o + 1] + (wind.y * 0.45 + 1.1 * Math.sin(near[o + 3]) - 0.5) * step,
      ));
      if (floor > y + 1.5) {
        near[o] = NaN;
        continue;
      }
      const s = near[o + 4] * (0.12 + (i % 4) * 0.035);
      rig
        .reset()
        .move(x, y, z)
        .ry(near[o + 3] * 0.7 + i)
        .rx(near[o + 3])
        .box(s * 1.5, 0.02, s, i % 9 === 0 ? '#f3efe2' : LEAF[i % 5]);
    }
  }
  dispose() {
    this.mesh.removeFromParent();
    this.boxes.dispose();
  }
}
const at = { x: 0, y: 0, z: 0, a: 0 };
