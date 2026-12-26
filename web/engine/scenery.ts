import { carAt } from './coaster.ts';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  Points,
  PointsMaterial,
  Quaternion,
  Vector3,
} from 'three';
import { cast, groundAt, lieAt, type Axle, type Box, type Car, type World } from './world.ts';
import { freight } from './land.ts';
import { hash } from './kit.ts';
import type { Rig } from '../kit/three/rig.ts';
import type { Moving, Motion } from './bake.ts';
import { Roost } from './roost.ts';
import { FlyingFish } from './fish.ts';
import { butterflies } from './butterflies.ts';
import { Loose } from './loose.ts';
import { Windup } from './windup.ts';
import type { Ripples } from './water.ts';

/** The view test is centred on the pivot. A waterfall hangs far below its lip, and a bird circles far from its axis. */
export function sweepRadius(mesh: Mesh, m: Motion) {
  const g = mesh.geometry;
  if (!g.boundingSphere) g.computeBoundingSphere();
  const sphere = g.boundingSphere!;
  const lift =
    m.kind === 'rock' && m.axis === 'lift'
      ? Math.abs(m.swing)
      : m.kind === 'carousel'
        ? Math.abs(m.bob) * 0.46
        : m.kind === 'boat'
          ? 0.17
          : 0;
  let travel = 0;
  if (m.kind === 'train') {
    // carAt measures displacement from the first point, with the carriage set back by its offset.
    const [x0, y0, z0] = m.track.points[0];
    for (const [x, y, z] of m.track.points) travel = Math.max(travel, Math.hypot(x - x0 + m.offset, y - y0, z - z0));
  }
  return sphere.center.length() + sphere.radius + lift + travel;
}

/** Geometry is baked in world coordinates. Centre it once so the whole model turns about its hub. */
export function animate(mesh: Mesh, m: Motion) {
  const { x, y, z, yaw } = m;
  const phase = x * 0.13 + z * 0.21;
  const along = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const across = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const up = new Vector3(0, 1, 0);
  const tilt = new Quaternion();
  // The baked positions are shared across loads. Only centre this mesh’s copy.
  mesh.geometry.setAttribute('position', mesh.geometry.getAttribute('position').clone());
  mesh.geometry.translate(-x, -y, -z);
  return (t: number) => {
    mesh.position.set(x, y, z);
    switch (m.kind) {
      case 'ferris':
        mesh.quaternion.setFromAxisAngle(across, 0.115 * t);
        break;
      case 'gondola': {
        const a = m.angle + 0.115 * t;
        mesh.position.addScaledVector(along, m.r * (Math.cos(a) - Math.cos(m.angle)));
        mesh.position.y += m.r * (Math.sin(a) - Math.sin(m.angle));
        break;
      }
      case 'carousel':
        mesh.quaternion.setFromAxisAngle(up, t * 0.4);
        mesh.position.y += m.bob * 0.46 * Math.sin(2.4 * t);
        break;
      case 'train': {
        const p = carAt(m, t);
        mesh.position.set(p.x, p.y, p.z);
        mesh.quaternion.setFromAxisAngle(up, p.turn);
        if (!m.upright) mesh.quaternion.multiply(tilt.setFromAxisAngle(across, p.pitch));
        break;
      }
      case 'wheel':
        mesh.quaternion.setFromAxisAngle(along, -0.48 * t);
        break;
      case 'clock':
        mesh.quaternion.setFromAxisAngle(across, (-Math.PI * 2 * (t % m.period)) / m.period);
        break;
      case 'rock': {
        const a = m.swing * Math.sin(m.rate * t + (m.phase ?? 0));
        if (m.axis === 'lift') mesh.position.y += Math.max(0, a);
        else mesh.quaternion.setFromAxisAngle(m.axis === 'up' ? up : m.axis === 'along' ? along : across, a);
        break;
      }
      case 'freight': {
        const f = freight(t, m.l);
        mesh.position.addScaledVector(along, f.at);
        if (f.hid) mesh.position.y -= 1e3;
        mesh.quaternion.setFromAxisAngle(up, f.dir < 0 ? Math.PI : 0);
        break;
      }
      case 'sails':
        mesh.quaternion.setFromAxisAngle(across, -0.26 * t);
        break;
      case 'boat':
        mesh.position.y += 0.17 * Math.sin(t * 1.4 + phase);
        mesh.quaternion.setFromAxisAngle(across, 0.045 * Math.sin(t * 1.15 + phase));
        break;
      case 'balloon':
        mesh.position.y += 3 * Math.sin(t * 0.23 + phase);
        mesh.position.x += 6 * Math.sin(t * 0.12 + phase);
        break;
      case 'car':
        // Opposite cables shuttle in opposite directions, slowing at each end.
        mesh.position.addScaledVector(along, m.lane * (12.5 + 55 * Math.sin(t * 0.09 - Math.asin(12.5 / 55))));
        break;
    }
    mesh.updateMatrix();
  };
}

/** Daytime flocks bank round the field, alternating a few beats with a long glide. */
function flock(r: Rig, w: World, time: number, group: number) {
  const rx = w.w * (group ? 0.33 : 0.41);
  const rz = w.d * (group ? 0.42 : 0.3);
  const angle = (time * 8) / (rx + rz) + group * 3.3 + (w.backdrop.land?.seed ?? 0);
  const sea = w.backdrop.land?.base === 'coast';
  const feather = sea ? '#fff8e5' : '#41475a';
  for (let i = 0; i < (group ? 3 : 5); i++) {
    const side = i % 2 ? -1 : 1;
    const rank = Math.ceil(i / 2);
    const phase = time + i * 1.7;
    const a = angle - (rank * 2.5) / rx;
    const x = (rx + side * rank * 2) * Math.cos(a);
    const z = (rz + side * rank * 2) * Math.sin(a);
    const y = w.ceiling + 5 + 6 * group + 1.6 * Math.sin(phase * 0.55);
    const beat = Math.max(0, Math.sin(phase * 1.3)) * Math.sin(phase * 10);
    r.reset()
      .move(x, y, z)
      .ry(Math.atan2(rx * Math.sin(a), -rz * Math.cos(a)))
      .rz(0.18 + Math.sin(phase) * 0.12);
    r.box(0.19, 0.17, 0.68, feather).box(0.14, 0.09, 0.2, sea ? '#e2a63d' : '#303542', 0, 0, -0.39);
    for (const s of [-1, 1]) {
      r.push()
        .rz(s * (0.27 + beat * 0.68))
        .box(0.56, 0.1, 0.28, feather, s * 0.28);
      r.move(s * 0.54, 0, 0)
        .rz(s * (-0.46 + beat * 0.21))
        .box(0.44, 0.07, 0.19, '#31394c', s * 0.21, 0, 0.06)
        .pop();
    }
  }
}

const glow = [0.78, 0.68, 0.38, 0] as const;
const sky = [0, 0, 0, 1] as const;
/** Snow is whiter than whatever lights it, but not so bright by night that it shines. */
const snowy = [0.4, 0.42, 0.45, 1] as const;
/** Seconds a found bell sparkles for, and the flight of each of its paper lanterns. */
const MOTES = 2.4;
const LIFT = 10;
const PAPER = 6;
/** Castle Creek alone has fourteen braziers (182 boxes) before sky birds,
 * leaves and spray. Allow another 32 for four simultaneous impacts. */
export const WILDLIFE = 384;

/** The arena accepts a sound only when the moving part itself is in sight. */
export type SceneryCue = (
  cue: 'flutter' | 'ratchet' | 'fruitTap' | 'cowbell',
  x: number,
  y: number,
  z: number,
  loud: number,
) => boolean;

/** The marked bell within a few metres of someone standing at x, y, z, if any. A floor above or below doesn't count. */
export function bellNear(bells: readonly Box[], x: number, y: number, z: number) {
  return bells.find(b => Math.hypot((b.x0 + b.x1) / 2 - x, (b.z0 + b.z1) / 2 - z) < 3 && Math.abs(b.y0 - y) < 2);
}

/** Only the nearby trees shed leaves. At night a few fireflies take their place. */
export class Outdoors {
  private world: World;
  private toy?: Windup;
  private roosts: Roost[] = [];
  private auction: { box: Box; hit: number; pending: boolean }[] = [];
  private fish: FlyingFish;
  private loose: Loose;
  private trees: { x: number; y: number; z: number; floor: number; seed: number }[] = [];
  private jets: Box[] = [];
  private plumes: Box[] = [];
  private races: Axle[] = [];
  private engines: Car[] = [];
  private weeds: Box[] = [];
  /** Where snow drifts down: from the box's top through its footprint. */
  private flurries: Box[] = [];
  /** Blossom canopies: their underside, half-extents and the ground beneath. */
  private blossoms: { x: number; y: number; z: number; hx: number; hz: number; floor: number; seed: number }[] = [];
  /** A bell just found, and when by the drift clock. */
  private found?: { x: number; y: number; z: number; at: number };
  constructor(w: World, wheels: Pick<Moving, 'motion'>[], ripples?: Ripples) {
    this.world = w;
    this.fish = new FlyingFish(w, ripples);
    this.loose = new Loose(w);
    for (const wheel of wheels) {
      if (wheel.motion.kind === 'train' && wheel.motion.chimney) this.engines.push(wheel.motion);
      if (wheel.motion.kind !== 'wheel') continue;
      const { x, y, z, yaw, r } = wheel.motion;
      const water = w.water.find(q => x >= q.x0 && x < q.x1 && z >= q.z0 && z < q.z1);
      if (water && y - water.y < r * 1.13) this.races.push({ x, y: water.y, z, yaw, r });
    }
    for (const b of w.boxes) {
      if (!b.emit) continue;
      if (b.emit === 'windup' || b.emit === 'bell') {
        this.toy ??= Windup.at(w, b);
        continue;
      }
      if (
        b.emit === 'show' ||
        b.emit === 'sweep' ||
        b.emit === 'meteors' ||
        b.emit === 'citrus' ||
        b.emit === 'blossom'
      )
        continue;
      if (b.emit === 'pigeons' || b.emit === 'macaws' || b.emit === 'gulls') {
        this.roosts.push(new Roost(b, b.emit));
        continue;
      }
      if (b.emit === 'auction') {
        this.auction.push({ box: b, hit: -Infinity, pending: false });
        continue;
      }
      if (b.emit === 'tumbleweed') {
        this.weeds.push(b);
        continue;
      }
      if (b.emit === 'spray') {
        this.jets.push(b);
        continue;
      }
      if (b.emit === 'snow') {
        this.flurries.push(b);
        continue;
      }
      const x = (b.x0 + b.x1) / 2;
      const z = (b.z0 + b.z1) / 2;
      if (b.emit === 'petals') {
        const floor = Math.min(b.y0 - 0.5, lieAt(w, x, z));
        this.blossoms.push({
          x,
          y: b.y0,
          z,
          hx: (b.x1 - b.x0) / 2,
          hz: (b.z1 - b.z0) / 2,
          floor,
          seed: hash(Math.round(x * 10), Math.round(z * 10), 9),
        });
        continue;
      }
      if (b.emit !== 'leaves') {
        this.plumes.push(b);
        continue;
      }
      this.trees.push({
        x,
        y: b.y0,
        z,
        floor: b.y0 - 4.8 * (b.x1 - b.x0),
        seed: hash(Math.round(x * 10), Math.round(z * 10), 8),
      });
    }
  }
  startle(at: readonly number[], n: readonly number[], t: number) {
    // The wire has the face and the point. A two-centimetre ray across it
    // identifies the solid behind the paint. Allow for millimetre rounding,
    // but reject rays that start inside a nearby solid or miss that face.
    const hit = cast(
      this.world,
      at[0] + n[0] * 0.01,
      at[1] + n[1] * 0.01,
      at[2] + n[2] * 0.01,
      -n[0],
      -n[1],
      -n[2],
      0.02,
    );
    if (!hit || hit.box < 0 || Math.abs(hit.dist - 0.01) > 0.001) return;
    const box = this.world.boxes[hit.box];
    if (this.toy?.body === box) {
      this.toy.wind(t);
      return;
    }
    if (box.roost !== undefined) {
      for (const roost of this.roosts) roost.startle(box, t);
      // The little brass bell overlaps the post by 5 cm. Only paint inside
      // its actual outline on the front of that post should ring it.
      for (const a of this.auction) {
        const b = a.box;
        if (
          b.roost !== box.roost ||
          t - a.hit < 0.7 ||
          at[0] < b.x0 ||
          at[0] > b.x1 ||
          at[1] < b.y0 ||
          at[1] > b.y1 ||
          at[2] < b.z0 ||
          at[2] > b.z1
        )
          continue;
        a.hit = t;
        a.pending = true;
      }
    }
    this.loose.hit(box, at, n, t);
  }
  /** Lift a ring of gold motes off a bell, once, starting now. */
  sparkle(bell: Box, t: number) {
    this.found = { x: (bell.x0 + bell.x1) / 2, y: bell.y0, z: (bell.z0 + bell.z1) / 2, at: t };
  }
  /** The bell's gold glint gives way to six little lights rising by the fox, under the eaves. */
  private motes(r: Rig, eye: Vector3, t: number) {
    const { x, y, z, at } = this.found!;
    const age = t - at;
    const u = age / MOTES;
    if (age < 0 || age >= LIFT + PAPER * 0.43) {
      this.found = undefined;
      return;
    }
    for (let i = 0; i < PAPER; i++) {
      const f = (age - (i + 1) * 0.43) / LIFT;
      if (f <= 0 || f >= 1) continue;
      const side = i % 2 ? 1 : -1;
      const a = f * 8 + i * 2.4;
      const px = x + 0.55 + side * (1.31 + 2 * f) + 5 * f * f + 0.22 * Math.sin(a);
      const py = y + 0.65 + f * (14 + i * 0.8) + 0.2 * Math.sin(a * 1.3);
      const pz = z - 0.65 + 0.18 * Math.sin(a * 1.6) + 5.6 * f * f;
      const size = Math.min(1, f * 19, (1 - f) * 6, (Math.hypot(px - eye.x, py - eye.y, pz - eye.z) - 0.7) / 2.5);
      if (size <= 0) continue;
      r.reset()
        .move(px, py, pz)
        .ry(0.48 * a)
        .rz(0.13 * Math.sin(a))
        .scale(size);
      r.box(0.33, 0.42, 0.33, i % 3 ? '#ffb33f' : '#ff6542').box(0.346, 0.17, 0.346, i % 3 ? '#ffe895' : '#ffad5d');
      for (const s of [-1, 1]) r.box(0.25, 0.05, 0.25, '#8c3020', 0, s * 0.228);
      r.box(0.09, 0.07, 0.09, '#fff0ac', 0, -0.263)
        .move(0, -0.28, 0)
        .rz(0.35 * Math.cos(a * 2))
        .box(0.04, 0.14, 0.04, '#e74b29', 0, -0.06);
    }
    if (u >= 1) return;
    if (u < 0.2) {
      // Just in front of the bell as seen, so it is never inside it.
      const s = 0.32 * Math.sin((Math.PI * u) / 0.2);
      const facing = Math.atan2(eye.x - x, eye.z - z);
      r.reset()
        .move(x + 0.15 * Math.sin(facing), y + 0.04, z + 0.15 * Math.cos(facing))
        .ry(facing)
        .rz(Math.PI / 4);
      r.box(s, 0.025, 0.025, '#fff6d0').box(0.025, s, 0.025, '#fff6d0');
    }
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8 + 1.8 * u;
      const out = 0.12 + 0.8 * Math.sqrt(u);
      const twinkle = 0.7 + 0.3 * Math.sin(t * 19 + i * 2.3);
      const size = (i % 2 ? 0.035 : 0.05) * twinkle * Math.min(1, u * 10, (1 - u) * 4);
      r.reset().box(
        size,
        size,
        size,
        i % 2 ? '#fff1b0' : '#ffc94a',
        x + out * Math.cos(a),
        y + 1.3 * u * (1.4 - u) + 0.05 * (i % 3),
        z + out * Math.sin(a),
      );
    }
  }
  draw(
    w: World,
    batch: { rig: Rig; light: readonly [number, number, number, number] | Float32Array },
    smoke: Rig,
    eye: Vector3,
    t: number,
    night: boolean,
    hear?: SceneryCue,
    wind = 1,
  ) {
    const r = batch.rig;
    batch.light = night ? glow : sky;
    if (!night) {
      flock(r, w, t, 0);
      flock(r, w, t, 1);
    }
    for (const { x, y, z, floor, seed } of this.trees) {
      const distance = (x - eye.x) ** 2 + (z - eye.z) ** 2;
      if (distance > 32 ** 2) continue;
      const fade = Math.min(1, (32 ** 2 - distance) / 420);
      const a = seed * 53;
      if (night) {
        const size = fade * 0.052 * Math.max(0, Math.sin(t * 2.5 + a));
        if (size > 0.005)
          r.reset().box(
            size,
            size,
            size,
            '#fff584',
            x + 2 * Math.cos(t * 0.6 + a),
            floor + 1.25 + 0.55 * Math.sin(t + a),
            z + 2 * Math.sin(t * 0.7 + a),
          );
      } else {
        const f = (t / (7 + seed * 5) + seed) % 1;
        if (f > 0.56) continue;
        const u = f / 0.56;
        const size = fade * 0.15 * Math.min(1, u * 10, (1 - u) * 8);
        r.reset().move(
          x + 1.75 + 1.8 * u + 0.5 * Math.sin(t * 2 + a),
          y + (floor - y) * u,
          z + 1.4 * Math.cos(a) + 0.55 * Math.sin(t * 1.4 + a),
        );
        r.ry(t * 2 + a)
          .rx(Math.sin(t * 4 + a))
          .box(size, size * 0.16, size * 0.62, seed < 0.5 ? '#9dc74a' : '#d9b54c');
      }
    }
    // Three petals per canopy, each on its own clock, so only two or three are ever falling at once.
    for (const { x, y, z, hx, hz, floor, seed } of this.blossoms) {
      const distance = (x - eye.x) ** 2 + (z - eye.z) ** 2;
      if (distance > 32 ** 2) continue;
      const fade = Math.min(1, (32 ** 2 - distance) / 420);
      for (let i = 0; i < 3; i++) {
        const a = seed * 53 + i * 2.1;
        const ox = hx * 0.8 * Math.cos(a);
        const oz = hz * 0.8 * Math.sin(a);
        if (night) {
          const size = fade * 0.05 * Math.max(0, Math.sin(t * 2.1 + a));
          if (size > 0.005)
            r.reset().box(
              size,
              size,
              size,
              i % 2 ? '#ffd27a' : '#ffbf5e',
              x + ox + 1.4 * Math.cos(t * 0.5 + a),
              floor + 1.1 + 0.5 * Math.sin(t * 0.8 + a),
              z + oz + 1.4 * Math.sin(t * 0.6 + a),
            );
          continue;
        }
        const f = (t / (6 + seed * 4 + i) + seed + i * 0.33) % 1;
        if (f > 0.7) continue;
        const u = f / 0.7;
        const size = fade * 0.11 * Math.min(1, u * 10, (1 - u) * 8);
        const sway = Math.sin(t * 2.3 + a);
        r.reset().move(x + ox + 1.2 * u + 0.45 * sway, y + (floor - y) * u, z + oz + 0.4 * Math.cos(t * 1.7 + a));
        r.ry(t * 1.5 + a)
          .rx(0.9 * sway)
          .rz(0.5 * Math.sin(t * 3.1 + a))
          .box(size, size * 0.12, size * 0.8, i ? '#ffc4d8' : '#ff9fc0');
      }
    }
    batch.light = snowy;
    // A flake for every few square metres, each on its own clock, falling slowly and carried east on the wind, turning
    // as it goes.
    for (const b of this.flurries) {
      const x = (b.x0 + b.x1) / 2;
      const z = (b.z0 + b.z1) / 2;
      const wide = b.x1 - b.x0;
      const deep = b.z1 - b.z0;
      const distance = Math.hypot(x - eye.x, z - eye.z) - Math.max(wide, deep) / 2;
      if (distance > 45) continue;
      const fade = Math.min(1, (45 - distance) / 12);
      const n = Math.min(40, Math.max(6, Math.round((wide * deep) / 5)));
      const fall = b.y1 - b.y0;
      for (let i = 0; i < n; i++) {
        const a = hash(Math.round(b.x0), Math.round(b.z0), i);
        const c = hash(i, Math.round(b.y0), 31);
        const long = fall / (0.7 + 0.4 * c);
        const u = (t / long + a) % 1;
        const lap = Math.floor(t / long + a);
        const sx = b.x0 + wide * hash(lap, i, 32);
        const sz = b.z0 + deep * hash(lap, i, 33);
        const fx = sx + u * long * 0.55 + 0.4 * Math.sin(t * 1.3 + a * 20);
        const fz = sz + u * long * 0.12 + 0.3 * Math.cos(t * 1.1 + c * 20);
        const fy = b.y1 - fall * u;
        if (fy < groundAt(w, fx, fz)) continue;
        const size = fade * (0.08 + 0.05 * c) * Math.min(1, u * 12, (1 - u) * 12);
        r.reset()
          .move(fx, fy, fz)
          .ry(t * 1.7 + a * 9)
          .rx(t * 1.1 + c * 7)
          .box(size, size, size, c < 0.5 ? '#ffffff' : '#eef5ff');
      }
    }
    if (this.toy) {
      batch.light = this.toy.light;
      this.toy.draw(r, eye, t, hear);
    }
    batch.light = sky;
    for (const roost of this.roosts) roost.draw(r, eye, t, hear);
    for (const a of this.auction) {
      if (a.pending) {
        a.pending = false;
        const b = a.box;
        if (t - a.hit < 0.16) hear?.('cowbell', (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2, 0.32);
      }
    }
    this.loose.draw(r, eye, t, hear);
    if (!night) {
      this.fish.draw(r, eye, t);
      if (w.decor?.flowers) butterflies(w.decor.flowers, r, eye, t);
    }
    // Small arcs of spray where the turning paddles leave the mill race.
    for (const { x, y, z, yaw, r: radius } of this.races) {
      r.reset().move(x, y, z).ry(yaw);
      for (let i = 0; i < 12; i++) {
        const u = (t * 1.65 + i * 0.37) % 1;
        const size = (1 - u) * 0.105;
        r.box(
          size,
          size,
          size,
          i % 2 ? '#e4fcff' : '#94ddea',
          Math.sin(i * 17) * 0.46,
          (0.8 + i * 0.06) * u * (1 - u),
          0.45 * radius + u * (0.8 + i * 0.08),
        );
      }
    }
    // A tumbleweed bowls down each run before the wind, hopping, and comes round again after a while away.
    for (const b of this.weeds) {
      const east = b.x1 - b.x0 > b.z1 - b.z0;
      const l = east ? b.x1 - b.x0 : b.z1 - b.z0;
      const wide = east ? b.z1 - b.z0 : b.x1 - b.x0;
      const seed = hash(Math.round(b.x0), Math.round(b.z0), 9);
      const lap = l + 20 + 30 * seed;
      const d = (t * 2.2 + 0.7 * Math.sin(t * 0.8 + seed * 9) + seed * lap + 1) % lap;
      if (d > l) continue;
      const far = (east ? b.x0 : b.z0) + d;
      const mid = (east ? b.z0 + b.z1 : b.x0 + b.x1) / 2 + Math.max(0, wide / 2 - 0.6) * Math.sin(d * 0.19 + seed * 40);
      const x = east ? far : mid;
      const z = east ? mid : far;
      if ((x - eye.x) ** 2 + (z - eye.z) ** 2 > 70 ** 2) continue;
      const hop = d / 2.4;
      const n = Math.floor(hop);
      const high = Math.max(0, hash(n, Math.round(b.z0), 10) - 0.3);
      const k = Math.min(1, d, l - d) * (0.85 + 0.4 * seed);
      r.reset()
        .move(x, b.y0 + 0.42 * k + 3.2 * high * (hop - n) * (n + 1 - hop), z)
        .ry(east ? 0 : -Math.PI / 2)
        .scale(k)
        .rz(-d / 0.42);
      // A ball of twigs: each one a chord of it, every way round.
      for (let i = 0; i < 16; i++) {
        const off = 0.12 + 0.24 * ((i * 0.618) % 1);
        r.push()
          .ry(i * 2.4)
          .rz(Math.acos(1 - (i + 0.5) / 8))
          .ry(i * 1.1)
          .box(0.045, 2 * Math.sqrt(0.176 - off * off), 0.045, ['#b08c58', '#8f6f42', '#c9a66b'][i % 3], off)
          .pop();
      }
    }
    batch.light = glow;
    if (this.found) this.motes(r, eye, t);
    for (const b of this.jets) {
      const x = (b.x0 + b.x1) / 2;
      const z = (b.z0 + b.z1) / 2;
      if (Math.hypot(x - eye.x, z - eye.z) > 65) continue;
      for (let i = 0; i < 48; i++) {
        const a = (i * Math.PI) / 4;
        const u = (t * 0.78 + i / 48) % 1;
        const radius = 0.2 + 4.5 * u;
        const px = x + radius * Math.cos(a);
        const py = b.y1 + u * (9 - 14 * u);
        const pz = z + radius * Math.sin(a);
        // Walking through the spray shouldn't let a single drop fill the view.
        const size = Math.min(1, (Math.hypot(px - eye.x, py - eye.y, pz - eye.z) - 0.5) / 2.5);
        if (size > 0) r.reset().box(0.17 * size, 0.26 * size, 0.17 * size, i % 2 ? '#aafaff' : '#55dfff', px, py, pz);
      }
    }
    // Sample where the chimney was at each chuff so the puffs hang in the air through a bend.
    for (const engine of this.engines) {
      if ((engine.x - eye.x) ** 2 + (engine.z - eye.z) ** 2 > 65 ** 2) continue;
      const [forward, height] = engine.chimney!;
      for (let i = 0; i < 3; i++) {
        const age = (i + ((t * 3) % 1)) / 3;
        if (age > t) break;
        if (age === 0) continue;
        const p = carAt(engine, t - age);
        const a = engine.yaw + p.turn;
        const x = p.x + forward * Math.cos(a);
        const z = p.z - forward * Math.sin(a);
        if ((x - eye.x) ** 2 + (z - eye.z) ** 2 > 40 ** 2) continue;
        const size = (0.18 + 0.3 * age) * Math.min(1, age * 14, (1 - age) * 4);
        smoke.reset().move(x + age * age * 0.4, p.y + height + age * 1.26, z);
        smoke.ry(age * 1.5).ball(size, size * 0.9, size, '#fff4df');
      }
    }
    for (const b of this.plumes) {
      const x = (b.x0 + b.x1) / 2;
      const y = b.y1;
      const z = (b.z0 + b.z1) / 2;
      if (b.emit === 'smoke') {
        for (let i = 0; i < 7; i++) {
          const u = (t * 0.18 + i / 7 + Math.abs(x)) % 1;
          const a = t - u * 4 + z;
          const size = (0.42 + 1.25 * u) * Math.min(1, (1 - u) * 3, u * 15);
          smoke
            .reset()
            .move(
              x + 3.6 * wind * u * u + u * 0.4 * Math.sin(a),
              y + 5.6 * u,
              z + u * (1.4 * wind + 0.4 * Math.cos(a)),
            );
          smoke.ry(a * 0.3).box(size, size * 0.84, size, '#e3e1d8');
        }
      } else {
        for (const side of [-1, 0, 1]) {
          const h = 0.4 + 0.13 * Math.sin(t * 8 + side * 2) + 0.07 * Math.cos(t * 13 + side);
          r.reset()
            .move(x + side * 0.23, y - 0.32 - Math.abs(side) * 0.16, z - 0.14)
            .rz(0.18 * Math.sin(t * 6 + side))
            .up(0.16, h, 0.18, '#ff7925');
        }
        for (let i = 0; i < 10; i++) {
          const u = (t * (0.5 + i * 0.02) + i * 0.37) % 1;
          const a = i * 17 + t * 3;
          const size = 0.08 * (1 - u);
          r.reset()
            .move(x + u * 0.45 + 0.21 * Math.sin(a), y - 0.24 + 1.9 * u, z + 0.22 * Math.cos(a))
            .rz(a)
            .box(size, size * 1.5, size, '#ffac35');
        }
      }
    }
  }
}

/** Beams fade into the sky. One buffer holds each shell and its trailing sparks, with no extra scene lights. */
export function nightShow(b: Box) {
  const x = (b.x0 + b.x1) / 2;
  const y = b.y1;
  const z = (b.z0 + b.z1) / 2;
  const haze = new CylinderGeometry(4, 0.28, 68, 10, 1, true).translate(0, 34, 0);
  const v = haze.getAttribute('position');
  const tint = new Float32Array(v.count * 3);
  for (let i = 0; i < v.count; i++) {
    if (v.getY(i) < 1) tint.fill(1, 3 * i, 3 * i + 3);
  }
  haze.setAttribute('color', new BufferAttribute(tint, 3));
  const add = { vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false };
  const cone = new Mesh(
    haze,
    new MeshBasicMaterial({ ...add, color: x > 0 ? '#76ddff' : '#ffa6e2', opacity: 0.14, side: DoubleSide }),
  );
  cone.position.set(x, y, z);
  const g = new BufferGeometry();
  const pos = new BufferAttribute(new Float32Array(72 * 3 * 3), 3);
  const col = new BufferAttribute(new Float32Array(pos.array.length), 3);
  g.setAttribute('position', pos);
  g.setAttribute('color', col);
  const sparks = new Points(g, new PointsMaterial({ ...add, size: 0.88 }));
  const c = new Color();
  sparks.position.set(x, y + 42, z);
  sparks.frustumCulled = false;
  const phase = Math.abs(x * 0.73 + z * 0.38);
  return {
    cone,
    sparks,
    pose(t: number, visible: boolean) {
      cone.visible = sparks.visible = visible;
      if (!visible) return;
      cone.rotation.set(0.34 * Math.cos(t * 0.39 + phase), 0, 0.53 * Math.sin(t * 0.65 + phase));
      cone.updateMatrix();
      const time = (t + phase) / 6;
      const burst = Math.floor(time);
      const age = (time - burst) * 6;
      if (age > 2.45) {
        sparks.visible = false;
        return;
      }
      c.set(['#ff437b', '#64fff5', '#ffc542', '#a582ff', '#83ff58'][burst % 5]);
      for (let i = 0; i < 72; i++) {
        const a = i * 2.4 + burst;
        const h = (i + 0.5) / 36 - 1;
        const r = Math.sqrt(1 - h * h);
        for (let j = 0; j < 3; j++) {
          const u = Math.max(0, age - 0.07 * j);
          const d = 18 * (1 - Math.exp(-1.6 * u));
          const at = i * 3 + j;
          const light = (1 - u / 2.5) * (j ? 0.55 / j : 2.2) * (0.85 + 0.15 * Math.cos(i * 8 + t * 13));
          pos.setXYZ(at, d * r * Math.cos(a), d * h - 3.2 * u * u, d * r * Math.sin(a));
          col.setXYZ(at, light * c.r, light * c.g, light * c.b);
        }
      }
      pos.needsUpdate = col.needsUpdate = true;
    },
  };
}

/**
 * Shooting stars across one side of the night sky, which is the side of the map the box is on. A few tapered streaks in
 * one buffer, drawn round the camera as the stars are.
 */
export function meteors(b: Box) {
  const N = 3;
  const R = 1300;
  const mid = Math.atan2(b.x0 + b.x1, -(b.z0 + b.z1));
  const g = new BufferGeometry();
  const pos = new BufferAttribute(new Float32Array(N * 9), 3);
  const col = new BufferAttribute(new Float32Array(N * 9), 3);
  g.setAttribute('position', pos);
  g.setAttribute('color', col);
  const mesh = new Mesh(
    g,
    new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      fog: false,
      side: DoubleSide,
    }),
  );
  mesh.frustumCulled = false;
  const head = new Vector3();
  const tail = new Vector3();
  const side = new Vector3();
  let was = -1;
  return {
    mesh,
    pose(t: number) {
      // None hangs in the sky while the clock is stopped.
      const live = t !== was;
      was = t;
      for (let i = 0; i < N; i++) {
        const every = 5.3 + i * 4.1;
        const turn = t / every + i * 0.37;
        const n = Math.floor(turn);
        const age = (turn - n) * every;
        const long = 0.55 + 0.5 * hash(n, i, 21);
        const u = age / long;
        const light = live && u < 1 ? 2.2 * Math.sin(Math.PI * u) ** 0.6 : 0;
        const at = i * 3;
        const az = mid + (hash(n, i, 22) - 0.5) * 1.9;
        const el = 0.38 + 0.5 * hash(n, i, 23);
        const far = 0.2 + 0.16 * hash(n, i, 24);
        const lean = 0.9 + 0.5 * hash(n, i, 25);
        const put = (v: Vector3, f: number) => {
          const a = az + lean * far * f;
          const e = el - far * f;
          return v.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).multiplyScalar(R);
        };
        put(head, u);
        put(tail, Math.max(0, u - 0.4));
        side
          .subVectors(head, tail)
          .cross(head)
          .setLength(R * 0.002);
        pos.setXYZ(at, head.x + side.x, head.y + side.y, head.z + side.z);
        pos.setXYZ(at + 1, head.x - side.x, head.y - side.y, head.z - side.z);
        pos.setXYZ(at + 2, tail.x, tail.y, tail.z);
        for (const j of [0, 1]) col.setXYZ(at + j, light * 0.8, light * 0.92, light);
      }
      pos.needsUpdate = col.needsUpdate = true;
    },
  };
}
