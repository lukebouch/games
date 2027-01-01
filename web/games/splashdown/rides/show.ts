// What the rides look and sound like. All of it follows from the match's ticks and who is on what, so whoever watches
// sees the same cars and the same geysers.
import { MeshLambertMaterial } from 'three';
import { Boxes } from '../../../kit/three/boxes.ts';
import { lit } from '../../../engine/shading.ts';
import type { World } from '../../../engine/world.ts';
import type { Mine, Show } from '../parts.ts';
import { BounceShow } from './bounce-show.ts';
import { CableShow } from './cable-show.ts';
import { CannonShow } from './cannon-show.ts';
import { GeyserShow } from './geyser-show.ts';
import { hitCar } from './hull.ts';
import { ridesOf, type Rides } from './lines.ts';
import { Puffs } from './puffs.ts';
import { Riders, type Sights } from './riders.ts';
import { Scene, jumpKey } from './scene.ts';
import { canOpen } from './step.ts';
import { ZipShow } from './zip-show.ts';

/** Ticks the clock may be out by before it jumps to where it should be instead of drifting there. */
const LOST = 40;
/** Ticks that whoever is on a zip line is told how to get off it. */
const TAUGHT = 200;
/** One world that has rides, and what draws them. */
type Island = { world: World; rides: Rides; sights: Sights };

export const showRides: Show = stage => {
  const { field, me } = stage;
  const scene = new Scene(stage);
  const puffs = new Puffs();
  const riders = new Riders(scene);
  let known: World | null = null;
  let island: Island | null = null;
  let boxes: ReturnType<typeof newBoxes> | null = null;

  function enter(world: World) {
    known = world;
    scene.clock = -1;
    const rides = ridesOf(world);
    if (rides.none) {
      island = null;
      return;
    }
    if (!boxes) {
      boxes = newBoxes();
      field.stage.add(boxes.solid.mesh, boxes.clear.mesh);
    }
    const sights = {
      zips: new ZipShow(scene, puffs, world, rides.zips),
      cables: new CableShow(scene, rides.cables),
      cannons: new CannonShow(scene, puffs, rides.cannons),
      bounces: new BounceShow(scene, puffs, world, rides.bounces),
      geysers: new GeyserShow(scene, puffs, rides.geysers),
    };
    island = { world, rides, sights };
    riders.enter(sights);
  }
  /**
   * The clock is yours to the tick while you are near something that goes by it, and otherwise the one everyone else is
   * drawn at.
   */
  function keepTime(you: Mine | null, dt: number, tick: number, part: number) {
    const to = you?.by ? you.by.t - 1 + part : tick;
    const next = scene.clock + dt * 60;
    const jumps = you?.rail?.on === 'car' || scene.clock < 0 || Math.abs(to - scene.clock) > LOST;
    scene.clock = jumps ? to : next + (to - scene.clock - dt * 60) * Math.min(1, dt * 3);
  }

  return {
    view(v) {
      if (island) riders.view(v);
    },
    frame(dt, tick, part) {
      const now = stage.world();
      if (now && now !== known) enter(now);
      if (!island) return;
      const { sights } = island;
      const you = me();
      scene.begin(dt);
      keepTime(you, dt, tick, part);
      if (you) riders.own(you, tick, 1 - part);
      riders.step(dt, tick);
      sights.cables.step(dt);
      sights.cannons.step(dt, riders);
      sights.bounces.step(dt);
      sights.geysers.step(dt);
      puffs.step(dt);
      if (you?.rail?.on === 'zip') riders.lightOwn(you);
    },
    seat: id => island && riders.seat(id),
    hang: id => island && riders.hang(id),
    air: () => (me()?.rail?.on === 'shot' ? { yaw: 0, roll: 0, up: 0.5, back: 5.5 } : null),
    idle: () => me()?.rail?.on === 'barrel',
    draw() {
      if (!island || !boxes) return;
      const { sights } = island;
      const { solid, clear } = boxes;
      solid.begin();
      clear.begin();
      sights.zips.draw(solid, riders);
      riders.drawHandles(solid);
      sights.cables.draw(solid);
      sights.cannons.draw(solid);
      sights.bounces.draw(solid);
      sights.geysers.draw(clear, solid);
      puffs.draw(clear, field.cam.position);
      solid.end();
      clear.end();
    },
    ask() {
      const you = me();
      return you && island ? ask(you, island) : null;
    },
    blocks: (x, y, z, dx, dy, dz) =>
      island && hitCar(island.rides.cables, Math.round(scene.clock), { x, y, z, dx, dy, dz }),
  };
};
/** One for what is solid, and one for what can be seen through. */
function newBoxes() {
  const solid = new Boxes(5200, lit(new MeshLambertMaterial()));
  const clear = new Boxes(700, lit(new MeshLambertMaterial({ transparent: true, opacity: 0.6, depthWrite: false })));
  solid.mesh.receiveShadow = true;
  clear.mesh.renderOrder = 2;
  return { solid, clear };
}
/** What there is for you to do about whatever you are on, or by. */
function ask(you: Mine, { world, sights }: Island): string | null {
  const { rail } = you;
  if (rail?.on === 'zip') return rail.t < TAUGHT ? `${jumpKey()} to let go` : null;
  if (rail?.on === 'car') return sights.cables.askAboard(rail);
  if (rail?.on === 'barrel') return sights.cannons.ask(rail.t);
  if (canOpen(world, you)) return `${jumpKey()} to open your parachute`;
  if (rail) return null;
  const geyser = sights.geysers.ask(you);
  return geyser === undefined ? sights.cables.askWaiting(you) : geyser;
}
