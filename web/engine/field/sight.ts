// What the camera sees from where it is.
import { Frustum, Matrix4, PerspectiveCamera, Sphere } from 'three';
import { tuning } from '../../shared/client/probe.ts';
import { FAR_EYE } from '../far/look.ts';
import { BELOW, sea } from '../sea.ts';
import { overlaps, watersAt, type World } from '../world.ts';
import type { Air } from './air.ts';
import { ReversedCamera } from './depth.ts';
import { CLEAR } from './dive.ts';
import type { Outlook } from './outlook.ts';

/** How far the camera sees on a map with nothing kilometres off, in metres. */
export const SIGHT = 1600;

const CLOSE = 0.12;
const OPEN = 0.32;

export function fieldCamera(longSight: boolean, reversed: boolean) {
  const Lens = reversed ? ReversedCamera : PerspectiveCamera;
  // Low and browsers without clip control use fixed-point depth. Doubling the near distance halves the
  // rounding error out at the horizon and still keeps the near plane inside the player.
  return new Lens(74, 16 / 9, longSight ? CLOSE : 0.06, SIGHT);
}

/** Without clip control, a centimetre of trim merges into its wall a few hundred metres out.
 * Move the near plane out in open ground and further again during the drop. */
export function clearNear(w: World, cam: PerspectiveCamera) {
  const { x, y, z } = cam.position;
  const low = y - 8;
  if ((w.surge?.(x, z) ?? -Infinity) >= low) return CLOSE;
  // The sea also runs under islands. A hut several metres up the bank still has an open view.
  let surface = -Infinity;
  for (const q of watersAt(w, x, z)) {
    if (x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1) surface = Math.max(surface, q.y);
  }
  if (y - surface <= 2.5) return CLOSE;
  if (low >= 0 && low > surface && !overlaps(w, x - 4, low, z - 4, x + 4, y + 4, z + 4)) return 0.6;

  // A turn can bring a corner of the plane up against a wall. Allow for the entire diagonal,
  // including at wide aspect ratios, and some room for the trim on the wall.
  const half = Math.tan((cam.fov * Math.PI) / 360) / cam.zoom;
  const r = OPEN * Math.sqrt(1 + half * half * (1 + cam.aspect * cam.aspect)) + 0.12;
  return overlaps(w, x - r, y - r, z - r, x + r, y + r, z + r) ? CLOSE : OPEN;
}

export class Sight {
  readonly frustum = new Frustum();
  private readonly projection = new Matrix4();
  private readonly ball = new Sphere();
  /** How far it sees on this map, unless an admin caps it. */
  private range = SIGHT;
  private near = 0;
  private fov = 0;
  private aspect = 0;
  private readonly cam: PerspectiveCamera;
  private readonly outlook: Outlook;
  private readonly air: Air;
  private readonly adaptNear: boolean;

  constructor(cam: PerspectiveCamera, outlook: Outlook, air: Air, longSight: boolean) {
    this.adaptNear = longSight && !cam.reversedDepth;
    this.cam = cam;
    this.outlook = outlook;
    this.air = air;
  }

  setWorld(w: World) {
    this.range = w.backdrop.land?.far ? FAR_EYE : SIGHT;
    this.reach();
  }

  /** Sees as far as it may. */
  reach() {
    this.cam.far = Math.min(this.range, tuning.now.far ?? Infinity);
    this.fov = 0;
  }

  /** Goes by how wide the camera sees now. */
  refit() {
    const { cam } = this;
    if (cam.near === this.near && cam.fov === this.fov && cam.aspect === this.aspect) return;
    this.near = cam.near;
    this.fov = cam.fov;
    this.aspect = cam.aspect;
    cam.updateProjectionMatrix();
  }

  /** Goes by where the camera is now. */
  look() {
    const { cam, frustum, projection } = this;
    if (this.adaptNear && this.outlook.world) cam.near = clearNear(this.outlook.world, cam);
    this.refit();
    cam.updateMatrixWorld();
    projection.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projection, undefined, cam.reversedDepth);
  }

  /** Whether a ball is in view, and not lost in the dark or in the water. */
  sees(x: number, y: number, z: number, r: number) {
    const eye = this.cam.position;
    const d2 = (x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2;
    if (sea.mode.value === BELOW && d2 > (CLEAR + r) ** 2) return false;
    if (this.outlook.dark && d2 > (this.air.fog.far + r) ** 2) return false;
    this.ball.center.set(x, y, z);
    this.ball.radius = r;
    return this.frustum.intersectsSphere(this.ball);
  }
}
