// What is known here of the legend as it is shown: what the server last said of it, where that has it now, and where it
// is drawn, which is eased from one thing it does to the next. All the other files here are handed this.
import type { Boxes } from '../../../../kit/three/boxes.ts';
import type { Rig } from '../../../../kit/three/rig.ts';
import { TICK } from '../../../../shared/protocol.ts';
import type { Sound } from '../../../../engine/sounds.ts';
import type { Stage } from '../../parts.ts';
import { cellAt, depthAt, type Land } from '../land.ts';
import type { Told } from '../legend.ts';
import { LEGENDS, type Legend } from '../legends.ts';
import { newAt, type Act, type At } from '../way.ts';

/** Its place among LEGENDS, for what only one of them does. */
export const MOSSY = 0;
export const BIGFOOT = 1;
export const YETI = 2;
export const HERMIT = 3;
export const BIRD = 4;
export const HARE = 5;
/** What a ring of each is made of, and what flies up where one comes down. */
export const SPRAY = [
  ['#dff3fb', '#8fcbe6'],
  ['#8a6a48', '#6fa24c'],
  ['#ffffff', '#d3e0f0'],
  ['#f0d9a0', '#d8c08a'],
  ['#fff3a8', '#8c93ad'],
  ['#ffe388', '#e2a86a'],
] as const;
/** Bright whatever the light where it stands. */
export const GOLDEN = new Float32Array([0.85, 0.62, 0.24, 1]);
export const FLASH = new Float32Array([2.6, 2.6, 2.2, 1]);
const dim = () => new Float32Array([0.5, 0.5, 0.5, 1]);
/** For whatever is asked about its light only as it is drawn. */
export const NEAR = dim();

type Drawn = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  go: number;
  turn: number;
  lean: number;
  climb: number;
  gait: number;
  seen: boolean;
};

export class Scene {
  readonly s: Stage;
  readonly field: Stage['field'];
  readonly boxes: Boxes;
  readonly shades: Boxes;
  readonly r: Rig;
  /** What the server last said of it, and whether it has said anything yet. */
  told: Told = { kind: 0, act: [], coat: [], hurt: 0, cross: 0, trail: [], marks: [], prize: [] };
  known = false;
  land: Land | null = null;
  act: Act = [];
  readonly at: At = newAt();
  readonly d: Drawn = { x: 0, y: 0, z: 0, yaw: 0, go: 0, turn: 0, lean: 0, climb: 0, gait: 0, seen: false };
  /** The light on it, looked up now and then. */
  readonly light = dim();
  /** The server's ticks, and seconds here, now and at the last frame. */
  tick = 0;
  now = 0;
  dt = 0;

  constructor(s: Stage, boxes: Boxes, shades: Boxes) {
    this.s = s;
    this.field = s.field;
    this.boxes = boxes;
    this.shades = shades;
    this.r = boxes.rig;
  }
  get kind(): number {
    return this.told.kind;
  }
  get k(): Legend {
    return LEGENDS[this.told.kind];
  }
  /** Seconds it has been at what it is at. */
  get into(): number {
    return (this.tick - this.act[1]) * TICK;
  }
  /** Whether that many seconds into it came by since the last frame, and whether another `seconds` have. */
  passes(time: number): boolean {
    const w = this.into;
    return w >= time && w - this.dt < time;
  }
  every(seconds: number): boolean {
    return Math.floor(this.now / seconds) !== Math.floor((this.now - this.dt) / seconds);
  }
  burst(x: number, y: number, z: number, c: string, n: number, wide: number) {
    this.s.burst([x, y, z], [0, 1, 0], c, n, wide, false);
  }
  say(sound: Sound, loud: number) {
    this.s.sound(sound, this.at.x, this.at.y + 2, this.at.z, loud);
  }
  /** How high the ground is there, or the water on it. */
  top(x: number, z: number): number {
    const { land } = this;
    const c = land ? cellAt(land, x, z) : -1;
    return c < 0 ? 0 : Math.max(land!.y[c], land!.water[c]);
  }
  depth(x: number, z: number): number {
    return this.land ? depthAt(this.land, cellAt(this.land, x, z)) : 0;
  }
  /** Whether it is within `far` metres over the ground, or as far as that looks through a scope. */
  near(x: number, z: number, far: number, zoom: number): boolean {
    const eye = this.field.cam.position;
    return (x - eye.x) ** 2 + (z - eye.z) ** 2 < (far / zoom) ** 2;
  }
}
