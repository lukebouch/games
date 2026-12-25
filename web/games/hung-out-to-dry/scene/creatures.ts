// Who lives here: gulls that wheel over the water, sheep that run from planes, and people who wave at them.
import {
  BufferAttribute,
  DoubleSide,
  Matrix4,
  Object3D,
  PlaneGeometry,
  SphereGeometry,
  type Scene,
  type Vector3,
} from 'three';
import * as L from '../land.ts';
import { Parts, V } from '../plane/parts.ts';
import { Crowd, DYED } from './crowd.ts';
import { FIELDS, inField } from './grounds.ts';
import { angle } from '../../../kit/math.ts';

const d = new Object3D();
/** A ball with few sides, as there are many of them and they are small. */
const round = (r: number) => new SphereGeometry(r, 6, 4);
const flat = (w: number, h: number) => new PlaneGeometry(w, h).rotateX(-Math.PI / 2);

// ---- gulls ----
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
type Gull = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  bank: number;
  beat: number;
  flap: number;
  flock: number;
  turn: number;
  wide: number;
  high: number;
  pace: number;
  /** Where it sits, if it isn't up. */ perch: readonly [number, number, number] | null;
  /** Seconds until it dares sit down again. */ up: number;
};
class Gulls {
  private all: Gull[] = [];
  private crowd: Crowd;
  private fresh = true;
  constructor(scene: Scene, perches: readonly (readonly [number, number, number])[]) {
    const r = L.rng(91);
    const one = (o: Partial<Gull>) =>
      this.all.push({
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: r() * 6,
        bank: 0,
        beat: r() * 6,
        flap: 0,
        flock: 0,
        turn: r() * 6.28,
        wide: 0.6 + r() * 0.7,
        high: r(),
        pace: (r() < 0.8 ? 1 : -1) * (0.75 + r() * 0.4),
        perch: null,
        up: 0,
        ...o,
      });
    FLOCKS.forEach(([x, z, , high, n], flock) => {
      for (let i = 0; i < n; i++) one({ flock, x, z, y: high });
    });
    for (const perch of perches) one({ perch, x: perch[0], y: perch[1], z: perch[2] });
    this.crowd = new Crowd(scene, gull(), this.all.length, 3, {
      craft: true,
      side: DoubleSide,
      // Wings beat from the shoulder, tips last. Sitting, they fold away. One right in front of the camera would fill
      // the screen, so it is drawn smaller the closer it is.
      vertex:
        'float s = abs(position.x); if (s > .12) { float in1 = min(s, .82), out1 = max(0., s - .82), a = sin(own.x) * own.y + .16 - own.y * .1, b = a + sin(own.x - .9) * own.y * .8 - .3; vec2 w = vec2(in1 * cos(a) + out1 * cos(b), in1 * sin(a) + out1 * sin(b)); transformed.y += mix(w.y, .03, own.z); transformed.x = sign(position.x) * mix(w.x, .17 + s * .03, own.z); transformed.z += own.z * s * .38; } transformed *= smoothstep(2., 7., distance(cameraPosition, instanceMatrix[3].xyz));',
    });
  }
  update(time: number, dt: number, planes: readonly Vector3[], lead: { x: number; z: number }) {
    this.all.forEach((g, i) => {
      const [fx, fz, wide, high] = FLOCKS[g.flock];
      const sits = !!g.perch;
      let sx = 0;
      let sy = 0;
      let sz = 0;
      let scare = 0;
      for (const p of planes) {
        const x = g.x - p.x;
        const y = g.y - p.y;
        const z = g.z - p.z;
        const l = Math.hypot(x, y, z);
        const k = 1 - l / 30;
        if (k > 0) {
          scare = Math.max(scare, k);
          sx += (x / l) * k;
          sy += (Math.abs(y / l) + 0.35) * k;
          sz += (z / l) * k;
        }
      }
      if (scare) g.up = 5 + g.high * 5;
      else g.up = Math.max(0, g.up - dt);
      const px = g.perch ? g.perch[0] : g.flock ? fx : lead.x;
      const py = g.perch ? g.perch[1] : 0;
      const pz = g.perch ? g.perch[2] : g.flock ? fz : lead.z;
      const home = sits && !g.up;
      const a = g.turn + time * 0.42 * g.pace;
      const w = sits ? 9 : wide * g.wide;
      const tx = home ? px : px + Math.cos(a) * w;
      const tz = home ? pz : pz + Math.sin(a) * w;
      const ty = home ? py : sits ? py + 9 : high * (0.75 + g.high * 0.6) + Math.sin(time * 0.5 + g.turn * 3) * 1.6;
      // Each begins on its own way round, or a flock would set out as one bird with many wings.
      if (this.fresh && !sits) {
        g.x = tx;
        g.y = ty;
        g.z = tz;
      }
      const far = Math.hypot(tx - g.x, ty - g.y, tz - g.z);
      if (home && far < 0.5) {
        // Settled, turning now and then to look about.
        g.x = px;
        g.y = py;
        g.z = pz;
        g.vx = g.vy = g.vz = 0;
        g.bank = 0;
        g.flap *= 1 - Math.min(1, dt * 8);
        d.position.set(g.x, g.y, g.z);
        d.rotation.set(0, g.yaw + Math.sin(time * 0.3 + g.turn) * 0.6, 0);
        this.crowd.own.setXYZ(i, g.beat, 0, 1);
      } else {
        const fast = Math.min(home ? 7 : 12, far * (home ? 1.3 : 0.9)) / (far || 1);
        const k = Math.min(1, dt * 2.2);
        const was = Math.atan2(-g.vx, -g.vz);
        g.vx += ((tx - g.x) * fast - g.vx) * k + sx * 95 * dt;
        g.vy += ((ty - g.y) * fast - g.vy) * k + sy * 60 * dt;
        g.vz += ((tz - g.z) * fast - g.vz) * k + sz * 95 * dt;
        const v = Math.hypot(g.vx, g.vy, g.vz);
        const most = 24 / Math.max(24, v);
        g.vx *= most;
        g.vy *= most;
        g.vz *= most;
        g.x += g.vx * dt;
        g.z += g.vz * dt;
        g.y = Math.max(g.y + g.vy * dt, Math.min(L.surface(g.x, g.z) + 1.5, home ? py : 999));
        const to = Math.atan2(-g.vx, -g.vz);
        if (v > 0.6) g.yaw += angle(to - g.yaw) * Math.min(1, dt * 6);
        if (dt) g.bank += (Math.max(-0.9, Math.min(0.9, (angle(to - was) / dt) * 0.35)) - g.bank) * Math.min(1, dt * 4);
        // Beats hard when frightened or climbing, and glides the rest of the time.
        const want =
          scare || g.up > 4
            ? 0.62
            : g.vy > 0.8 || home
              ? 0.5
              : 0.06 + 0.36 * Math.max(0, Math.sin(time * 0.7 + g.turn * 5));
        g.flap += (want - g.flap) * Math.min(1, dt * 5);
        g.beat += dt * (7 + g.flap * 9);
        d.position.set(g.x, g.y, g.z);
        d.rotation.set(Math.max(-0.6, Math.min(0.6, g.vy * 0.06)), g.yaw, g.bank, 'YXZ');
        this.crowd.own.setXYZ(i, g.beat, g.flap, 0);
      }
      d.scale.setScalar(1.15);
      d.updateMatrix();
      this.crowd.mesh.setMatrixAt(i, d.matrix);
    });
    this.fresh = false;
    this.crowd.changed();
  }
  dispose() {
    this.crowd.dispose();
  }
}

// ---- sheep ----
function sheep() {
  const p = new Parts();
  const wool = '#fff0dc';
  const dark = '#4a3f48';
  p.add(new SphereGeometry(0.5, 9, 6), wool, { y: 0.82, sx: 0.85, sy: 0.85, sz: 1.3 });
  p.add(round(0.3), wool, { y: 1.12, z: -0.46 });
  p.add(round(0.19), dark, { y: 1.06, z: -0.76, sy: 0.95, sz: 1.45, rx: 0.35 });
  for (const s of [-1, 1]) {
    p.box(0.2, 0.05, 0.1, dark, { x: s * 0.22, y: 1.16, z: -0.62 });
    for (const z of [-0.32, 0.36]) p.cyl(0.06, 0.05, 0.55, dark, { x: s * 0.22, y: 0.26, z }, 3);
  }
  return p.build();
}
/** Where they graze: the middle, how far they stray, and how many. */
export const PASTURES: readonly (readonly [x: number, z: number, wide: number, n: number])[] = [
  [FIELDS[3].x, FIELDS[3].z, 11, 14],
  [100, 181, 7, 6],
  [-112, 360, 5, 5],
  [-140, 118, 6, 5],
];
type Ewe = {
  x: number;
  z: number;
  yaw: number;
  tx: number;
  tz: number;
  wait: number;
  fear: number;
  step: number;
  size: number;
  at: number;
};
class Sheep {
  private all: Ewe[] = [];
  private crowd: Crowd;
  private r = L.rng(23);
  constructor(scene: Scene) {
    const { r } = this;
    PASTURES.forEach(([x, z, wide, n], at) => {
      for (let i = 0; i < n; i++) {
        const a = r() * 6.28;
        const w = Math.sqrt(r()) * wide;
        const ex = x + Math.cos(a) * w;
        const ez = z + Math.sin(a) * w;
        this.all.push({
          x: ex,
          z: ez,
          yaw: r() * 6,
          tx: ex,
          tz: ez,
          wait: r() * 8,
          fear: 0,
          step: r() * 6,
          size: i % 4 ? 1.25 : 0.85,
          at,
        });
      }
    });
    this.crowd = new Crowd(scene, sheep(), this.all.length, 1, { craft: true });
  }
  update(dt: number, planes: readonly Vector3[]) {
    const { r } = this;
    this.all.forEach((s, i) => {
      const [cx, cz, wide] = PASTURES[s.at];
      const y = L.ground(s.x, s.z);
      let ax = 0;
      let az = 0;
      for (const p of planes) {
        const x = s.x - p.x;
        const z = s.z - p.z;
        const l = Math.hypot(x, z) || 1;
        if (l < 38 && p.y - y < 30) {
          ax += (x / l) * (1 - l / 45);
          az += (z / l) * (1 - l / 45);
          s.fear = 1.6 + s.size;
        }
      }
      s.fear = Math.max(0, s.fear - dt);
      s.wait -= dt;
      if (ax || az) {
        const l = Math.hypot(ax, az);
        s.tx = s.x + (ax / l) * 9;
        s.tz = s.z + (az / l) * 9;
        s.wait = 3 + r() * 4;
      } else if (s.wait < 0) {
        const a = r() * 6.28;
        const w = Math.sqrt(r()) * wide;
        s.tx = cx + Math.cos(a) * w;
        s.tz = cz + Math.sin(a) * w;
        s.wait = 7 + r() * 9;
      }
      // Never out of its pasture, but round the edge of it.
      const out = Math.hypot(s.tx - cx, s.tz - cz);
      if (out > wide) {
        const turn = Math.atan2(s.tz - cz, s.tx - cx) + (i % 2 ? 0.7 : -0.7);
        s.tx = cx + Math.cos(turn) * wide;
        s.tz = cz + Math.sin(turn) * wide;
      }
      const dx = s.tx - s.x;
      const dz = s.tz - s.z;
      const l = Math.hypot(dx, dz);
      const v = l < 0.4 ? 0 : s.fear ? 7.5 : 0.9;
      if (v) {
        s.yaw += angle(Math.atan2(-dx, -dz) - s.yaw) * Math.min(1, dt * (s.fear ? 9 : 2));
        s.x -= Math.sin(s.yaw) * v * dt;
        s.z -= Math.cos(s.yaw) * v * dt;
        s.step += dt * (s.fear ? 15 : 5);
      }
      const hop = v ? Math.abs(Math.sin(s.step)) * (s.fear ? 0.4 : 0.05) : 0;
      d.position.set(s.x, L.ground(s.x, s.z) + hop - 0.03, s.z);
      d.rotation.set(v && s.fear ? Math.cos(s.step * 2) * 0.16 : 0, s.yaw, 0, 'YXZ');
      d.scale.setScalar(s.size);
      d.updateMatrix();
      this.crowd.mesh.setMatrixAt(i, d.matrix);
    });
    this.crowd.changed();
  }
  dispose() {
    this.crowd.dispose();
  }
}

// ---- people ----
/** `arm` marks the one that waves. */
function person() {
  const p = new Parts();
  const arm = (s: number) => {
    p.pole(V(s * 0.2, 1.38, 0), V(s * 0.36, 0.85, -0.05), 0.065, DYED, 4);
    p.ball(0.08, '#d9a07c', { x: s * 0.38, y: 0.78, z: -0.05 }, 0);
  };
  arm(1);
  const n = p.count;
  for (const s of [-1, 1]) p.cyl(0.09, 0.08, 0.7, '#3c3846', { x: s * 0.11, y: 0.35 }, 4);
  arm(-1);
  p.cyl(0.17, 0.3, 0.85, DYED, { y: 1.02 }, 7);
  p.add(round(0.17), '#d9a07c', { y: 1.62 });
  p.add(round(0.185), '#5b3a26', { y: 1.68, z: 0.04, sy: 0.9 });
  const g = p.build();
  return g.setAttribute(
    'arm',
    new BufferAttribute(
      Float32Array.from({ length: p.count }, (_, i) => +(i < n)),
      1,
    ),
  );
}
const COATS = ['#c8402f', '#3f7fae', '#e0a02c', '#4f8f6c', '#7d5a8f', '#fff0d2', '#a8506a'];
type Person = { x: number; y: number; z: number; yaw: number; rest: number; up: number; size: number };
class People {
  private all: Person[];
  private crowd: Crowd;
  constructor(scene: Scene, places: readonly (readonly [x: number, y: number, z: number, yaw: number])[]) {
    const r = L.rng(57);
    this.all = places.map(([x, y, z, yaw], i) => ({
      x,
      y,
      z,
      yaw,
      rest: yaw,
      up: 0,
      size: i % 5 === 4 ? 0.85 : 1.2 + r() * 0.12,
    }));
    this.crowd = new Crowd(
      scene,
      person(),
      this.all.length,
      2,
      {
        craft: true,
        head: 'attribute float arm;',
        vertex:
          'if (arm > .5) { float a = own.y * (2.35 + sin(own.x) * .42), c = cos(a), s = sin(a); vec2 q = position.xy - vec2(.2, 1.38); transformed.xy = vec2(.2, 1.38) + vec2(q.x * c - q.y * s, q.x * s + q.y * c); }',
      },
      COATS,
    );
  }
  update(time: number, dt: number, planes: readonly Vector3[]) {
    this.all.forEach((p, i) => {
      let near = 75;
      let to = p.rest;
      for (const a of planes) {
        const l = Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z);
        if (l < near) {
          near = l;
          to = Math.atan2(p.x - a.x, p.z - a.z);
        }
      }
      const on = near < 75;
      p.up += (+on - p.up) * Math.min(1, dt * 4);
      p.yaw += angle(to - p.yaw) * Math.min(1, dt * 4);
      // The nearer it comes the more they bounce.
      d.position.set(p.x, p.y + (near < 40 ? Math.abs(Math.sin(time * 6 + i)) * 0.22 * p.up : 0), p.z);
      d.rotation.set(0, p.yaw, 0);
      d.scale.setScalar(p.size);
      d.updateMatrix();
      this.crowd.mesh.setMatrixAt(i, d.matrix);
      this.crowd.own.setXY(i, time * 9 + i * 1.7, p.up);
    });
    this.crowd.changed();
  }
  dispose() {
    this.crowd.dispose();
  }
}

export class Creatures {
  private gulls: Gulls;
  private sheep: Sheep;
  private people: People;
  constructor(scene: Scene) {
    const perches: [number, number, number][] = [];
    const stand: [number, number, number, number][] = [];
    const land = (x: number, z: number, yaw: number) => {
      stand.push([x, L.ground(x, z), z, yaw]);
    };
    const on = new Matrix4();
    const v = V(0, 0, 0);
    const from = (x: number, y: number, z: number): [number, number, number] => {
      v.set(x, y, z).applyMatrix4(on);
      return [v.x, v.y, v.z];
    };
    L.quays().forEach((q, i) => {
      const s = Math.sin(q.yaw);
      const c = Math.cos(q.yaw);
      on.makeRotationY(q.yaw + Math.PI).setPosition(q.x + s * 2 + c * 4.2, 0, q.z + c * 2 - s * 4.2);
      stand.push([...from(-0.6, 1.35, -q.far + 0.4), q.yaw + Math.PI]);
      if (i % 2) stand.push([...from(0.5, 1.35, -q.far * 0.45), q.yaw]);
      perches.push(from(-2.6, 2.32, -q.far - 0.7), from(2.6, 2.32, -q.far + 1.1));
      if (i % 2) {
        on.makeRotationY(q.yaw + Math.PI).setPosition(q.x, q.y, q.z);
        perches.push(from(0, 5.75, 1.5), from(0, 5.75, 0.2));
      }
    });
    // Outside the church, up the lighthouse, on the bridge, in the fields, and under the washing.
    const ch = L.CHURCH;
    const s = Math.sin(ch.yaw);
    const c = Math.cos(ch.yaw);
    for (const [f, a] of [
      [9.5, -1.2],
      [10.4, 0.6],
      [9.2, 2],
    ])
      land(ch.x + s * f + c * a, ch.z + c * f - s * a, ch.yaw + a);
    stand.push([L.LIGHT.x - 0.95, L.LIGHT.y + 13.7, L.LIGHT.z + 0.95, 2.4]);
    for (const x of [-22, -19.5, 30])
      stand.push([L.BRIDGE.x + x, L.BRIDGE.deck + 0.8, L.BRIDGE.z + (x > 0 ? -2 : 2), x > 0 ? 0 : Math.PI]);
    for (const [n, u, w] of [
      [0, 0.3, 0.2],
      [1, -0.4, -0.3],
      [2, 0.1, 0.5],
      [3, 1.15, 0],
    ]) {
      const [x, z] = inField(FIELDS[n], u, w);
      land(x, z, n * 2);
    }
    for (const l of L.strung()) {
      if (l.foot[0] > 1 && l.foot[0] < 40) land(l.a[0] + 1.6, l.a[2] + 1.2, l.yaw);
    }
    L.houses().forEach(h => {
      if (h.kind % 9 === 0) land(h.x - Math.sin(h.yaw) * 6.5, h.z - Math.cos(h.yaw) * 6.5, h.yaw);
    });
    this.gulls = new Gulls(scene, perches);
    this.sheep = new Sheep(scene);
    this.people = new People(scene, stand);
  }
  update(time: number, dt: number, planes: readonly Vector3[], lead: { x: number; z: number }) {
    this.gulls.update(time, dt, planes, lead);
    this.sheep.update(dt, planes);
    this.people.update(time, dt, planes);
  }
  dispose() {
    for (const t of [this.gulls, this.sheep, this.people]) t.dispose();
  }
}
