// The cloud that covers the whole sky on a dull day: a rough ceiling of big blocks a little higher than the plane
// flies, going slowly by with the wind.
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  type Scene,
  type Vector3,
} from 'three';
import { hash } from '../../../engine/kit.ts';

/** How high it is, in metres, how big its blocks are, and how many of them there are before it all comes again. */
const HIGH = 318;
const CELL = 62;
const ROUND = 18;
/** How far it reaches to each side, in blocks. */
const REACH = 21;
/** How low each block hangs, 0 to 1, the same again every ROUND blocks. */
const hang = (x: number, z: number) => {
  const at = (n: number, step: number) => {
    const g = ROUND / step;
    const fx = (((x % ROUND) + ROUND) % ROUND) / step;
    const fz = (((z % ROUND) + ROUND) % ROUND) / step;
    const x0 = Math.floor(fx);
    const z0 = Math.floor(fz);
    const u = fx - x0;
    const v = fz - z0;
    const h = (a: number, b: number) => hash(a % g, b % g, n);
    return (h(x0, z0) * (1 - u) + h(x0 + 1, z0) * u) * (1 - v) + (h(x0, z0 + 1) * (1 - u) + h(x0 + 1, z0 + 1) * u) * v;
  };
  return 0.6 * at(521, 6) + 0.4 * at(522, 2);
};
const shades = new Color();

export class Deck {
  private readonly mesh: Mesh<BufferGeometry, MeshBasicMaterial>;
  constructor(scene: Scene) {
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const quad = (p: number[][], c: number) => {
      const n = pos.length / 3;
      for (const v of p) {
        pos.push(...v);
        col.push(c, c, c);
      }
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    };
    const low = (x: number, z: number) => -Math.round(hang(x, z) * 7) * 8;
    for (let z = -REACH; z < REACH; z++) {
      for (let x = -REACH; x < REACH; x++) {
        if (Math.hypot(x + 0.5, z + 0.5) > REACH) continue;
        const y = low(x, z);
        const x0 = x * CELL;
        const x1 = x0 + CELL;
        const z0 = z * CELL;
        const z1 = z0 + CELL;
        // What hangs lowest is darkest.
        const c = 1 + (y / 56) * 0.42;
        quad(
          [
            [x0, y, z0],
            [x1, y, z0],
            [x1, y, z1],
            [x0, y, z1],
          ],
          c,
        );
        for (const [dx, dz, a, b] of [
          [1, 0, [x1, z0], [x1, z1]],
          [-1, 0, [x0, z1], [x0, z0]],
          [0, 1, [x1, z1], [x0, z1]],
          [0, -1, [x0, z0], [x1, z0]],
        ] as const) {
          const up = low(x + dx, z + dz);
          if (up > y)
            quad(
              [
                [a[0], y, a[1]],
                [a[0], up, a[1]],
                [b[0], up, b[1]],
                [b[0], y, b[1]],
              ],
              c + (dx ? 0.05 : 0.1),
            );
        }
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    this.mesh = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, transparent: true, side: 2 }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
  }
  /** `whole` is from 0, when there is none of it, to 1, when none of the sky shows. */
  show(eye: Vector3, whole: number, shade: Color, cream: Color, drift: number) {
    const { mesh } = this;
    const solid = whole > 0.98;
    mesh.visible = whole > 0.02;
    if (!mesh.visible) return;
    if (mesh.material.transparent === solid) {
      mesh.material.transparent = !solid;
      mesh.material.needsUpdate = true;
    }
    mesh.material.opacity = whole;
    mesh.material.color.copy(shades.copy(shade).lerp(cream, 0.42));
    // It goes along with the wind, and with whoever looks by as much as it takes to come again.
    const all = ROUND * CELL;
    const near = (at: number, by: number) => (by % all) + Math.round((at - (by % all)) / all) * all;
    mesh.position.set(near(eye.x, drift * 2.3), HIGH, near(eye.z, drift * 0.82));
  }
}
