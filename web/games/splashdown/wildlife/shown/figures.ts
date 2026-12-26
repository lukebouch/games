// The animals and their homes as they are drawn: each as far off as it can be made out, in the light it stands in.
import { MeshLambertMaterial } from 'three';
import { Boxes } from '../../../../kit/three/boxes.ts';
import { contact, lit } from '../../../../engine/shading.ts';
import { KINDS as FINDS } from '../../gear.ts';
import type { Stage } from '../../parts.ts';
import { SOAKED } from '../../screen/streams.ts';
import { dressed } from '../dressed.ts';
import { pose, settle } from '../drawn.ts';
import type { Name } from '../kinds.ts';
import { floorAt, type Land } from '../land.ts';
import { den } from '../models.ts';
import { HIDE } from '../way.ts';
import type { Beast } from './beasts.ts';

/** The most boxes there are for them all, and shadows under them. */
const MOST = 6400;
const SHADES = 92;
/**
 * How far off flying birds are still drawn, in metres, and from how far they are drawn larger so as to be seen, up to
 * how much.
 */
const FLOCK = 420;
const SMALL_FROM = 55;
const LARGER = 2.3;
const DENS = 140;
const paint = () => SOAKED;

/** How they are looked at this frame: the server's tick, seconds, and how much nearer all is through a scope. */
type Look = { tick: number; t: number; dt: number; zoom: number };

export class Figures {
  readonly boxes = new Boxes(MOST, lit(new MeshLambertMaterial()));
  readonly shades = new Boxes(SHADES, contact());
  private readonly field: Stage['field'];
  /** Counts the frames, for a few of them to look at their light each. */
  turn = 0;
  /** The light at each den, which stays as it is for as long as the ground does. */
  private readonly homes: Float32Array[] = [];

  constructor(field: Stage['field']) {
    this.field = field;
    this.boxes.mesh.receiveShadow = true;
    field.adopt(this.boxes);
    field.adopt(this.shades);
  }
  /** The ground has changed. */
  forget() {
    this.homes.length = 0;
  }
  begin() {
    this.boxes.begin();
    this.shades.begin();
  }
  end() {
    this.boxes.end();
    this.shades.end();
  }

  /** One of them, `i` being which. */
  beast(b: Beast, i: number, land: Land, { tick, t, dt, zoom }: Look) {
    const eye = this.field.cam.position;
    const dx = b.at.x - eye.x;
    const dz = b.at.z - eye.z;
    if (dx * dx + dz * dz > (FLOCK / zoom) ** 2) return;
    settle(b, b.up ? null : land, i, t, dt);
    // Nothing under it, it goes on walking.
    if (b.up > 0.3) {
      pose.go = 0.55;
      pose.gait = 0;
      pose.s = t * 0.8 + i;
    }
    const seen = this.seen(b, zoom);
    if (seen === null) return;
    // Each is told what light it stands in now and then, a few of them a frame.
    if (!b.lit || (i + this.turn) % 12 === 0) this.relight(b);
    this.put(b, seen, tick);
    this.shade(b, land, seen);
  }
  /** How far off it is, or null if it isn't to be seen. */
  private seen({ k, d }: Beast, zoom: number): number | null {
    const eye = this.field.cam.position;
    const dx = d.x - eye.x;
    const dy = d.y - eye.y;
    const dz = d.z - eye.z;
    const seen = Math.sqrt(dx * dx + dy * dy + dz * dz) * zoom;
    if (seen > (d.spread > 0.5 ? FLOCK : 90 + 95 * k.size[2])) return null;
    const long = Math.max(k.size[0], k.size[1]);
    return this.field.inView(d.x, d.y + k.size[2] / 2, d.z, long * 1.2 + 0.5) ? seen : null;
  }
  private relight(b: Beast) {
    b.lit = true;
    this.field.light(b.d.x, b.d.y + Math.max(0.3, b.k.size[2] * 0.6), b.d.z, b.light);
  }
  private put(b: Beast, seen: number, tick: number) {
    const { k, d } = b;
    const { boxes } = this;
    const r = boxes.rig;
    const long = Math.max(k.size[0], k.size[1]);
    boxes.light = b.light;
    pose.far = seen < 22 + 9 * long ? 0 : seen < 62 + 16 * long ? 1 : 2;
    pose.coat = b.coat;
    pose.load = b.load ? FINDS[b.load - 1] : null;
    pose.paint = paint;
    r.reset().move(d.x, d.y, d.z).ry(d.yaw);
    if (d.spread > 0.5 && seen > SMALL_FROM) r.scale(Math.min(LARGER, 1 + (seen - SMALL_FROM) / 130));
    dressed(boxes, k.name as Name, pose, tick);
  }
  private shade({ k, d, at, act, size }: Beast, land: Land, seen: number) {
    if (seen >= 60 || at.off || pose.wet || at.rest >= 1e6 || act[0] === HIDE || k.life === 'cave') return;
    this.shades.rig
      .reset()
      .move(d.x, floorAt(land, d.x, d.z) + 0.02, d.z)
      .ry(d.yaw)
      .box(k.size[1] * size * 1.5, 0.004, k.size[0] * size * 1.25, '#000');
  }

  /** What stands where they live, as Told.wild.dens has it. */
  dens(all: readonly number[], land: Land, zoom: number) {
    const { field, boxes } = this;
    const eye = field.cam.position;
    for (let i = 0; i < all.length; i += 3) {
      const x = all[i + 1] / 10;
      const z = all[i + 2] / 10;
      const y = floorAt(land, x, z);
      const seen = Math.hypot(x - eye.x, y - eye.y, z - eye.z) * zoom;
      if (seen > DENS || !field.inView(x, y + 0.6, z, 2.5)) continue;
      let light = this.homes[i / 3];
      if (!light) {
        light = this.homes[i / 3] = new Float32Array([0.5, 0.5, 0.5, 1]);
        field.light(x, y + 1.5, z, light);
      }
      boxes.light = light;
      const r = boxes.rig
        .reset()
        .move(x, y, z)
        .ry(all[i + 1] % 7);
      den(r, all[i], seen < 30 ? 0 : seen < 70 ? 1 : 2);
    }
  }
}
