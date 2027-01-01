// Under water: how it is lit down there, what of the shore nobody sees, and the bed of the sea beyond the fence.
import {
  Color,
  type Material,
  Mesh,
  MeshLambertMaterial,
  type Object3D,
  type PerspectiveCamera,
  type Scene,
  type Vector3,
} from 'three';
import { Boxes } from '../../kit/three/boxes.ts';
import { lightAt } from '../bake.ts';
import { BELOW, type Sea, sea } from '../sea.ts';
import { seabed } from '../seabed.ts';
import { lit } from '../shading/lit.ts';
import { seen } from '../shading/seen.ts';
import { Underwater } from '../underwater.ts';
import type { World } from '../world.ts';
import type { Air } from './air.ts';
import type { FieldLights } from './lights.ts';
import type { Outlook } from './outlook.ts';

/** Nothing further off than this shows through the water, in metres. */
export const CLEAR = 68;
/** Boxes at most in the paint that spreads in deep water. */
const MURK = 180;

export class Dive {
  /** Paint spreading in deep water (spray.ts), where there is any. */
  murk?: Boxes;
  /** Motes, the waterline on the lens, and the like. */
  underwater?: Underwater;
  /** What a level white sheet out in the open sends back. */
  readonly white = new Color();
  private bed?: Mesh;
  /** The country, the clouds and the trees, which nobody under water can see. */
  private ashore: Object3D[] = [];
  private readonly fill = new Color();
  /** What `surface` puts back. */
  private readonly before = { colour: new Color(), near: 0, far: 0, shown: [] as boolean[] };
  private down = false;
  private readonly bake = new Float32Array(4);
  private readonly outlook: Outlook;
  private readonly lights: FieldLights;
  private readonly air: Air;

  constructor(outlook: Outlook, lights: FieldLights, air: Air) {
    this.outlook = outlook;
    this.lights = lights;
    this.air = air;
  }

  /** The camera is wholly under the surface in the frame being drawn. */
  get below() {
    return this.down;
  }

  setWorld(scene: Scene, w: World, level: number, ashore: Object3D[]) {
    this.murk = new Boxes(MURK, lit(new MeshLambertMaterial({ transparent: true, opacity: 0.42, depthWrite: false })));
    this.bed = new Mesh(seabed(w, level), lit(new MeshLambertMaterial({ vertexColors: true })));
    this.bed.frustumCulled = false;
    this.bed.renderOrder = 1;
    this.underwater = new Underwater(w);
    scene.add(this.murk.mesh, this.bed, ...this.underwater.parts);
    this.ashore = ashore;
  }

  /** Lights the water for this frame. */
  light(s: Sea) {
    const { sun, sky } = this.lights;
    const { night, world } = this.outlook;
    const { x: cover, y: beam, z: fill } = seen.weather.value;
    const moon = !!world!.heavens?.moon;
    this.white
      .copy(sun.color)
      .multiplyScalar((beam * sun.intensity * world!.sun[1]) / Math.PI)
      .add(this.fill.copy(sky.color).multiplyScalar((fill * sky.intensity) / Math.PI));
    // The sun glares down there, the moon only gleams, and neither comes through thick cloud.
    const glare = night ? 0 : Math.min(1, beam) * (moon ? 0.15 : 1) * Math.max(0, 1 - 4 * Math.max(0, cover));
    s.colour(seen.deep.value, seen.shallow.value, this.white, glare, night || moon);
  }

  /** Looking out so low across the water that it is all sky, nobody sees past the fence to the bed there. */
  showBed(eye: Vector3, s: Sea, wading: boolean) {
    const { world } = this.outlook;
    if (!this.bed || !world) return;
    const fromFence = Math.min(world.w / 2 - Math.abs(eye.x), world.d / 2 - Math.abs(eye.z));
    this.bed.visible = wading || fromFence < 30 + 6 * Math.max(0, eye.y - s.level - s.offset);
  }

  /** `height` is that of the picture in pixels, and `most` how much of what drifts there is drawn, 0 to 1. */
  drift(cam: PerspectiveCamera, height: number, most: number) {
    this.underwater?.show((height / 2) * cam.projectionMatrix.elements[5], most);
  }

  /** Changes the air to water for one frame if the camera is under it. `surface` puts it back once that is drawn. */
  under(s: Sea, eye: Vector3, dt: number) {
    const u = sea.uniforms;
    if (sea.mode.value !== BELOW) {
      u.seaOpen.value = 1;
      return;
    }
    const { before, bake } = this;
    const { fog } = this.air;
    lightAt(this.outlook.world!, eye.x, eye.y, eye.z, bake);
    // Darker in a cave or a wreck, where little of the glow gets in. Whoever looks out of a dry room sees water that is
    // out in the open.
    const open = s.dry ? 1 : 0.3 + 0.7 * Math.min(1, bake[3] * 1.4);
    u.seaOpen.value += (open - u.seaOpen.value) * Math.min(1, dt * 3);
    this.down = true;
    before.shown.length = 0;
    for (const m of this.ashore) {
      before.shown.push(m.visible);
      m.visible = false;
    }
    before.colour.copy(fog.color);
    before.near = fog.near;
    before.far = fog.far;
    // An idea of the water, for materials that know nothing of it.
    const glow = u.seaGlow.value;
    const depth = Math.max(0, s.level + s.offset - eye.y);
    fog.color.setRGB(
      glow.x * Math.exp(-depth * 0.085),
      glow.y * Math.exp(-depth * 0.034),
      glow.z * Math.exp(-depth * 0.022),
    );
    fog.near = 4;
    fog.far = CLEAR;
  }

  surface() {
    if (!this.down) return;
    this.down = false;
    const { before } = this;
    const { fog } = this.air;
    this.ashore.forEach((m, i) => {
      m.visible = before.shown[i];
    });
    fog.color.copy(before.colour);
    fog.near = before.near;
    fog.far = before.far;
  }

  clear(scene: Scene) {
    if (this.murk) {
      scene.remove(this.murk.mesh);
      this.murk.dispose();
      this.murk = undefined;
    }
    if (this.bed) {
      scene.remove(this.bed);
      this.bed.geometry.dispose();
      (this.bed.material as Material).dispose();
      this.bed = undefined;
    }
    if (this.underwater) {
      scene.remove(...this.underwater.parts);
      this.underwater.dispose();
      this.underwater = undefined;
    }
    this.ashore = [];
  }
}
