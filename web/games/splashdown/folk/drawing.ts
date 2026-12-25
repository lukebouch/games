// What the island's people and all that is theirs are drawn with: boxes, shadows, the light on them, and how far off
// each thing is.
import { MeshLambertMaterial } from 'three';
import { Boxes, type Light } from '../../../kit/three/boxes.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { contact, lit } from '../../../engine/shading.ts';
import type { Spot, Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import type { Place } from './homes.ts';
import type { Weather } from './moving.ts';

/** The most boxes there are for them all, and shadows under them. */
const MOST = 5200;
const SHADES = 64;
/** From how far off, in metres, each of them is drawn with less to it, and with less again. */
export const NEAR = 23;
const MID = 60;
const GLOW: Light = [1.5, 1.35, 1.1, 1];
/** The light on a mark over somebody, whatever is on them. */
export const MARK: Light = [0.5, 0.5, 0.5, 1];

/** 0 for what is drawn in full, and 1 and 2 for what has less to it. `more` metres further off than most. */
export function detail(far: number, moreNear = 0, moreMid = 0): number {
  if (far < NEAR + moreNear) return 0;
  return far < MID + moreMid ? 1 : 2;
}

export class Drawing {
  readonly stage: Stage;
  readonly rig: Rig;
  readonly weather: Weather;
  private readonly boxes = new Boxes(MOST, lit(new MeshLambertMaterial()));
  private readonly shades = new Boxes(SHADES, contact());
  /** The light on whatever is being drawn now, for when it stops shining. */
  private lamp: Light = MARK;
  /** How much further off everything is while you look through something. */
  zoom = 1;
  /** Seconds since the last frame, those of what goes on moving, and those that only go on, with how many frames. */
  dt = 0;
  now = 0;
  time = 0;
  frames = 0;
  /** The match as it is, and where everyone is drawn. */
  view: View | null = null;
  at: (id: number) => Spot | undefined = () => undefined;

  constructor(stage: Stage, weather: Weather) {
    this.stage = stage;
    this.weather = weather;
    this.rig = this.boxes.rig;
    this.boxes.mesh.receiveShadow = true;
    stage.field.adopt(this.boxes);
    stage.field.adopt(this.shades);
  }
  begin() {
    const { cam } = this.stage.field;
    this.boxes.begin();
    this.shades.begin();
    this.zoom = Math.tan((cam.fov * Math.PI) / 360) / 0.754;
    this.now = this.stage.now();
  }
  end() {
    this.boxes.end();
    this.shades.end();
  }

  get isNight(): boolean {
    return this.weather.hour === 'night';
  }
  far(x: number, y: number, z: number): number {
    const eye = this.stage.field.cam.position;
    return Math.hypot(x - eye.x, y - eye.y, z - eye.z) * this.zoom;
  }
  farTo({ x, y, z }: Spot): number {
    return this.far(x, y, z);
  }
  /** The light on whatever is drawn from now on. */
  lights(light: Light) {
    this.lamp = this.boxes.light = light;
  }
  readonly glow = (on: boolean) => {
    this.boxes.light = on ? GLOW : this.lamp;
  };
  /** The rig at a place, and the way it faces. */
  standAt({ x, y, z, yaw }: Place): Rig {
    return this.rig.reset().move(x, y, z).ry(yaw);
  }
  /** A shadow under something that is there, that wide and that long. */
  shade({ x, y, z, yaw }: Place, wide: number, long: number) {
    this.shades.rig
      .reset()
      .move(x, y + 0.013, z)
      .ry(yaw)
      .box(wide, 0.004, long, '#000');
  }
}
