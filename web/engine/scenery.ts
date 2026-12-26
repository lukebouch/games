// What is alive about a map: birds, leaves, smoke, spray, and what answers a hit.
import type { Vector3 } from 'three';
import type { Rig } from '../kit/three/rig.ts';
import type { Moving } from './bake/model.ts';
import { butterflies } from './butterflies.ts';
import { FlyingFish } from './fish.ts';
import { Loose } from './loose.ts';
import { blossomOf, firefly, leaf, petals, snow, treeOf } from './outdoors/falling.ts';
import { flock } from './outdoors/flock.ts';
import { faded, motes, type Found } from './outdoors/motes.ts';
import { chimneySmoke, engineSmoke, flames } from './outdoors/plumes.ts';
import { fountain, millRace } from './outdoors/spray.ts';
import { tumbleweed } from './outdoors/tumbleweed.ts';
import { Roost } from './roost.ts';
import type { Ripples } from './water.ts';
import { Windup } from './windup.ts';
import { cast, type Axle, type Box, type Car, type World } from './world.ts';

export { animate, sweepRadius } from './motions.ts';
export { meteors, nightShow } from './sky-shows.ts';

/** Red, green and blue from lamps, and daylight. */
type Light = readonly [number, number, number, number];
const GLOW: Light = [0.78, 0.68, 0.38, 0];
const SKY: Light = [0, 0, 0, 1];
/** Snow is whiter than whatever lights it, but not so bright by night that it shines. */
const SNOWY: Light = [0.4, 0.42, 0.45, 1];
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

/** The auctioneer's bell, when it was last hit, and whether that has yet to be heard. */
type AuctionBell = { box: Box; hit: number; pending: boolean };
const inside = (b: Box, [x, y, z]: readonly number[]) =>
  x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1 && z >= b.z0 && z <= b.z1;

/** Only the nearby trees shed leaves. At night a few fireflies take their place. */
export class Outdoors {
  private world: World;
  private toy?: Windup;
  private roosts: Roost[] = [];
  private auction: AuctionBell[] = [];
  private fish: FlyingFish;
  private loose: Loose;
  private trees: ReturnType<typeof treeOf>[] = [];
  private blossoms: ReturnType<typeof blossomOf>[] = [];
  private jets: Box[] = [];
  private chimneys: Box[] = [];
  private braziers: Box[] = [];
  private races: Axle[] = [];
  private engines: Car[] = [];
  private weeds: Box[] = [];
  private flurries: Box[] = [];
  /** A bell just found, and when by the drift clock. */
  private found?: Found;

  constructor(w: World, wheels: Pick<Moving, 'motion'>[], ripples?: Ripples) {
    this.world = w;
    this.fish = new FlyingFish(w, ripples);
    this.loose = new Loose(w);
    for (const { motion } of wheels) {
      if (motion.kind === 'train' && motion.chimney) this.engines.push(motion);
      if (motion.kind !== 'wheel') continue;
      const { x, y, z, yaw, r } = motion;
      const water = w.water.find(q => x >= q.x0 && x < q.x1 && z >= q.z0 && z < q.z1);
      if (water && y - water.y < r * 1.13) this.races.push({ x, y: water.y, z, yaw, r });
    }
    for (const b of w.boxes) this.emitter(b);
  }
  /** Something for a box to give off, where that is drawn here and not by the scene. */
  private emitter(b: Box) {
    switch (b.emit) {
      case 'windup':
      case 'bell':
        this.toy ??= Windup.at(this.world, b);
        break;
      case 'pigeons':
      case 'macaws':
      case 'gulls':
        this.roosts.push(new Roost(b, b.emit));
        break;
      case 'auction':
        this.auction.push({ box: b, hit: -Infinity, pending: false });
        break;
      case 'tumbleweed':
        this.weeds.push(b);
        break;
      case 'spray':
        this.jets.push(b);
        break;
      case 'snow':
        this.flurries.push(b);
        break;
      case 'petals':
        this.blossoms.push(blossomOf(b, this.world));
        break;
      case 'leaves':
        this.trees.push(treeOf(b));
        break;
      case 'smoke':
        this.chimneys.push(b);
        break;
      case 'embers':
        this.braziers.push(b);
        break;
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
      for (const bell of this.auction) {
        if (bell.box.roost !== box.roost || t - bell.hit < 0.7 || !inside(bell.box, at)) continue;
        bell.hit = t;
        bell.pending = true;
      }
    }
    this.loose.hit(box, at, n, t);
  }
  /** Lift a ring of gold motes off a bell, once, starting now. */
  sparkle(bell: Box, t: number) {
    this.found = { x: (bell.x0 + bell.x1) / 2, y: bell.y0, z: (bell.z0 + bell.z1) / 2, at: t };
  }

  draw(
    w: World,
    batch: { rig: Rig; light: Light | Float32Array },
    smoke: Rig,
    eye: Vector3,
    t: number,
    night: boolean,
    hear?: SceneryCue,
    wind = 1,
  ) {
    const r = batch.rig;
    batch.light = night ? GLOW : SKY;
    if (!night) {
      flock(r, w, t, 0);
      flock(r, w, t, 1);
    }
    const shed = night ? firefly : leaf;
    for (const tree of this.trees) shed(r, tree, eye, t);
    for (const tree of this.blossoms) petals(r, tree, eye, t, night);
    batch.light = SNOWY;
    for (const b of this.flurries) snow(r, b, w, eye, t);
    if (this.toy) {
      batch.light = this.toy.light;
      this.toy.draw(r, eye, t, hear);
    }
    batch.light = SKY;
    for (const roost of this.roosts) roost.draw(r, eye, t, hear);
    for (const bell of this.auction) ring(bell, t, hear);
    this.loose.draw(r, eye, t, hear);
    if (!night) {
      this.fish.draw(r, eye, t);
      if (w.decor?.flowers) butterflies(w.decor.flowers, r, eye, t);
    }
    for (const axle of this.races) millRace(r, axle, t);
    for (const b of this.weeds) tumbleweed(r, b, eye, t);
    batch.light = GLOW;
    if (this.found && faded(this.found, t)) this.found = undefined;
    if (this.found) motes(r, this.found, eye, t);
    this.plumes(r, smoke, eye, t, wind);
  }
  private plumes(r: Rig, smoke: Rig, eye: Vector3, t: number, wind: number) {
    for (const b of this.jets) fountain(r, b, eye, t);
    for (const engine of this.engines) engineSmoke(smoke, engine, eye, t);
    for (const b of this.chimneys) chimneySmoke(smoke, b, t, wind);
    for (const b of this.braziers) flames(r, b, t);
  }
}
/** Sound the auctioneer's bell, if it was hit just now. */
function ring(bell: AuctionBell, t: number, hear?: SceneryCue) {
  if (!bell.pending) return;
  bell.pending = false;
  const b = bell.box;
  if (t - bell.hit < 0.16) hear?.('cowbell', (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2, 0.32);
}
