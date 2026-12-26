// What comes down out of the sky, and what blows about: rain, snow, leaves and petals. Each is a crowd of small boxes
// in the air round whoever looks, moved along by the clock and the wind and put back in on the far side as they go by.
// Roofs keep them off, so it is dry indoors.
import {
  BoxGeometry,
  Color,
  DynamicDrawUsage,
  InstancedMesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  type Scene,
  Vector3,
} from 'three';
import type { Shelter } from './roofs.ts';
import { DOWNWIND } from './today.ts';

export type Kind = 'rain' | 'snow' | 'leaves' | 'petals';
type Sort = {
  /** The most there are, how far off they go to each side, and how far up and down. */
  most: number;
  reach: number;
  up: number;
  down: number;
  /** How fast they fall, and how much of the wind they go along with, in metres a second. */
  fall: number;
  blown: number;
  size: readonly [number, number, number];
  colours: readonly string[] | null;
  opacity: number;
};
const SORTS: Readonly<Record<Kind, Sort>> = {
  rain: {
    most: 1100,
    reach: 17,
    up: 9,
    down: 9,
    fall: 17,
    blown: 1.6,
    size: [0.012, 0.56, 0.012],
    colours: null,
    opacity: 0.4,
  },
  snow: {
    most: 1500,
    reach: 19,
    up: 10,
    down: 9,
    fall: 1.5,
    blown: 2.1,
    size: [0.05, 0.05, 0.05],
    colours: null,
    opacity: 0.95,
  },
  leaves: {
    most: 170,
    reach: 24,
    up: 9,
    down: 9,
    fall: 1.1,
    blown: 2.3,
    size: [0.17, 0.025, 0.12],
    colours: ['#d9512a', '#ee8a30', '#f3bb42', '#c23a26', '#cdbf4c', '#e56d2b'],
    opacity: 1,
  },
  petals: {
    most: 240,
    reach: 20,
    up: 8,
    down: 8,
    fall: 0.8,
    blown: 1.7,
    size: [0.075, 0.015, 0.06],
    colours: ['#f7a8c4', '#fbc4d6', '#ffdde8', '#fff0f4'],
    opacity: 1,
  },
};
/** Nothing is drawn nearer than this, in metres. */
const NEAR = 1.7;
/** Seconds a drop is seen where it hits. */
const SPLASH = 0.11;
/** How much each wavers on the way down, in metres a second. */
const WAVERS: Readonly<Record<Kind, number>> = { rain: 0, snow: 0.45, leaves: 1.1, petals: 1.1 };

export class Falling {
  readonly mesh: InstancedMesh;
  private readonly sort: Sort;
  private readonly kind: Kind;
  /** Where each is, for rain how long ago it hit, or below 0 while it still falls, and a number of its own, 0 to 1. */
  private readonly at: Float32Array;
  private readonly hit: Float32Array;
  private readonly own: Float32Array;
  /** Whether they are thin and turn over, and how much they waver on the way down, in metres a second. */
  private readonly flat: boolean;
  private readonly waver: number;
  private t = 0;
  /** What is the same for all of them in one frame: the gust, where they come in and go out, and how rain leans. */
  private readonly now = {
    dt: 0,
    eye: new Vector3(),
    gustX: 0,
    gustZ: 0,
    top: 0,
    foot: 0,
    leanX: 0,
    leanZ: 0,
  };
  /** Where the one being moved is, more finely than `at` can keep it. */
  private x = 0;
  private y = 0;
  private z = 0;
  constructor(kind: Kind, scene: Scene) {
    const s = (this.sort = SORTS[kind]);
    const m = s.most;
    this.kind = kind;
    this.flat = kind === 'leaves' || kind === 'petals';
    this.waver = WAVERS[kind];
    const how = { transparent: s.opacity < 1, opacity: s.opacity, depthWrite: s.opacity === 1 };
    this.mesh = new InstancedMesh(
      new BoxGeometry(...s.size),
      s.colours ? new MeshLambertMaterial(how) : new MeshBasicMaterial(how),
      m,
    );
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.visible = false;
    this.mesh.renderOrder = 3;
    this.at = new Float32Array(m * 3);
    this.hit = new Float32Array(m).fill(-1);
    this.own = new Float32Array(m);
    const c = new Color();
    const M = this.mesh.instanceMatrix.array as Float32Array;
    for (let i = 0; i < m; i++) {
      for (let k = 0; k < 3; k++) this.at[i * 3 + k] = (Math.random() - 0.5) * 2 * s.reach;
      this.own[i] = Math.random();
      M[i * 16] = M[i * 16 + 5] = M[i * 16 + 10] = M[i * 16 + 15] = 1;
      if (s.colours) this.mesh.setColorAt(i, c.set(s.colours[i % s.colours.length]));
    }
    scene.add(this.mesh);
  }
  /** Rain and snow are lit by the whole sky, so they take their colour from it. */
  tint(c: Color) {
    (this.mesh.material as MeshBasicMaterial).color.copy(c);
  }
  /**
   * `much` of them, 0 to 1, round `eye`, in a wind that blows `wind` times as hard as a breeze. `dry` is a place they
   * stay out of.
   */
  step(
    dt: number,
    much: number,
    eye: Vector3,
    wind: number,
    roof: Shelter,
    dry: ((x: number, y: number, z: number) => boolean) | null,
  ) {
    const { sort: s, at, hit, now } = this;
    const n = Math.round(s.most * Math.min(1, much));
    this.mesh.visible = n > 0;
    this.mesh.count = n;
    if (!n) return;
    this.t += dt;
    const { t } = this;
    const gust = 1 + 0.45 * Math.sin(t * 0.7) * Math.sin(t * 0.23 + 1);
    const vx = DOWNWIND[0] * s.blown * wind;
    const vz = DOWNWIND[1] * s.blown * wind;
    now.dt = dt;
    now.eye = eye;
    now.gustX = vx * gust;
    now.gustZ = vz * gust;
    now.top = eye.y + s.up;
    now.foot = eye.y - s.down;
    now.leanX = -vx / s.fall;
    now.leanZ = -vz / s.fall;
    const M = this.mesh.instanceMatrix.array as Float32Array;
    for (let i = 0; i < n; i++) {
      const o = i * 3;
      this.x = at[o];
      this.y = at[o + 1];
      this.z = at[o + 2];
      if (hit[i] >= 0) this.splash(i);
      else this.fall(i);
      const x = (this.x = around(this.x, eye.x, s.reach));
      const z = (this.z = around(this.z, eye.z, s.reach));
      const shows = hit[i] >= 0 || this.land(i, roof.at(x, z));
      const { y } = this;
      at[o] = x;
      at[o + 1] = y;
      at[o + 2] = z;
      // One right in front of the eye would only be a smear.
      const by = (x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2;
      const size = shows && by >= NEAR * NEAR && !dry?.(x, y, z) ? 1 : 0;
      const q = i * 16;
      if (this.kind === 'rain') this.streak(M, q, i, size);
      else if (this.flat) this.tumble(M, q, i, size);
      else M[q] = M[q + 5] = M[q + 10] = size * (0.6 + 0.8 * this.own[i]);
      M[q + 12] = x;
      M[q + 13] = y;
      M[q + 14] = z;
    }
    const a = this.mesh.instanceMatrix;
    a.clearUpdateRanges();
    a.addUpdateRange(0, n * 16);
    a.needsUpdate = true;
  }
  private speedOf(i: number) {
    return this.sort.fall * (0.75 + 0.5 * this.own[i]);
  }
  /** One that has hit something: seen there for a moment, and then put back somewhere at the top. */
  private splash(i: number) {
    const { now, hit } = this;
    hit[i] += now.dt;
    if (hit[i] <= SPLASH) return;
    hit[i] = -1;
    this.y = now.top - Math.random() * 2;
    this.x = now.eye.x + (Math.random() - 0.5) * 2 * this.sort.reach;
    this.z = now.eye.z + (Math.random() - 0.5) * 2 * this.sort.reach;
  }
  /** Down and along with the wind. Snow and leaves waver on the way, each in its own time. */
  private fall(i: number) {
    const { now, t, flat, waver } = this;
    const mine = this.own[i];
    const a = t * (1.3 + mine) + mine * 40;
    this.x += (now.gustX * (0.7 + 0.6 * mine) + waver * Math.sin(a)) * now.dt;
    this.z += (now.gustZ * (0.7 + 0.6 * mine) + waver * Math.cos(a * 0.83)) * now.dt;
    this.y -= this.speedOf(i) * (flat ? 0.6 + 0.8 * Math.max(0, Math.sin(a * 1.7)) : 1) * now.dt;
  }
  /** Stops it on whatever is there, `over` metres up, or brings it in again at the top. Whether it shows. */
  private land(i: number, over: number): boolean {
    const { top, foot, dt } = this.now;
    const { y } = this;
    if (y >= over) {
      const high = top - foot;
      if (y < foot || y > top + 4) this.y = foot + ((((y - foot) % high) + high) % high);
      return true;
    }
    if (this.kind === 'rain' && y > over - this.speedOf(i) * dt * 2 && over > foot) {
      this.hit[i] = 0;
      this.y = over + 0.02;
      return true;
    }
    // Whatever came in under a roof from the side is out of sight until it is put back at the top.
    if (y < foot || y < over - 6) this.y = top - Math.random() * 3;
    return false;
  }
  /** Rain lies along the way it goes, and spreads out flat where it hits. */
  private streak(M: Float32Array, q: number, i: number, size: number) {
    const since = this.hit[i];
    const wet = since >= 0;
    // It leans over as a whole, which makes it no thicker.
    M[q] = M[q + 10] = wet ? (4 + 40 * since) * size : size;
    M[q + 4] = wet ? 0 : this.now.leanX * size;
    M[q + 5] = wet ? 0.03 * size : size;
    M[q + 6] = wet ? 0 : this.now.leanZ * size;
  }
  /** Leaves and petals turn over and over. */
  private tumble(M: Float32Array, q: number, i: number, size: number) {
    const { t } = this;
    const mine = this.own[i];
    const yaw = mine * 6.28 + t * (mine - 0.5) * 3;
    const roll = t * (2 + 2 * mine) + mine * 30;
    const sy = Math.sin(yaw);
    const cy = Math.cos(yaw);
    const sr = Math.sin(roll) * size;
    const cr = Math.cos(roll) * size;
    M[q] = cy * cr;
    M[q + 1] = sr;
    M[q + 2] = -sy * cr;
    M[q + 4] = -cy * sr;
    M[q + 5] = cr;
    M[q + 6] = sy * sr;
    M[q + 8] = sy * size;
    M[q + 9] = 0;
    M[q + 10] = cy * size;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshBasicMaterial).dispose();
    this.mesh.dispose();
  }
}

/** One that has gone further than `reach` from `mid` comes in again from the other side. */
function around(at: number, mid: number, reach: number): number {
  if (at < mid - reach) return at + 2 * reach * Math.ceil((mid - reach - at) / (2 * reach));
  if (at > mid + reach) return at - 2 * reach * Math.ceil((at - mid - reach) / (2 * reach));
  return at;
}
