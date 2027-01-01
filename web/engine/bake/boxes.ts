// The boxes of a map: the solid ones, the trim, and those that turn.
import { markFinish } from '../finish.ts';
import { groundAt, type Box, type Mechanism } from '../world.ts';
import type { Paint } from './faces.ts';
import type { Job } from './job.ts';
import { roomFor } from './job.ts';
import { lampNear } from './light.ts';
import { MeshOut } from './mesh-out.ts';
import type { Moving } from './model.ts';
import { DAY, GLOW, packLight } from './packed.ts';
import { ALWAYS, NEAR } from './trim.ts';

/** Boxes longer than this have their light taken this often where a lamp is near. */
const BIG = 2.8;
/** Props up to this long have one light all over: those that vanish first, and the rest. */
const PLAIN_NEAR = 2.4;
const PLAIN_MID = 1.6;
/** What a ride with bulbs of its own is lit by at night. */
const RIDE = packLight(0.66, 0.66, 0.66, 1);

export class Boxes {
  /** Where trim goes that vanishes with distance, in a quick bake. */
  readonly near: MeshOut | null;
  readonly mid: MeshOut | null;
  private readonly moving = new Map<Mechanism, MeshOut>();
  private readonly rideLight: number;
  private readonly job: Job;

  constructor(job: Job) {
    this.job = job;
    const { quick } = job.quality;
    this.near = quick ? new MeshOut(roomFor(job.w.boxes.length * 8, 1 << 13)) : null;
    this.mid = quick ? new MeshOut(roomFor(job.w.boxes.length * 4, 1 << 14)) : null;
    this.rideLight = job.shader.sunny ? DAY : RIDE;
  }

  draw(from: number, to: number) {
    const { boxes } = this.job.w;
    for (let i = from; i < to; i++) {
      const b = boxes[i];
      if (b.axle) this.drawMoving(b, b.axle);
      else if (!b.hide) this.drawFixed(b, i);
    }
  }
  /** What moves, a mesh for each mechanism. */
  movings(): Moving[] {
    return Array.from(this.moving, ([motion, mesh]) => ({ ...mesh.done(), motion }));
  }

  private drawMoving(b: Box, axle: Mechanism) {
    const { faces } = this.job;
    let mesh = this.moving.get(axle);
    if (!mesh) this.moving.set(axle, (mesh = new MeshOut(512)));
    faces.out = mesh;
    this.drawTurned(b);
    faces.out = faces.fixed;
  }
  private drawFixed(b: Box, i: number) {
    const { faces } = this.job;
    const { fixed } = faces;
    const detail = this.job.detail[i];
    let plain = false;
    if (this.near && this.mid && detail !== ALWAYS) {
      const vanishesFirst = detail === NEAR;
      faces.out = vanishesFirst ? this.near : this.mid;
      const longest = Math.max(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0);
      plain = !b.glow && longest <= (vanishesFirst ? PLAIN_NEAR : PLAIN_MID);
      faces.laps = !vanishesFirst && !plain;
    }
    const { out } = faces;
    const start = out.n;
    const fixedStart = fixed.n;
    if (b.rx || b.ry || b.rz) this.drawTurned(b);
    else faces.box(b, i, plain ? this.plainPaint(b) : this.paint(b, i));
    this.finish(b, out, start);
    if (out !== fixed && fixed.n > fixedStart) this.finish(b, fixed, fixedStart);
    faces.out = fixed;
    faces.laps = true;
  }
  private paint(b: Box, i: number): Paint {
    const { faces, quality, shader, w } = this.job;
    const big = b.x1 - b.x0 > BIG || b.y1 - b.y0 > BIG || b.z1 - b.z0 > BIG;
    const lampLit = quality.quick && big && lampNear(shader.lamps, w.w / 2, w.d / 2, b.x0, b.z0, b.x1, b.z1);
    return {
      colour: faces.colour(b.c),
      light: b.glow ? GLOW : null,
      bounce: 0,
      hide: true,
      not: b.deco ? -1 : i,
      stretch: lampLit ? BIG : quality.stretch,
    };
  }
  /** For a small prop, whose sides aren't worth lighting one by one. */
  private plainPaint(b: Box): Paint {
    const { faces, shader, solids } = this.job;
    const at = shader.shadeProp(b);
    return {
      colour: faces.colour(b.c),
      light: shader.light[at],
      bounce: shader.bounce[at],
      hide: !solids.inOpenAir(b),
      not: -1,
      stretch: Infinity,
    };
  }

  private drawTurned(b: Box) {
    const { faces, quality, w } = this.job;
    const mx = (b.x0 + b.x1) * 0.5;
    const mz = (b.z0 + b.z1) * 0.5;
    const start = faces.out.n;
    let light = DAY;
    if (b.glow) light = GLOW;
    else if (b.axle && b.axle.kind !== 'wheel' && b.axle.lit) light = this.rideLight;
    const onGround = !b.axle && !b.rx && !b.rz && b.y0 <= groundAt(w, mx, mz) + 0.02;
    faces.plainBox(b, faces.colour(b.c), light, !(quality.quick && onGround));
    // The fixed edge of sloping cloth is its top before rotation.
    if (b.breeze && !b.axle) stir(b, faces.out, start);
    turn(b, faces.out, start);
  }
  private finish(b: Box, out: MeshOut, start: number) {
    markFinish(b, out.pos, out.nor, start, out.n);
    if (b.top) cover(this.job.faces.colour(b.top), out, start);
    if (b.breeze && !(b.rx || b.ry || b.rz)) stir(b, out, start);
  }
}

/** Turn what was drawn from `start` on as its box is, about the box's middle. */
function turn(b: Box, { pos, nor, n }: MeshOut, start: number) {
  const mx = (b.x0 + b.x1) * 0.5;
  const my = (b.y0 + b.y1) * 0.5;
  const mz = (b.z0 + b.z1) * 0.5;
  // Turn the three axes once, for both vertices and normals.
  const [xx, xy, xz] = turned(b, 1, 0, 0);
  const [yx, yy, yz] = turned(b, 0, 1, 0);
  const [zx, zy, zz] = turned(b, 0, 0, 1);
  for (let i = start; i < n; i++) {
    const p = i * 3;
    const x = pos[p] - mx;
    const y = pos[p + 1] - my;
    const z = pos[p + 2] - mz;
    pos[p] = xx * x + yx * y + zx * z + mx;
    pos[p + 1] = xy * x + yy * y + zy * z + my;
    pos[p + 2] = xz * x + yz * y + zz * z + mz;
    const o = i * 4;
    const nx = nor[o];
    const ny = nor[o + 1];
    const nz = nor[o + 2];
    nor[o] = xx * nx + yx * ny + zx * nz;
    nor[o + 1] = xy * nx + yy * ny + zy * nz;
    nor[o + 2] = xz * nx + yz * ny + zz * nz;
  }
}
function turned({ rx = 0, ry = 0, rz = 0, xFirst }: Box, x: number, y: number, z: number) {
  const aboutX = () => {
    [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  };
  const aboutZ = () => {
    [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  };
  if (xFirst) aboutX();
  else aboutZ();
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), z * Math.cos(ry) - x * Math.sin(ry)];
  if (xFirst) aboutZ();
  else aboutX();
  return [x, y, z];
}

/** Snow, or whatever else lies on what looks up at the sky. */
function cover(colour: readonly number[], { nor, col, n }: MeshOut, start: number) {
  for (let v = start; v < n; v++) {
    if (nor[v * 4 + 1] > 60) for (let i = 0; i < 3; i++) col[v * 4 + i] = colour[i] * 65535;
  }
}
/** Mark how far each corner goes along with the wind, all alike or from the bottom of the box to its top. */
function stir({ breeze, y0, y1 }: Box, { pos, col, n }: MeshOut, start: number) {
  if (!breeze) return;
  if (typeof breeze === 'number') {
    for (let v = start; v < n; v++) col[v * 4 + 3] = (1 - breeze) * 65535;
    return;
  }
  const [bottom, top] = breeze;
  for (let v = start; v < n; v++) {
    const up = Math.max(0, Math.min(1, (pos[v * 3 + 1] - y0) / (y1 - y0)));
    col[v * 4 + 3] = (1 - (bottom + (top - bottom) * up)) * 65535;
  }
}
