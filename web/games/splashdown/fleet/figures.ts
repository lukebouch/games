// The craft as they are seen: brought to where each has got to, and drawn there with their wheels, wakes and shadows.
import { MeshLambertMaterial } from 'three';
import { Boxes, type Light } from '../../../kit/three/boxes.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { clamp } from '../../../kit/math.ts';
import { lit } from '../../../engine/shading.ts';
import type { Stage } from '../parts.ts';
import { SPEC, WHEELS, isBoat } from './craft.ts';
import { AGROUND, ALOFT } from './drive.ts';
import { drawMarks } from './marks.ts';
import { craft } from './models.ts';
import { noises } from './noises.ts';
import type { Ship } from './ships.ts';
import { out, under, waterAt } from './solid.ts';
import { drawSpray, drawWake, layWake } from './wakes.ts';

/** How far off they are drawn at all, in metres, and within what they are drawn in full and in part. */
const SEEN = 170;
const FULL = 20;
const PART = 55;
/** How much of one is drawn from `d` metres off. */
const farOf = (d: number) => {
  if (d < FULL) return 0;
  return d < PART ? 1 : 2;
};
/** Each wheel finds the ground for itself. */
function findGround(w: Parameters<typeof under>[0], ship: Ship, dt: number) {
  const drop = ship.drop as number[];
  const [track, front, back] = WHEELS[ship.kind]!;
  for (let i = 0; i < 4; i++) {
    const at = out(ship, i & 1 ? track : -track, 0, i < 2 ? -front : -back);
    const to = ship.on & ALOFT ? -0.16 : clamp(under(w, at.x, at.z, at.y) - at.y, -0.2, 0.2);
    drop[i] += (to - drop[i]) * (1 - Math.exp(-dt * 22));
  }
}
/** At rest on the water they rock a little. */
function rock(ship: Ship, time: number) {
  if (!(isBoat(ship.kind) || ship.kind === 'sub') || ship.on & AGROUND || still()) return;
  const k = 0.5 + 0.5 / (1 + Math.abs(ship.speed) * 0.4);
  ship.y += Math.sin(time * 1.3 + ship.id * 2) * 0.035 * k;
  ship.roll += Math.sin(time * 0.9 + ship.id) * 0.022 * k;
  ship.pitch += Math.sin(time * 1.1 + ship.id * 3) * 0.014 * k;
}

export class Figures {
  private readonly stage: Stage;
  private readonly solid = new Boxes(4200, lit(new MeshLambertMaterial()));
  private readonly foam = new Boxes(
    900,
    lit(new MeshLambertMaterial({ transparent: true, opacity: 0.5, depthWrite: false })),
  );
  private added = false;

  constructor(stage: Stage) {
    this.stage = stage;
    this.solid.mesh.receiveShadow = true;
    this.foam.mesh.renderOrder = 1;
  }

  /** Brings one to where it has got to, and rocks it there. */
  move(ship: Ship, dt: number, own: boolean, time: number) {
    this.follow(ship, dt, own, time);
    rock(ship, time);
  }

  private follow(ship: Ship, dt: number, own: boolean, time: number) {
    const { field, world } = this.stage;
    const { to } = ship;
    const w = world();
    const k = 1 - Math.exp(-dt * 12);
    const eye = field.cam.position;
    const d = Math.hypot(to.x - eye.x, to.y - eye.y, to.z - eye.z);
    if (dt > 0) {
      ship.vx += ((to.x - ship.x) / dt - ship.vx) * k;
      ship.vy += ((to.y - ship.y) / dt - ship.vy) * k;
      ship.vz += ((to.z - ship.z) / dt - ship.vz) * k;
    }
    ship.manned = !!ship.seats[0];
    ship.t = still() ? 0 : time;
    noises(this.stage, ship, dt, own);
    ship.speed = ship.raw;
    const propeller = ship.kind === 'speedboat' || ship.kind === 'sub';
    ship.spin += (propeller ? ship.speed * 0.5 + ship.gas * 6 : ship.speed) * dt;
    Object.assign(ship, to);
    ship.far = farOf(d);
    if (!w || d > SEEN) return;
    if (time - ship.lit > 0.25) {
      ship.lit = time;
      field.light(ship.x, ship.y + 0.9, ship.z, ship.light);
    }
    if (ship.kind in WHEELS && d < PART) findGround(w, ship, dt);
    layWake(w, ship, time);
  }

  private draw(ship: Ship, time: number) {
    const { field, world } = this.stage;
    const { solid, foam } = this;
    const eye = field.cam.position;
    if (Math.hypot(ship.x - eye.x, ship.y - eye.y, ship.z - eye.z) > SEEN) return;
    if (field.inView(ship.x, ship.y, ship.z, 16)) {
      drawWake(foam, world(), ship, time);
      if (isBoat(ship.kind)) drawSpray(foam, ship, time);
    }
    if (!field.inView(ship.x, ship.y + 0.8, ship.z, 3.6)) return;
    solid.light = ship.light;
    const at = (r: typeof solid.rig, up = 0) =>
      r
        .reset()
        .move(ship.x, ship.y + up, ship.z)
        .ry(ship.yaw)
        .rx(ship.pitch)
        .rz(-ship.roll);
    craft(at(solid.rig), ship.kind, ship, ship.kind === 'sub' ? at(foam.rig) : null);
    if (ship.far > 1) return;
    if (ship.marks.length) drawMarks(solid.rig, ship, time);
    const w = world();
    const { wide, long } = SPEC[ship.kind];
    if (w && ship.kind === 'carpet') {
      // On whatever is under it, which shows whoever flies it how high they are.
      const y = Math.max(under(w, ship.x, ship.z, ship.y), waterAt(w, ship.x, ship.z)?.y ?? -Infinity);
      field.shades.rig
        .reset()
        .move(ship.x, y + 0.015, ship.z)
        .ry(ship.yaw)
        .box(wide * 2, 0.004, long * 2, '#000');
      return;
    }
    if (!w || !(ship.kind in WHEELS) || ship.on & ALOFT) return;
    at(field.shades.rig, 0.015).box(wide * 2.3, 0.004, long * 2.2, '#000');
  }

  drawAll(all: readonly Ship[], light: Light, time: number) {
    const { solid, foam } = this;
    if (!this.added) {
      this.added = true;
      this.stage.field.things.mesh.parent?.add(solid.mesh, foam.mesh);
    }
    solid.begin();
    foam.begin();
    foam.light = light;
    for (const ship of all) this.draw(ship, time);
    solid.end();
    foam.end();
  }
}
