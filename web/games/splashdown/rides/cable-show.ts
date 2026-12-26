// The cable cars as the browser draws them: the cars, their ropes and what holds those up.
import { still } from '../../../kit/canvas/motion.ts';
import { lerp } from '../../../kit/math.ts';
import type { Boxes } from '../../../kit/three/boxes.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Spot } from '../parts.ts';
import { BAY, CAR, carAt, newCar, type Cable, type Car, type Point, type Track } from './cable.ts';
import { bullwheel, gondola, pylon } from './models.ts';
import { DAY, ROPE, jumpKey, type Scene } from './scene.ts';
import * as S from './sounds.ts';
import type { Rail } from './step.ts';

type Coach = {
  car: Car;
  /** How far its gates are open, how far its wheels have turned and its bell has swung. */ open: number;
  spin: number;
  bell: number;
  /** The light on it, and when that is next looked up. */ light: Float32Array;
  lit: number;
  /** When the next piece of its hum is due. */ due: number;
  /** When it last set off. */ left: number;
  /** How it was in the last frame, by whatever makes a noise as it changes. */ was: {
    open: boolean;
    left: number;
    pylon: number;
  };
};
type Way = {
  cable: Cable;
  ropes: Point[][];
  coaches: [Coach, Coach];
  /** How far the wheels over its stations have turned. */ wheel: number;
  /** How high its rope is over each pylon, and the light there. */ tops: number[];
  light: Float32Array[];
};
/** Seconds before it goes that it rings, and when its bell stops swinging. */
const RINGS = 2.2;
const RUNG = 0.9;
/** How far off its noises are made, in metres. */
const HEARD = 60;
const SIDES = [0, 1] as const;
/** Ticks ahead that are looked through for the next car. */
const LOOK_AHEAD = 60 * 120;

const from: Point = { x: 0, y: 0, z: 0 };
const to: Point = { x: 0, y: 0, z: 0 };
/** Where the thinner rope is, below the one at `p`. */
function lower(p: Point, out: Point) {
  out.x = p.x;
  out.y = p.y - 0.42;
  out.z = p.z;
  return out;
}
const newCoach = (): Coach => ({
  car: newCar(),
  open: 0,
  spin: 0,
  bell: 0,
  light: new Float32Array(DAY),
  lit: 0,
  due: 0,
  left: -99,
  was: { open: false, left: 0, pylon: -1 },
});
/** As few points along a track's rope as its bends need. */
function ropeOf(t: Track): Point[] {
  const points: Point[] = [];
  const put = (i: number) => points.push({ x: t.x[i], y: t.y[i] + CAR.rope, z: t.z[i] });
  const split = (a: number, b: number) => {
    let worst = 0.05;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const u = (i - a) / (b - a);
      const off = Math.hypot(
        t.x[i] - lerp(t.x[a], t.x[b], u),
        t.y[i] - lerp(t.y[a], t.y[b], u),
        t.z[i] - lerp(t.z[a], t.z[b], u),
      );
      if (off > worst) {
        worst = off;
        at = i;
      }
    }
    if (at < 0 && b - a <= 40) {
      put(b);
      return;
    }
    const middle = at < 0 ? (a + b) >> 1 : at;
    split(a, middle);
    split(middle, b);
  };
  put(0);
  split(0, t.x.length - 1);
  return points;
}
/** How high the rope is where a track is nearest a spot. */
function ropeOver(t: Track, spot: { x: number; z: number }) {
  let nearest = 0;
  let least = Infinity;
  for (let i = 0; i < t.x.length; i++) {
    const d = (t.x[i] - spot.x) ** 2 + (t.z[i] - spot.z) ** 2;
    if (d < least) {
      least = d;
      nearest = i;
    }
  }
  return t.y[nearest] + CAR.rope;
}

export class CableShow {
  private readonly scene: Scene;
  private readonly ways: Way[];
  /** For looking ahead with. */
  private readonly spare = newCar();
  constructor(scene: Scene, cables: readonly Cable[]) {
    this.scene = scene;
    this.ways = cables.map(cable => {
      const tops = cable.pylons.map(p => ropeOver(cable.tracks[0], p));
      return {
        cable,
        ropes: cable.tracks.map(ropeOf),
        coaches: [newCoach(), newCoach()],
        wheel: 0,
        tops,
        light: cable.pylons.map((p, i) => scene.lightAt(p.x + 1, tops[i], p.z)),
      };
    });
  }
  /** The car that Told.riders calls `n`. */
  car(n: number): Car | undefined {
    return this.ways[n >> 1]?.coaches[n & 1].car;
  }

  step(dt: number) {
    for (const way of this.ways) {
      for (const side of SIDES) this.stepCoach(way, side, dt);
    }
  }
  private stepCoach(way: Way, side: 0 | 1, dt: number) {
    const coach = way.coaches[side];
    const { time, clock, stage } = this.scene;
    const c = carAt(way.cable, side, clock, coach.car);
    const waits = c.at >= 0;
    const d = this.scene.far(c.x, c.y + 1, c.z);
    coach.open += ((c.open ? 1 : 0) - coach.open) * Math.min(1, dt * 7);
    coach.spin -= (c.v * dt) / 0.14;
    if (side === 0) way.wheel += (c.v * dt) / 2;
    const rings = waits && c.left < RINGS && c.left > RUNG;
    coach.bell += ((rings && !still() ? Math.sin(time * 24) * 0.7 : 0) - coach.bell) * Math.min(1, dt * 20);
    if (d < HEARD) this.noises(way, side, dt);
    if (waits) coach.left = time;
    coach.was.open = c.open;
    coach.was.left = waits ? c.left : 99;
    if (d < 160 && time > coach.lit) {
      coach.lit = time + 0.15 + Math.random() * 0.1;
      stage.field.light(c.x, c.y + 1.4, c.z, coach.light);
    }
  }
  private noises({ cable, coaches }: Way, side: 0 | 1, dt: number) {
    const { scene } = this;
    const coach = coaches[side];
    const { car, was } = coach;
    const over = (y: number) => ({ x: car.x, y: car.y + y, z: car.z });
    if (car.at >= 0 && car.left < RINGS && was.left >= RINGS) scene.hear(S.ding, over(2), { loud: 0.9 });
    if (car.open !== was.open) scene.hear(S.gates, over(0.6), { loud: 0.8 });
    if (car.v && (coach.due -= dt) <= 0) {
      coach.due = S.PIECE / 2;
      const hum = S.hum(Math.abs(car.v));
      const rail = scene.stage.me()?.rail;
      if (rail?.on === 'car' && rail.c === side && this.ways[rail.n]?.cable === cable) scene.stage.tell(hum, 0, 0.4);
      else scene.hear(hum, over(3), { loud: 0.7, reach: 46, follow: () => car });
    }
    const pylon = cable.pylons.findLastIndex(p => (p.x - car.x) ** 2 + (p.z - car.z) ** 2 < 9);
    if (pylon >= 0 && pylon !== was.pylon) scene.hear(S.clatter, over(3.5), { loud: 0.8 });
    was.pylon = pylon;
  }

  // ---- Drawing
  draw(boxes: Boxes) {
    for (const way of this.ways) {
      boxes.light = DAY;
      for (const rope of way.ropes) this.rope(boxes, rope);
      this.pylons(boxes, way);
      this.stations(boxes, way);
      this.cars(boxes, way);
    }
  }
  private rope(boxes: Boxes, points: readonly Point[]) {
    const { scene } = this;
    for (let i = 1; i < points.length; i++) {
      const p = points[i - 1];
      const q = points[i];
      const reach = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) / 2;
      if (!scene.stage.field.inView((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2, reach)) continue;
      scene.strand(boxes, p, q, 0.09, ROPE, 1.5);
      // The thinner one below, that pulls it, shows only from close by.
      if (scene.far(p.x, p.y, p.z) < 70) {
        scene.strand(boxes, lower(p, from), lower(q, to), 0.045, '#6d7788');
      }
    }
  }
  private pylons(boxes: Boxes, way: Way) {
    way.cable.pylons.forEach((p, i) => {
      const top = way.tops[i];
      const h = top - p.foot;
      if (!this.scene.stage.field.inView(p.x, p.foot + h / 2, p.z, h / 2 + 3)) return;
      boxes.light = way.light[i];
      const rig = boxes.rig.reset().move(p.x, p.foot, p.z).ry(Math.atan2(-p.dx, -p.dz));
      pylon(rig, h, BAY, this.scene.far(p.x, top, p.z) < 60);
    });
  }
  private stations(boxes: Boxes, way: Way) {
    for (const stop of way.cable.stops) {
      if (this.scene.far(stop.x, stop.y, stop.z) >= 90) continue;
      if (!this.scene.stage.field.inView(stop.x, stop.y + 4, stop.z, 3)) continue;
      boxes.light = [0, 0, 0, 0.62];
      bullwheel(boxes.rig.reset().move(stop.x, stop.y + 0.25 + CAR.rope, stop.z), way.wheel, BAY);
    }
  }
  private cars(boxes: Boxes, way: Way) {
    way.coaches.forEach((coach, i) => {
      const c = coach.car;
      if (!this.scene.stage.field.inView(c.x, c.y + 1.6, c.z, 3.2)) return;
      boxes.light = coach.light;
      gondola(boxes.rig.reset().move(c.x, c.y, c.z).ry(Math.atan2(-c.dx, -c.dz)), {
        n: i,
        open: coach.open,
        spin: coach.spin % 6.283,
        bell: coach.bell,
        near: this.scene.far(c.x, c.y, c.z) < 50,
      });
    });
  }

  // ---- What there is to do
  /** For whoever is in a car. */
  askAboard(rail: Rail & { on: 'car' }): string | null {
    const coach = this.ways[rail.n]?.coaches[rail.c];
    if (!coach) return null;
    if (coach.car.at >= 0) return `Off in ${Math.max(1, Math.ceil(coach.car.left))} s`;
    return this.scene.time - coach.left < 6 ? `${jumpKey()} to jump out` : null;
  }
  /** For whoever stands in a station with no car at it. */
  askWaiting(me: Spot): string | null {
    for (const way of this.ways) {
      for (const [i, stop] of way.cable.stops.entries()) {
        if ((me.x - stop.x) ** 2 + (me.z - stop.z) ** 2 >= 26 || Math.abs(me.y - stop.y) >= 2) continue;
        if (way.coaches.some(coach => coach.car.at === i)) return null;
        const ticks = this.untilCar(way.cable, i);
        if (ticks) return `The next car is here in ${Math.ceil(ticks * TICK)} s`;
      }
    }
    return null;
  }
  /** Ticks until either car is at a stop, or 0 if none is soon. */
  private untilCar(cable: Cable, stop: number) {
    for (let ticks = 60; ticks < LOOK_AHEAD; ticks += 30) {
      for (const side of SIDES) {
        if (carAt(cable, side, this.scene.clock + ticks, this.spare).at === stop) return ticks;
      }
    }
    return 0;
  }
}
