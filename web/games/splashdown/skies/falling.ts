// What comes down out of the sky, and what blows about: rain, snow, leaves and petals. Each is a crowd of paper flecks in the air round whoever looks,
// moved along by the clock and the wind and put back in on the far side as they go by. Roofs keep them off, so it is dry indoors.
import { BoxGeometry, BufferAttribute, type BufferGeometry, Color, DoubleSide, DynamicDrawUsage, InstancedMesh, MeshBasicMaterial, MeshLambertMaterial, OctahedronGeometry, type Scene, Shape, ShapeGeometry, type Vector3 } from 'three';
import { lit } from '../../../engine/shading.ts';
import type { World } from '../../../engine/world.ts';
import { roofs } from './dress.ts';
import { DOWNWIND } from './today.ts';

export type Kind = 'rain' | 'snow' | 'leaves' | 'petals';
type Sort = {
  /** The most there are, how far off they go to each side, and how far up and down. */
  most: number; reach: number; up: number; down: number;
  /** How fast they fall, and how much of the wind they go along with, in metres a second. */
  fall: number; blown: number;
  size: readonly [number, number, number]; colours: readonly string[] | null; opacity: number;
};
const SORTS: Readonly<Record<Kind, Sort>> = {
  rain: { most: 1100, reach: 17, up: 9, down: 9, fall: 17, blown: 1.6, size: [0.014, 0.8, 0.014], colours: null, opacity: 0.62 },
  snow: { most: 1500, reach: 19, up: 10, down: 9, fall: 1.5, blown: 2.1, size: [0.036, 0.05, 0.036], colours: null, opacity: 1 },
  leaves: { most: 170, reach: 24, up: 9, down: 9, fall: 1.1, blown: 2.3, size: [0.2, 1, 0.13], colours: ['#ee8a30', '#f3bb42', '#c8703a', '#f0a02c', '#f3bb42', '#ee8a30'], opacity: 1 },
  petals: { most: 240, reach: 20, up: 8, down: 8, fall: 0.8, blown: 1.7, size: [0.085, 1, 0.07], colours: ['#f7a8c4', '#fbc4d6', '#fff0f4', '#f7a8c4'], opacity: 1 },
};
/** Nothing is drawn nearer than this, in metres. */
const NEAR = 1.7;
/** Seconds a drop is seen where it hits. */
const SPLASH = 0.11;

/** The top of everything the rain could land on, over each metre of ground. */
export class Shelter {
  private readonly top: Float32Array; private readonly w: number; private readonly d: number;
  constructor(w: World) { this.top = roofs(w); this.w = w.w; this.d = w.d; }
  /** Out over the sea, that is the water. */
  at(x: number, z: number) {
    const cx = Math.floor(x + this.w / 2), cz = Math.floor(z + this.d / 2);
    return cx < 0 || cz < 0 || cx >= this.w || cz >= this.d ? 0 : Math.max(0, this.top[cz * this.w + cx]);
  }
}

/** Rain is a stroke, snow a cut gem, and a leaf is pointed at both ends where a petal is round at one and has a nick in it. */
function cut(kind: Kind, [w, h, d]: Sort['size']): BufferGeometry {
  if (kind === 'rain') return new BoxGeometry(w, h, d);
  if (kind === 'snow') return new OctahedronGeometry(1).scale(w, h, d);
  const s = new Shape(); s.moveTo(-0.5, 0);
  if (kind === 'leaves') { s.quadraticCurveTo(-0.1, 0.55, 0.5, 0); s.quadraticCurveTo(-0.1, -0.55, -0.5, 0); }
  else { s.bezierCurveTo(-0.2, 0.5, 0.3, 0.6, 0.5, 0.18); s.lineTo(0.36, 0); s.lineTo(0.5, -0.18); s.bezierCurveTo(0.3, -0.6, -0.2, -0.5, -0.5, 0); }
  const g = new ShapeGeometry(s, 3).rotateX(-Math.PI / 2).scale(w, 1, d);
  g.setAttribute('light', new BufferAttribute(new Float32Array(g.getAttribute('position').count * 4).fill(1), 4));
  return g;
}

export class Falling {
  readonly mesh: InstancedMesh;
  private readonly sort: Sort; private readonly kind: Kind;
  /** Where each is, and for rain how long ago it hit, or below 0 while it still falls. */
  private readonly at: Float32Array; private readonly hit: Float32Array; private readonly own: Float32Array;
  private t = 0;
  constructor(kind: Kind, scene: Scene) {
    const s = this.sort = SORTS[kind], m = s.most;
    this.kind = kind;
    const how = { transparent: s.opacity < 1, opacity: s.opacity, depthWrite: s.opacity === 1 };
    this.mesh = new InstancedMesh(cut(kind, s.size), s.colours ? lit(new MeshLambertMaterial({ side: DoubleSide })) : new MeshBasicMaterial({ ...how, fog: false }), m);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.visible = false; this.mesh.renderOrder = 3;
    this.at = new Float32Array(m * 3); this.hit = new Float32Array(m).fill(-1); this.own = new Float32Array(m);
    const c = new Color(), M = this.mesh.instanceMatrix.array as Float32Array;
    for (let i = 0; i < m; i++) {
      for (let k = 0; k < 3; k++) this.at[i * 3 + k] = (Math.random() - 0.5) * 2 * s.reach;
      this.own[i] = Math.random(); M[i * 16] = M[i * 16 + 5] = M[i * 16 + 10] = M[i * 16 + 15] = 1;
      if (s.colours) this.mesh.setColorAt(i, c.set(s.colours[i % s.colours.length]));
    }
    scene.add(this.mesh);
  }
  /** Rain and snow are printed in the palest ink of the day. */
  tint(c: Color) { (this.mesh.material as MeshBasicMaterial).color.copy(c); }
  /** `much` of them, 0 to 1, round `eye`, in a wind that blows `wind` times as hard as a breeze. `dry` is a place they stay out of. */
  step(dt: number, much: number, eye: Vector3, wind: number, roof: Shelter, dry: ((x: number, y: number, z: number) => boolean) | null) {
    const { sort: s, at, hit, own, kind } = this, n = Math.round(s.most * Math.min(1, much));
    this.mesh.visible = n > 0; this.mesh.count = n;
    if (!n) return;
    this.t += dt;
    const M = this.mesh.instanceMatrix.array as Float32Array, t = this.t, R = s.reach, rain = kind === 'rain', flat = kind === 'leaves' || kind === 'petals';
    const vx = DOWNWIND[0] * s.blown * wind, vz = DOWNWIND[1] * s.blown * wind, gust = 1 + 0.45 * Math.sin(t * 0.7) * Math.sin(t * 0.23 + 1), top = eye.y + s.up, foot = eye.y - s.down;
    // Rain lies along the way it goes.
    const lx = rain ? -vx / s.fall : 0, lz = rain ? -vz / s.fall : 0;
    for (let i = 0; i < n; i++) {
      const o = i * 3, q = i * 16, mine = own[i], fall = s.fall * (0.75 + 0.5 * mine);
      let x = at[o], y = at[o + 1], z = at[o + 2], size = 1;
      if (hit[i] >= 0) {
        hit[i] += dt;
        if (hit[i] > SPLASH) { hit[i] = -1; y = top - Math.random() * 2; x = eye.x + (Math.random() - 0.5) * 2 * R; z = eye.z + (Math.random() - 0.5) * 2 * R; }
      } else {
        // Snow and leaves waver on the way down, each in its own time.
        const a = t * (1.3 + mine) + mine * 40, w = rain ? 0 : flat ? 1.1 : 0.45;
        x += (vx * gust * (0.7 + 0.6 * mine) + w * Math.sin(a)) * dt; z += (vz * gust * (0.7 + 0.6 * mine) + w * Math.cos(a * 0.83)) * dt;
        y -= fall * (flat ? 0.6 + 0.8 * Math.max(0, Math.sin(a * 1.7)) : 1) * dt;
      }
      if (x < eye.x - R) x += 2 * R * Math.ceil((eye.x - R - x) / (2 * R)); else if (x > eye.x + R) x -= 2 * R * Math.ceil((x - eye.x - R) / (2 * R));
      if (z < eye.z - R) z += 2 * R * Math.ceil((eye.z - R - z) / (2 * R)); else if (z > eye.z + R) z -= 2 * R * Math.ceil((z - eye.z - R) / (2 * R));
      const over = roof.at(x, z);
      if (hit[i] < 0) {
        if (y < over) {
          if (rain && y > over - fall * dt * 2 && over > foot) { hit[i] = 0; y = over + 0.02; }
          // Whatever came in under a roof from the side is out of sight until it is put back at the top.
          else { size = 0; if (y < foot || y < over - 6) y = top - Math.random() * 3; }
        } else if (y < foot || y > top + 4) y = foot + ((y - foot) % (top - foot) + (top - foot)) % (top - foot);
      }
      at[o] = x; at[o + 1] = y; at[o + 2] = z;
      // One right in front of the eye would only be a smear.
      const by = (x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2;
      if (by < NEAR * NEAR || dry?.(x, y, z)) size = 0;
      if (rain) {
        const wet = hit[i] >= 0, wide = wet ? (4 + 40 * hit[i]) * size : size;
        // It leans over as a whole, which makes it no thicker.
        M[q] = M[q + 10] = wide; M[q + 4] = wet ? 0 : lx * size; M[q + 5] = wet ? 0.03 * size : size; M[q + 6] = wet ? 0 : lz * size;
      } else if (flat) {
        const yaw = mine * 6.28 + t * (mine - 0.5) * 3, roll = t * (2 + 2 * mine) + mine * 30, sy = Math.sin(yaw), cy = Math.cos(yaw), sr = Math.sin(roll) * size, cr = Math.cos(roll) * size;
        M[q] = cy * cr; M[q + 1] = sr; M[q + 2] = -sy * cr; M[q + 4] = -cy * sr; M[q + 5] = cr; M[q + 6] = sy * sr; M[q + 8] = sy * size; M[q + 9] = 0; M[q + 10] = cy * size;
      } else M[q] = M[q + 5] = M[q + 10] = size * (0.6 + 0.8 * mine);
      M[q + 12] = x; M[q + 13] = y; M[q + 14] = z;
    }
    const a = this.mesh.instanceMatrix; a.clearUpdateRanges(); a.addUpdateRange(0, n * 16); a.needsUpdate = true;
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as MeshBasicMaterial).dispose(); this.mesh.dispose(); }
}
