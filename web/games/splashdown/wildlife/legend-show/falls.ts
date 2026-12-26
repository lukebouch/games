// What a legend throws and where its lightning strikes: marked on the ground first, then on its way down, then down.
import { still } from '../../../../kit/canvas/motion.ts';
import { TICK } from '../../../../shared/protocol.ts';
import { warning } from '../../twists/models.ts';
import { clamp01, mix } from '../bones.ts';
import { log, snowball } from '../giants.ts';
import * as H from '../howls.ts';
import { SPLAT, STRUCK, THROWN, WIND } from '../legends.ts';
import { BIRD, FLASH, SPRAY, YETI, type Scene } from './scene.ts';
import type { Tracks } from './tracks.ts';

/** `from` is where it left the hand of whoever threw it. */
type Fall = { x: number; y: number; z: number; at: number; from: [number, number, number] | null; done: boolean };
/** Ticks each is kept after it is down, and how long what was thrown lies there, sinking. */
const KEPT = 240;
const LIES = 90;

export class Falls {
  private readonly c: Scene;
  private readonly tracks: Tracks;
  private all: Fall[] = [];

  constructor(c: Scene, tracks: Tracks) {
    this.c = c;
    this.tracks = tracks;
  }
  clear() {
    this.all = [];
  }
  /** Those newly marked, and those that have come down. */
  frame() {
    const { kind, tick, d } = this.c;
    this.note();
    if (this.all.length && this.all[0].at < tick - KEPT) this.all = this.all.filter(f => f.at > tick - KEPT);
    for (const f of this.all) {
      if (kind !== BIRD && !f.from && tick >= f.at - THROWN)
        f.from = [d.x - Math.sin(d.yaw) * 1.6, d.y + 4.4, d.z - Math.cos(d.yaw) * 1.6];
      if (f.done || tick < f.at) continue;
      f.done = true;
      this.land(f);
    }
  }
  private note() {
    const {
      tick,
      told: { marks },
    } = this.c;
    for (let i = 0; i < marks.length; i += 4) {
      const x = marks[i] / 10;
      const z = marks[i + 1] / 10;
      const at = marks[i + 3];
      if (this.all.some(f => f.at === at && f.x === x && f.z === z)) continue;
      this.all.push({ x, y: marks[i + 2] / 10, z, at, from: null, done: at < tick - 10 });
    }
  }
  private land({ x, y, z, at }: Fall) {
    const { c } = this;
    if (c.kind === BIRD) {
      c.s.sound(H.crack, x, y + 1, z, 3);
      c.burst(x, y + 0.2, z, '#fff7b0', 22, 2.6);
      c.burst(x, y + 0.2, z, '#55483f', 12, 2);
      this.tracks.add(x, z, at, at);
      return;
    }
    c.s.sound(H.slam, x, y, z, 1.7);
    for (const colour of SPRAY[c.kind]) c.burst(x, y + 0.3, z, colour, 28, 3);
    if (c.depth(x, z) > 0.2) c.s.splash(x, y, z, 1);
  }

  draw() {
    const { c } = this;
    const { boxes, r, kind, tick, light } = c;
    for (const f of this.all) {
      const wait = f.at - tick;
      if (!c.field.inView(f.x, f.y + 4, f.z, 30)) continue;
      if (wait > 0) {
        boxes.light = FLASH;
        const soon = clamp01(1 - wait / (WIND.bolts * 60));
        warning(r.reset().move(f.x, f.y, f.z), soon, kind === BIRD ? STRUCK : SPLAT, c.s.now());
        boxes.light = light;
      }
      if (kind === BIRD) lightning(c, f);
      else if (f.from && wait > 0) flying(c, f, f.from, 1 - wait / THROWN);
      else if (f.from && wait > -LIES) lying(c, f, wait);
    }
  }
}
/** `u` is how much of its way it has come. */
function flying({ r, kind }: Scene, f: Fall, from: readonly [number, number, number], u: number) {
  r.reset()
    .move(mix(from[0], f.x, u), mix(from[1], f.y + 0.6, u) + Math.sin(u * Math.PI) * 7, mix(from[2], f.z, u))
    .ry(u * 5)
    .rx(u * 9);
  if (kind === YETI) snowball(r, 1.5 + u * 0.6, 0);
  else log(r, 1.15);
}
/** A log lies there, and a snowball is in pieces. */
function lying({ r, kind }: Scene, f: Fall, wait: number) {
  r.reset().move(f.x, f.y + 0.2 + wait * 0.006, f.z);
  if (kind !== YETI) {
    log(r.ry(f.x), 1.15);
    return;
  }
  for (let i = 0; i < 6; i++)
    r.push()
      .ry(i * 1.05)
      .move(0, 0, 0.7 + (i % 2) * 0.6)
      .up(0.7, 0.4, 0.6, '#f3f7fd')
      .pop();
}
const FORKS = 8;
/** How high up it comes from, and how far to one side. */
const HIGH = 46;
const ASLANT = 7;
function lightning({ r, boxes, tick, light }: Scene, f: Fall) {
  const u = (tick - f.at) * TICK;
  if (u < 0 || u > 0.26) return;
  // It flickers, except for whoever would rather it did not.
  if (u > 0.1 && u < 0.14 && !still()) return;
  boxes.light = FLASH;
  let x = f.x + Math.sin(f.at) * ASLANT;
  let z = f.z + Math.cos(f.at) * ASLANT;
  let y = f.y + HIGH;
  for (let i = 1; i <= FORKS; i++) {
    const k = 1 - i / FORKS;
    const strays = i < FORKS ? 2.2 : 0;
    const nx = f.x + Math.sin(f.at) * ASLANT * k + Math.sin(i * 4.1 + f.at) * strays;
    const nz = f.z + Math.cos(f.at) * ASLANT * k + Math.cos(i * 5.7 + f.at) * strays;
    const ny = f.y + HIGH * k;
    r.reset().limb(x, y, z, nx, ny, nz, 0.5 - u, '#ffffff');
    if (i % 3 === 2)
      r.limb(nx, ny, nz, nx + Math.sin(i + f.at) * 4, ny - 4, nz + Math.cos(i * 2 + f.at) * 4, 0.2, '#fff3a8');
    x = nx;
    y = ny;
    z = nz;
  }
  boxes.light = light;
}
