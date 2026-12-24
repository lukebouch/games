// The shadows of the balloons: round ones with a hard edge, laid over the land as it rises and falls.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, MeshBasicMaterial } from 'three';
import { groundAt } from '../../paintball/world.ts';
import { sunk } from '../../paintball/shading.ts';

type World = Parameters<typeof groundAt>[0];
/** The most of them, the points round each of its rings, and how far out those are. */
const MOST = 32, ROUND = 24, RINGS = [0.35, 0.7, 1] as const, EACH = 1 + ROUND * RINGS.length;

export class Shades {
  readonly mesh: Mesh<BufferGeometry, MeshBasicMaterial>;
  private readonly at = new BufferAttribute(new Float32Array(MOST * EACH * 3), 3); private n = 0; private readonly tris: number;
  constructor() {
    const g = new BufferGeometry(), index: number[] = [];
    for (let n = 0; n < MOST; n++) for (let i = 0; i < ROUND; i++) {
      const o = n * EACH, p = (ring: number, i: number) => o + 1 + ring * ROUND + i % ROUND;
      index.push(o, p(0, i + 1), p(0, i)); for (let k = 1; k < RINGS.length; k++) index.push(p(k - 1, i), p(k - 1, i + 1), p(k, i), p(k, i), p(k - 1, i + 1), p(k, i + 1));
    }
    this.tris = index.length / MOST; this.at.setUsage(DynamicDrawUsage); g.setAttribute('position', this.at); g.setIndex(index);
    this.mesh = new Mesh(g, sunk(new MeshBasicMaterial({ color: '#143a4a', transparent: true, opacity: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }))); this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  begin() { this.n = 0; }
  add(w: World, x: number, z: number, wide: number) {
    if (this.n >= MOST) return;
    let o = this.n++ * EACH; const { at } = this, put = (x: number, z: number) => at.setXYZ(o++, x, Math.max(-0.55, groundAt(w, x, z)) + 0.05, z);
    put(x, z); for (const r of RINGS) for (let i = 0; i < ROUND; i++) { const a = i / ROUND * Math.PI * 2; put(x + Math.sin(a) * r * wide, z + Math.cos(a) * r * wide); }
  }
  end() {
    this.mesh.visible = this.n > 0; if (!this.n) return;
    this.mesh.geometry.setDrawRange(0, this.n * this.tris); this.at.clearUpdateRanges(); this.at.addUpdateRange(0, this.n * EACH * 3); this.at.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
