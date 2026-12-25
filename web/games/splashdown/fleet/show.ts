// What the browser draws, plays and says of the fleet. Where each one is, its noises, its wake, the water on it and the
// camera behind it have a file each.
import { MeshLambertMaterial } from 'three';
import { Boxes } from '../../../kit/three/boxes.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { angle, clamp } from '../../../kit/math.ts';
import { lit } from '../../../engine/shading.ts';
import { nearby, type Show } from '../parts.ts';
import type { Hang } from '../screen/given.ts';
import { Chase } from './chase.ts';
import { SPEC, WHEELS, isBoat } from './craft.ts';
import { AGROUND, ALOFT, type Craft } from './drive.ts';
import { drawMarks, mark } from './marks.ts';
import { colourOf, craft, handsOn } from './models.ts';
import { noises } from './noises.ts';
import { Ships, type Ship } from './ships.ts';
import { out, seatAt, under, type Pose } from './solid.ts';
import { REACH, besideOf, levelWith, stopped } from './told.ts';
import { drawSpray, drawWake, layWake } from './wakes.ts';

/** How far off they are drawn at all, in metres, and within what they are drawn in full and in part. */
const SEEN = 170;
const FULL = 20;
const PART = 55;
/** How far off empty ones show on the map. */
const PINNED = 110;
/** Seconds that how to drive it stays up. */
const TAUGHT = 7;
/** How far a passenger turns in their seat toward what they aim at, in radians. */
const TURNS = 1.3;

/** Every one of them as it was last drawn, for whatever else is in one. */
export const drawnFleet: { all: readonly (Pose & { kind: Craft })[] } = { all: [] };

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

export const showFleet: Show = stage => {
  const { field, me, myId, world } = stage;
  const ships = new Ships(stage);
  const { all } = ships;
  const chase = new Chase(stage);
  const poses: [Pose, Craft][] = [];
  const solid = new Boxes(4200, lit(new MeshLambertMaterial()));
  const foam = new Boxes(900, lit(new MeshLambertMaterial({ transparent: true, opacity: 0.5, depthWrite: false })));
  solid.mesh.receiveShadow = true;
  foam.mesh.renderOrder = 1;
  drawnFleet.all = all;
  let time = 0;
  let step = 0;
  let added = false;
  /** Since when you have been in one, or -9. */
  let since = -9;

  /** The one you drive. */
  const driven = (): Ship | null => {
    const own = ships.mine();
    return own && !own[1] ? own[0] : null;
  };
  /** Brings what is seen of one to where it has got to. */
  function move(ship: Ship, dt: number, own: boolean) {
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
    noises(stage, ship, dt, own);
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
  function draw(ship: Ship) {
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
    if (!world() || !(ship.kind in WHEELS) || ship.on & ALOFT) return;
    const { wide, long } = SPEC[ship.kind];
    at(field.shades.rig, 0.015).box(wide * 2.3, 0.004, long * 2.2, '#000');
  }

  /** The nearest you could get into from where you are. */
  function nearest(): Ship | null {
    const m = me();
    if (!m || m.rail || m.mount || (m.swim?.under && !all.some(s => s.kind === 'sub'))) return null;
    let best: Ship | null = null;
    let near = REACH;
    for (const ship of all) {
      if (!levelWith(ship, m.y) || !ship.seats.slice(0, SPEC[ship.kind].seats.length).includes(0)) continue;
      const d = besideOf(ship, m.x, m.z);
      if (d < near) {
        near = d;
        best = ship;
      }
    }
    return best;
  }
  const press = () => forDevice({ keys: 'Press G', pad: 'Press Left', touch: 'Tap Take' });
  function teach({ kind }: Ship): string {
    const out = `${forDevice({ keys: 'G', pad: 'Left', touch: 'Take' })} to get out`;
    if (kind === 'sub')
      return `${forDevice({ keys: 'C dives · Space comes up', pad: 'B dives · A comes up', touch: 'Crouch dives · Jump comes up' })} · ${out}`;
    if (SPEC[kind].boost > 1)
      return `${forDevice({ keys: 'Hold Space', pad: 'Hold A', touch: 'Hold Jump' })} for a boost · ${out}`;
    return forDevice({
      keys: `E for the horn · ${out}`,
      pad: `RB for the horn · ${out}`,
      touch: 'Tap Take to get out',
    });
  }

  return {
    is: 'craft',
    view(next) {
      ships.history.add(next.tick, next.fleet);
      for (const e of next.events) if (e.e === 'ding') mark(all, e.b, e.at, e.n, time);
    },
    frame(dt, tick, part) {
      time += dt;
      step = dt;
      const view = stage.view();
      if (!view || !ships.history.last) return;
      ships.follow(tick);
      const own = ships.mine();
      if (own && view.phase !== 'over') ships.lead(own, dt, part);
      else ships.leave();
      for (const ship of all) {
        move(ship, dt, ship === own?.[0]);
        rock(ship, time);
        const { seats } = SPEC[ship.kind];
        for (let i = 0; i < seats.length; i++) {
          if (ship.seats[i]) seatAt(ship, seats[i], ship.at[i]);
        }
      }
      if (!own) since = -9;
      else if (since < 0) since = time;
      chase.turn(own?.[1] === 0 ? own[0] : null, time, since, dt);
    },
    seat(id) {
      const own = ships.of(id);
      return own && own[0].at[own[1]];
    },
    hang(id): Hang | null {
      const own = ships.of(id);
      if (!own) return null;
      const [ship, n] = own;
      const { yaw, pitch, roll } = ship;
      const hands = n ? null : handsOn(ship.kind, ship.steer);
      if (hands) return { yaw, pitch, roll, sit: true, hands };
      // A passenger turns in their seat toward what they aim at.
      const look = id === myId ? field.cam.rotation.y : (stage.view()?.players.find(p => p.id === id)?.p?.[3] ?? yaw);
      return { yaw: yaw + clamp(angle(look - yaw), -TURNS, TURNS), pitch, roll, sit: true };
    },
    air() {
      const ship = driven();
      const w = world();
      return ship && w && chase.place(w, ship, time, step);
    },
    draw(_, light) {
      if (!added) {
        added = true;
        field.things.mesh.parent?.add(solid.mesh, foam.mesh);
      }
      solid.begin();
      foam.begin();
      foam.light = light;
      for (const ship of all) draw(ship);
      solid.end();
      foam.end();
    },
    ask() {
      if (!me() || stage.view()?.phase !== 'play') return null;
      const own = ships.mine();
      if (!own) {
        const ship = nearest();
        return ship && `${press()} to ${ship.seats[0] ? 'ride in' : 'drive'} the ${SPEC[ship.kind].name}`;
      }
      const [ship, n] = own;
      const fresh = time - since <= TAUGHT;
      if (!n) return fresh ? teach(ship) : null;
      if (!ship.seats[0]) return `${press()} to take the wheel`;
      return time - since < TAUGHT ? `${press()} to get out` : null;
    },
    gadget: () => (driven() ? 'Horn' : null),
    idle: () => !!driven(),
    meters() {
      const q = me()?.drive;
      if (!q || SPEC[q.kind].boost <= 1 || q.fuel >= 0.995) return [];
      return [{ label: 'Boost', n: q.fuel, c: '#ffd23f', low: q.fuel < 0.1 }];
    },
    /** Only empty ones. */
    pins() {
      const m = me();
      if (!m || m.aboard) return [];
      const own = ships.mine()?.[0];
      return nearby(
        all.filter(ship => ship !== own && !ship.seats.some(Boolean)),
        m,
        PINNED,
        ship => SPEC[ship.kind].name,
        ship => colourOf(ship.kind, ship.n),
      );
    },
    blocks(...ball) {
      poses.length = 0;
      for (const ship of all) poses.push([ship, ship.kind]);
      return stopped(poses, ...ball);
    },
  };
};
/** How much of one is drawn from `d` metres off. */
const farOf = (d: number) => {
  if (d < FULL) return 0;
  return d < PART ? 1 : 2;
};
