// What a bolt of lightning looks like. When and where one strikes is in bolt.ts.
import { BoxGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3, type Scene } from 'three';
import { hash } from '../../../engine/kit.ts';
import type { Bolt } from './bolt.ts';
import type { Shelter } from './roofs.ts';

const UP = new Vector3(0, 1, 0);
/** The most rods it is made of, and how high up it begins, in metres. */
const PARTS = 34;
const TOP = 330;
/** The bolt itself and its branches: in how many steps they go, how thick they are and how far they stray, in metres. */
type Look = { steps: number; thick: number; spread: number };
const STEM: Look = { steps: 14, thick: 1.5, spread: 13 };
const BRANCH: Look = { steps: 7, thick: 0.8, spread: 9 };
type Spot = { x: number; z: number };
/**
 * The bolt itself: a jagged line of square rods from the cloud to whatever stands tallest where it strikes, with two
 * branches that come to nothing.
 */
export class Rod {
  private readonly mesh = new InstancedMesh(
    new BoxGeometry(1, 1, 1),
    new MeshBasicMaterial({ color: '#f4f0ff', fog: false, transparent: true }),
    PARTS,
  );
  private drawn = -1;
  private n = 0;
  private readonly a = new Vector3();
  private readonly b = new Vector3();
  private readonly way = new Vector3();
  private readonly q = new Quaternion();
  private readonly m = new Matrix4();
  private readonly size = new Vector3();
  constructor(scene: Scene) {
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  private rod(thick: number) {
    if (this.n >= PARTS) return;
    this.way.subVectors(this.b, this.a);
    const l = this.way.length();
    this.q.setFromUnitVectors(UP, this.way.normalize());
    this.mesh.setMatrixAt(
      this.n++,
      this.m.compose(
        this.a.clone().addScaledVector(this.way, l / 2),
        this.q,
        this.size.set(thick, l + thick * 0.6, thick),
      ),
    );
  }
  /** From `from` down to the height `foot`, and to `to` if it goes anywhere. The same for the same `seed`. */
  private line(seed: number, from: Spot & { y: number }, foot: number, look: Look, to: Spot | null) {
    const { x, y, z } = from;
    const { steps, thick, spread } = look;
    this.a.set(x, y, z);
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      const loose = to ? 1 - u : 1;
      const cx = to ? x + (to.x - x) * u : x + spread * i * (hash(seed, 9, 510) - 0.5) * 1.6;
      const cz = to ? z + (to.z - z) * u : z + spread * i * (hash(seed, 8, 511) - 0.5) * 1.6;
      this.b.set(
        cx + (hash(seed, i, 512) - 0.5) * spread * 2 * loose,
        y + (foot - y) * u,
        cz + (hash(seed, i, 513) - 0.5) * spread * 2 * loose,
      );
      this.rod(thick * (to ? 1 : 1 - 0.7 * u));
      this.a.copy(this.b);
    }
  }
  /** `bright` is from 0, when there is none to see, to 1. */
  show(bolt: Bolt | null, bright: number, roof: Shelter) {
    this.mesh.visible = !!bolt && bright > 0.05;
    if (!bolt || !this.mesh.visible) return;
    (this.mesh.material as MeshBasicMaterial).opacity = Math.min(1, bright * 1.6);
    if (this.drawn === bolt.n) return;
    this.drawn = bolt.n;
    this.n = 0;
    const { n, x, z } = bolt;
    const foot = roof.at(x, z);
    const sx = x + (hash(n, 5, 505) - 0.5) * 90;
    const sz = z + (hash(n, 6, 506) - 0.5) * 90;
    this.line(n, { x: sx, y: TOP, z: sz }, foot, STEM, bolt);
    for (const k of [1, 2]) {
      const u = 0.25 + 0.3 * k * hash(n, k, 507);
      const y = TOP + (foot - TOP) * u;
      const from = { x: sx + (x - sx) * u, y, z: sz + (z - sz) * u };
      this.line(n * 7 + k, from, y - 70 - 50 * hash(n, k, 508), BRANCH, null);
    }
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
