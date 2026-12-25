// The world on show: puts up everything in it that isn't a player's, and takes it down.
import {
  BoxGeometry,
  DoubleSide,
  type Frustum,
  type Material,
  Mesh,
  MeshBasicMaterial,
  type Scene,
  type WebGLRenderer,
} from 'three';
import type { Level } from '../../kit/three/quality.ts';
import type { Scene as Shot } from '../bake.ts';
import { Beams } from '../beams.ts';
import { Neighbours } from '../neighbours.ts';
import type { Paintwork } from '../paintwork.ts';
import type { DayBake } from '../patches.ts';
import { Outdoors } from '../scenery.ts';
import { seen } from '../shading/seen.ts';
import { Undergrowth } from '../undergrowth.ts';
import type { Box, World } from '../world.ts';
import type { Air } from './air.ts';
import type { Batches } from './batches.ts';
import type { Dive } from './dive.ts';
import { addHeaven, addPlainClouds } from './heaven.ts';
import { dropGuests, type GroundTextures, type LandShapes, mountGuests, mountLand } from './land.ts';
import { dayBake, type FieldLights } from './lights.ts';
import { addMovers } from './movers.ts';
import { nextPaint } from './next-paint.ts';
import type { Outlook } from './outlook.ts';
import { Parts, place } from './parts.ts';
import type { RingWall } from './ring-wall.ts';
import { tint } from './tones.ts';
import { buildVista } from './vista.ts';
import { type Daylight, Wardrobe } from './wardrobe.ts';
import type { Waters } from './waters.ts';

/** The longest a slice of the country beyond the fence holds up the page, in milliseconds. */
const SLICE = 12;

/** What of the field goes on from one world to the next. */
type Standing = {
  gl: WebGLRenderer;
  scene: Scene;
  frustum: Frustum;
  outlook: Outlook;
  air: Air;
  lights: FieldLights;
  waters: Waters;
  dive: Dive;
  wall: RingWall;
  paint: Paintwork;
  batches: Batches;
  /** The colours of the two sides. */
  sides: readonly string[];
};

export class Site {
  parts = new Parts();
  wardrobe: Wardrobe;
  ground?: GroundTextures;
  outdoors?: Outdoors;
  neighbours?: Neighbours;
  undergrowth?: Undergrowth;
  /** The lights of a night. */
  beams?: Beams;
  /** The daylight baked into the map, unless it is night. */
  day?: DayBake;
  /** The light shows of a night. */
  private shows: readonly Box[] = [];
  private readonly own: Standing;

  constructor(own: Standing) {
    this.own = own;
    this.wardrobe = new Wardrobe({ sky: own.air.sky });
  }

  /** All that there must be before any of the field is built. `outlook` already says which world. */
  begin(w: World, b: Shot, level: Level) {
    const { gl, scene, frustum, outlook, air, waters, lights } = this.own;
    const { night } = outlook;
    this.flood(w);
    this.outdoors = new Outdoors(w, b.wheels, waters.ripples);
    if (!night && w.backdrop.land) {
      this.neighbours = new Neighbours(w, frustum);
      scene.add(this.neighbours.mesh);
    }
    this.shows = night ? w.boxes.filter(box => box.emit === 'show') : [];
    this.day = night ? undefined : dayBake(w);
    this.wardrobe = new Wardrobe({
      night,
      highLights: this.shows.length > 0,
      sky: air.sky,
      sea: waters.sea?.level,
    });
    this.wardrobe.map = this.wardrobe.outfit({ field: true, shadows: true });
    tint(w, { night, mist: outlook.mist, deep: !!waters.sea });
    air.setWorld(w, night, outlook.mist);
    if (night) this.beams = new Beams(gl, scene);
    lights.setWorld(w, night, level);
  }

  /** Has everything know of the sea, if there is one, before any of it is made or compiled. */
  private flood(w: World) {
    const { waters, paint, batches, wall } = this.own;
    if (waters.flood(w)) {
      for (const m of [waters.plain, ...paint.materials, ...batches.materials()]) m.needsUpdate = true;
    }
    wall.setWorld(w, waters.sea?.level);
  }

  mountLand(w: World, b: Shot, shapes: LandShapes) {
    const { scene, outlook, waters } = this.own;
    this.ground = mountLand(scene, this.parts, this.wardrobe, shapes, b, {
      night: outlook.night,
      shows: this.shows.length > 0,
      seaLevel: waters.sea?.level,
      groundStep: Math.max(64, Math.ceil(Math.max(w.w, w.d) / 4)),
    });
  }

  /** The country beyond the fence, a piece at a time. */
  vista(b: Shot) {
    const { waters, air, lights } = this.own;
    const { wardrobe, day } = this;
    return buildVista(b.vista, this.parts, { wardrobe, waters, sky: air.sky, reach: lights.reach, day });
  }

  /** The same, letting the browser paint every so often. */
  async vistaInSlices(b: Shot, signal?: AbortSignal) {
    const country = this.vista(b);
    for (let t = performance.now(); !country.next().done;) {
      if (performance.now() - t > SLICE) {
        await nextPaint();
        if (signal?.aborted) return;
        t = performance.now();
      }
    }
  }

  /** Everything besides the map and the country round it. */
  finish(w: World, b: Shot) {
    const { scene, outlook, air, waters, dive } = this.own;
    const { parts } = this;
    const { night } = outlook;
    this.addBases(w);
    waters.fill(w, parts);
    if (!w.backdrop.land || night) addPlainClouds(w, parts, night);
    addMovers(parts, b, this.shows, outlook);
    addHeaven(w, parts, this.wardrobe, air.sky, outlook);
    for (const m of parts.extras) place(scene, m);
    if (waters.sea) dive.setWorld(scene, w, waters.sea.level, this.ashore());
    parts.unmirrored = this.unmirrored();
    if (w.undergrowth && b.ground) {
      this.undergrowth = new Undergrowth(w, b.ground);
      scene.add(this.undergrowth.group);
      parts.unmirrored.push(this.undergrowth.group);
    }
    waters.skip(parts.unmirrored);
  }

  /** The walls of light round the bases. */
  private addBases(w: World) {
    const { sides, outlook } = this.own;
    for (const { side, x0, x1, y0, y1, z0, z1 } of w.bases) {
      const m = new Mesh(
        new BoxGeometry(x1 - x0, y1 - y0 - 0.04, z1 - z0),
        new MeshBasicMaterial({
          color: sides[side] ?? '#ffffff',
          transparent: true,
          opacity: outlook.night ? 0.05 : 0.2,
          side: DoubleSide,
          depthWrite: false,
        }),
      );
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      m.renderOrder = 2;
      this.parts.extras.push(m);
    }
  }

  /** What nobody under water can see. */
  private ashore() {
    const { parts, neighbours } = this;
    return [
      ...parts.vistaNear,
      ...parts.vistaMid,
      ...parts.vistaFar,
      ...parts.vistaTrees,
      ...parts.clouds,
      ...parts.moving.flatMap(m => (m.mesh && !m.cast ? [m.mesh] : [])),
      ...(neighbours ? [neighbours.mesh] : []),
    ];
  }

  /** What is too small, too brief or too costly for the mirror in the water. */
  private unmirrored() {
    const { batches, dive, wall, paint } = this.own;
    const { parts, neighbours } = this;
    return [
      ...batches.meshes(),
      ...(dive.murk ? [dive.murk.mesh] : []),
      ...(dive.underwater?.parts ?? []),
      wall.mesh,
      paint.mesh,
      ...parts.detailNear,
      ...parts.detailMid,
      ...parts.vistaTrees,
      ...(this.beams?.reflectionSkip ?? []),
      ...(neighbours ? [neighbours.mesh] : []),
    ];
  }

  /** Puts these there for one match, in place of whatever stood there for the last. False if there is no field yet. */
  guests(shots: readonly Shot[]) {
    const { scene } = this.own;
    const stuff = this.wardrobe.map?.full;
    if (!stuff) return false;
    dropGuests(scene, this.parts);
    mountGuests(scene, this.parts, stuff, shots, this.day);
    return true;
  }

  /** Takes all of it down but the traced daylight, which is given back by whoever fetched it. */
  clear(traced?: Daylight) {
    const { scene, waters, dive } = this.own;
    const { parts } = this;
    this.beams?.dispose(scene);
    this.beams = undefined;
    seen.castSpots.value = 0;
    seen.ownSpot.value = 0;
    const materials = new Set<Material>(waters.empty());
    const kept: unknown[] = [waters.plain, traced?.solid, traced?.floor];
    for (const m of [...parts.land, ...parts.detailNear, ...parts.detailMid, ...parts.extras]) {
      scene.remove(m);
      m.geometry.dispose();
      if (!kept.includes(m.material)) materials.add(m.material as Material);
    }
    for (const m of this.wardrobe.materials()) materials.add(m);
    for (const m of materials) m.dispose();
    this.ground?.dispose();
    this.ground = undefined;
    this.neighbours?.dispose();
    this.neighbours = undefined;
    dive.clear(scene);
    if (this.undergrowth) {
      scene.remove(this.undergrowth.group);
      this.undergrowth.dispose();
      this.undergrowth = undefined;
    }
    this.outdoors = undefined;
    this.parts = new Parts();
    this.wardrobe = new Wardrobe({ sky: this.own.air.sky });
  }
}
