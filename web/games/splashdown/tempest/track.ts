// The track the twister leaves: turf torn up in a wandering line right across the island, for the rest of the match. It
// is the same for everyone, however late they come, as it follows from the way the foot went.
import { Matrix4 } from 'three';
import { rgb } from '../../../kit/three/color.ts';
import { hash } from '../../../engine/kit.ts';
import type { World } from '../../../engine/world.ts';
import { COLOUR, crowd, disposeCrowd, sendCrowd } from './crowd.ts';
import { newFoot, type Foot, type Twister } from './wind.ts';

/**
 * The most squares of it there can be, how far to each side of the foot it reaches, in metres, and how high it lies on
 * the ground.
 */
const MOST = 5200;
const REACH = 5.2;
const LIES = 0.035;
/** Ticks between the places along the way that are looked at. */
const EACH = 12;
/** How many of them are looked at in one frame. */
const AT_ONCE = 400;
const EARTH = rgb('#7d5d3e');
const green = new Map<string, boolean>();
/** Whether something grows on ground of that colour: green is most of what there is to it. */
export function grows(cap: string) {
  let is = green.get(cap);
  if (is === undefined) {
    const [r, g, b] = rgb(cap);
    green.set(cap, (is = g > r * 1.08 && g > b * 1.2));
  }
  return is;
}

export class Track {
  readonly mesh = crowd(MOST);
  /** Every square metre that has been torn up, or never will be. */
  private readonly done = new Set<number>();
  private readonly place = new Matrix4();
  private readonly foot = newFoot();
  private n = 0;
  /** The tick up to which the way has been looked at. */
  private t = 0;
  /** Along to where the foot is `t` ticks in, or some of the way, if that is far. */
  go(w: World, twister: Twister, t: number) {
    const from = this.n;
    for (let most = 0; this.t < t && most < AT_ONCE; this.t += EACH, most++) {
      const foot = twister.at(this.t, this.foot);
      if (foot.force >= 0.35 && foot.down >= 0.9 && !foot.wet) this.tear(w, foot);
    }
    if (this.n === from) return;
    this.mesh.count = this.n;
    sendCrowd(this.mesh, from, this.n);
  }
  /** Tears up what grows round the foot, all of it in the middle and less and less to the sides. */
  private tear(w: World, foot: Foot) {
    const { h, cap } = w.terrain;
    const { done } = this;
    const reach = REACH * foot.wide * (0.5 + 0.5 * foot.force);
    const x0 = Math.floor(foot.x - reach);
    const z0 = Math.floor(foot.z - reach);
    for (let z = z0; z <= foot.z + reach; z++) {
      for (let x = x0; x <= foot.x + reach; x++) {
        const i = x + w.w / 2;
        const k = z + w.d / 2;
        const c = k * w.w + i;
        const d = Math.hypot(x + 0.5 - foot.x, z + 0.5 - foot.z) / reach;
        const outside = i < 0 || k < 0 || i >= w.w || k >= w.d;
        if (outside || d > 1 || this.n >= MOST || h[c] < 0 || done.has(c)) continue;
        const torn = grows(cap[c]) && hash(i, k, 907) <= 1.25 - d * 1.15;
        if (torn || d < 0.5) done.add(c);
        if (torn) this.add(x + 0.5, h[c], z + 0.5, 0.86 + 0.14 * hash(i, k, 908), 0.72 + 0.4 * hash(i, k, 909));
      }
    }
  }
  private add(x: number, ground: number, z: number, wide: number, dark: number) {
    const { mesh, n } = this;
    mesh.setMatrixAt(n, this.place.makeScale(wide, LIES, wide).setPosition(x, ground + LIES / 2, z));
    const colours = mesh.instanceColor!.array;
    for (let k = 0; k < COLOUR; k++) colours[n * COLOUR + k] = EARTH[k] * dark;
    this.n++;
  }
  dispose() {
    disposeCrowd(this.mesh);
  }
}
