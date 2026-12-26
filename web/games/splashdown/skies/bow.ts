// A rainbow: six flat stripes of ink, straight across from the sun as a real one is, so that it is never any nearer.
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
  type Scene,
} from 'three';
import type { World } from '../../../engine/world.ts';

const BANDS = ['#8a4fff', '#4a6cff', '#35b8ff', '#3fe08a', '#f4ee5a', '#ff9d3c', '#ff4b4b'];
/**
 * How far off it is drawn, in metres, how wide it opens from its middle, in radians, how wide it is, and how many
 * blocks it is built of.
 */
const FAR = 900;
const OPEN = 0.7;
const WIDE = 0.075;
const BLOCKS = 72;
const AHEAD = new Vector3(0, 0, -1);

export class Bow {
  private readonly mesh: Mesh<BufferGeometry, MeshBasicMaterial>;
  private readonly q = new Quaternion();
  private readonly way = new Vector3();
  constructor(scene: Scene) {
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const c = new Color();
    for (let i = 0; i < BLOCKS; i++) {
      for (let k = 0; k < BANDS.length; k++) {
        const from = pos.length / 3;
        const r = (n: number) => FAR * Math.tan(OPEN + WIDE * (n / BANDS.length - 0.5));
        c.set(BANDS[k]);
        for (const [a, n] of [
          [i, k],
          [i + 1, k],
          [i + 1, k + 1],
          [i, k + 1],
        ]) {
          const t = (a / BLOCKS) * Math.PI * 2;
          pos.push(Math.cos(t) * r(n), Math.sin(t) * r(n), -FAR);
          col.push(c.r, c.g, c.b);
        }
        idx.push(from, from + 1, from + 2, from, from + 2, from + 3);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    this.mesh = new Mesh(
      g,
      new MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        fog: false,
        side: 2,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 2;
    scene.add(this.mesh);
  }
  /** `bright` from 0 to 1, seen from `eye` with the sun toward `sun`. */
  show(eye: Vector3, sun: World['sun'], bright: number) {
    this.mesh.visible = bright > 0.01;
    if (!this.mesh.visible) return;
    this.mesh.material.opacity = bright * 0.55;
    this.mesh.position.copy(eye);
    this.mesh.quaternion.copy(this.q.setFromUnitVectors(AHEAD, this.way.set(-sun[0], -sun[1], -sun[2])));
  }
}
