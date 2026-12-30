// What moves by itself on the map and beyond the fence: wheels, trains, boats, signs.
import { AdditiveBlending, type Material, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Vector3 } from 'three';
import type { Motion, Moving, Scene as Shot } from '../bake.ts';
import { freight } from '../land.ts';
import { shape } from '../patches.ts';
import { animate, nightShow, sweepRadius } from '../scenery.ts';
import type { Flow } from '../sea.ts';
import { lit } from '../shading/lit.ts';
import { seen } from '../shading/seen.ts';
import type { Box } from '../world.ts';
import type { Frame, Outlook } from './outlook.ts';
import type { Parts } from './parts.ts';

export type Mover = {
  mesh?: Mesh;
  pose: (time: number, coasterTime: number) => void;
  /** All of it stays within `r` of here. Left out for what may be anywhere. */
  sweep?: { x: number; y: number; z: number; r: number };
  /** Small local prop (cow tail, swinging sign, door) that can be distance-culled when far away. */
  small?: boolean;
  /** It floats on the sea, and goes up and down with it when a game moves that. */
  floats?: boolean;
  /** Large arena mover inside the sun shadow frustum that casts a dynamic shadow on Ultra. */
  cast?: boolean;
};

/** Turns or sways about where it is, so that a view test at its pivot will do. */
const staysPut = (way: Motion) =>
  way.kind === 'train'
    ? !!way.track.miniature
    : ['rock', 'wheel', 'sails', 'boat', 'carousel', 'clock'].includes(way.kind);

export const sweepOf = (m: Mesh, way: Motion) => ({ x: way.x, y: way.y, z: way.z, r: sweepRadius(m, way) });

/** By night a train beyond the fence is a ghost of itself, seen through the dark and gone at either end. */
function ghostTrain(parts: Parts, part: Moving, length: number) {
  const ghost = new MeshBasicMaterial({
    color: '#8fdcff',
    transparent: true,
    opacity: 0,
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const mesh = new Mesh(shape(part), ghost);
  mesh.receiveShadow = true;
  const pose = animate(mesh, part.motion);
  parts.heavens.push(mesh);
  parts.moving.push({
    mesh,
    pose: t => {
      pose(t);
      ghost.opacity = 0.5 * Math.min(1, (length / 2 + 70 - Math.abs(freight(t, length).at)) / 50);
    },
  });
  parts.extras.push(mesh);
}

function mover(mesh: Mesh, way: Motion, inArena: boolean, shown: boolean): Mover {
  const pose = animate(mesh, way);
  if (way.kind === 'train' && way.track.coaster) return { mesh, pose: (_, time) => pose(time), cast: inArena };
  // The park's illuminated rides ignore night fog. Frustum-cull their
  // moving parts like the rim, so a distant wheel keeps its face.
  if (shown || !staysPut(way)) return { mesh, pose, cast: inArena };
  const sweep = sweepOf(mesh, way);
  const small = way.kind === 'train' || (way.kind === 'rock' && sweep.r < 3.5);
  return {
    mesh,
    pose,
    sweep,
    small,
    floats: way.kind === 'boat',
    cast: inArena && !small && way.kind !== 'clock',
  };
}

/** The moving parts of a map, and the light shows of a night. */
export function addMovers(parts: Parts, b: Shot, shows: readonly Box[], outlook: Outlook) {
  for (const box of shows) {
    const show = nightShow(box);
    parts.extras.push(show.sparks, show.cone);
    parts.moving.push({ pose: t => show.pose(t, t > 0 && outlook.bareEyes) });
  }
  if (!b.wheels.length && !b.vista.moving.length) return;
  const material = lit(new MeshLambertMaterial({ vertexColors: true }));
  const rides: Material = shows.length ? lit(new MeshLambertMaterial({ vertexColors: true, fog: false })) : material;
  const add = (part: Moving, inArena: boolean) => {
    const way = part.motion;
    if (outlook.night && way.kind === 'freight') {
      ghostTrain(parts, part, way.l);
      return;
    }
    const illuminated = 'lit' in way && !!way.lit;
    const mesh = new Mesh(shape(part), illuminated ? rides : material);
    mesh.receiveShadow = true;
    parts.moving.push(mover(mesh, way, inArena, illuminated && shows.length > 0));
    parts.extras.push(mesh);
  };
  for (const part of b.wheels) add(part, true);
  for (const part of b.vista.moving) add(part, false);
}

/** Moves everything to where it is now. What nobody can see stays where it was. */
export function poseMovers(
  moving: readonly Mover[],
  { low, level, coasterTime }: Frame,
  eye: Vector3,
  flow: Pick<Flow, 'rise'> | null,
  inView: (x: number, y: number, z: number, r: number) => boolean,
) {
  const farthest = low ? 28 : level === 'Medium' ? 55 : 95;
  for (const { mesh, sweep, small, floats, pose } of moving) {
    if (mesh && sweep) {
      const { x, y, z, r } = sweep;
      const dx = x - eye.x;
      const dy = y - eye.y;
      const dz = z - eye.z;
      const tooFar = small && dx * dx + dy * dy + dz * dz > (farthest + r) ** 2;
      mesh.visible = !tooFar && inView(x, y, z, r);
      if (!mesh.visible) continue;
    }
    pose(seen.drift.value, coasterTime);
    if (flow && floats && mesh && sweep) {
      mesh.position.y += flow.rise(sweep.x, sweep.z);
      mesh.updateMatrix();
    }
  }
}
