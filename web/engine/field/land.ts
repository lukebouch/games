// The map itself, as meshes: what stands on it, its ground and its small trim.
import {
  type BufferGeometry,
  DataTexture,
  LinearFilter,
  type Material,
  Mesh,
  MeshLambertMaterial,
  NearestFilter,
  RGBAFormat,
  type Scene,
  SRGBColorSpace,
  Vector2,
} from 'three';
import type { Baked, GroundTex, Scene as Shot } from '../bake.ts';
import { type DayBake, patches, shape } from '../patches.ts';
import { animate } from '../scenery.ts';
import { lit } from '../shading/lit.ts';
import type { GroundUniforms } from '../shading/surface.ts';
import { sweepOf } from './movers.ts';
import { type Parts, place, standing } from './parts.ts';
import type { Wardrobe } from './wardrobe.ts';

/** Its geometry, in patches small enough to be left out while out of view, and few enough to be drawn quickly. */
export type LandShapes = { solid: BufferGeometry[]; near: BufferGeometry[]; mid: BufferGeometry[] };

/** Light shows this high up are seen over the haze, and what is as tall stays with them, in metres. */
const OVER_HAZE = 8;

export type GroundTextures = GroundUniforms & { dispose(): void };

/** The colour of the ground for each metre, and its light for each corner of one. */
export function groundTextures(g: GroundTex): GroundTextures {
  const map = new DataTexture(g.data, g.w, g.d, RGBAFormat);
  map.minFilter = map.magFilter = NearestFilter;
  map.colorSpace = SRGBColorSpace;
  map.generateMipmaps = false;
  map.needsUpdate = true;
  const smooth = (data: Uint8Array) => {
    const t = new DataTexture(data, g.w + 1, g.d + 1, RGBAFormat);
    t.minFilter = t.magFilter = LinearFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
  };
  const all = [map, smooth(g.lightData), smooth(g.bounceData)] as const;
  return {
    map: { value: all[0] },
    lightMap: { value: all[1] },
    bounceMap: { value: all[2] },
    halfSize: { value: new Vector2(g.w / 2, g.d / 2) },
    size: { value: new Vector2(g.w, g.d) },
    dispose() {
      for (const t of all) t.dispose();
    },
  };
}

/** The fourth byte of each normal is the finish and the original edges, which the shaders read from the same buffer. */
const finishFromNormals = (g: BufferGeometry) => g.setAttribute('surface', g.getAttribute('normal'));

/** Puts the map in the scene. Returns the textures of its ground, if it has any open ground. */
export function mountLand(
  scene: Scene,
  parts: Parts,
  wardrobe: Wardrobe,
  shapes: LandShapes,
  b: Shot,
  o: { night: boolean; shows: boolean; seaLevel?: number; groundStep: number },
) {
  const stuff = wardrobe.map!.full;
  for (const g of [...shapes.solid, ...shapes.near, ...shapes.mid]) finishFromNormals(g);
  parts.solid = shapes.solid.map(g => new Mesh(g, stuff));
  let ground: GroundTextures | undefined;
  if (b.ground?.mesh.idx.length) {
    ground = groundTextures(b.ground);
    wardrobe.ground = wardrobe.outfit({ field: true, shadows: true, ground });
    const { full } = wardrobe.ground;
    const sheets = patches(b.ground.mesh, o.groundStep, true, undefined, o.seaLevel);
    parts.ground = sheets.map(g => new Mesh(g, full));
  }
  parts.land = [...parts.solid, ...parts.ground];
  const put = (m: Mesh, casts: boolean) => {
    m.castShadow = casts;
    m.receiveShadow = true;
    place(scene, m);
    if (o.shows && m.geometry.boundingBox!.max.y > OVER_HAZE) return;
    parts.inHaze.push(m);
    parts.landInHaze.add(m);
  };
  for (const m of parts.solid) put(m, true);
  // Flat ground never blocks eye-height night spotlights; skip it from night shadow passes.
  for (const m of parts.ground) put(m, !o.night);
  if (b.detailNear?.idx.length) parts.detailNear = shapes.near.map(g => standing(scene, g, stuff, false));
  if (b.detailMid?.idx.length) parts.detailMid = shapes.mid.map(g => standing(scene, g, stuff, false));
  return ground;
}

/** Puts what is there for one match only in the scene, baked by itself where it stands. */
export function mountGuests(scene: Scene, parts: Parts, stuff: Material, shots: readonly Shot[], day?: DayBake) {
  const add = (g: BufferGeometry, material: Material, casts: boolean) => {
    const m = standing(scene, g, material, casts);
    parts.guests.push(m);
    return m;
  };
  const pieces = (b: Baked | undefined, casts: boolean) =>
    (b?.idx.length ? patches(b, 40, false, day) : []).map(g => add(finishFromNormals(g), stuff, casts));
  let ride: Material | undefined;
  for (const b of shots) {
    const solid = pieces(b, true);
    parts.solid.push(...solid);
    parts.land.push(...solid);
    parts.inHaze.push(...solid);
    for (const m of solid) parts.landInHaze.add(m);
    parts.detailNear.push(...pieces(b.detailNear, false));
    parts.detailMid.push(...pieces(b.detailMid, false));
    for (const part of b.wheels) {
      const mesh = add(shape(part), (ride ??= lit(new MeshLambertMaterial({ vertexColors: true }))), false);
      const pose = animate(mesh, part.motion);
      parts.extras.push(mesh);
      parts.moving.push({ mesh, pose, sweep: sweepOf(mesh, part.motion) });
    }
  }
}

/** Takes away what was there for the last match. */
export function dropGuests(scene: Scene, parts: Parts) {
  for (const m of parts.guests) {
    scene.remove(m);
    m.geometry.dispose();
  }
  parts.drop(new Set(parts.guests));
  parts.guests = [];
}
