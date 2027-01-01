// The hoop everything is delivered through: the woven rim of a great laundry basket. Where it goes next is pegged out
// with a loop of line.
import {
  Curve,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  ShaderMaterial,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
  type Scene,
} from 'three';
import * as land from '../land.ts';
import { painted } from './paint.ts';
import { ROPE } from './look.ts';
import { pin } from '../line/shapes.ts';
import { Parts } from '../plane/parts.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { clamp } from '../../../kit/math.ts';

const R = land.HOOP - 1.5;
const TAU = Math.PI * 2;
/** All the way round the rim, `out` from it and `along` the way through it, which may change as it goes. */
class Round extends Curve<Vector3> {
  private out: (a: number) => number;
  private along: (a: number) => number;
  constructor(out: (a: number) => number, along: (a: number) => number) {
    super();
    this.out = out;
    this.along = along;
  }
  override getPoint(t: number, to = new Vector3()) {
    const a = t * TAU;
    const r = R + this.out(a);
    return to.set(Math.cos(a) * r, Math.sin(a) * r, this.along(a));
  }
}
/**
 * How far its wall leans out and how far it goes through, from the middle: it flares, so its weave shows from either
 * side.
 */
const FLARE = 1.15;
const WIDE = 1.5;
const TILT = Math.hypot(FLARE, WIDE);
const STAKES = 56;
const ROWS = 6;
const CANE = '#c98a3e';
const PALE = '#ecc27c';
const RED = '#e2533f';
/** Withies in and out of the stakes, each row the other way from the last. */
function weave(p: Parts) {
  for (let row = 0; row < ROWS; row++) {
    const t = ((row + 0.5) / ROWS) * 2 - 1;
    const wave = (a: number) => 0.2 * Math.cos((a * STAKES) / 2 + row * Math.PI);
    const withy = new Round(
      a => t * FLARE + (wave(a) * WIDE) / TILT,
      a => t * WIDE - (wave(a) * FLARE) / TILT,
    );
    const plain = row % 2 ? CANE : PALE;
    p.add(new TubeGeometry(withy, 168, 0.23, 3, true), row === 2 ? RED : plain);
  }
  for (let i = 0; i < STAKES; i++) {
    const a = (i / STAKES) * TAU;
    const at = (out: number, along: number) => new Vector3(Math.cos(a) * out, Math.sin(a) * out, along);
    p.pole(at(R - FLARE, -WIDE), at(R + FLARE, WIDE), 0.13, '#8f5a26', 4);
  }
}
/** Two withies twisted together along each edge. */
function edges(p: Parts) {
  for (const side of [-1, 1]) {
    for (let strand = 0; strand < 2; strand++) {
      const twist = new Round(
        a => side * FLARE + 0.27 * Math.cos(a * 34 + strand * Math.PI),
        a => side * WIDE + 0.27 * Math.sin(a * 34 + strand * Math.PI),
      );
      p.add(new TubeGeometry(twist, 204, 0.3, 4, true), strand ? '#f0c680' : CANE);
    }
  }
}
/** One on either side, bound round and round. */
function handles(p: Parts) {
  for (const side of [-1, 1]) {
    p.add(new TorusGeometry(3, 0.42, 5, 14, Math.PI), CANE, { x: side * (R + 0.5), rz: (-side * Math.PI) / 2 });
    for (let i = 1; i < 9; i++) {
      const a = (i / 9) * Math.PI;
      p.add(new TorusGeometry(0.46, 0.13, 4, 8), i % 2 ? '#e8b868' : RED, {
        x: side * (R + 0.5 + Math.sin(a) * 3),
        y: Math.cos(a) * 3,
        rz: side * (Math.PI / 2 - a),
        ry: Math.PI / 2,
      });
    }
  }
}
function basket() {
  const p = new Parts();
  weave(p);
  edges(p);
  handles(p);
  return p.build();
}
/** Dashes of line, with a peg between every three. */
function pegged() {
  const p = new Parts();
  const many = 20;
  for (let i = 0; i < many; i++) {
    const a = (i / many) * TAU;
    if (i % 4) {
      const dash = (TAU / many) * 0.62;
      p.add(new TorusGeometry(R, 0.4, 5, 5, dash), ROPE, { rz: a - (TAU / many) * 0.31 });
      continue;
    }
    // Lying along the rim instead of the way it would hang.
    const peg = pin().rotateX(Math.PI / 2);
    p.add(peg, '#f0b85c', { x: Math.cos(a) * R, y: Math.sin(a) * R, rz: a, sx: 4.5, sy: 4.5, sz: 4.5 });
  }
  return p.build();
}
/** From 0 to 1, past it and back a few times. */
const spring = (t: number) => 1 - Math.exp(-6.5 * t) * Math.cos(t * 11);

/** Seconds the rim takes to spin itself into its new place, and the last of it to spin itself small at the old one. */
const ARRIVES = 1.2;
const LEAVES = 0.55;
/** So long ago that it is over. */
const LONG_AGO = 9;
/** It fidgets more and more over so many seconds before it goes. */
const FIDGETS = 8;
/** How high the light over it goes. */
const BEAM = 420;

/** What it is made of. A gleam runs round it for whoever has something to bring. */
function wicker(glow: { value: number }, time: { value: number }) {
  return painted({
    craft: true,
    vertexColors: true,
    side: DoubleSide,
    uniforms: { glow, time },
    head: 'varying vec2 vRim;', // From afar its withies close up, or the gaps between them would be a crawl of black specks.
    vertex: `vRim = position.xy; float off = length((modelViewMatrix * vec4(position, 1.)).xyz) / projectionMatrix[1][1]; \
transformed += normal * max(0., max(off * .003, min(off * .0054, .34)) - .23);`,
    pixel: 'varying vec2 vRim; uniform float glow, time;',
    tint: `float gleam = .5 + .5 * sin(atan(vRim.y, vRim.x) * 2. - time * 4.); \
diffuseColor.rgb *= 1. + glow * (.18 + .75 * gleam * gleam * gleam);`,
  });
}
/** A shaft of light over it, to be seen from anywhere but near by. */
function shaft(bright: { value: number }) {
  const shape = new CylinderGeometry(3.4, 3.4, BEAM, 20, 1, true);
  const light = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { bright },
    vertexShader: `varying float y; varying vec3 n, v; void main() { y = position.y / 420.; \
vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying float y; varying vec3 n, v; uniform float bright; void main() { \
gl_FragColor = vec4(1., .9, .5, bright * pow(abs(dot(normalize(n), normalize(v))), 1.5) * smoothstep(.5, .0, \
y) * smoothstep(60., 260., length(v))); }`,
  });
  const mesh = new Mesh(shape, light);
  mesh.visible = false;
  return mesh;
}
/** What is known of the hoop as a frame is drawn. */
type Now = {
  at: land.Spot;
  /** Where it goes after this, if that is known. */
  next: land.Spot | null;
  /** How long it stays. */
  left: number;
  /** Whether whoever is watched has anything to bring. */
  wanted: boolean;
  /** A course has a preview even though its gates stay still. */
  racing?: boolean;
};
export class Hoops {
  private trash: { dispose(): void }[] = [];
  /** The one to deliver to, the last of it at the place it has left, and the loop for where it will be. */
  readonly groups: readonly [rim: Group, gone: Group, loop: Group];
  readonly beam: Mesh<CylinderGeometry, ShaderMaterial>;
  /** How hard it still rings, and how much anyone wants it, from 0 to 1. */
  private rung = 0;
  private keen = 0;
  private at: land.Spot | null = null;
  private from: land.Spot | null = null;
  private since = LONG_AGO;
  private pegsIn = 0;
  private glow = { value: 0 };
  private bright = { value: 0.5 };
  private time = { value: 0 };
  constructor(scene: Scene) {
    const cane = wicker(this.glow, this.time);
    const line = painted({ craft: true, vertexColors: true, side: DoubleSide });
    const rim = basket();
    const loop = pegged();
    const hang = (shape: BufferGeometry, paint: Material) => {
      const group = new Group();
      group.add(new Mesh(shape, paint));
      group.rotation.order = 'YXZ';
      group.visible = false;
      scene.add(group);
      return group;
    };
    this.groups = [hang(rim, cane), hang(rim, cane), hang(loop, line)];
    this.beam = shaft(this.bright);
    scene.add(this.beam);
    this.trash.push(cane, line, rim, loop, this.beam.geometry, this.beam.material);
  }
  /** Something has gone in, and it rings like a struck bell, harder the more it was. */
  ring(many: number) {
    this.rung = Math.min(1, 0.35 + many / 14);
  }
  put(hoop: Now, now: number, dt: number) {
    const { at, next, wanted } = hoop;
    if (this.at !== at) {
      this.from = this.at;
      this.since = this.at ? 0 : LONG_AGO;
      this.at = at;
    }
    this.since += dt;
    this.rung *= Math.exp(-2.1 * dt);
    this.keen += (+wanted - this.keen) * (1 - Math.exp(-dt * 3));
    this.pegsIn = next ? Math.min(1, this.pegsIn + dt * 1.6) : 0;
    this.time.value = still() ? 0 : now % 1000;
    this.bright.value = 0.26 + 0.34 * this.keen;
    this.arrive(hoop, now);
    this.leave(now);
    this.await(next, now);
    // It stands still however the rim moves.
    this.beam.visible = true;
    this.beam.position.set(at.x, at.y + BEAM / 2 + R + 2, at.z);
  }
  /** The rim itself: it spins into place, rings, and frets before it goes. */
  private arrive({ at, next, left, racing }: Now, now: number) {
    const [rim] = this.groups;
    const calm = still();
    const late = next ? clamp(1 - left / FIDGETS, 0, 1) : 0;
    const fret = next && !racing ? 0.25 + 0.75 * late * late : 0;
    this.glow.value = this.keen * (1 - 0.5 * late);
    this.place(rim, at, now);
    const coming = !racing && this.since < ARRIVES && !calm;
    const size = coming ? spring((this.since / ARRIVES) * 1.1) : 1;
    if (coming) rim.rotation.y += (1 - this.since / ARRIVES) ** 2.2 * TAU * 1.5;
    const rung = calm ? this.rung * 0.25 : this.rung;
    const bell = Math.sin(now * 38) * rung * 0.1;
    const hop = fret * 0.05 * Math.sin(now * 13 + 1);
    rim.scale.set(size * (1 + bell + hop), size * (1 - bell - hop), size * (1 + rung * 0.25));
    if (calm) return;
    rim.rotation.z = Math.sin(now * 0.7) * 0.05 * (1 + this.keen) + fret * 0.19 * Math.sin(now * 13);
    rim.rotation.x = fret * 0.22 * Math.sin(now * 9.1 + 1);
    rim.position.y += fret * Math.abs(Math.sin(now * 6.5)) * 2.2;
    rim.position.x += fret * 0.4 * Math.sin(now * 17);
  }
  /** The one it has left spins itself small. */
  private leave(now: number) {
    const [, gone] = this.groups;
    const t = this.since / LEAVES;
    gone.visible = !!this.from && t < 1 && !still();
    if (!this.from || !gone.visible) return;
    this.place(gone, this.from, now);
    gone.rotation.y += t * t * TAU * 1.5;
    const swell = 1 + 0.5 * Math.sin(Math.min(1, t * 2) * Math.PI) * 0.4;
    gone.scale.setScalar(Math.max(0.01, (1 - t * t) * swell));
    gone.position.y += t * t * 10;
  }
  /** The loop for where it will be. */
  private await(next: land.Spot | null, now: number) {
    const [, , loop] = this.groups;
    loop.visible = !!next;
    if (!next) return;
    this.place(loop, next, now);
    loop.scale.setScalar(still() ? 1 : Math.max(0.01, spring(this.pegsIn)));
    loop.rotation.z = still() ? 0 : now * 0.35;
  }
  hide() {
    for (const g of this.groups) g.visible = false;
    this.beam.visible = false;
  }
  private place(group: Group, at: land.Spot, now: number) {
    group.visible = true;
    group.position.set(at.x, at.y + (still() ? 0 : Math.sin(now * 0.9) * 0.6), at.z);
    group.rotation.set(0, at.yaw, 0);
  }
  dispose() {
    for (const t of this.trash) t.dispose();
  }
}
