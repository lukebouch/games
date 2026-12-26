// A pilot whose plane has crashed, who floats down under a bed sheet.
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Object3D,
  TorusGeometry,
  type InstancedMesh,
  type Scene,
} from 'three';
import * as land from '../land.ts';
import { tint } from '../marks/tint.ts';
import type { Crash } from './debris.ts';
import { Parts, V } from './parts.ts';
import { many } from '../scene/many.ts';
import { painted } from '../scene/paint.ts';
import { clamp } from '../../../kit/math.ts';

const MOST = 8;
/** Seconds one is in the air at most. */
const LASTS = 8;
type Floater = {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  /** How far they have been thrown up, and come down again. */
  up: number;
  age: number;
  /** How far gone they are, 0 to 1, once they are back in a plane. */
  gone: number;
  color: string;
};
/** Whether the deck of the bridge is over a place, and near enough for a pilot to be thrown up into it. */
const under = (x: number, y: number, z: number) => {
  const { deck, reach } = land.BRIDGE;
  return y < deck && y > deck - 17 && Math.abs(z - land.BRIDGE.z) < 6.4 && Math.abs(x - land.BRIDGE.x) < reach + 4;
};

export class Floaters {
  readonly mesh: InstancedMesh;
  private all: Floater[] = [];
  private put = new Object3D();
  constructor(scene: Scene, time: { value: number }) {
    this.mesh = many(
      scene,
      shape(),
      painted({
        craft: true,
        vertexColors: true,
        side: DoubleSide,
        uniforms: { time },
        head: 'attribute vec3 soft; uniform float time;',
        vertex:
          'vColor.rgb = mix(color.rgb, color.rgb * instanceColor.rgb, soft.z); transformed.y += soft.x * .16 * ' +
          'sin(time * 7. + position.x * 1.7 + position.z * 2.3); transformed.z += soft.y * .42 * sin(time * 11.) ' +
          '* min(1., (-4.9 - position.y));',
      }),
      MOST,
    );
  }
  crash(id: number, { x, y, z, yaw, body }: Crash) {
    this.all = this.all.filter(p => p.id !== id);
    if (this.all.length >= MOST) return;
    const sin = -Math.sin(yaw);
    const cos = -Math.cos(yaw);
    const low = under(x, y, z);
    // Back the way they came, or out from under the bridge to the side they came from, unless they are nearly out on
    // the other.
    const off = z - land.BRIDGE.z;
    const out = (Math.abs(off) > 3 ? off : -cos) < 0 ? -15 : 15;
    this.all.push({
      id,
      x,
      y: y + 3,
      z,
      vx: low ? 0 : -sin * 7,
      vz: low ? out : -cos * 7,
      up: 0,
      age: 0,
      gone: 0,
      color: body,
    });
  }
  /** Where one is. */
  of(id: number) {
    return this.all.find(p => p.id === id && !p.gone) ?? null;
  }
  /** They are back in a plane. */
  leave(id: number) {
    for (const floater of this.all) {
      if (floater.id === id && !floater.gone && floater.age > 0.6) floater.gone = 1e-3;
    }
  }
  /** Lets go of them at once. */
  drop(id: number) {
    this.all = this.all.filter(p => p.id !== id);
  }
  update(dt: number) {
    const { mesh, all } = this;
    let n = 0;
    for (let i = all.length - 1; i >= 0; i--) {
      const floater = all[i];
      floater.age += dt;
      if (floater.gone) floater.gone += dt * 5;
      if (floater.gone >= 1 || floater.age > LASTS) {
        all.splice(i, 1);
        continue;
      }
      move(floater, dt);
      this.draw(floater, n++);
    }
    mesh.count = n;
    if (n) mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true;
  }
  private draw({ id, x, y, z, age, gone, color }: Floater, n: number) {
    const { mesh, put } = this;
    // The sheet opens a moment after.
    const open = clamp((age - 0.12) * 4, 0, 1);
    const size = (1 - gone) * Math.min(1, age * 8);
    const full = open + Math.sin(open * Math.PI) * 0.22;
    put.position.set(x + Math.sin(age * 1.9) * 0.9, y, z);
    put.rotation.set(Math.sin(age * 2.6) * 0.1, id * 1.3 + age * 0.35, Math.cos(age * 1.9) * 0.24);
    put.scale.set((0.35 + 0.65 * full) * size, (1.25 - 0.25 * open) * size, (0.35 + 0.65 * full) * size);
    put.updateMatrix();
    mesh.setMatrixAt(n, put.matrix);
    mesh.setColorAt(n, tint(color));
  }
}
/** Up out of the smoke like a cork, and then slowly down. */
function move(floater: Floater, dt: number) {
  const { age, up } = floater;
  floater.up = 13 * (1 - Math.exp(-age * 3.4)) - 1.7 * Math.max(0, age - 0.5);
  floater.y += floater.up - up;
  floater.x += floater.vx * dt;
  floater.z += floater.vz * dt;
  floater.vx *= Math.exp(-1.6 * dt);
  floater.vz *= Math.exp(-1.6 * dt);
  const { x, z } = floater;
  if (under(x, floater.y, z)) floater.y = Math.min(floater.y, land.BRIDGE.deck - 1.5);
  floater.y = Math.max(floater.y, land.surface(x, z) + 7.2);
}

// ---- the shape of one, hanging by both hands from the corners of a sheet, whose top is where it is put ----
const COAT = '#6e4a30';
const CAP = '#5b3a26';
const SKIN = '#c98f6c';
/** How far below the top of the sheet the middle of the pilot is. */
const LOW = -4.6;
/** The sheet, in so many pieces across and along. */
const ACROSS = 14;
const ALONG = 9;

/** What each corner of it has besides: how far the wind moves it, which leg it is in, and whether it is dyed. */
class Soft extends Parts {
  readonly soft: number[] = [];
  /** Everything that `make` adds is moved like this. */
  part(wind: number, leg: number, make: () => void) {
    const before = this.count;
    make();
    for (let i = before; i < this.count; i++) this.soft.push(wind, leg, 0);
  }
}
function shape() {
  const p = new Soft();
  p.part(0, 0, () => body(p));
  for (const side of [-1, 1]) p.part(0, side, () => leg(p, side));
  const scarf = [V(0, LOW + 0.62, 0.3), V(0.3, LOW + 0.9, 0.7), V(0.5, LOW + 1.5, 0.8), V(0.95, LOW + 2, 0.7)];
  p.part(0.6, 0, () => p.tube(scarf, 0.1, '#f0e6d0', 8, 5));
  for (const u of [-1, 1]) {
    for (const v of [-1, 1]) p.part(0, 0, () => p.pole(onSheet(u, v), V(u * 0.62, LOW + 1.65, 0), 0.035, '#fff3dc', 4));
  }
  sheet(p);
  const all = p.build();
  all.setAttribute('soft', new BufferAttribute(new Float32Array(p.soft), 3));
  return all;
}
function body(p: Parts) {
  p.ball(0.5, COAT, { y: LOW, sy: 1.25, sz: 0.8 });
  p.cyl(0.4, 0.5, 0.4, CAP, { y: LOW - 0.5 }, 10);
  p.ball(0.36, SKIN, { y: LOW + 0.95, sy: 1.12 });
  p.ball(0.385, CAP, { y: LOW + 1.03, z: 0.06, sy: 1.02 });
  p.add(new TorusGeometry(0.36, 0.05, 6, 16), '#222222', { y: LOW + 1.05, rx: Math.PI / 2 });
  for (const d of [-1, 1]) p.ball(0.12, '#dff3f2', { x: d * 0.15, y: LOW + 1.05, z: -0.34, sz: 0.5 }, 1);
  for (const d of [-1, 1]) {
    p.tube([V(d * 0.38, LOW + 0.3, 0), V(d * 0.72, LOW + 0.75, 0), V(d * 0.62, LOW + 1.55, 0)], 0.15, COAT, 6, 6);
    p.ball(0.17, SKIN, { x: d * 0.62, y: LOW + 1.62 }, 1);
  }
}
function leg(p: Parts, side: number) {
  p.tube(
    [V(side * 0.2, LOW - 0.6, 0), V(side * 0.26, LOW - 1.15, -0.1), V(side * 0.28, LOW - 1.65, 0.06)],
    0.17,
    '#4b4a63',
    5,
    6,
  );
  p.ball(0.23, '#3a2a24', { x: side * 0.28, y: LOW - 1.8, z: -0.1, sz: 1.5, sy: 0.8 }, 1);
}
/** A place on the sheet, -1 to 1 each way. It bulges, and its corners are pulled down. */
const onSheet = (u: number, v: number) =>
  V(u * 3.1 * (1 - 0.1 * v * v), -0.62 * (u * u + v * v) - 0.42 * u * u * v * v, v * 2.35 * (1 - 0.1 * u * u));
/** Whose stripes and hem are its flier's color. */
function sheet(p: Soft) {
  const position: number[] = [];
  const normal: number[] = [];
  const soft: number[] = [];
  const corner = (u: number, v: number, dyed: boolean) => {
    const at = onSheet(u, v);
    const across = onSheet(u + 0.02, v).sub(at);
    const along = onSheet(u, v + 0.02).sub(at);
    const up = along.cross(across).normalize();
    position.push(at.x, at.y, at.z);
    normal.push(up.x, up.y, up.z);
    soft.push(0.25 + (0.75 * (u * u + v * v)) / 2, 0, dyed ? 1 : 0);
  };
  for (let i = 0; i < ACROSS; i++) {
    for (let j = 0; j < ALONG; j++) {
      const stripe = i === 2 || i === 3 || i === ACROSS - 3 || i === ACROSS - 4;
      const hem = j === 0 || j === ALONG - 1;
      for (const [a, b] of [
        [i, j],
        [i, j + 1],
        [i + 1, j],
        [i + 1, j],
        [i, j + 1],
        [i + 1, j + 1],
      ])
        corner((a / ACROSS) * 2 - 1, (b / ALONG) * 2 - 1, stripe || hem);
    }
  }
  const cloth = new BufferGeometry();
  cloth.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  cloth.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  p.add(cloth, '#fff6e6');
  p.soft.push(...soft);
}
