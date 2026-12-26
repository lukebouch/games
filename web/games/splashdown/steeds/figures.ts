// The animals people ride and the rail some of them are hitched to, as they are drawn, with the foam and the shadows
// they are in.
import { MeshLambertMaterial } from 'three';
import { Boxes } from '../../../kit/three/boxes.ts';
import { clamp } from '../../../kit/math.ts';
import { lit } from '../../../engine/shading.ts';
import type { World } from '../../../engine/world.ts';
import { under } from '../fleet/solid.ts';
import type { Stage } from '../parts.ts';
import type { Beast, Beasts } from './beasts.ts';
import { PART, SEEN, farOf } from './gait.ts';
import { foam } from './hooves.ts';
import { SPEC } from './kinds.ts';
import type { Looks } from './looks.ts';
import { rail, steed } from './models.ts';
import { AFLOAT, ALOFT } from './move.ts';

/** How far off the hitching rail is drawn. */
const RAIL_SEEN = 140;
/** The light on the hitching rail. */
const POST = new Float32Array([0.5, 0.5, 0.5, 1]);

export class Figures {
  private readonly stage: Stage;
  private readonly beasts: Beasts;
  private readonly looks: Looks;
  private readonly boxes = new Boxes(1500, lit(new MeshLambertMaterial()));

  constructor(stage: Stage, beasts: Beasts, looks: Looks) {
    this.stage = stage;
    this.beasts = beasts;
    this.looks = looks;
    this.boxes.mesh.receiveShadow = true;
    stage.field.adopt(this.boxes);
  }

  /** How far off something looks to be, through whatever they look through. */
  private distance({ x, y, z }: { x: number; y: number; z: number }): number {
    const { field } = this.stage;
    const eye = field.cam.position;
    const zoom = Math.tan((field.cam.fov * Math.PI) / 360) / 0.754;
    return Math.hypot(x - eye.x, y - eye.y, z - eye.z) * zoom;
  }

  private draw(w: World, b: Beast) {
    const { field } = this.stage;
    const { boxes, beasts, looks } = this;
    const d = this.distance(b);
    const { wide, long, high } = SPEC[b.kind];
    if (d > SEEN || !field.inView(b.x, b.y + high / 2, b.z, long * 1.5 + 0.6)) return;
    boxes.light = b.light;
    b.far = farOf(d);
    steed(boxes.rig.reset().move(b.x, b.y, b.z).ry(b.yaw), b.kind, looks.of(b, beasts.time, this.stage.now()));
    if (d <= PART * 1.5) foam(boxes, b, b.far ? 4 : 8, beasts.time);
    if (d > PART || b.kind === 'dolphin' || b.on & AFLOAT) return;
    const aloft = b.on & ALOFT;
    const y = aloft ? under(w, b.x, b.z, b.y, 0) : b.y;
    const small = 1 - clamp((b.y - y) / 5, 0, 0.7);
    field.shades.rig
      .reset()
      .move(b.x, y + 0.02, b.z)
      .ry(b.yaw)
      .rx(aloft ? 0 : b.pitch)
      .box(wide * 2.2 * small, 0.004, long * 1.75 * small, '#000');
  }

  private drawRail() {
    const { field } = this.stage;
    const { boxes } = this;
    const { hitch } = this.beasts;
    const { x, y, z, yaw } = hitch;
    const d = this.distance(hitch);
    if (d >= RAIL_SEEN || !field.inView(x, y + 0.6, z, 2.6)) return;
    field.light(x, y + 1.2, z, POST);
    boxes.light = POST;
    rail(boxes.rig.reset().move(x, y, z).ry(yaw), farOf(d));
  }

  drawAll() {
    const { stage, beasts, boxes } = this;
    boxes.begin();
    const w = stage.world();
    if (stage.view() && w) for (const b of beasts.all) this.draw(w, b);
    if (beasts.hitch.has) this.drawRail();
    boxes.end();
  }
}
