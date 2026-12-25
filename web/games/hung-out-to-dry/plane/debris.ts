// The pieces that bounce off a plane that has crashed.
import {
  DoubleSide,
  Object3D,
  TorusGeometry,
  type InstancedBufferAttribute,
  type InstancedMesh,
  type Scene,
} from 'three';
import * as land from '../land.ts';
import type { Puffs } from '../marks/puffs.ts';
import { DROP } from '../marks/scraps.ts';
import { tint } from '../marks/tint.ts';
import { Parts, V } from './parts.ts';
import { ONLY, several } from './several.ts';
import { WOOD } from '../scene/look.ts';
import { liveEach, many } from '../scene/many.ts';
import { painted } from '../scene/paint.ts';

/** What there is, by number, and how much of its speed each keeps when it lands. */
const WING = 0;
const WHEEL = 1;
const PROP = 2;
const TAIL = 3;
const BOUNCE = [0.38, 0.72, 0.5, 0.42];
const MOST = 32;
/** Seconds they last. */
const LASTS = 3;
type Piece = {
  kind: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** How far it has turned, over and round, and how fast it does. */
  over: number;
  round: number;
  spin: number;
  age: number;
  color: string;
};
export type Crash = {
  x: number;
  y: number;
  z: number;
  /** The way they were going. */
  yaw: number;
  body: string;
  wings: string;
};
/** Told of a piece as it lands, or falls into the sea, how fast it came down and where. */
export type Landed = (piece: 'wheel' | 'stick' | 'sea', hard: number, at: readonly number[]) => void;

function shapes() {
  const make = (build: (p: Parts) => void) => {
    const parts = new Parts();
    build(parts);
    return parts.build();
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

export class Debris {
  readonly mesh: InstancedMesh;
  landed: Landed | null = null;
  private puffs: Puffs;
  private kinds: InstancedBufferAttribute;
  private pieces: Piece[] = [];
  private put = new Object3D();
  constructor(scene: Scene, puffs: Puffs) {
    this.puffs = puffs;
    this.mesh = many(scene, shapes(), painted({ craft: true, vertexColors: true, side: DoubleSide, ...ONLY }), MOST);
    this.kinds = liveEach(MOST, 1);
    this.mesh.geometry.setAttribute('kind', this.kinds);
  }
  /** Each goes out to one side, up, and on the way they were going. */
  crash({ x, y, z, yaw, body, wings }: Crash) {
    const sin = -Math.sin(yaw);
    const cos = -Math.cos(yaw);
    const fling = (kind: number, out: number, up: number, on: number, color: string) => {
      if (this.pieces.length >= MOST) return;
      this.pieces.push({
        kind,
        x,
        y: y + 1,
        z,
        vx: cos * out - sin * on,
        vy: up,
        vz: -sin * out - cos * on,
        over: Math.random() * 6,
        round: Math.random() * 6,
        spin: (6 + Math.random() * 6) * (out < 0 ? -1 : 1),
        age: 0,
        color,
      });
    };
    fling(WING, -9, 15, 5, wings);
    fling(WHEEL, 7, 19, 8, '#ffffff');
    fling(WHEEL, -4, 13, 10, '#ffffff');
    fling(PROP, 4, 22, 2, '#ffffff');
    fling(TAIL, 11, 12, 3, body);
  }
  update(dt: number) {
    const { mesh, kinds, pieces } = this;
    let n = 0;
    for (let i = pieces.length - 1; i >= 0; i--) {
      const piece = pieces[i];
      if ((piece.age += dt) > LASTS || this.fall(piece, dt)) pieces.splice(i, 1);
      else this.draw(piece, n++);
    }
    mesh.count = n;
    if (n) mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = kinds.needsUpdate = true;
  }
  /** True once it is gone, into the sea. */
  private fall(piece: Piece, dt: number) {
    piece.vy -= 24 * dt;
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.z += piece.vz * dt;
    piece.over += piece.spin * dt;
    piece.round += piece.spin * 0.6 * dt;
    const ground = land.ground(piece.x, piece.z);
    const floor = Math.max(0, ground) + 0.5;
    if (piece.y >= floor || piece.vy >= 0) return false;
    const sea = ground < 0;
    if (piece.vy < -5) this.tell(piece, sea);
    if (sea) this.splash(piece);
    else this.bounce(piece, floor);
    return sea;
  }
  private tell({ kind, x, y, z, vy }: Piece, sea: boolean) {
    const dry = kind === WHEEL ? 'wheel' : 'stick';
    this.landed?.(sea ? 'sea' : dry, -vy, [x, y, z]);
  }
  private splash({ x, z }: Piece) {
    const { puffs } = this;
    for (let i = 0; i < puffs.some(7); i++)
      puffs
        .from(x, 0.4, z)
        .going((Math.random() - 0.5) * 7, 7 + Math.random() * 7, (Math.random() - 0.5) * 7)
        .bit(DROP, 0.7 + Math.random() * 0.6, 0.9, '#e9fbf8');
  }
  /** Off along the slope as well as up. */
  private bounce(piece: Piece, floor: number) {
    const { x, z, kind } = piece;
    const slopeX = (land.ground(x + 1.5, z) - land.ground(x - 1.5, z)) / 3;
    const slopeZ = (land.ground(x, z + 1.5) - land.ground(x, z - 1.5)) / 3;
    if (piece.vy < -8) this.puffs.from(x, floor, z).going(0, 2, 0).puff(1.1, 0.5, '#e6cfa8');
    piece.y = floor;
    piece.vy = -piece.vy * BOUNCE[kind];
    piece.vx = piece.vx * 0.75 - slopeX * 7;
    piece.vz = piece.vz * 0.75 - slopeZ * 7;
    piece.spin *= -0.8;
  }
  private draw({ kind, x, y, z, over, round, age, color }: Piece, n: number) {
    const { mesh, put } = this;
    put.position.set(x, y, z);
    put.rotation.set(over, round, kind === WHEEL ? 0 : over * 0.5);
    put.scale.setScalar(1.25 * Math.min(1, (LASTS - age) * 3));
    put.updateMatrix();
    mesh.setMatrixAt(n, put.matrix);
    mesh.setColorAt(n, tint(color));
    this.kinds.setX(n, kind);
  }
}
