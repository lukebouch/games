// What everything that happens looks like: which smoke, bubbles, strokes and scraps mark it. The sounds, words and
// knocks are in happenings.ts.
import * as rules from '../rules.ts';
import * as land from '../land.ts';
import * as physics from '../physics.ts';
import { handOver } from '../line/colors.ts';
import type { Drawn } from '../flying/drawn.ts';
import type { Pin } from '../line/pins.ts';
import { paintOf } from '../scene/look.ts';
import type { World } from '../scene/scene.ts';
import { Blows } from './blows.ts';
import { any, spread } from './luck.ts';
import type { Puffs } from './puffs.ts';
import { DROP, FEATHER, LEAF, PEG, SPLINTER, THREAD } from './scraps.ts';
import { FOAM } from './spray.ts';
import { Wake } from './wake.ts';
import { COLORS } from '../../../shared/protocol.ts';
import { still } from '../../../kit/canvas/motion.ts';

const CREAM = '#fff3dc';
const SUN = '#ffe27a';
const LINEN = ['#ffffff', '#ffe9b8', '#f6cdd6', '#cfe3f2'];
const GRASS = ['#8f9a35', '#5f7d33', '#c2a545'];
const SUDS = ['#ffffff', '#ffffff', SUN, '#e99ab0'];
const DOWN = ['#ffffff', CREAM];
/** All the way round, near enough for this. */
const ROUND = 6.283;
/** The middle of what the hoop is made of. */
const RIM = land.HOOP - 2;

const pales = new Map<string, string>();
/** A color as suds take it. */
function pastel(color: string) {
  let pale = pales.get(color);
  if (pale) return pale;
  const soft = (at: number) => Math.round(parseInt(color.slice(at, at + 2), 16) * 0.5 + 127);
  pale = `#${[1, 3, 5].map(at => soft(at).toString(16).padStart(2, '0')).join('')}`;
  pales.set(color, pale);
  return pale;
}

export class Moments {
  private world: World;
  private puffs: Puffs;
  private blows: Blows;
  private wakes = new Map<number, Wake>();
  /** How much of the next bubble there is. */
  private froth = 0;
  constructor(world: World) {
    this.world = world;
    this.puffs = world.puffs;
    this.blows = new Blows(world.strokes, world.cam);
  }

  /** Off a washing line. */
  take([x, y, z]: rules.Vec) {
    const { puffs } = this;
    this.blows.ray({ x, y, z, n: 6, from: 1.4, to: 3.4, wide: 0.2, life: 0.26, color: CREAM, fat: 0.13 });
    for (let i = 0; i < puffs.some(2); i++)
      puffs
        .from(x + spread(0.8), y, z + spread(0.8))
        .going(spread(5), 6 + Math.random() * 5, spread(5))
        .bit(PEG, 0.9, 0.9);
  }
  /** Caught as it fell, which is worth more of a show. */
  caught([x, y, z]: rules.Vec) {
    const { puffs } = this;
    this.blows.ray({ x, y, z, n: 9, from: 1.8, to: 5.2, wide: 0.3, life: 0.34, color: SUN, fat: 0.13 });
    for (let i = 0; i < puffs.some(5); i++)
      puffs
        .from(x + spread(1.5), y + spread(1.5), z + spread(1.5))
        .going(spread(7), spread(5) + 2, spread(7))
        .bubble(0.3 + Math.random() * 0.35, 0.5 + Math.random() * 0.6, SUN);
  }
  /** `n` pieces, by whoever's wing or pin did it, which way they were going being the way it is slashed. */
  cut([x, y, z]: rules.Vec, n: number, by: Drawn | undefined) {
    const { puffs, blows } = this;
    const yaw = by?.yaw ?? 0;
    const lean = by ? physics.lean(by) + 0.35 : 0.5;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    blows.slash({ x, y, z, dx: cos * Math.cos(lean), dy: Math.sin(lean), dz: -sin * Math.cos(lean) });
    blows.ray({ x, y, z, n: 8, from: 1.6, to: 6.5, wide: 0.26, life: 0.26, color: SUN });
    for (let i = 0; i < puffs.some(6 + Math.min(6, n)); i++)
      puffs
        .from(x + spread(1), y + spread(0.5), z + spread(1))
        .going(spread(10) - sin * 9, 4 + Math.random() * 10, spread(10) - cos * 9)
        .bit(PEG, 1 + Math.random() * 0.5, 1.2 + Math.random() * 0.5);
    for (let i = 0; i < puffs.some(9); i++)
      puffs
        .from(x + spread(1), y + spread(1), z + spread(1))
        .going(spread(12), 2 + Math.random() * 8, spread(12))
        .bit(THREAD, 0.8 + Math.random() * 0.7, 0.9 + Math.random() * 0.8, any(LINEN));
    for (let i = 0; i < puffs.some(4); i++)
      puffs
        .from(x + spread(1.2), y + spread(1.2), z + spread(1.2))
        .going(spread(6), spread(4), spread(6))
        .puff(0.9 + Math.random() * 0.7, 0.5 + Math.random() * 0.25, '#fff6e6');
  }
  /** With `n` pieces on their line. */
  crash(
    at: rules.Vec,
    id: number,
    n: number,
    plane: Drawn | undefined,
    { color, team }: { color: number; team: number },
  ) {
    const { puffs } = this;
    const [x, y, z] = at;
    const [body, wings] = paintOf(color);
    const built = land.blocked(x, y, z, 5);
    const home = built && land.ground(x, z) > 0.5 && y < 40;
    const wet = land.ground(x, z) < 0.2;
    const own = team < 0 ? body : rules.TEAM_COLORS[team];
    this.world.wreck.crash(id, { x, y, z, yaw: plane?.yaw ?? 0, body: own, wings });
    this.blows.ray({ x, y: y + 1, z, n: 11, from: 3, to: 12, wide: 0.5, life: 0.32, color: SUN });
    let dust = '#d8b07c';
    if (built) dust = '#e7b9a0';
    else if (wet) dust = '#e4f4f2';
    this.blast(at, dust);
    for (let i = 0; i < puffs.some(9); i++)
      puffs
        .from(x, y + 1, z)
        .going(spread(14), 6 + Math.random() * 14, spread(14))
        .bit(SPLINTER, 0.8 + Math.random() * 0.8, 1.3 + Math.random() * 0.5, any([body, wings, '#8a5a3c']));
    if (home) this.pillows(at);
    else if (!wet) this.turf(at);
    for (let i = 0; i < puffs.some(Math.min(10, n)); i++)
      puffs
        .from(x, y + 1, z)
        .going(spread(12), 6 + Math.random() * 10, spread(12))
        .bit(PEG, 1.1, 1.4);
    this.wakes.get(id)?.cut();
  }
  /** Smoke out all round, and up. */
  private blast([x, y, z]: rules.Vec, dust: string) {
    const { puffs } = this;
    for (let i = 0; i < Math.max(7, puffs.some(17)); i++) {
      const round = i * 2.4;
      const up = Math.random();
      const out = 5 + Math.random() * 13;
      puffs
        .from(x + Math.cos(round) * 1.6, y + 0.8 + up * 2, z + Math.sin(round) * 1.6)
        .going(Math.cos(round) * out * (1 - up * 0.6), 3 + up * 15, Math.sin(round) * out * (1 - up * 0.6))
        .puff(1.9 + Math.random() * 1.9, 0.7 + Math.random() * 0.6, i % 3 ? CREAM : dust);
    }
  }
  /** Somebody's, out of the house that was hit. */
  private pillows([x, y, z]: rules.Vec) {
    const { puffs } = this;
    for (let i = 0; i < puffs.some(34); i++)
      puffs
        .from(x + spread(2), y + 1 + Math.random() * 3, z + spread(2))
        .going(spread(17), 7 + Math.random() * 15, spread(17))
        .bit(FEATHER, 0.7 + Math.random() * 0.6, 2.2 + Math.random() * 1.6, any(DOWN));
  }
  private turf([x, y, z]: rules.Vec) {
    const { puffs } = this;
    for (let i = 0; i < puffs.some(18); i++)
      puffs
        .from(x + spread(2), y + 1, z + spread(2))
        .going(spread(15), 6 + Math.random() * 13, spread(15))
        .bit(LEAF, 0.9 + Math.random() * 0.7, 1.6 + Math.random(), any(GRASS));
  }
  /**
   * `n` pieces through the hoop, which stands the way `yaw` is. The more, the more there is of it, and it goes along
   * with the plane for a while.
   */
  bank([x, y, z]: rules.Vec, n: number, plane: Drawn | undefined, color: number, yaw: number) {
    const { puffs } = this;
    const suds = COLORS[color];
    const pale = pastel(suds);
    const big = Math.min(1, n / 14);
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const on = plane ? plane.v : physics.CRUISE;
    const vx = plane ? -Math.sin(plane.yaw) * on : 0;
    const vz = plane ? -Math.cos(plane.yaw) * on : 0;
    this.world.hoops.ring(n);
    this.blows.ray({
      x,
      y,
      z,
      n: 16,
      from: RIM * 1.05,
      to: RIM * (1.7 + big * 0.7),
      wide: 0.42 + big * 0.25,
      life: 0.4,
      color: SUN,
    });
    for (let i = 0; i < puffs.some(16 + Math.round(big * 56)); i++) {
      // From all round the rim, in toward whoever brought it and on with them.
      const round = Math.random() * ROUND;
      const out = RIM * (0.45 + Math.random() * 0.55);
      const side = Math.cos(round) * out;
      const along = 0.55 + Math.random() * 0.75;
      puffs
        .from(x + side * cos, y + Math.sin(round) * out, z - side * sin)
        .going(vx * along - Math.cos(round) * cos * 4, Math.sin(round) * -3 + 2, vz * along + Math.cos(round) * sin * 4)
        .bubble(0.35 + Math.random() ** 2 * (1.1 + big), 0.7 + Math.random() * 1.5, i % 3 ? suds : '#ffffff');
    }
    for (let i = 0, all = puffs.some(12 + Math.round(big * 14)); i < all; i++) {
      const round = (i / all) * ROUND + Math.random() * 0.2;
      const side = Math.cos(round) * RIM;
      const out = 5 + Math.random() * 7;
      puffs
        .from(x + side * cos, y + Math.sin(round) * RIM, z - side * sin)
        .going(Math.cos(round) * cos * out + vx * 0.25, Math.sin(round) * out, -Math.cos(round) * sin * out + vz * 0.25)
        .puff(1.3 + Math.random() * 1.6 + big, 0.7 + Math.random() * 0.5, i % 3 ? '#ffffff' : pale);
    }
  }
  /** One is fired, and goes this way. */
  pin([x, y, z]: rules.Vec, [vx, vy, vz]: rules.Vec) {
    const { puffs } = this;
    const on = 5 / rules.PIN_SPEED;
    this.blows.ray({
      x: x + vx * on,
      y: y + 2 + vy * on,
      z: z + vz * on,
      n: 7,
      from: 0.6,
      to: 3,
      wide: 0.16,
      life: 0.2,
      color: SUN,
      fat: 0.11,
    });
    for (let i = 0; i < puffs.some(3); i++)
      puffs
        .from(x + vx * on, y + 1.8 + vy * on, z + vz * on)
        .going(vx * 0.36 + spread(5), vy * 0.36 + 1 + spread(3), vz * 0.36 + spread(5))
        .puff(0.55, 0.4, CREAM);
  }
  /**
   * A pin in the air: the band it was on springs back, and the air closes behind it. It leaves from over the wing of
   * whoever fired it, where it can be seen, though it counts from the plane's middle.
   */
  twang(pin: Pin, by: Drawn | undefined) {
    if (still()) return;
    const { strokes } = this.world;
    const { age } = pin;
    const [vx, vy, vz] = pin.v;
    const x = pin.x + vx * age;
    const y = pin.y + vy * age + 1.8 * Math.exp(-age * 7);
    const z = pin.z + vz * age;
    const behind = (11 * Math.min(1, age * 12)) / rules.PIN_SPEED;
    for (let i = 0; i < 6; i++) {
      const far = i / 5;
      strokes.to(x - vx * behind * far, y - vy * behind * far, z - vz * behind * far, 0.13 * (1 - far));
    }
    strokes.draw('air', CREAM, 0.9);
    if (by?.on) this.band(by, age);
  }
  private band(plane: Drawn, age: number) {
    const { strokes } = this.world;
    const done = age / 0.2;
    if (done >= 1) return;
    const fx = -Math.sin(plane.yaw);
    const fz = -Math.cos(plane.yaw);
    const long = 7 * (1 - done) * Math.min(1, done * 9);
    for (let i = 0; i < 16; i++) {
      const far = i / 15;
      const wave = Math.sin(far * 9.4 + age * 70) * 0.55 * far * (1 - done);
      strokes.to(
        plane.x + fx * (0.4 + long * far) - fz * wave,
        plane.y + 1.5 + wave * 0.7 + far * 0.4,
        plane.z + fz * (0.4 + long * far) + fx * wave,
        0.075,
      );
    }
    strokes.draw('solid', CREAM);
  }
  /** A plane along the ground. */
  scrape([x, y, z]: rules.Vec, plane: Drawn | undefined) {
    const { puffs } = this;
    const vx = plane ? -Math.sin(plane.yaw) * plane.v * 0.5 : 0;
    const vz = plane ? -Math.cos(plane.yaw) * plane.v * 0.5 : 0;
    for (let i = 0; i < puffs.some(6); i++)
      puffs
        .from(x + spread(2.5), y - 1, z + spread(2.5))
        .going(vx + spread(6), 2 + Math.random() * 5, vz + spread(6))
        .puff(1 + Math.random() * 1.1, 0.5 + Math.random() * 0.35, i % 2 ? '#e2c391' : '#c9a470');
    for (let i = 0; i < puffs.some(9); i++)
      puffs
        .from(x + spread(2), y - 0.8, z + spread(2))
        .going(vx * 1.2 + spread(9), 5 + Math.random() * 9, vz * 1.2 + spread(9))
        .bit(LEAF, 0.7 + Math.random() * 0.6, 0.9 + Math.random() * 0.7, any(GRASS));
  }
  /** And along the sea, which is thrown up to either side. */
  splash([x, , z]: rules.Vec, plane: Drawn | undefined) {
    const { puffs } = this;
    const sin = plane ? Math.sin(plane.yaw) : 0;
    const cos = plane ? Math.cos(plane.yaw) : 1;
    const on = plane ? plane.v * 0.7 : 0;
    for (let i = 0; i < puffs.some(18); i++) {
      const side = i % 2 ? 1 : -1;
      const out = 5 + Math.random() * 8;
      puffs
        .from(x + cos * side * 1.2, 0.5, z - sin * side * 1.2)
        .going(cos * side * out - sin * on, 6 + Math.random() * 10, -sin * side * out - cos * on)
        .bit(DROP, 0.45 + Math.random() * 0.5, 0.8 + Math.random() * 0.3, FOAM);
    }
    for (let i = 0; i < puffs.some(6); i++) {
      const side = i % 2 ? 1 : -1;
      const out = 5 + Math.random() * 9;
      puffs
        .from(x + cos * side * 1.8, 0.5, z - sin * side * 1.8)
        .going(cos * side * out - sin * on, 1 + Math.random() * 2, -sin * side * out - cos * on)
        .puff(0.45 + Math.random() * 0.5, 0.35 + Math.random() * 0.2, '#ffffff');
    }
  }
  /** Bubbles off the rim of a hoop as it goes, and as it comes. */
  move(from: land.Spot, to: land.Spot) {
    this.foamUp(from, 30, 10);
    this.foamUp(to, 34, 5);
  }
  private foamUp({ x, y, z, yaw }: land.Spot, n: number, fast: number) {
    const { puffs } = this;
    for (let i = 0, all = puffs.some(n); i < all; i++) {
      const round = (i / all) * ROUND + Math.random() * 0.3;
      const side = Math.cos(round) * RIM;
      const out = fast * (0.4 + Math.random());
      puffs
        .from(x + side * Math.cos(yaw), y + Math.sin(round) * RIM, z - side * Math.sin(yaw))
        .going(
          Math.cos(round) * Math.cos(yaw) * out + spread(2),
          Math.sin(round) * out + 3,
          -Math.cos(round) * Math.sin(yaw) * out + spread(2),
        )
        .bubble(0.5 + Math.random() ** 2 * 2.1, 0.8 + Math.random() * 2.2);
    }
  }
  /** Suds that come off the hoop while there is something to bring to it, `per` a second, and more before it goes. */
  lather({ x, y, z, yaw }: land.Spot, per: number, dt: number) {
    if (still()) return;
    this.froth += per * dt;
    for (; this.froth >= 1; this.froth--) {
      const round = Math.random() * ROUND;
      const side = Math.cos(round) * (land.HOOP - 1.5);
      this.puffs
        .from(x + side * Math.cos(yaw), y + Math.sin(round) * (land.HOOP - 1.5), z - side * Math.sin(yaw))
        .going(spread(2.5), 1 + Math.random() * 3, spread(2.5))
        .bubble(0.4 + Math.random() ** 2 * 1.3, 1.4 + Math.random() * 2);
    }
  }
  /** A bubble in the air somewhere about a place, for a lap of honor. */
  afloat(x: number, y: number, z: number, wide: number) {
    this.puffs
      .from(x + spread(wide), y + spread(wide * 0.5), z + spread(wide))
      .going(spread(1.5), spread(1), spread(1.5))
      .bubble(0.5 + Math.random() ** 2 * 1.8, 2 + Math.random() * 2.5, any(SUDS));
  }

  /** Every frame, for a plane in the air. `near` if it is the one watched from behind. */
  fly(id: number, plane: Drawn, dt: number, fast: boolean, near: boolean) {
    let wake = this.wakes.get(id);
    if (!wake) this.wakes.set(id, (wake = new Wake(this.puffs, this.world.strokes, plane)));
    wake.frame(id, plane, dt, fast, near);
  }
  /** Every frame, once the planes are in. */
  update(dt: number) {
    this.blows.draw(dt);
  }
  /** A plane that is somebody else's from now on. */
  renamed(from: number, to: number) {
    handOver(this.wakes, from, to);
  }
  gone(id: number) {
    this.wakes.delete(id);
    this.world.wreck.gone(id, true);
  }
}
