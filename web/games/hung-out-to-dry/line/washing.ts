// Everything that hangs, falls or is fired: laundry, the ropes it is on, and clothespins. Filled again every frame.
// Cloth is bent where it is drawn. What is worked out here is only which way each piece swings, how hard it flaps, and
// how far into a flap it is.
import { InstancedMesh, Object3D, type BufferGeometry, type Material, type Scene, type Vector3 } from 'three';
import * as land from '../land.ts';
import { knot, pin } from '../plane/craft.ts';
import { live, send } from '../scene/many.ts';
import { handOver } from './colors.ts';
import type { Drawn } from '../flying/drawn.ts';
import { Pegged } from './pegged.ts';
import { Pieces } from './pieces.ts';
import { Ropes } from './ropes.ts';
import type { Loose } from '../rules.ts';
import { Trail, type Seen } from './trail.ts';
import { still } from '../../../kit/canvas/motion.ts';

/** The most knots and fired pins. */
const KNOTS = 24;
const PINS = 40;
/** Seconds something cut loose is thrown up for. */
const THROWN = 1.4;
/** A piece on its own. */
type Cloth = {
  kind: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  roll: number;
  size: number;
  /** Which color it is, among other things. */
  seed: number;
  /** If it is pinned up by its top edge, there, how far it trails to its side. Otherwise it is loose about its middle. */
  blow: number | null;
};

export class Washing {
  private cam = { x: 0, y: 0, z: 0 };
  private pieces: Pieces;
  private pegged: Pegged;
  private ropes: Ropes;
  private pins: InstancedMesh;
  private knots: InstancedMesh;
  private trails = new Map<number, Trail>();
  /** How each that is falling was dyed when it was first seen, and in which frame it was last. */
  private fallen = new Map<number, { way: number; stamp: number }>();
  /** Which frame it is. */
  private stamp = 0;
  /** For working out where each goes. One does for all of them. */
  private at = new Object3D();
  /** `paint` is what planes are painted with. */
  constructor(scene: Scene, paint: Material) {
    const few = (shape: BufferGeometry, most: number) => {
      const mesh = new InstancedMesh(shape, paint, most);
      mesh.count = 0;
      mesh.frustumCulled = false;
      live(mesh.instanceMatrix);
      scene.add(mesh);
      return mesh;
    };
    this.pieces = new Pieces(scene, this.cam, this.at);
    this.pegged = new Pegged(this.pieces);
    this.ropes = new Ropes(scene);
    this.pins = few(pin(), PINS);
    this.knots = few(knot(), KNOTS);
  }
  begin({ x, y, z }: Vector3) {
    this.pieces.begin();
    this.pegged.begin();
    this.ropes.begin();
    this.pins.count = this.knots.count = 0;
    this.stamp++;
    this.cam.x = x;
    this.cam.y = y;
    this.cam.z = z;
    for (const { a, b } of land.strung()) this.ropes.from(a[0], a[1], a[2]).to(b[0], b[1], b[2], 1.4, 0.075);
  }
  laundry({ kind, x, y, z, yaw, roll, size, seed, blow }: Cloth) {
    const { next } = this.pieces;
    const held = blow !== null;
    next.kind = kind;
    next.way = next.seed = seed;
    next.x = x;
    next.y = y;
    next.z = z;
    next.yaw = yaw;
    next.pitch = 0;
    next.roll = roll;
    next.size = size;
    next.phase = yaw * 2 + seed;
    next.flap = 0.9;
    next.right = held ? blow * 0.5 : 0;
    next.forth = 0;
    next.free = held ? 0 : 1;
    this.pieces.put();
  }
  /** A line that is somebody else's from now on. */
  renamed(from: number, to: number) {
    handOver(this.trails, from, to);
  }
  /** The line behind a plane, with these on it. */
  trail(id: number, plane: Drawn, kinds: string, seen: Seen, dt: number) {
    let trail = this.trails.get(id);
    if (!trail) {
      const { cam, pieces, ropes } = this;
      this.trails.set(id, (trail = new Trail({ cam, pieces, ropes, knot: this.knot }, id)));
    }
    this.pegged.goesBy(plane);
    trail.draw(id, plane, kinds, seen, dt, this.stamp);
  }
  /** What hangs on the island, by its number there. */
  peg(i: number, now: number, dt: number) {
    this.pegged.put(i, now, dt);
  }
  /**
   * Something cut loose, where it is and so long after: thrown over once or twice, then sailing from side to side on
   * the air until it is down. `way` is how it is dyed, which stays as it was first seen.
   */
  drop(
    { id, kind }: Loose,
    { x, y, z, down, age }: { x: number; y: number; z: number; down: boolean; age: number },
    way: number,
  ) {
    const { fallen, cam } = this;
    const { next } = this.pieces;
    let mine = fallen.get(id);
    if (!mine) fallen.set(id, (mine = { way, stamp: 0 }));
    mine.stamp = this.stamp;
    const calm = still() ? 0.35 : 1;
    const look = Math.atan2(cam.x - x, cam.z - z);
    const over = 6.283 * Math.exp(-2.1 * age) * (id % 2 ? 1 : -1) * calm;
    const lies = down ? -0.85 : 0;
    const fresh = Math.exp(-age * 7);
    const up = age < THROWN ? Math.sin((age / THROWN) * Math.PI) * (2.4 + (id % 3) * 1.1) * calm : 0;
    next.kind = kind;
    next.way = mine.way;
    next.x = x;
    next.y = y + 0.5 - fresh * 1.2 + up;
    next.z = z;
    next.yaw = look + (Math.sin(age * 1.1 + id) * 0.6 + over * 0.3) * calm;
    next.pitch = lies + (down ? 0.1 : 0.5) * Math.sin(age * 1.6 + id * 2) * calm + over;
    next.roll = (down ? 0.1 : -0.7) * Math.cos(age * 1.9 + id) * calm;
    next.size = 2 - fresh * 0.5;
    next.phase = age * 7 * calm + id * 2;
    next.flap = down ? 0.45 : 0.9;
    next.right = next.forth = 0;
    next.free = 1;
    next.seed = id;
    this.pieces.put();
  }
  private knot = (x: number, y: number, z: number, yaw: number, size: number) => {
    const { knots, at } = this;
    if (knots.count >= KNOTS) return;
    at.position.set(x, y, z);
    at.rotation.set(0, yaw, 0);
    at.scale.setScalar(size);
    at.updateMatrix();
    knots.setMatrixAt(knots.count++, at.matrix);
  };
  /** One that has been fired. */
  clothespin(x: number, y: number, z: number, yaw: number, pitch: number, spin: number) {
    const { pins, at } = this;
    if (pins.count >= PINS) return;
    at.position.set(x, y, z);
    at.rotation.set(pitch, yaw, spin, 'XYZ');
    at.scale.setScalar(1.5);
    at.updateMatrix();
    pins.setMatrixAt(pins.count++, at.matrix);
  }
  /** Once everything is in, before it is drawn. */
  end() {
    this.pieces.end();
    this.ropes.end();
    for (const mesh of [this.pins, this.knots]) send(mesh.instanceMatrix, mesh.count);
    for (const [id, { stamp }] of this.fallen) {
      if (stamp < this.stamp) this.fallen.delete(id);
    }
  }
  /** Everything with a count, for drawing one of each beforehand. */
  get counted() {
    return [...this.pieces.counted, this.pins, this.knots];
  }
  dispose() {
    this.pieces.dispose();
    this.ropes.dispose();
    for (const mesh of [this.pins, this.knots]) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
  }
}
