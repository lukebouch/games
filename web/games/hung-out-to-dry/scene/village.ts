// What people have put on the island: houses, the bridge, and poles for the washing.
import {
  Matrix4,
  Mesh,
  PlaneGeometry,
  type BufferGeometry,
  type DataTexture,
  type Material,
  type Scene,
  type Texture,
  type Vector3,
} from 'three';
import * as look from './look.ts';
import * as land from '../land.ts';
import { painted } from './paint.ts';
import { Parts } from '../plane/parts.ts';
import { bridge, cables } from './bridge.ts';
import { Creatures } from './creatures.ts';
import { fenced } from './crops.ts';
import { Fleet } from './fleet.ts';
import { FIELDS } from './grounds.ts';
import type { Building } from './house.ts';
import { flues, homes, kindOf } from './homes.ts';
import { joined, type Copy } from './joined.ts';
import { boathouse, church, flash, jetty, jettyAt, lighthouse } from './landmarks.ts';
import { masts, rafts } from './masts.ts';
import { Smoke } from './smoke.ts';

type Spot = { x: number; y: number; z: number };
/** All that stands still, and the glass in it with a light on behind. */
class Buildings {
  /** By which bank it is on and how far up the fjord, so what is out of sight isn't drawn. */
  private lots: Copy[][] = [[], [], [], []];
  private lit = new Parts();
  private dark = new Parts();
  private random = land.rng(17);
  /** The shapes that were copied, which are no use once they have been. */
  private shapes = new Set<BufferGeometry>();
  constructor() {
    const kinds = homes();
    const hut = boathouse();
    const nave = church();
    const tower = lighthouse();
    for (const home of land.houses())
      this.put(kinds[kindOf(home)], home, home.yaw, { walls: look.HOUSES[home.kind % 4], on: 0.6 });
    // Their fronts are toward -z, and the way out to sea is the other way about.
    for (const quay of land.quays()) {
      this.put(hut, quay, quay.yaw + Math.PI, { walls: look.HOUSES[quay.z % 2 < 1 ? 0 : 2], on: 0.4 });
      const boards = new Parts();
      jetty(boards, quay.far);
      this.copy(quay, { geo: boards.build(), at: jettyAt(quay) });
    }
    const { CHURCH, LIGHT } = land;
    this.put(nave, CHURCH, CHURCH.yaw + Math.PI, { on: 1 });
    this.put(tower, LIGHT, 2.6, { on: 1 });
    this.lit.cyl(0.62, 0.62, 1.5, '#ffffff', { x: LIGHT.x, y: LIGHT.y + 14.6, z: LIGHT.z }, 12);
    for (const field of FIELDS) this.copy(field, { geo: fenced(field), at: new Matrix4() });
    const works = new Parts();
    bridge(works);
    rafts(works);
    for (const geo of [this.dark.build(), works.build()]) this.copy({ x: -Infinity, z: 0 }, { geo, at: new Matrix4() });
  }
  /** One mesh for each lot, and one of all the windows with a light on. */
  build() {
    const all = this.lots.map(joined);
    for (const shape of this.shapes) shape.dispose();
    return { all, lit: this.lit.build() };
  }
  private copy({ x, z }: { x: number; z: number }, copy: Copy) {
    this.shapes.add(copy.geo);
    this.lots[(x > land.fjord(z) ? 1 : 0) + (z > 200 ? 2 : 0)].push(copy);
  }
  /** `on` is how many of its windows have a light on, from 0 to 1. */
  private put(building: Building, spot: Spot, yaw: number, { walls, on }: { walls?: string; on: number }) {
    const at = new Matrix4().makeRotationY(yaw).setPosition(spot.x, spot.y, spot.z);
    this.copy(spot, { geo: building.geo, at, walls });
    for (const { x, y, z, turn, wide, high } of building.panes) {
      const pane = new PlaneGeometry(wide, high);
      if (this.random() < on) this.lit.add(pane, '#ffffff', { x, y, z, ry: turn }, at);
      else this.dark.add(pane, '#4a4468', { x, y, z, ry: turn }, at);
    }
  }
}
/** Everything long and thin that stands still. */
function slender() {
  const p = new Parts();
  cables(p);
  masts(p);
  return p.build();
}
/** The shapes of all that is built there, which take a while to work out. */
export function* built() {
  const buildings = new Buildings();
  yield;
  const shapes = buildings.build();
  yield;
  return shapes;
}
type Shapes = ReturnType<Buildings['build']>;
export class Village {
  private trash: { dispose(): void }[] = [];
  private fleet: Fleet;
  private smoke: Smoke;
  private creatures: Creatures;
  /** What stays where it is, and so may be out of sight at first. */
  readonly still: Mesh[] = [];
  /** `shade` is where the land keeps the sun off, from shadow.ts. */
  constructor(scene: Scene, { all, lit }: Shapes, shade: DataTexture, time: { value: number }, noise: Texture) {
    this.fleet = new Fleet(scene, shade, time, { value: noise });
    this.creatures = new Creatures(scene);
    this.smoke = new Smoke(scene, flues(land.houses()), shade, time, { value: noise });
    const lamp = flash(time);
    lamp.position.set(land.LIGHT.x, land.LIGHT.y + 14.7, land.LIGHT.z);
    scene.add(lamp);
    this.trash.push(lamp.geometry, lamp.material);
    this.stand(scene, lit, painted({ color: '#d98a3c', emissive: '#ff7d1e', emissiveIntensity: 1.5 }));
    const thin = this.stand(
      scene,
      slender(),
      painted({
        vertexColors: true,
        shade: { value: shade },
        // From afar they are kept as wide as a line of ink, or they would break up into dashes that crawl.
        vertex:
          'transformed += objectNormal * max(0., distance(position, cameraPosition) / projectionMatrix[1][1] * .0021 - .26);',
      }),
    );
    thin.castShadow = thin.receiveShadow = true;
    for (const shape of all) {
      const lot = this.stand(scene, shape, painted({ vertexColors: true, shade: { value: shade } }));
      lot.castShadow = lot.receiveShadow = true;
    }
  }
  private stand(scene: Scene, shape: BufferGeometry, paint: Material) {
    const mesh = new Mesh(shape, paint);
    scene.add(mesh);
    this.still.push(mesh);
    this.trash.push(shape, paint);
    return mesh;
  }
  /** Every frame. `time` stops for nobody, and goes slower for whoever has asked for less motion. */
  update(time: number, dt: number, planes: readonly Vector3[]) {
    this.fleet.update(time, dt, planes);
    this.creatures.update(time, dt, planes, this.fleet.lead);
  }
  dispose() {
    for (const t of [this.fleet, this.smoke, this.creatures]) t.dispose();
    for (const t of this.trash) t.dispose();
  }
}
