// What the browser draws, plays and says of the fleet. Where each one is, its noises, its wake, the water on it and the
// camera behind it have a file each.
import { angle, clamp } from '../../../kit/math.ts';
import { nearby, type Show } from '../parts.ts';
import type { Hang } from '../screen/given.ts';
import { Chase } from './chase.ts';
import { SPEC } from './craft.ts';
import { type Craft } from './drive.ts';
import { Figures } from './figures.ts';
import { mark } from './marks.ts';
import { prompt } from './prompts.ts';
import { colourOf, handsOn, legsOn } from './models.ts';
import { Ships, type Ship } from './ships.ts';
import { seatAt, type Pose } from './solid.ts';
import { stopped } from './told.ts';

/** How far off empty ones show on the map. */
const PINNED = 110;
/** How far a passenger turns in their seat toward what they aim at, in radians. */
const TURNS = 1.3;

/** Every one of them as it was last drawn, for whatever else is in one. */
export const drawnFleet: { all: readonly (Pose & { kind: Craft })[] } = { all: [] };

export const showFleet: Show = stage => {
  const { field, me, myId, world } = stage;
  const ships = new Ships(stage);
  const { all } = ships;
  const chase = new Chase(stage);
  const figures = new Figures(stage);
  const poses: [Pose, Craft][] = [];
  drawnFleet.all = all;
  let time = 0;
  let step = 0;
  /** Since when you have been in one, or -9. */
  let since = -9;

  /** The one you drive. */
  const driven = (): Ship | null => {
    const own = ships.mine();
    return own && !own[1] ? own[0] : null;
  };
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
        figures.move(ship, dt, ship === own?.[0], time);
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
      const legs = legsOn(ship.kind);
      if (hands) return { yaw, pitch, roll, sit: true, hands, legs };
      // A passenger turns in their seat toward what they aim at.
      const look = id === myId ? field.cam.rotation.y : (stage.view()?.players.find(p => p.id === id)?.p?.[3] ?? yaw);
      return { yaw: yaw + clamp(angle(look - yaw), -TURNS, TURNS), pitch, roll, sit: true, legs };
    },
    air() {
      const ship = driven();
      const w = world();
      return ship && w && chase.place(w, ship, time, step);
    },
    draw(_, light) {
      figures.drawAll(all, light, time);
    },
    ask() {
      const m = me();
      return m && stage.view()?.phase === 'play' ? prompt(m, all, ships.mine(), time - since) : null;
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
