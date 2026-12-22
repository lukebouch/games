// Lightning, by the match's clock: everyone sees the same bolt come down in the same place at the same moment. It is only to look at, and hurts nobody.
import { BoxGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3, type Scene } from 'three';
import { hash } from '../../paintball/kit.ts';
import { ticks } from '../../paintball/rules.ts';
import type { Shelter } from './falling.ts';

/** There is a chance of a bolt once in each this many ticks, somewhere in the first part of them. */
const EVERY = ticks(5.5);
export type Bolt = { /** Which chance it was, for whoever needs another number of its own. */ n: number; /** The tick it strikes at. */ at: number; x: number; z: number };
/** The last bolt before a tick, or null if the last chance came to nothing. `storm` is how close the storm is, 0 to 1, and it strikes in a field of `w` by `d`, and round it. `was` is the last one asked for, which is given back while it is still that one. */
export function boltAt(tick: number, storm: number, w: number, d: number, was: Bolt | null = null): Bolt | null {
  const n = Math.floor(tick / EVERY), at = n * EVERY + Math.floor(hash(n, 1, 501) * EVERY * 0.6);
  if (tick < at || hash(n, 2, 502) > storm * 0.85) return null;
  if (was?.n === n) return was;
  return { n, at, x: (hash(n, 3, 503) - 0.5) * w * 1.15, z: (hash(n, 4, 504) - 0.5) * d * 1.15 };
}
/** How bright the sky is lit, `s` seconds after a bolt: it strikes, and once more just after, then fades. Never more than two flashes a second, and for those who asked for less motion one slow glow. */
export function flash(s: number, calm: boolean) {
  if (s < 0 || s > 1.2) return 0;
  if (calm) return 0.22 * Math.min(1, s / 0.25) * Math.max(0, 1 - s / 1.2);
  const first = Math.exp(-s * 13), again = s > 0.17 ? 0.75 * Math.exp(-(s - 0.17) * 5.5) : 0;
  return Math.max(first, again);
}

const UP = new Vector3(0, 1, 0), PARTS = 34, TOP = 330;
/** The bolt itself: a jagged line of square rods from the cloud to whatever stands tallest where it strikes, with two branches that come to nothing. */
export class Rod {
  private readonly mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ color: '#f4f0ff', fog: false, transparent: true }), PARTS);
  private drawn = -1; private n = 0;
  private readonly a = new Vector3(); private readonly b = new Vector3(); private readonly way = new Vector3(); private readonly q = new Quaternion(); private readonly m = new Matrix4(); private readonly size = new Vector3();
  constructor(scene: Scene) { this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh); }
  private rod(thick: number) {
    if (this.n >= PARTS) return;
    this.way.subVectors(this.b, this.a); const l = this.way.length();
    this.q.setFromUnitVectors(UP, this.way.normalize());
    this.mesh.setMatrixAt(this.n++, this.m.compose(this.a.clone().addScaledVector(this.way, l / 2), this.q, this.size.set(thick, l + thick * 0.6, thick)));
  }
  /** From high up down to `foot`, `thick` metres across. The same for the same `seed`. */
  private line(seed: number, x: number, y: number, z: number, foot: number, steps: number, thick: number, spread: number, to: { x: number; z: number } | null) {
    this.a.set(x, y, z);
    for (let i = 1; i <= steps; i++) {
      const u = i / steps, loose = to ? 1 - u : 1;
      const cx = to ? x + (to.x - x) * u : x + spread * i * (hash(seed, 9, 510) - 0.5) * 1.6, cz = to ? z + (to.z - z) * u : z + spread * i * (hash(seed, 8, 511) - 0.5) * 1.6;
      this.b.set(cx + (hash(seed, i, 512) - 0.5) * spread * 2 * loose, y + (foot - y) * u, cz + (hash(seed, i, 513) - 0.5) * spread * 2 * loose);
      this.rod(thick * (to ? 1 : 1 - 0.7 * u)); this.a.copy(this.b);
    }
  }
  /** `bright` is from 0, when there is none to see, to 1. */
  show(bolt: Bolt | null, bright: number, roof: Shelter) {
    this.mesh.visible = !!bolt && bright > 0.05;
    if (!bolt || !this.mesh.visible) return;
    (this.mesh.material as MeshBasicMaterial).opacity = Math.min(1, bright * 1.6);
    if (this.drawn === bolt.n) return;
    this.drawn = bolt.n; this.n = 0;
    const { n, x, z } = bolt, foot = roof.at(x, z), sx = x + (hash(n, 5, 505) - 0.5) * 90, sz = z + (hash(n, 6, 506) - 0.5) * 90;
    this.line(n, sx, TOP, sz, foot, 14, 1.5, 13, { x, z });
    for (const k of [1, 2]) { const u = 0.25 + 0.3 * k * hash(n, k, 507), y = TOP + (foot - TOP) * u; this.line(n * 7 + k, sx + (x - sx) * u, y, sz + (z - sz) * u, y - 70 - 50 * hash(n, k, 508), 7, 0.8, 9, null); }
    this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true;
  }
}
