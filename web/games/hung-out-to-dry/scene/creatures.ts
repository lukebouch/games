// Who lives here, and where: gulls, sheep and people.
import { Matrix4, type Scene, type Vector3 } from 'three';
import * as land from '../land.ts';
import { V } from '../plane/parts.ts';
import { Gulls, type Perch } from './gulls.ts';
import { FIELDS, inField } from './grounds.ts';
import { jettyAt } from './landmarks.ts';
import { People, type Stand } from './people.ts';
import { Sheep } from './sheep.ts';

/** Where `x`, `y`, `z` of something is, once it is `at` its place. */
const from = (at: Matrix4, x: number, y: number, z: number): [number, number, number] => {
  const v = V(x, y, z).applyMatrix4(at);
  return [v.x, v.y, v.z];
};
/** On the posts of the jetties, and on the roofs of half the boathouses. */
const perches = (): Perch[] =>
  land.quays().flatMap((quay, i) => {
    const jetty = jettyAt(quay);
    const posts = [from(jetty, -2.6, 2.32, -quay.far - 0.7), from(jetty, 2.6, 2.32, -quay.far + 1.1)];
    if (i % 2 === 0) return posts;
    const hut = new Matrix4().makeRotationY(quay.yaw + Math.PI).setPosition(quay.x, quay.y, quay.z);
    return [...posts, from(hut, 0, 5.75, 1.5), from(hut, 0, 5.75, 0.2)];
  });
const onLand = (x: number, z: number, yaw: number): Stand => [x, land.ground(x, z), z, yaw];
/** One or two on each jetty. */
const onJetties = () =>
  land.quays().flatMap((quay, i): Stand[] => {
    const jetty = jettyAt(quay);
    const end: Stand = [...from(jetty, -0.6, 1.35, -quay.far + 0.4), quay.yaw + Math.PI];
    return i % 2 ? [end, [...from(jetty, 0.5, 1.35, -quay.far * 0.45), quay.yaw]] : [end];
  });
function atChurch() {
  const { x, z, yaw } = land.CHURCH;
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  return [
    [9.5, -1.2],
    [10.4, 0.6],
    [9.2, 2],
  ].map(([out, aside]) => onLand(x + s * out + c * aside, z + c * out - s * aside, yaw + aside));
}
/** On the bridge, facing either way. */
const onBridge = () =>
  [-22, -19.5, 30].map((x): Stand => {
    const { BRIDGE } = land;
    const far = x > 0;
    return [BRIDGE.x + x, BRIDGE.deck + 0.8, BRIDGE.z + (far ? -2 : 2), far ? 0 : Math.PI];
  });
const inFields = () =>
  [
    [0.3, 0.2],
    [-0.4, -0.3],
    [0.1, 0.5],
    [1.15, 0],
  ].map(([u, v], i) => {
    const [x, z] = inField(FIELDS[i], u, v);
    return onLand(x, z, i * 2);
  });
/** By a pole of any line that isn't at sea or up on the bridge. */
const underWashing = () =>
  land
    .strung()
    .filter(({ foot }) => foot[0] > 1 && foot[0] < 40)
    .map(({ a, yaw }) => onLand(a[0] + 1.6, a[2] + 1.2, yaw));
/** Outside some of the houses. */
const atHome = () =>
  land
    .houses()
    .filter(home => home.kind % 9 === 0)
    .map(({ x, z, yaw }) => onLand(x - Math.sin(yaw) * 6.5, z - Math.cos(yaw) * 6.5, yaw));

export class Creatures {
  private gulls: Gulls;
  private sheep: Sheep;
  private people: People;
  constructor(scene: Scene) {
    const { LIGHT } = land;
    const keeper: Stand = [LIGHT.x - 0.95, LIGHT.y + 13.7, LIGHT.z + 0.95, 2.4];
    this.gulls = new Gulls(scene, perches());
    this.sheep = new Sheep(scene);
    this.people = new People(scene, [
      ...onJetties(),
      ...atChurch(),
      keeper,
      ...onBridge(),
      ...inFields(),
      ...underWashing(),
      ...atHome(),
    ]);
  }
  update(time: number, dt: number, planes: readonly Vector3[], lead: { x: number; z: number }) {
    this.gulls.update(time, dt, planes, lead);
    this.sheep.update(dt, planes);
    this.people.update(time, dt, planes);
  }
  dispose() {
    for (const t of [this.gulls, this.sheep, this.people]) t.dispose();
  }
}
