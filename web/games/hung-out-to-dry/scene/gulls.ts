// Gulls, that wheel over the water or sit on posts and roofs, and scatter from planes.
import { DoubleSide, Object3D, PlaneGeometry, SphereGeometry, type Scene, type Vector3 } from 'three';
import * as land from '../land.ts';
import { Parts } from '../plane/parts.ts';
import { Crowd } from './crowd.ts';
import { angle, clamp } from '../../../kit/math.ts';

const round = (r: number) => new SphereGeometry(r, 6, 4);
const flat = (w: number, h: number) => new PlaneGeometry(w, h).rotateX(-Math.PI / 2);
function gull() {
  const p = new Parts();
  const white = '#fff6e8';
  const gray = '#b9b3c4';
  p.add(round(0.2), white, { sx: 0.95, sy: 0.85, sz: 2.4 });
  p.add(round(0.14), white, { y: 0.09, z: -0.48 });
  p.cyl(0.005, 0.05, 0.2, '#f0a030', { y: 0.07, z: -0.68, rx: -Math.PI / 2 }, 3);
  p.add(flat(0.26, 0.4), white, { y: 0.02, z: 0.55 });
  // Wings, by where their front and back edges are, further and further out.
  const wing = [
    [0.1, -0.26, 0.2],
    [0.45, -0.34, 0.12],
    [0.82, -0.36, 0.04],
    [1.15, -0.2, 0.08],
    [1.32, -0.06, 0.14],
    [1.55, 0.2, 0.2],
  ];
  for (const s of [-1, 1]) {
    for (let i = 1; i < wing.length; i++) {
      const [a, b] = [wing[i - 1], wing[i]];
      const g = flat(1, 1);
      const at = g.attributes.position;
      [
        [a, 1],
        [b, 1],
        [a, 2],
        [b, 2],
      ].forEach(([w, k], j) => at.setXYZ(j, s * (w as number[])[0], 0.06, (w as number[])[k as number]));
      p.add(g, i < 2 ? white : i < 5 ? gray : '#3c3846');
    }
  }
  return p.build();
}

/**
 * Round what they wheel, how wide and how high. The first follow a fishing boat, and the others keep clear of walls and
 * cliffs.
 */
export const FLOCKS: readonly (readonly [x: number, z: number, wide: number, high: number, n: number])[] = [
  [0, 0, 9, 9, 8],
  [80, 425, 16, 17, 6],
  [8, 330, 18, 12, 6],
  [-72, 386, 20, 20, 5],
  [68, -112, 20, 42, 7],
  [-12, 60, 26, 24, 6],
];
/** Where one sits. */
export type Perch = readonly [x: number, y: number, z: number];
/** One with a perch sits there, or goes round over it until it dares come down. The others go round with their flock. */
type Gull = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  bank: number;
  /** How far on it is in a beat of its wings, and how hard they beat. */
  beat: number;
  flap: number;
  /** Its own way round its flock: where it begins, how wide and how high, and how fast. */
  turn: number;
  wide: number;
  high: number;
  pace: number;
  flock: number;
  perch: Perch | null;
  /** Seconds until it dares sit down again. */
  scared: number;
};
const FASTEST = 24;
/** What they want to beat their wings: frightened, climbing or landing. */
const HARD = 0.62;
const STEADY = 0.5;
/** Used for one after another. */
const at = new Object3D();
const goal = { x: 0, y: 0, z: 0 };
const push = { x: 0, y: 0, z: 0, most: 0 };

/** Which way planes push a gull, and how much the nearest does. */
function flee(g: Gull, planes: readonly Vector3[]) {
  push.x = push.y = push.z = push.most = 0;
  for (const p of planes) {
    const x = g.x - p.x;
    const y = g.y - p.y;
    const z = g.z - p.z;
    const far = Math.hypot(x, y, z);
    const near = 1 - far / 30;
    if (near <= 0) continue;
    push.most = Math.max(push.most, near);
    push.x += (x / far) * near;
    push.y += (Math.abs(y / far) + 0.35) * near;
    push.z += (z / far) * near;
  }
}
export class Gulls {
  private all: Gull[] = [];
  private crowd: Crowd;
  private fresh = true;
  constructor(scene: Scene, perches: readonly Perch[]) {
    const random = land.rng(91);
    const hatch = (x: number, y: number, z: number, flock: number, perch: Perch | null) =>
      this.all.push({
        x,
        y,
        z,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: random() * 6,
        bank: 0,
        beat: random() * 6,
        flap: 0,
        turn: random() * 6.28,
        wide: 0.6 + random() * 0.7,
        high: random(),
        pace: (random() < 0.8 ? 1 : -1) * (0.75 + random() * 0.4),
        flock,
        perch,
        scared: 0,
      });
    FLOCKS.forEach(([x, z, , high, many], flock) => {
      for (let i = 0; i < many; i++) hatch(x, high, z, flock, null);
    });
    for (const perch of perches) hatch(...perch, 0, perch);
    this.crowd = new Crowd(scene, gull(), this.all.length, 3, {
      craft: true,
      side: DoubleSide,
      // Wings beat from the shoulder, tips last. Sitting, they fold away. One right in front of the camera would fill
      // the screen, so it is drawn smaller the closer it is.
      vertex:
        'float s = abs(position.x); if (s > .12) { float in1 = min(s, .82), out1 = max(0., s - .82), a = sin(own.x) * own.y + .16 - own.y * .1, b = a + sin(own.x - .9) * own.y * .8 - .3; vec2 w = vec2(in1 * cos(a) + out1 * cos(b), in1 * sin(a) + out1 * sin(b)); transformed.y += mix(w.y, .03, own.z); transformed.x = sign(position.x) * mix(w.x, .17 + s * .03, own.z); transformed.z += own.z * s * .38; } transformed *= smoothstep(2., 7., distance(cameraPosition, instanceMatrix[3].xyz));',
    });
  }
  /** `lead` is where the fishing boat is that the first of them follow. */
  update(time: number, dt: number, planes: readonly Vector3[], lead: { x: number; z: number }) {
    this.all.forEach((g, i) => {
      flee(g, planes);
      g.scared = push.most ? 5 + g.high * 5 : Math.max(0, g.scared - dt);
      const home = !!g.perch && !g.scared;
      this.aim(g, time, lead);
      // Each begins on its own way round, or a flock would set out as one bird with many wings.
      if (this.fresh && !g.perch) Object.assign(g, goal);
      const far = Math.hypot(goal.x - g.x, goal.y - g.y, goal.z - g.z);
      if (home && far < 0.5) this.sit(g, i, time, dt);
      else this.fly(g, i, time, dt, far, home);
      at.scale.setScalar(1.15);
      at.updateMatrix();
      this.crowd.mesh.setMatrixAt(i, at.matrix);
    });
    this.fresh = false;
    this.crowd.changed();
  }
  /** Sets the goal to where it wants to be. */
  private aim(g: Gull, time: number, lead: { x: number; z: number }) {
    const { perch } = g;
    if (perch && !g.scared) {
      [goal.x, goal.y, goal.z] = perch;
      return;
    }
    const [flockX, flockZ, wide, high] = FLOCKS[g.flock];
    const around = g.turn + time * 0.42 * g.pace;
    const out = perch ? 9 : wide * g.wide;
    let x = g.flock ? flockX : lead.x;
    let z = g.flock ? flockZ : lead.z;
    if (perch) [x, , z] = perch;
    goal.x = x + Math.cos(around) * out;
    goal.z = z + Math.sin(around) * out;
    goal.y = perch ? perch[1] + 9 : high * (0.75 + g.high * 0.6) + Math.sin(time * 0.5 + g.turn * 3) * 1.6;
  }
  /** Settled, turning now and then to look about. */
  private sit(g: Gull, i: number, time: number, dt: number) {
    Object.assign(g, goal);
    g.vx = g.vy = g.vz = 0;
    g.bank = 0;
    g.flap *= 1 - Math.min(1, dt * 8);
    at.position.set(g.x, g.y, g.z);
    at.rotation.set(0, g.yaw + Math.sin(time * 0.3 + g.turn) * 0.6, 0, 'YXZ');
    this.crowd.own.setXYZ(i, g.beat, 0, 1);
  }
  /** Toward the goal, which is `far` off, or away from a plane. */
  private fly(g: Gull, i: number, time: number, dt: number, far: number, home: boolean) {
    const fast = Math.min(home ? 7 : 12, far * (home ? 1.3 : 0.9)) / (far || 1);
    const quick = Math.min(1, dt * 2.2);
    const was = Math.atan2(-g.vx, -g.vz);
    g.vx += ((goal.x - g.x) * fast - g.vx) * quick + push.x * 95 * dt;
    g.vy += ((goal.y - g.y) * fast - g.vy) * quick + push.y * 60 * dt;
    g.vz += ((goal.z - g.z) * fast - g.vz) * quick + push.z * 95 * dt;
    const speed = Math.hypot(g.vx, g.vy, g.vz);
    const most = FASTEST / Math.max(FASTEST, speed);
    g.vx *= most;
    g.vy *= most;
    g.vz *= most;
    g.x += g.vx * dt;
    g.z += g.vz * dt;
    g.y = Math.max(g.y + g.vy * dt, Math.min(land.surface(g.x, g.z) + 1.5, home ? goal.y : 999));
    const to = Math.atan2(-g.vx, -g.vz);
    if (speed > 0.6) g.yaw += angle(to - g.yaw) * Math.min(1, dt * 6);
    if (dt) g.bank += (clamp((angle(to - was) / dt) * 0.35, -0.9, 0.9) - g.bank) * Math.min(1, dt * 4);
    g.flap += (this.effort(g, time, home) - g.flap) * Math.min(1, dt * 5);
    g.beat += dt * (7 + g.flap * 9);
    at.position.set(g.x, g.y, g.z);
    at.rotation.set(clamp(g.vy * 0.06, -0.6, 0.6), g.yaw, g.bank, 'YXZ');
    this.crowd.own.setXYZ(i, g.beat, g.flap, 0);
  }
  /** Beats hard when frightened or climbing, and glides the rest of the time. */
  private effort(g: Gull, time: number, home: boolean) {
    if (push.most || g.scared > 4) return HARD;
    if (g.vy > 0.8 || home) return STEADY;
    return 0.06 + 0.36 * Math.max(0, Math.sin(time * 0.7 + g.turn * 5));
  }
  dispose() {
    this.crowd.dispose();
  }
}
