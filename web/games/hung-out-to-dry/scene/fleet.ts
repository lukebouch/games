// Boats: some lying in the fjord, some on their way along it or round the island, and the wake of each. Nothing hits
// them.
import {
  DoubleSide,
  DynamicDrawUsage,
  InstancedMesh,
  Object3D,
  PlaneGeometry,
  type DataTexture,
  type Scene,
  type Vector3,
} from 'three';
import * as look from './look.ts';
import { longboat, rower, sloop, smack } from './boats.ts';
import { Crowd } from './crowd.ts';
import { painted } from './paint.ts';
import { fjordWay, roundWay, type Way } from './ways.ts';

type Boat = {
  of: Crowd;
  /** Which of its kind it is. */
  own: number;
  x: number;
  z: number;
  yaw: number;
  /** One that goes somewhere: how far along its way it is, how fast it goes, and which wake is its own. */
  sails: { way: Way; along: number; speed: number; wake: number } | null;
  /** So that no two rock alike, and how much it does because of planes. */
  seed: number;
  rock: number;
};
/**
 * What there is of each kind, and its color: on the fjord's way at so many metres, or round the island, and how fast.
 * The slow ones start far enough ahead not to be run through by a fast one while a match lasts.
 */
const KINDS = [smack, longboat, sloop, rower];
const [red, white, gold, blue] = look.HOUSES;
const SAILING: readonly (readonly [kind: number, color: string, round: boolean, along: number, speed: number])[] = [
  [0, blue, false, 95, 4.2],
  [0, red, false, 760, 4.2],
  [1, look.WOOD, false, 650, 3],
  [2, red, false, 560, 3],
  [2, gold, false, 1240, 3],
  [1, look.WOOD, true, 100, 3.4],
  [2, gold, true, 900, 3.4],
  [2, red, true, 2000, 3.4],
  [1, '#3f4a5a', true, 3100, 3.4],
  [2, blue, true, 3650, 3.4],
];
/** And lying about, on nobody's way. */
const LYING: readonly (readonly [kind: number, color: string, x: number, z: number, yaw: number])[] = [
  [3, gold, 38, 425, 0.5],
  [3, white, -62, 268, 2.4],
  [3, red, 28, 372, 1.9],
  [0, blue, -62, 398, 0.7],
  [3, blue, -8, 212, -0.4],
  [0, gold, 24, 150, 0.3],
  [3, gold, 54, 44, 1.2],
  [3, red, 8, -30, 2.7],
  [1, '#3f4a5a', -40, 120, 2.9],
];
/** Slower than this it leans to its sails, and has a smaller wake. */
const SLOW = 4;
/**
 * The wake: two lines that spread from the bow, and churned water between them, cut out of a flat sheet. There is none
 * inside the hull, where it would lie on the floor.
 */
function foam(shade: DataTexture, time: { value: number }, noise: { value: unknown }) {
  return painted({
    color: look.WATER.foam,
    soft: true,
    shade: { value: shade },
    uniforms: { time, noise },
    head: 'varying vec2 vWake;',
    vertex: 'vWake = vec2(position.x, position.z + 4.);',
    pixel: 'varying vec2 vWake; uniform float time; uniform sampler2D noise;',
    tint: `float w = abs(vWake.x), l = vWake.y, n = texture2D(noise, vec2(vWake.x * .05, l * .03 - time * .11)).r, \
age = l / 38., k = (l - 4.) / 5.6, hull = k > 1. ? 0. : 1.75 * (1. - pow(abs(k), k < 0. ? 2. : 6.)), \
arm = abs(w - max(.5 + l * .19, hull + .2));
if (w < hull || (arm > (.42 - age * .28) + (n - .5) * 1.1 * (.35 + age) && (w > .55 + l * .035 || n < .36 + age * .32))) discard;`,
  });
}
export class Fleet {
  private boats: Boat[] = [];
  private kinds: Crowd[];
  private wakes: InstancedMesh;
  private trash: { dispose(): void }[] = [];
  /** Used for one boat after another. */
  private at = new Object3D();
  private here = { x: 0, z: 0 };
  private ahead = { x: 0, z: 0 };
  /** Where the boat is that gulls follow. */
  readonly lead = { x: 0, z: 0 };
  constructor(scene: Scene, shade: DataTexture, time: { value: number }, noise: { value: unknown }) {
    const all = [...SAILING, ...LYING];
    this.kinds = KINDS.map((make, kind) => {
      const colors = all.filter(([k]) => k === kind).map(([, color]) => color);
      const crowd = new Crowd(scene, make(), colors.length, 1, { side: DoubleSide, shade: { value: shade } }, colors);
      crowd.mesh.receiveShadow = true;
      return crowd;
    });
    const fjord = fjordWay();
    const round = roundWay();
    SAILING.forEach(([kind, , far, along, speed], wake) =>
      this.launch(kind, { x: 0, z: 0, yaw: 0, sails: { way: far ? round : fjord, along, speed, wake } }),
    );
    for (const [kind, , x, z, yaw] of LYING) this.launch(kind, { x, z, yaw, sails: null });
    const sheet = new PlaneGeometry(22, 40).rotateX(-Math.PI / 2).translate(0, 0, 16);
    const paint = foam(shade, time, noise);
    this.wakes = new InstancedMesh(sheet, paint, SAILING.length);
    this.wakes.renderOrder = 1;
    this.wakes.frustumCulled = false;
    this.wakes.instanceMatrix.setUsage(DynamicDrawUsage);
    scene.add(this.wakes);
    this.trash.push(sheet, paint, this.wakes);
  }
  private launch(kind: number, boat: Pick<Boat, 'x' | 'z' | 'yaw' | 'sails'>) {
    const of = this.kinds[kind];
    const own = this.boats.filter(b => b.of === of).length;
    this.boats.push({ ...boat, of, own, seed: this.boats.length * 2.4, rock: 0 });
  }
  update(time: number, dt: number, planes: readonly Vector3[]) {
    for (const boat of this.boats) {
      this.sail(boat, dt);
      // Planes low overhead set them rocking.
      for (const p of planes) {
        const far = Math.hypot(p.x - boat.x, p.z - boat.z);
        if (p.y < 24 && far < 22) boat.rock = Math.min(1, boat.rock + dt * 5 * (1 - far / 22));
      }
      boat.rock *= Math.exp(-dt * 0.7);
      this.place(boat, time);
    }
    this.lead.x = this.boats[0].x;
    this.lead.z = this.boats[0].z;
    for (const k of this.kinds) k.changed();
    this.wakes.instanceMatrix.needsUpdate = true;
  }
  private sail(boat: Boat, dt: number) {
    const { sails } = boat;
    if (!sails) return;
    const { here, ahead } = this;
    sails.along += sails.speed * dt;
    sails.way.at(sails.along, here);
    sails.way.at(sails.along + 4, ahead);
    boat.x = here.x;
    boat.z = here.z;
    boat.yaw = Math.atan2(here.x - ahead.x, here.z - ahead.z);
  }
  private place({ of, own, x, z, yaw, sails, seed, rock }: Boat, time: number) {
    const { at } = this;
    const t = time * 1.15 + seed;
    const sway = 0.045 + rock * 0.2;
    const slow = !!sails && sails.speed < SLOW;
    const roll = Math.sin(t * (1 + rock * 0.6)) * sway + (slow ? 0.07 : 0);
    at.rotation.set(Math.sin(t * 0.83) * sway * 0.55, yaw, roll, 'YXZ');
    at.position.set(x, -0.05 + Math.sin(t * 1.27 + 1) * 0.12, z);
    at.scale.setScalar(1.15);
    at.updateMatrix();
    of.mesh.setMatrixAt(own, at.matrix);
    if (!sails) return;
    at.rotation.set(0, yaw, 0);
    at.position.y = 0.14;
    at.scale.setScalar(slow ? 0.8 : 1);
    at.updateMatrix();
    this.wakes.setMatrixAt(sails.wake, at.matrix);
  }
  dispose() {
    for (const t of [...this.kinds, ...this.trash]) t.dispose();
  }
}
