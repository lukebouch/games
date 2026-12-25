// Elimination's ring, as a wall from deep underground to high in the sky, scaled to its size each frame.
import { type BufferGeometry, CylinderGeometry, DoubleSide, Mesh, MeshBasicMaterial } from 'three';
import { curtain, FOOT } from '../sea.ts';
import { sunk } from '../shading/lit.ts';
import type { World } from '../world.ts';

export type Ring = { x: number; z: number; r: number; closing: boolean };

const tube = () => new CylinderGeometry(1, 1, 1, 160, 1, true);

/** How far it goes on above where anyone can fly, in metres. */
const ABOVE_CEILING = 40;

export class RingWall {
  readonly mesh: Mesh<BufferGeometry, MeshBasicMaterial> = new Mesh(
    tube(),
    sunk(
      new MeshBasicMaterial({
        color: '#ff3d7f',
        transparent: true,
        opacity: 0.3,
        side: DoubleSide,
        depthWrite: false,
        fog: false,
      }),
    ),
  );
  /** It hangs down into a sea, and is drawn at its true height. */
  private deep = false;

  constructor() {
    this.mesh.visible = false;
    this.mesh.renderOrder = 2;
  }

  /** `sea` is how high that is, where there is one. */
  setWorld(w: World, sea?: number) {
    const { mesh } = this;
    const deep = sea !== undefined;
    if (deep || this.deep) {
      mesh.geometry.dispose();
      mesh.geometry = deep ? curtain(sea, -40, w.ceiling + ABOVE_CEILING) : tube();
      mesh.material.vertexColors = deep;
      mesh.material.needsUpdate = true;
    }
    this.deep = deep;
  }

  /** Where it is now, or null for none. */
  show(ring: Ring | null, w: World | null) {
    const { mesh } = this;
    mesh.visible = !!ring && !!w && ring.r > 0.05;
    if (!mesh.visible || !ring || !w) return;
    // Faint while it holds still, so it doesn't colour the whole sky for most of the match.
    const faint = (ring.closing ? 0.3 : 0.1) * (w.heavens?.moon ? 0.5 : 1);
    if (this.deep) {
      mesh.material.opacity = faint * FOOT;
      mesh.position.set(ring.x, 0, ring.z);
      mesh.scale.set(ring.r, 1, ring.r);
      return;
    }
    mesh.material.opacity = faint;
    const low = -12;
    const high = w.ceiling + ABOVE_CEILING;
    mesh.position.set(ring.x, (low + high) / 2, ring.z);
    mesh.scale.set(ring.r, high - low, ring.r);
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
