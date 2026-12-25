// Every mesh of the world on show, by how it is looked after. Made anew for each world.
import { type BufferGeometry, type Material, Mesh, type Object3D, type Points, type Scene, type Vector3 } from 'three';
import type { Mover } from './movers.ts';

/** Meshes this many metres apart in distance are drawn in the order of it, the nearest first. */
const BAND = 20;

export class Parts {
  /** The map: all that stands on it, then the ground, then what is there for one match only. */
  land: Mesh[] = [];
  solid: Mesh[] = [];
  ground: Mesh[] = [];
  /** Small trim, which nobody sees from far off. */
  detailNear: Mesh[] = [];
  detailMid: Mesh[] = [];
  /** What is beyond the fence, by how far. Only the nearest is in the sun's shadows. */
  vistaNear: Mesh[] = [];
  vistaMid: Mesh[] = [];
  vistaFar: Mesh[] = [];
  vistaTrees: Mesh[] = [];
  water: Mesh[] = [];
  clouds: Mesh[] = [];
  /** Goes with the camera, so the sky is never any nearer. */
  distant: (Mesh | Points)[] = [];
  /** Nothing of these is warm. */
  heavens: (Mesh | Points)[] = [];
  /** All that goes into the scene once the world is whole, besides the map. */
  extras: (Mesh | Points)[] = [];
  moving: Mover[] = [];
  /** What the haze of a night hides whole, and that of Low. */
  inHaze: Mesh[] = [];
  /** Those of `land` among them. */
  landInHaze = new Set<Mesh>();
  /** What stands there for one match only. */
  guests: Mesh[] = [];
  /** What the mirror in the water leaves out. */
  unmirrored: Object3D[] = [];

  /** Forgets these, wherever they are. */
  drop(gone: ReadonlySet<Object3D>) {
    const stay = <T extends Object3D>(all: T[]) => all.filter(m => !gone.has(m));
    this.moving = this.moving.filter(m => !m.mesh || !gone.has(m.mesh));
    this.land = stay(this.land);
    this.solid = stay(this.solid);
    this.detailNear = stay(this.detailNear);
    this.detailMid = stay(this.detailMid);
    this.extras = stay(this.extras);
    this.inHaze = stay(this.inHaze);
  }

  /** The arena's large moving parts, which cast moving shadows on Ultra by day. */
  casters() {
    return this.moving.flatMap(m => (m.cast && m.mesh && !this.heavens.includes(m.mesh) ? [m.mesh] : []));
  }

  /** All that Low has a material of its own for, or that is under one sky with it. */
  clothed() {
    return [
      ...this.land,
      ...this.detailNear,
      ...this.detailMid,
      ...this.vistaNear,
      ...this.vistaMid,
      ...this.vistaFar,
      ...this.vistaTrees,
      ...this.distant,
      ...this.water,
    ];
  }

  /** The sky goes with whoever looks at it. */
  follow(eye: Vector3) {
    for (const m of this.distant) {
      m.position.copy(eye);
      m.updateMatrix();
    }
  }
}

/** Puts something in the field that stays where it is. */
export function place(scene: Scene, m: Object3D) {
  m.matrixAutoUpdate = false;
  m.updateMatrix();
  scene.add(m);
}

/** A mesh of the map, which the sun lights. */
export function standing(scene: Scene, g: BufferGeometry, material: Material, casts: boolean) {
  const m = new Mesh(g, material);
  m.castShadow = casts;
  m.receiveShadow = true;
  place(scene, m);
  return m;
}

export const show = (all: readonly Object3D[], on: boolean) => {
  for (const m of all) m.visible = on;
};

export const distanceTo = (m: Mesh, eye: Vector3) => m.geometry.boundingBox!.distanceToPoint(eye);

/** Shows those with some of them this near. */
export const showWithin = (all: readonly Mesh[], limit: number, eye: Vector3) => {
  for (const m of all) m.visible = distanceTo(m, eye) <= limit;
};

/** The nearest first, so that whatever they hide is never coloured in. */
export const sortByDistance = (m: Mesh, distance: number) => {
  m.renderOrder = -20 + Math.min(19, Math.floor(distance / BAND));
};
