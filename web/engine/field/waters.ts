// Ponds, rivers, the lake or ocean out in the country, and deep water that can be dived into.
import { type Color, DoubleSide, FrontSide, type Material, Mesh, type Object3D } from 'three';
import { isSea, seaLevel } from '../bake.ts';
import { farSea } from '../far/look.ts';
import { Reflection } from '../reflection.ts';
import { type Flow, Sea, sea } from '../sea.ts';
import { water } from '../shading/water.ts';
import { Ripples, waterPatches } from '../water.ts';
import type { World } from '../world.ts';
import type { Parts } from './parts.ts';

/** All the water at one height. */
type Plane = {
  y: number;
  meshes: Mesh[];
  reflection: Reflection;
  material: Material;
  /** For Low, where it isn't the plain one. */
  fast?: Material;
};

/** A layer no camera looks at. */
const NOWHERE = 31;
/** The most planes that mirror anything in one frame. */
const MIRRORS = 2;

export class Waters {
  readonly time = { value: 0 };
  readonly ripples = new Ripples();
  /** Without waves or a mirror, for Low and for what is far off. */
  readonly plain: Material;
  planes: Plane[] = [];
  /** Deep water, on a map that has it. */
  sea?: Sea;
  /** The sea beyond the fence, where it is all one with that inside or there are islands far out in it. */
  far?: { mesh: Mesh; material: Material; fast: Material };
  /** Where a game says the sea is, while it moves it. */
  flow: Flow | null = null;
  private readonly sky: Color;

  constructor(sky: Color) {
    this.sky = sky;
    this.plain = water(this.time, this.ripples, sky, true);
  }

  /**
   * Tells materials whether there is a sea to know about, before any of them is made or compiled. Says whether that has
   * changed.
   */
  flood(w: World) {
    const level = seaLevel(w);
    const on = level !== undefined;
    const changed = sea.on !== on;
    sea.on = on;
    this.plain.side = on ? DoubleSide : FrontSide;
    this.sea = on ? new Sea(w, level) : undefined;
    return changed;
  }

  /** The water inside the fence. */
  fill(w: World, parts: Parts) {
    const { time, ripples, sky } = this;
    for (const { y, patches } of waterPatches(w)) {
      const clear = isSea(seaLevel(w), { y });
      const part = clear ? 'clear' : undefined;
      const reflection = new Reflection();
      const material = water(time, ripples, sky, false, reflection, part);
      if (clear) material.side = DoubleSide;
      const meshes = patches.map(g => {
        const m = new Mesh(g, material);
        m.receiveShadow = true;
        m.renderOrder = clear ? -1 : 1;
        return m;
      });
      const fast = clear ? water(time, ripples, sky, true, undefined, part) : undefined;
      if (fast) fast.side = DoubleSide;
      this.planes.push({ y, meshes, reflection, material, fast });
      parts.water.push(...meshes);
      parts.extras.push(...meshes);
    }
  }

  /** The one mesh of all the water beyond the fence. */
  beyond(mesh: Mesh, islands: boolean) {
    mesh.material = this.plain;
    mesh.userData.openSea = true;
    if (!islands && !this.sea) return;
    const make = (fast: boolean) => farSea(this.time, this.ripples, this.sky, fast);
    const fast = make(true);
    this.far = { mesh, fast, material: this.sea ? make(false) : fast };
    mesh.material = this.far.material;
  }

  at(y: number) {
    return this.planes.find(p => Math.abs(p.y - y) < 0.01);
  }

  /** Leaves out the water at that height and the open sea while a game moves them, which is while there is a `flow`. */
  move(y: number, flow: Flow | null, parts: Parts) {
    if (this.sea?.level === y) {
      this.tide(0);
      this.sea.flow((this.flow = flow));
    }
    // Whether each is drawn at all is for the quality to say.
    const layer = flow ? NOWHERE : 0;
    for (const m of this.at(y)?.meshes ?? []) m.layers.set(layer);
    for (const m of parts.extras) if (m.userData.openSea) m.layers.set(layer);
  }

  /** What floats goes with the waves or follows the tide down to the bed. */
  get moving() {
    return this.flow ?? (this.sea?.offset ? this.sea : null);
  }

  /** A uniform tide can use the same patches, including the open sea beyond the fence. */
  tide(offset: number) {
    const { sea, far } = this;
    if (!sea || this.flow || sea.offset === offset) return;
    const plane = this.planes.find(p => p.fast);
    sea.tide(offset);
    if (plane) {
      plane.y = sea.level + offset;
      for (const m of plane.meshes) {
        m.position.y = offset;
        m.updateMatrix();
      }
    }
    if (far) {
      far.mesh.position.y = offset;
      far.mesh.updateMatrix();
    }
  }

  clothe(low: boolean) {
    for (const { material, meshes, fast } of this.planes) {
      for (const m of meshes) {
        m.material = low ? (fast ?? this.plain) : material;
        m.receiveShadow = !low;
      }
    }
    if (this.far) this.far.mesh.material = low ? this.far.fast : this.far.material;
  }

  /** Leaves out all of it, or shows it again. */
  drain(parts: Parts, dry: boolean) {
    for (const m of parts.water) m.visible = !dry;
    if (this.far) this.far.mesh.visible = !dry;
  }

  /** What the mirrors leave out. */
  skip(unmirrored: Object3D[]) {
    for (const { reflection } of this.planes) reflection.skip = unmirrored;
  }

  /** Draws what the nearest few planes mirror, or stops them all from mirroring anything. */
  mirror(none: boolean, draw: (plane: Plane) => void) {
    let mirrors = 0;
    for (const plane of this.planes) {
      const { enabled } = plane.reflection;
      if (mirrors >= MIRRORS || none) {
        enabled.value = false;
        continue;
      }
      draw(plane);
      if (enabled.value) mirrors++;
    }
  }

  /** Gives back what the mirrors were drawn on. */
  rest() {
    for (const { reflection } of this.planes) reflection.dispose();
  }

  /** There is no sea now, still or moving. */
  ebb() {
    this.sea?.dispose();
    this.sea = undefined;
    this.flow = null;
  }

  /** Takes all of it away, and returns the materials it was made of. */
  empty() {
    this.rest();
    const materials = this.planes.flatMap(({ material, fast }) => (fast ? [material, fast] : [material]));
    if (this.far) materials.push(this.far.material, this.far.fast);
    this.planes = [];
    this.far = undefined;
    return materials;
  }
}
