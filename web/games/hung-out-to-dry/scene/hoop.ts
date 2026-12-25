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
function basket() {
  const p = new Parts();
  const STAKES = 56;
  const ROWS = 6;
  // Withies in and out of the stakes, each row the other way from the last, between two twisted edges.
  for (let i = 0; i < ROWS; i++) {
    const t = ((i + 0.5) / ROWS) * 2 - 1;
    const wave = (a: number) => 0.2 * Math.cos((a * STAKES) / 2 + i * Math.PI);
    p.add(
      new TubeGeometry(
        new Round(
          a => t * FLARE + (wave(a) * WIDE) / TILT,
          a => t * WIDE - (wave(a) * FLARE) / TILT,
        ),
        168,
        0.23,
        3,
        true,
      ),
      i === 2 ? '#e2533f' : i % 2 ? '#c98a3e' : '#ecc27c',
    );
  }
  for (let i = 0; i < STAKES; i++) {
    const a = (i / STAKES) * TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const r = R - FLARE;
    const q = R + FLARE;
    p.pole(new Vector3(c * r, s * r, -WIDE), new Vector3(c * q, s * q, WIDE), 0.13, '#8f5a26', 4);
  }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 2; k++)
      p.add(
        new TubeGeometry(
          new Round(
            a => s * FLARE + 0.27 * Math.cos(a * 34 + k * Math.PI),
            a => s * WIDE + 0.27 * Math.sin(a * 34 + k * Math.PI),
          ),
          204,
          0.3,
          4,
          true,
        ),
        k ? '#f0c680' : '#c98a3e',
      );
  }
  // A handle on either side.
  for (const s of [-1, 1]) {
    p.add(new TorusGeometry(3, 0.42, 5, 14, Math.PI), '#c98a3e', { x: s * (R + 0.5), rz: (-s * Math.PI) / 2 });
    for (let i = 1; i < 9; i++) {
      const a = (i / 9) * Math.PI;
      p.add(new TorusGeometry(0.46, 0.13, 4, 8), i % 2 ? '#e8b868' : '#e2533f', {
        x: s * (R + 0.5 + Math.sin(a) * 3),
        y: Math.cos(a) * 3,
        rz: s * (Math.PI / 2 - a),
        rx: 0,
        ry: Math.PI / 2,
      });
    }
  }
  return p.build();
}
/** Dashes of line, held by pegs. */
function pegged() {
  const p = new Parts();
  const N = 20;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU;
    if (i % 4) {
      const b = a - (TAU / N) * 0.31;
      p.add(new TorusGeometry(R, 0.4, 5, 5, (TAU / N) * 0.62), ROPE, { rz: b });
    } else {
      p.add(strip(pin()), '#f0b85c', {
        x: Math.cos(a) * R,
        y: Math.sin(a) * R,
        rz: a,
        ry: 0,
        rx: 0,
        sx: 4.5,
        sy: 4.5,
        sz: 4.5,
      });
    }
  }
  return p.build();
}
/** Lying along the rim instead of the way it would fly. */
function strip(g: BufferGeometry) {
  g.rotateX(Math.PI / 2);
  return g;
}
const spring = (t: number) => 1 - Math.exp(-6.5 * t) * Math.cos(t * 11);

export class Hoops {
  private trash: { dispose(): void }[] = [];
  /** The one to deliver to, the last of it at the place it has left, and the loop for where it will be. */
  readonly groups: Group[];
  private spun = 0;
  private rung = 0;
  private keen = 0;
  private at: land.Spot | null = null;
  private from: land.Spot | null = null;
  private since = 9;
  private pegsIn = 0;
  private glow = { value: 0 };
  private bright = { value: 0.5 };
  private time = { value: 0 };
  constructor(scene: Scene) {
    // A gleam runs round it for whoever has something to bring.
    const wicker = painted({
      craft: true,
      vertexColors: true,
      side: DoubleSide,
      uniforms: { glow: this.glow, time: this.time },
      head: 'varying vec2 vRim;', // From afar its withies close up, or the gaps between them would be a crawl of black specks.
      vertex:
        'vRim = position.xy; float off = length((modelViewMatrix * vec4(position, 1.)).xyz) / projectionMatrix[1][1]; transformed += normal * max(0., max(off * .003, min(off * .0054, .34)) - .23);',
      pixel: 'varying vec2 vRim; uniform float glow, time;',
      tint: 'float gleam = .5 + .5 * sin(atan(vRim.y, vRim.x) * 2. - time * 4.); diffuseColor.rgb *= 1. + glow * (.18 + .75 * gleam * gleam * gleam);',
    });
    const line = painted({ craft: true, vertexColors: true, side: DoubleSide });
    const rim = basket();
    const loop = pegged();
    const beam = new CylinderGeometry(3.4, 3.4, 420, 20, 1, true);
    const light = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      uniforms: { bright: this.bright },
      vertexShader:
        'varying float y; varying vec3 n, v; void main() { y = position.y / 420.; vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader:
        'varying float y; varying vec3 n, v; uniform float bright; void main() { gl_FragColor = vec4(1., .9, .5, bright * pow(abs(dot(normalize(n), normalize(v))), 1.5) * smoothstep(.5, .0, y) * smoothstep(60., 260., length(v))); }',
    });
    this.trash.push(wicker, line, light, rim, loop, beam);
    const make = (g: BufferGeometry, m: Material) => {
      const o = new Group();
      o.add(new Mesh(g, m));
      o.rotation.order = 'YXZ';
      o.visible = false;
      scene.add(o);
      return o;
    };
    this.groups = [make(rim, wicker), make(rim, wicker), make(loop, line)];
    // To be seen from anywhere. It stands still however the rim moves.
    this.beam = new Mesh(beam, light);
    this.beam.visible = false;
    scene.add(this.beam);
  }
  readonly beam: Mesh;
  /** Something has gone in, and it rings like a struck bell, harder the more it was. */
  ring(n: number) {
    this.rung = Math.min(1, 0.35 + n / 14);
  }
  /**
   * `left` is how long it stays, `next` where it goes then, if that is known, and `wanted` whether whoever is watched
   * has anything to bring.
   */
  put(at: land.Spot, next: land.Spot | null, left: number, wanted: boolean, now: number, dt: number) {
    const calm = still();
    const [rim, gone, loop] = this.groups;
    if (this.at !== at) {
      this.from = this.at;
      this.since = this.at ? 0 : 9;
      this.at = at;
    }
    this.since += dt;
    this.rung *= Math.exp(-2.1 * dt);
    this.keen += (+wanted - this.keen) * (1 - Math.exp(-dt * 3));
    this.time.value = calm ? 0 : now % 1000;
    // Fidgets more and more before it goes.
    const f = next ? clamp(1 - left / 8, 0, 1) : 0;
    const fret = next ? 0.25 + 0.75 * f * f : 0;
    const r = calm ? this.rung * 0.25 : this.rung;
    const bell = Math.sin(now * 38) * r * 0.1;
    const k = this.since < 1.2 && !calm ? spring((this.since / 1.2) * 1.1) : 1;
    this.glow.value = this.keen * (1 - 0.5 * f);
    this.bright.value = 0.26 + 0.34 * this.keen;
    this.place(rim, at, now);
    this.spun = this.since < 1.2 && !calm ? (1 - this.since / 1.2) ** 2.2 * TAU * 1.5 : 0;
    rim.rotation.y += this.spun;
    const hop = fret * 0.05 * Math.sin(now * 13 + 1);
    rim.scale.set(k * (1 + bell + hop), k * (1 - bell - hop), k * (1 + r * 0.25));
    if (!calm) {
      rim.rotation.z = Math.sin(now * 0.7) * 0.05 * (1 + this.keen) + fret * 0.19 * Math.sin(now * 13);
      rim.rotation.x = fret * 0.22 * Math.sin(now * 9.1 + 1);
      rim.position.y += fret * Math.abs(Math.sin(now * 6.5)) * 2.2;
      rim.position.x += fret * 0.4 * Math.sin(now * 17);
    } else {
      rim.rotation.z = rim.rotation.x = 0;
    }
    this.beam.visible = true;
    this.beam.position.set(at.x, at.y + 210 + R + 2, at.z);
    // The one it leaves spins itself small.
    const u = this.since / 0.55;
    gone.visible = !!this.from && u < 1 && !calm;
    if (gone.visible) {
      this.place(gone, this.from!, now);
      gone.rotation.y += u * u * TAU * 1.5;
      gone.scale.setScalar(Math.max(0.01, (1 - u * u) * (1 + 0.5 * Math.sin(Math.min(1, u * 2) * Math.PI) * 0.4)));
      gone.position.y += u * u * 10;
    }
    this.pegsIn = next ? Math.min(1, this.pegsIn + dt * 1.6) : 0;
    loop.visible = !!next;
    if (next) {
      this.place(loop, next, now);
      loop.scale.setScalar(calm ? 1 : Math.max(0.01, spring(this.pegsIn)));
      loop.rotation.z = calm ? 0 : now * 0.35;
    }
  }
  hide() {
    for (const g of this.groups) g.visible = false;
    this.beam.visible = false;
  }
  private place(o: Group, at: land.Spot, now: number) {
    o.visible = true;
    o.position.set(at.x, at.y + (still() ? 0 : Math.sin(now * 0.9) * 0.6), at.z);
    o.rotation.set(0, at.yaw, 0);
  }
  dispose() {
    for (const t of this.trash) t.dispose();
  }
}
