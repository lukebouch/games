// Light that can be seen, cut out of paper: rays that widen as they rise, and round pools and flares with rays about them. Two draw calls while there is any, and none when there isn't.
import { DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, MeshBasicMaterial, type Scene } from 'three';
import { Boxes } from '../../../kit/three/boxes.ts';
import { sunk } from '../../paintball/shading.ts';
import type { Field } from '../../paintball/scene.ts';

/** Shapes its boxes by how solid each part of their faces is, from `f` of how far along and up it is, 0 to 1. Each spot is the mean of four, so that a cut edge is clean from close by. */
function shaped(n: number, f: (u: number, v: number) => number, opacity: number) {
  const px = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const x = i % n, y = Math.floor(i / n), a = (x + 0.25) / n, b = (x + 0.75) / n, c = (y + 0.25) / n, d = (y + 0.75) / n;
    px.fill(Math.round(255 * (f(a, c) + f(b, c) + f(a, d) + f(b, d)) / 4), i * 4, i * 4 + 4);
  }
  const map = new DataTexture(px, n, n); map.magFilter = LinearFilter; map.minFilter = LinearMipmapLinearFilter; map.generateMipmaps = true; map.needsUpdate = true;
  return sunk(new MeshBasicMaterial({ alphaMap: map, transparent: true, opacity, depthWrite: false, side: DoubleSide }));
}
export class Glow {
  /** Thin boxes standing up, narrow at the foot, with a paler end. */
  readonly shafts = new Boxes(160, shaped(192, (u, v) => Math.abs(u - 0.5) * 2 > 0.3 + 0.62 * v || v > 0.97 ? 0 : v < 0.62 ? 1 : 0.5, 0.5));
  /** Flat boxes, on the ground or facing whoever looks. A disc in the middle of a ring of rays. */
  readonly pools = new Boxes(80, shaped(384, (u, v) => { const far = 2 * Math.hypot(u - 0.5, v - 0.5); return far < 0.56 ? 1 : far < 0.96 && Math.cos(Math.atan2(v - 0.5, u - 0.5) * 12) > 0 ? 0.55 : 0; }, 0.5));
  constructor(field: Field) {
    const scene = field.things.mesh.parent as Scene;
    for (const b of [this.shafts, this.pools]) { b.mesh.renderOrder = 1; b.mesh.visible = false; scene.add(b.mesh); }
    // It goes with the field it is drawn in.
    field.things.mesh.addEventListener('dispose', () => { this.shafts.dispose(); this.pools.dispose(); });
  }
  begin() { this.shafts.begin(); this.pools.begin(); }
  end() { for (const b of [this.shafts, this.pools]) { b.end(); b.mesh.visible = b.count > 0; } }
}
