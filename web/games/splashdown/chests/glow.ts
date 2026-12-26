// Light that can be seen: shafts that fade as they rise, and soft round pools and flares. Two draw calls while there is
// any, and none when there isn't.
import { DataTexture, DoubleSide, LinearFilter, MeshBasicMaterial, type Scene } from 'three';
import { Boxes } from '../../../kit/three/boxes.ts';
import { sunk } from '../../../engine/shading.ts';
import type { Field } from '../../../engine/scene.ts';

/** Shapes its boxes by how solid each part of their faces is, from `f` of how far along and up it is, 0 to 1. */
function shaped(n: number, f: (u: number, v: number) => number, opacity: number) {
  const px = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++)
    px.fill(Math.round(255 * f(((i % n) + 0.5) / n, (Math.floor(i / n) + 0.5) / n)), i * 4, i * 4 + 4);
  const map = new DataTexture(px, n, n);
  map.minFilter = map.magFilter = LinearFilter;
  map.needsUpdate = true;
  return sunk(
    new MeshBasicMaterial({ alphaMap: map, transparent: true, opacity, depthWrite: false, side: DoubleSide }),
  );
}
export class Glow {
  /** Thin boxes standing up. They are brightest at the foot. */
  readonly shafts = new Boxes(
    160,
    shaped(32, (u, v) => (1 - v) ** 1.5 * Math.min(1, 4 * u, 4 * (1 - u)), 0.62),
  );
  /** Flat boxes, on the ground or facing whoever looks. They are brightest in the middle. */
  readonly pools = new Boxes(
    80,
    shaped(48, (u, v) => Math.max(0, 1 - 2 * Math.hypot(u - 0.5, v - 0.5)) ** 1.8, 0.75),
  );
  constructor(field: Field) {
    const scene = field.things.mesh.parent as Scene;
    for (const b of [this.shafts, this.pools]) {
      b.mesh.renderOrder = 1;
      b.mesh.visible = false;
      scene.add(b.mesh);
    }
    // It goes with the field it is drawn in.
    field.things.mesh.addEventListener('dispose', () => {
      this.shafts.dispose();
      this.pools.dispose();
    });
  }
  begin() {
    this.shafts.begin();
    this.pools.begin();
  }
  end() {
    for (const b of [this.shafts, this.pools]) {
      b.end();
      b.mesh.visible = b.count > 0;
    }
  }
}
