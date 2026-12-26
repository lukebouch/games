// All that shows how the wind blows, here and at other heights: flags on a balloon, a line under it with ribbons on,
// and the little balloons that are let go from it.
import { still } from '../../../kit/canvas/motion.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { groundAt } from '../../../engine/world.ts';
import type { Stage } from '../parts.ts';
import { newFoot, newWind, twisterOf, windAt } from '../tempest/wind.ts';
import { streamer, toy, type Far } from './basket.ts';
import { DESIGNS } from './designs.ts';
import { CLOTHS } from './looks.ts';
import type { Ship } from './ship.ts';
import { DOWN, TIED } from './told.ts';
import { blowAt, type Winds } from './wind.ts';

/** How long the line is, with a ribbon every so often, in metres, which shows how it blows lower down. */
const LINE = 15;
const RIBBON = 3;
const FLAGS = { long: 0.85, wide: 0.13 };
const RIBBONS = { long: 1.7, wide: 0.24 };
/** How far from the middle its flags are, and how high. */
const CORNER = 1.12;
const HIGH = 2.6;
/**
 * Seconds between two of the little balloons, how fast they rise, how high they go, for how many seconds, and how far
 * off they are drawn, in metres.
 */
const LETS = 11;
const RISES = 2.4;
const POPS = 96;
const LASTS = 45;
const SEEN = 220;
type Toy = { x: number; y: number; z: number; c: string; born: number };
const both = [-1, 1];

/** The wind as one of them feels it, which is less when it goes along with it. */
class Felt {
  readonly wind = { x: 0, z: 0 };
  private readonly foot = newFoot();
  private readonly gust = newWind();
  private twister: ReturnType<typeof newFoot> | null = null;
  look(stage: Stage) {
    const gale = stage.me()?.gale;
    this.twister = gale ? twisterOf(stage.world()!, gale.id).at(gale.t, this.foot) : null;
  }
  at(s: Ship, winds: Winds, y: number) {
    const { wind, gust } = this;
    blowAt(winds, y, wind);
    if (this.twister) {
      windAt(this.twister, s.x, y, s.z, gust);
      wind.x += gust.x;
      wind.z += gust.z;
    }
    wind.x -= s.vx;
    wind.z -= s.vz;
    return wind;
  }
}

export class Breezes {
  private readonly stage: Stage;
  private readonly felt = new Felt();
  private readonly toys: Toy[] = [];
  private readonly wind = { x: 0, z: 0 };
  private readonly light = new Float32Array([0, 0, 0, 1]);
  constructor(stage: Stage) {
    this.stage = stage;
  }

  // ---- What hangs on one
  draw(r: Rig, s: Ship, winds: Winds, far: Far, t: number) {
    this.felt.look(this.stage);
    this.flags(r, s, winds, far, t);
    this.line(r, s, winds, far, t);
  }
  private flags(r: Rig, s: Ship, winds: Winds, far: Far, t: number) {
    const colours = CLOTHS[DESIGNS[s.design]];
    const wind = this.felt.at(s, winds, s.y + 3);
    for (const x of both) {
      for (const z of both) {
        r.reset().move(s.x, s.y, s.z);
        r.move(
          x * CORNER * Math.cos(s.yaw) + z * CORNER * Math.sin(s.yaw),
          HIGH - s.ax * x - s.az * z,
          z * CORNER * Math.cos(s.yaw) - x * CORNER * Math.sin(s.yaw),
        );
        streamer(r, wind, FLAGS, x * z > 0 ? colours[0] : colours[1], t + x + z * 2, far ? 2 : 4);
      }
    }
  }
  /** It hangs a little out of true, dragged by whatever blows down there. */
  private line(r: Rig, s: Ship, winds: Winds, far: Far, t: number) {
    const under = s.y - Math.max(-0.6, groundAt(this.stage.world()!, s.x, s.z)) - 1;
    const long = Math.min(LINE, under);
    if (s.on & DOWN || long < 1) return;
    const [colour] = CLOTHS[DESIGNS[s.design]];
    let { x, y, z } = s;
    for (let i = 1; i * RIBBON <= long + RIBBON; i++) {
      const l = Math.min(RIBBON, long - (i - 1) * RIBBON);
      if (l <= 0.2) break;
      const wind = this.felt.at(s, winds, y - l);
      const toX = x + wind.x * 0.05 * l;
      const toY = y - l;
      const toZ = z + wind.z * 0.05 * l;
      r.reset().limb(x, y, z, toX, toY, toZ, far ? 0.05 : 0.035, '#e8d5a8');
      x = toX;
      y = toY;
      z = toZ;
      if (l <= RIBBON * 0.8) continue;
      r.reset().move(x, y, z);
      streamer(r, wind, RIBBONS, i % 2 ? colour : '#fffdf6', t + i * 1.3, far ? 2 : 4);
    }
  }

  // ---- The little balloons
  /** They are let go wherever one is about to go up, or is up with somebody in it to look at them. */
  step(dt: number, time: number, ships: readonly Ship[], winds: Winds) {
    const { toys, wind } = this;
    if (still()) {
      toys.length = 0;
      return;
    }
    for (const s of ships) {
      if (s.flat || (s.next -= dt) > 0) continue;
      s.next = LETS;
      if (s.on & TIED || s.who[0].id)
        toys.push({ x: s.x + 1.6, y: s.y + 2.6, z: s.z, c: CLOTHS[DESIGNS[s.design]][0], born: time });
    }
    for (let i = toys.length - 1; i >= 0; i--) {
      const o = toys[i];
      blowAt(winds, o.y, wind);
      const share = Math.min(1, (time - o.born) / 2);
      o.x += wind.x * share * dt;
      o.z += wind.z * share * dt;
      o.y += RISES * dt;
      if (o.y > POPS || time - o.born > LASTS) toys.splice(i, 1);
    }
  }
  /** `lit` is told the light each is in before it is drawn. */
  drawToys(r: Rig, t: number, lit: (light: Float32Array) => void) {
    const { field } = this.stage;
    const eye = field.cam.position;
    for (const { x, y, z, c, born } of this.toys) {
      const near = (x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2 < SEEN * SEEN;
      if (!near || !field.inView(x, y, z, 1)) continue;
      field.light(x, y, z, this.light);
      lit(this.light);
      toy(r.reset().move(x, y, z), c, t + born);
    }
  }
}
