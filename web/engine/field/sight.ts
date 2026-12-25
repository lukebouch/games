// What the camera sees from where it is.
import { Frustum, Matrix4, type PerspectiveCamera, Sphere } from 'three';
import { tuning } from '../../shared/client/probe.ts';
import { FAR_EYE } from '../far/look.ts';
import { BELOW, sea } from '../sea.ts';
import type { World } from '../world.ts';
import type { Air } from './air.ts';
import { CLEAR } from './dive.ts';
import type { Outlook } from './outlook.ts';

/** How far the camera sees on a map with nothing kilometres off, in metres. */
export const SIGHT = 1600;

export class Sight {
  readonly frustum = new Frustum();
  private readonly projection = new Matrix4();
  private readonly ball = new Sphere();
  /** How far it sees on this map, unless an admin caps it. */
  private range = SIGHT;
  private fov = 0;
  private aspect = 0;
  private readonly cam: PerspectiveCamera;
  private readonly outlook: Outlook;
  private readonly air: Air;

  constructor(cam: PerspectiveCamera, outlook: Outlook, air: Air) {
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
    if (cam.fov === this.fov && cam.aspect === this.aspect) return;
    this.fov = cam.fov;
    this.aspect = cam.aspect;
    cam.updateProjectionMatrix();
  }

  /** Goes by where the camera is now. */
  look() {
    const { cam, frustum, projection } = this;
    this.refit();
    cam.updateMatrixWorld();
    projection.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projection);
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
