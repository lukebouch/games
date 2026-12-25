// What a blow looks like, as a pen marks it: short strokes out from where it was, and one long one where something was
// cut.
import type { PerspectiveCamera } from 'three';
import type { Strokes } from './strokes.ts';
import { lerp } from '../../../kit/math.ts';

/** Short strokes out from a place. */
type Rays = {
  x: number;
  y: number;
  z: number;
  /** How many there are. */
  n: number;
  /** How far out they start and get, and how wide each may be. */
  from: number;
  to: number;
  wide: number;
  /** Seconds they last. */
  life: number;
  color: string;
  /** How wide each is for how long it is. */
  fat?: number;
};
/** One stroke across a place, and which way it goes. */
type Slash = { x: number; y: number; z: number; dx: number; dy: number; dz: number };
type Aged<T> = T & { age: number };

const MOST = 24;
const FAT = 0.075;
/** Where each ray has its corners, from its tail to its head, and how wide it is there. */
const RAY = [
  { at: 0, wide: 0.1 },
  { at: 0.35, wide: 1 },
  { at: 0.75, wide: 1 },
  { at: 1, wide: 0.05 },
];
/** Seconds a slash lasts, and how many steps it is drawn in. */
const SLASH = 0.26;
const STEPS = 14;
/** It is one stroke over another, the second nearer to whoever sees it. */
const LAYERS = [
  { color: '#ffe27a', wide: 0.55, long: 10.5, near: 0 },
  { color: '#ffffff', wide: 0.26, long: 9.4, near: 0.25 },
];

export class Blows {
  private strokes: Strokes;
  private cam: PerspectiveCamera;
  private rays: (Aged<Required<Rays>> & { turn: number })[] = [];
  private slashes: Aged<Slash>[] = [];
  constructor(strokes: Strokes, cam: PerspectiveCamera) {
    this.strokes = strokes;
    this.cam = cam;
  }
  ray(rays: Rays) {
    if (this.rays.length < MOST) this.rays.push({ fat: FAT, ...rays, age: 0, turn: Math.random() * 6 });
  }
  slash(slash: Slash) {
    this.slashes.push({ ...slash, age: 0 });
  }
  /** Every frame. */
  draw(dt: number) {
    for (let i = this.rays.length - 1; i >= 0; i--) {
      const rays = this.rays[i];
      if ((rays.age += dt) >= rays.life) this.rays.splice(i, 1);
      else this.drawRays(rays);
    }
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const slash = this.slashes[i];
      if ((slash.age += dt) >= SLASH) this.slashes.splice(i, 1);
      else this.drawSlash(slash);
    }
  }
  /** Out all round in the plane of the picture, the tail of each going after its head. */
  private drawRays(rays: Blows['rays'][number]) {
    const { strokes } = this;
    const { x, y, z, n, from, to, age, life, turn, fat, color } = rays;
    const seen = this.cam.matrixWorld.elements;
    const done = age / life;
    const out = 1 - (1 - done) ** 2.4;
    const head = lerp(from, to, out);
    const tail = lerp(from, to, Math.max(0, out * 1.5 - 0.5) ** 1.3);
    const wide = Math.min(rays.wide, (head - tail) * fat);
    for (let k = 0; k < n; k++) {
      const round = turn + ((k + Math.sin(k * 7.3) * 0.3) / n) * 6.283;
      const cos = Math.cos(round);
      const sin = Math.sin(round);
      const long = 0.72 + 0.28 * Math.sin(k * 5.1 + turn);
      for (const corner of RAY) {
        const far = lerp(tail, from + (head - from) * long, corner.at);
        strokes.to(
          x + (seen[0] * cos + seen[4] * sin) * far,
          y + (seen[1] * cos + seen[5] * sin) * far,
          z + (seen[2] * cos + seen[6] * sin) * far,
          wide * corner.wide * (1 - done * done),
        );
      }
      strokes.draw('solid', color);
    }
  }
  /** Drawn from one end to the other, and taken away the same way. */
  private drawSlash({ x, y, z, dx, dy, dz, age }: Aged<Slash>) {
    const { strokes } = this;
    const seen = this.cam.matrixWorld.elements;
    const done = age / SLASH;
    const from = Math.max(0, done * 2 - 1) ** 1.4;
    const to = Math.min(1, done * 3.2);
    for (const { color, wide, long, near } of LAYERS) {
      for (let k = 0; k <= STEPS; k++) {
        const t = lerp(from, to, k / STEPS) * 2 - 1;
        const bow = (1 - t * t) * 2.6;
        strokes.to(
          x + dx * t * long + seen[4] * bow + seen[8] * near,
          y + dy * t * long + seen[5] * bow + seen[9] * near,
          z + dz * t * long + seen[6] * bow + seen[10] * near,
          wide * Math.sin((Math.PI * k) / STEPS) ** 1.2 * (1 - done * 0.5),
        );
      }
      strokes.draw('solid', color);
    }
  }
}
