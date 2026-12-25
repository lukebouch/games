// The cloth of a balloon as it is drawn: one mesh (sewn.ts) that stays as it is while the whole of it leans, turns and comes down. The holes in it, the paint round them and the light of its flame are up to its shader.
import { DynamicDrawUsage, InstancedMesh, Matrix4, type MeshLambertMaterial, type Object3D, Vector4 } from 'three';
import { hash } from '../../../engine/kit.ts';
import { familyNumber } from '../poster/families.ts';
import { print } from '../poster/print.ts';
import type { Design } from './designs.ts';
import { sewn } from './sewn.ts';
import { cellOf, type Fat } from './told.ts';

/** How big a hole is, and the paint round it, in metres, and the most there can be. */
const HOLE = 0.52, SPLAT = 1.05, MOST = 32;
/** From how far off it is drawn more plainly, in metres. */
export const FAR = 210;

const inks = () => {
  const own = { bagTorn: { value: Array.from({ length: MOST }, () => new Vector4()) }, bagHoles: { value: 0 }, bagGlow: { value: 0 } };
  const m = print('each', { sided: true, more: {
    key: 'balloon', uniforms: own, vertex: 'varying vec3 vCloth;', sent: 'vCloth = position;',
    fragment: 'varying vec3 vCloth;\nuniform vec4 bagTorn[32];\nuniform int bagHoles;\nuniform float bagGlow;',
    // A hole is a hole, with a splash of paint about it. The flame lights as much of the cloth from its mouth up as there is of it.
    // It is only cut once the loop is done: Direct3D's compiler breaks on a `discard` in a loop as long as a uniform says, and Chrome on Windows then drops the whole canvas.
    inks: `bool torn = false;
for (int i = 0; i < bagHoles; i++) {
  float d = distance(vCloth, bagTorn[i].xyz) + .5 * (vn(vCloth.xy * 1.9 + vCloth.z * 1.3 + float(i) * 7.) - .5);
  if (d < ${HOLE}) torn = true;
  if (d < ${SPLAT}) { ink = int(bagTorn[i].w + .5); A = inkA(ink); B = inkB(ink); }
}
if (torn) discard;
glows = step(vCloth.y + 5.4, bagGlow * 12.);
A = mix(A, inkHot, .16 * glows);`,
  } });
  return Object.assign(m, { own });
};
export class Bag {
  readonly mesh: InstancedMesh;
  /** Where it is. Say `moved` after changing it. */
  readonly at = new Matrix4();
  constructor(design: Design, far: boolean, mat: MeshLambertMaterial) {
    this.mesh = new InstancedMesh(sewn(design, far).geometry, mat, 1); this.mesh.instanceMatrix.setUsage(DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false;
  }
  moved() { this.mesh.setMatrixAt(0, this.at); this.mesh.instanceMatrix.needsUpdate = true; }
}
/** A balloon's cloth near by and far off, of which one is drawn. */
export class Cloth {
  readonly near: Bag; readonly far: Bag;
  /** Where air comes out: x, y, z from the middle of the cloth for each hole. */ readonly holes: number[] = [];
  private readonly mat = inks(); private readonly place: readonly (readonly number[])[]; private readonly fat: Fat;
  constructor(design: Design, fat: Fat, scene: Object3D) {
    this.fat = fat; this.place = sewn(design).place; this.near = new Bag(design, false, this.mat); this.far = new Bag(design, true, this.mat);
    scene.add(this.near.mesh, this.far.mesh);
  }
  /** Puts the holes in it: whose paint, and where, as told. */
  paint(torn: readonly number[], colour: (id: number) => string) {
    const { place, holes, mat: { own } } = this, [fx, fy, fz] = this.fat, n = Math.min(MOST, torn.length / 2);
    holes.length = 0;
    for (let i = 0; i < n; i++) {
      // Wherever the cloth is that way out from the middle.
      const h = torn.length - (n - i) * 2, [a, v] = cellOf(torn[h]), q = Math.sqrt(1 - v * v), u = a + (hash(torn[h], h) - 0.5) * 0.12, x = Math.sin(u) * q, z = Math.cos(u) * q;
      let best = place[0], most = -2;
      for (const p of place) { const X = p[0] / fx, Y = p[1] / fy, Z = p[2] / fz, d = (X * x + Y * v + Z * z) / Math.sqrt(X * X + Y * Y + Z * Z); if (d > most) { most = d; best = p; } }
      holes.push(best[0], best[1], best[2]); own.bagTorn.value[i].set(best[0], best[1], best[2], familyNumber(torn[h + 1] ? colour(torn[h + 1]) : '#26282f'));
    }
    own.bagHoles.value = n;
  }
  /** How much of the flame's light there is in it, 0 to 1. */
  shine(glow: number) { this.mat.own.bagGlow.value = glow; }
  dispose() { for (const { mesh } of [this.near, this.far]) { mesh.removeFromParent(); mesh.dispose(); } this.mat.dispose(); }
}
