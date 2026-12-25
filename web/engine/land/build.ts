// What the country's features build, as boxes.
import type { Motion } from '../bake/model.ts';
import { hash } from '../kit.ts';
import type { Surroundings } from '../surroundings.ts';
import type { Kind, Ready } from './features.ts';
import { farm, lodge, village } from './homes.ts';
import { arch, balloon, boat, castle, landmark, rocks } from './sights.ts';
import type { Block, Site } from './site.ts';
import { bridge, towers } from './town.ts';
import { cableway, headframe, lighthouse, lookout, pier, train, viaduct, waterTower, windmill } from './works.ts';

/** Those that build something. The others are only the lie of the land. */
const BUILDERS: { [K in Ready['kind']]?: (f: Kind<K>, site: Site) => void } = {
  landmark,
  village,
  farm,
  lodge,
  cableway,
  windmill,
  lighthouse,
  castle,
  'water-tower': waterTower,
  headframe,
  lookout,
  arch,
  rocks,
  boat,
  pier,
  viaduct,
  train,
  towers,
  bridge,
  balloon,
};

/**
 * What a feature builds, round 0, 0 on ground at 0. The ground there is at `base` in the world, and `ground` is how high
 * the land is at a place from that.
 */
export function boxesOf(f: Ready, models: Surroundings['models'], base: number, ground: Site['ground']): Block[] {
  const blocks: Block[] = [];
  let motion: Motion | undefined;
  const site: Site = {
    box: (w, h, d, c, x, y, z, glow) => {
      blocks.push({ w, h, d, c, x, y, z, glow, motion });
    },
    at: n => hash(Math.round(f.x) + n * 7, Math.round(f.z) - n * 13, 5),
    ground,
    moves: (how, up = 0) => {
      motion = how && { x: f.x, y: base + up, z: f.z, yaw: (-f.turn * Math.PI) / 2, ...how };
    },
    models,
  };
  const build = BUILDERS[f.kind] as ((f: Ready, site: Site) => void) | undefined;
  build?.(f, site);
  return blocks;
}
