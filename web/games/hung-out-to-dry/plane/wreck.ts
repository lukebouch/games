// What is left of a plane that has crashed: the pieces that bounce off, and the pilot, who floats down under a bed
// sheet.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  Object3D,
  TorusGeometry,
  type Material,
  type Scene,
} from 'three';
import * as land from '../land.ts';
import { painted } from '../scene/paint.ts';
import { Parts, V } from './craft.ts';
import { WOOD } from '../scene/look.ts';
import type { Puffs } from '../marks/puffs.ts';
import { DROP } from '../marks/scraps.ts';
import { tint } from '../marks/tint.ts';
import { ONLY, several } from './several.ts';
import { clamp } from '../../../kit/math.ts';

/** Whether the deck of the bridge is over a place, and near enough for a pilot to be thrown up into it. */
const under = (x: number, y: number, z: number) => {
  const { deck, reach } = land.BRIDGE;
  return y < deck && y > deck - 17 && Math.abs(z - land.BRIDGE.z) < 6.4 && Math.abs(x - land.BRIDGE.x) < reach + 4;
};
/** The pieces, by number. */
const WING = 0;
const WHEEL = 1;
const PROP = 2;
const TAIL = 3;
/** How much of its speed each keeps when it lands. */
const BOUNCE = [0.38, 0.72, 0.5, 0.42];
const PIECES = 32;
const PILOTS = 8;
type Piece = {
  kind: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  a: number;
  b: number;
  spin: number;
  t: number;
  c: string;
};
type Pilot = {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  /** How far it was thrown up, and how high the crash was. */ up: number;
  t: number;
  gone: number;
  c: string;
};

function pieces() {
  const make = (f: (p: Parts) => void) => {
    const p = new Parts();
    f(p);
    return p.build();
  };
  return several([
    make(p => {
      p.box(3.6, 0.14, 1.3, '#ffffff');
      p.cyl(0.65, 0.65, 0.14, '#ffffff', { x: 1.8 }, 14);
      for (const x of [-1.2, -0.5, 0.2, 0.9]) p.box(0.05, 0.17, 1.24, '#b9b0b8', { x });
      p.pole(V(-1.7, 0, 0.2), V(-2.3, 0.5, 0.3), 0.05, WOOD);
    }),
    make(p => {
      p.add(new TorusGeometry(0.44, 0.17, 7, 16), '#2c2a29');
      p.cyl(0.34, 0.34, 0.12, '#ffffff', { rx: Math.PI / 2 }, 12);
    }),
    make(p => {
      p.box(2.5, 0.2, 0.07, WOOD, { ry: 0.3 });
      p.ball(0.24, '#3a3836', {}, 1);
    }),
    make(p => {
      p.box(2.2, 0.1, 0.8, '#ffffff');
      p.box(0.1, 1, 0.8, '#ffffff', { y: 0.5 });
    }),
  ]);
}
/**
 * The pilot, hanging by both hands from the corners of a sheet, whose top is where it is put. `soft` is how far the
 * wind moves each corner, and which leg it is in.
 */
function floater() {
  const p = new Parts();
  const low = -4.6;
  const soft: number[] = [];
  const from = (f: () => void, wind: number, leg: number) => {
    const n = p.count;
    f();
    for (let i = n; i < p.count; i++) soft.push(wind, leg, 0);
  };
  from(
    () => {
      p.ball(0.5, '#6e4a30', { y: low, sy: 1.25, sz: 0.8 });
      p.cyl(0.4, 0.5, 0.4, '#5b3a26', { y: low - 0.5 }, 10);
      p.ball(0.36, '#c98f6c', { y: low + 0.95, sy: 1.12 });
      p.ball(0.385, '#5b3a26', { y: low + 1.03, z: 0.06, sy: 1.02 });
      p.add(new TorusGeometry(0.36, 0.05, 6, 16), '#222222', { y: low + 1.05, rx: Math.PI / 2 });
      for (const d of [-1, 1]) p.ball(0.12, '#dff3f2', { x: d * 0.15, y: low + 1.05, z: -0.34, sz: 0.5 }, 1);
      for (const d of [-1, 1]) {
        p.tube(
          [V(d * 0.38, low + 0.3, 0), V(d * 0.72, low + 0.75, 0), V(d * 0.62, low + 1.55, 0)],
          0.15,
          '#6e4a30',
          6,
          6,
        );
        p.ball(0.17, '#c98f6c', { x: d * 0.62, y: low + 1.62 }, 1);
      }
    },
    0,
    0,
  );
  for (const d of [-1, 1])
    from(
      () => {
        p.tube(
          [V(d * 0.2, low - 0.6, 0), V(d * 0.26, low - 1.15, -0.1), V(d * 0.28, low - 1.65, 0.06)],
          0.17,
          '#4b4a63',
          5,
          6,
        );
        p.ball(0.23, '#3a2a24', { x: d * 0.28, y: low - 1.8, z: -0.1, sz: 1.5, sy: 0.8 }, 1);
      },
      0,
      d,
    );
  from(
    () =>
      p.tube(
        [V(0, low + 0.62, 0.3), V(0.3, low + 0.9, 0.7), V(0.5, low + 1.5, 0.8), V(0.95, low + 2, 0.7)],
        0.1,
        '#f0e6d0',
        8,
        5,
      ),
    0.6,
    0,
  );
  const at = (u: number, v: number) =>
    V(u * 3.1 * (1 - 0.1 * v * v), -0.62 * (u * u + v * v) - 0.42 * u * u * v * v, v * 2.35 * (1 - 0.1 * u * u));
  for (const u of [-1, 1]) {
    for (const v of [-1, 1]) from(() => p.pole(at(u, v), V(u * 0.62, low + 1.65, 0), 0.035, '#fff3dc', 4), 0, 0);
  }
  // The sheet, whose stripes and hem are its flier's color.
  const N = 14;
  const M = 9;
  const pos: number[] = [];
  const nor: number[] = [];
  const own: number[] = [];
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < M; j++) {
      const c = [
        [i, j],
        [i, j + 1],
        [i + 1, j],
        [i + 1, j],
        [i, j + 1],
        [i + 1, j + 1],
      ].map(([a, b]) => [(a / N) * 2 - 1, (b / M) * 2 - 1]);
      const mine = i === 2 || i === 3 || i === N - 3 || i === N - 4 || j === 0 || j === M - 1 ? 1 : 0;
      for (const [u, v] of c) {
        const q = at(u, v);
        const a = at(u + 0.02, v).sub(q);
        const b = at(u, v + 0.02).sub(q);
        const n = b.cross(a).normalize();
        pos.push(q.x, q.y, q.z);
        nor.push(n.x, n.y, n.z);
        own.push(0.25 + (0.75 * (u * u + v * v)) / 2, 0, mine);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  p.add(g, '#fff6e6');
  soft.push(...own);
  const out = p.build();
  out.setAttribute('soft', new BufferAttribute(new Float32Array(soft), 3));
  return out;
}

export class Wreck {
  private bits: InstancedMesh;
  private kinds: InstancedBufferAttribute;
  private folk: InstancedMesh;
  private puffs: Puffs;
  /** Told of a piece as it lands, or falls into the sea, how fast it came down and where. */
  landed: ((piece: 'wheel' | 'stick' | 'sea', hard: number, at: readonly number[]) => void) | null = null;
  private pieces: Piece[] = [];
  private pilots: Pilot[] = [];
  private d = new Object3D();
  constructor(scene: Scene, puffs: Puffs, time: { value: number }) {
    this.puffs = puffs;
    const many = (g: BufferGeometry, m: Material, n: number) => {
      const i = new InstancedMesh(g, m, n);
      i.setColorAt(0, new Color());
      i.count = 0;
      i.frustumCulled = false;
      i.instanceMatrix.setUsage(DynamicDrawUsage);
      i.instanceColor!.setUsage(DynamicDrawUsage);
      scene.add(i);
      return i;
    };
    this.bits = many(pieces(), painted({ craft: true, vertexColors: true, side: DoubleSide, ...ONLY }), PIECES);
    this.kinds = new InstancedBufferAttribute(new Float32Array(PIECES), 1);
    this.kinds.setUsage(DynamicDrawUsage);
    this.bits.geometry.setAttribute('kind', this.kinds);
    this.folk = many(
      floater(),
      painted({
        craft: true,
        vertexColors: true,
        side: DoubleSide,
        uniforms: { time },
        head: 'attribute vec3 soft; uniform float time;',
        vertex:
          'vColor.rgb = mix(color.rgb, color.rgb * instanceColor.rgb, soft.z); transformed.y += soft.x * .16 * sin(time * 7. + position.x * 1.7 + position.z * 2.3); transformed.z += soft.y * .42 * sin(time * 11.) * min(1., (-4.9 - position.y));',
      }),
      PILOTS,
    );
  }
  /** `x`, `y`, `z` is where, `yaw` the way they were going, and `wings` what color those were. */
  crash(id: number, x: number, y: number, z: number, yaw: number, body: string, wings: string) {
    const s = -Math.sin(yaw);
    const c = -Math.cos(yaw);
    const throw_ = (kind: number, out: number, up: number, on: number, color: string) => {
      if (this.pieces.length < PIECES)
        this.pieces.push({
          kind,
          x,
          y: y + 1,
          z,
          vx: c * out - s * on,
          vy: up,
          vz: -s * out - c * on,
          a: Math.random() * 6,
          b: Math.random() * 6,
          spin: (6 + Math.random() * 6) * (out < 0 ? -1 : 1),
          t: 0,
          c: color,
        });
    };
    throw_(WING, -9, 15, 5, wings);
    throw_(WHEEL, 7, 19, 8, '#ffffff');
    throw_(WHEEL, -4, 13, 10, '#ffffff');
    throw_(PROP, 4, 22, 2, '#ffffff');
    throw_(TAIL, 11, 12, 3, body);
    this.gone(id, true);
    // Back the way they came, or out from under the bridge to the side they came from, unless they are nearly out on
    // the other.
    const off = z - land.BRIDGE.z;
    const out = (Math.abs(off) > 3 ? off : -c) < 0 ? -15 : 15;
    const low = under(x, y, z);
    if (this.pilots.length < PILOTS)
      this.pilots.push({
        id,
        x,
        y: y + 3,
        z,
        vx: low ? 0 : -s * 7,
        vz: low ? out : -c * 7,
        up: 0,
        t: 0,
        gone: 0,
        c: body,
      });
  }
  /** Where a pilot is who is floating down. */
  pilot(id: number) {
    return this.pilots.find(p => p.id === id && !p.gone) ?? null;
  }
  /** They are back in a plane. */
  gone(id: number, now = false) {
    for (const p of this.pilots) {
      if (p.id === id && !p.gone && p.t > 0.6) p.gone = 1e-3;
    }
    if (now) this.pilots = this.pilots.filter(p => p.id !== id);
  }
  update(dt: number) {
    const { d, bits, folk, puffs } = this;
    let n = 0;
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const p = this.pieces[i];
      if ((p.t += dt) > 3) {
        this.pieces.splice(i, 1);
        continue;
      }
      p.vy -= 24 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.a += p.spin * dt;
      p.b += p.spin * 0.6 * dt;
      const g = land.ground(p.x, p.z);
      const floor = Math.max(0, g) + 0.5;
      if (p.y < floor && p.vy < 0) {
        if (p.vy < -5) this.landed?.(g < 0 ? 'sea' : p.kind === WHEEL ? 'wheel' : 'stick', -p.vy, [p.x, p.y, p.z]);
        if (g < 0) {
          for (let k = 0; k < puffs.some(7); k++)
            puffs
              .from(p.x, 0.4, p.z)
              .going((Math.random() - 0.5) * 7, 7 + Math.random() * 7, (Math.random() - 0.5) * 7)
              .bit(DROP, 0.7 + Math.random() * 0.6, 0.9, '#e9fbf8');
          this.pieces.splice(i, 1);
          continue;
        }
        // Off along the slope as well as up.
        const k = BOUNCE[p.kind];
        const sx = (land.ground(p.x + 1.5, p.z) - land.ground(p.x - 1.5, p.z)) / 3;
        const sz = (land.ground(p.x, p.z + 1.5) - land.ground(p.x, p.z - 1.5)) / 3;
        if (p.vy < -8) puffs.from(p.x, floor, p.z).going(0, 2, 0).puff(1.1, 0.5, '#e6cfa8');
        p.y = floor;
        p.vy = -p.vy * k;
        p.vx = p.vx * 0.75 - sx * 7;
        p.vz = p.vz * 0.75 - sz * 7;
        p.spin *= -0.8;
      }
      d.position.set(p.x, p.y, p.z);
      d.rotation.set(p.a, p.b, p.kind === WHEEL ? 0 : p.a * 0.5);
      d.scale.setScalar(1.25 * Math.min(1, (3 - p.t) * 3));
      d.updateMatrix();
      bits.setMatrixAt(n, d.matrix);
      bits.setColorAt(n, tint(p.c));
      this.kinds.setX(n++, p.kind);
    }
    bits.count = n;
    if (n) bits.instanceMatrix.needsUpdate = bits.instanceColor!.needsUpdate = this.kinds.needsUpdate = true;
    n = 0;
    for (let i = this.pilots.length - 1; i >= 0; i--) {
      const p = this.pilots[i];
      p.t += dt;
      if (p.gone) p.gone += dt * 5;
      if (p.gone >= 1 || p.t > 8) {
        this.pilots.splice(i, 1);
        continue;
      }
      // Up out of the smoke like a cork, and then slowly down.
      const was = p.up;
      p.up = 13 * (1 - Math.exp(-p.t * 3.4)) - 1.7 * Math.max(0, p.t - 0.5);
      p.y += p.up - was;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.vx *= Math.exp(-1.6 * dt);
      p.vz *= Math.exp(-1.6 * dt);
      if (under(p.x, p.y, p.z)) p.y = Math.min(p.y, land.BRIDGE.deck - 1.5);
      p.y = Math.max(p.y, land.surface(p.x, p.z) + 7.2);
      // The sheet opens a moment after.
      const open = clamp((p.t - 0.12) * 4, 0, 1);
      const k = (1 - p.gone) * Math.min(1, p.t * 8);
      const full = open + Math.sin(open * Math.PI) * 0.22;
      d.position.set(p.x + Math.sin(p.t * 1.9) * 0.9, p.y, p.z);
      d.rotation.set(Math.sin(p.t * 2.6) * 0.1, p.id * 1.3 + p.t * 0.35, Math.cos(p.t * 1.9) * 0.24);
      d.scale.set((0.35 + 0.65 * full) * k, (1.25 - 0.25 * open) * k, (0.35 + 0.65 * full) * k);
      d.updateMatrix();
      folk.setMatrixAt(n, d.matrix);
      folk.setColorAt(n++, tint(p.c));
    }
    folk.count = n;
    if (n) folk.instanceMatrix.needsUpdate = folk.instanceColor!.needsUpdate = true;
  }
  get counted() {
    return [this.bits, this.folk];
  }
  dispose() {
    for (const m of [this.bits, this.folk]) {
      m.geometry.dispose();
      (m.material as Material).dispose();
      m.dispose();
    }
  }
}
