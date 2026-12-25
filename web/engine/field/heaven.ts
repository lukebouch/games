// The sky over the field and all that is in it, and the glow of lamps.
import { BoxGeometry, Color, type Material, Mesh, MeshBasicMaterial } from 'three';
import { FAR_SKY } from '../far/look.ts';
import { lighthouse } from '../lighthouse.ts';
import { meteors } from '../scenery.ts';
import { seen } from '../shading/seen.ts';
import { halos, skyDome, stars } from '../shading/sky.ts';
import { cloudBank } from '../weather.ts';
import type { World } from '../world.ts';
import { NIGHT } from './lights.ts';
import type { Outlook } from './outlook.ts';
import type { Parts } from './parts.ts';
import type { Wardrobe } from './wardrobe.ts';

/** The two boxes a plain cloud is made of: how long, and how far along and up. */
const CLOUD = [
  [13, 0, 0],
  [7, 1, 2.6],
];

/** The clouds of a map with no country round it, and those of any night. */
export function addPlainClouds(w: World, parts: Parts, night: boolean) {
  const white = new MeshBasicMaterial({ color: night ? '#0d1220' : '#fff', fog: false });
  for (const { x, y, z, k } of w.backdrop.clouds) {
    const a = Math.atan2(x, z);
    for (const [length, along, up] of CLOUD) {
      const m = new Mesh(new BoxGeometry(length * k, 2.6 * k, 4), white);
      m.rotation.y = a;
      m.position.set(x + along * k * Math.cos(a), y + up * k, z - along * k * Math.sin(a));
      m.renderOrder = 2;
      parts.extras.push(m);
      if (night) parts.heavens.push(m);
      else parts.clouds.push(m);
    }
  }
}

/** Banks of cloud that turn slowly about the map, and the mist that lies low on a misty one. */
function addCloudBanks(w: World, parts: Parts, horizon: Color, mist: number) {
  const { land } = w.backdrop;
  if (!land) return;
  for (const low of [false, true]) {
    const count = low ? Math.round(15 * mist) : (w.heavens?.banks ?? 28);
    if (!count) continue;
    const m = cloudBank(seen.sun.value, horizon, land.seed, count, low, seen);
    m.renderOrder = 2;
    parts.extras.push(m);
    parts.clouds.push(m);
    parts.moving.push({
      pose: t => {
        m.rotation.y = t * (low ? 0.0011 : 0.0018);
        m.updateMatrix();
      },
    });
  }
}

/**
 * `sky` is the colour of the top of the sky. A sky that changes shares it, and the air's, so that both change at once.
 */
export function addHeaven(w: World, parts: Parts, wardrobe: Wardrobe, sky: Color, outlook: Outlook) {
  const { night, moonlit } = outlook;
  const p = w.palette;
  const own = night ? undefined : w.heavens;
  const horizon = own ? seen.air.value : new Color(night ? '#192648' : p.fog);
  const polar = own ? own.polar : outlook.polar;
  const dome = (wet: boolean) => {
    const plain = night ? NIGHT.sky : p.sky;
    return skyDome({ high: own ? sky : plain, horizon, night, disc: p.disc, polar, moon: moonlit, wet });
  };
  const dry = dome(false);
  if (wardrobe.deep) {
    const wet = dome(true);
    wet.geometry.dispose();
    wardrobe.pair(dry.material as Material, wet.material as Material);
  }
  parts.distant.push(dry);
  if (w.backdrop.land?.far) dry.scale.setScalar(FAR_SKY);
  if (moonlit) parts.distant.push(stars(outlook.polar, p.disc ?? 1));
  if (night) {
    for (const box of w.boxes) {
      if (box.emit !== 'meteors') continue;
      const shower = meteors(box);
      parts.distant.push(shower.mesh);
      parts.moving.push({ pose: shower.pose });
    }
  } else addCloudBanks(w, parts, horizon, outlook.mist);
  parts.heavens.push(...parts.distant);
  parts.extras.push(...parts.distant);
  if (w.lamps.length) parts.extras.push(halos(w, moonlit, wardrobe.deep));
  for (const box of w.boxes) if (box.emit === 'sweep') parts.extras.push(lighthouse(box, moonlit));
}
