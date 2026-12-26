// Runaway Parade in the browser: the balloons that got away, those that burst blowing themselves out, and the prizes
// that come down from them on parachutes.
import { still } from '../../../kit/canvas/motion.ts';
import { clamp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import { canopy, hung } from '../chute.ts';
import { crate } from '../drops/models.ts';
import type { Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import { GOLD } from '../screen/look.ts';
import type { Pin } from '../screen/minimap.ts';
import { want } from '../sound/moments.ts';
import { UNDER, balloon } from './models.ts';
import { BALLOONS, TOUGH, balloonAt, meetsAny, prizeAt, routeOver, type Prize, type Route, type Way } from './sky.ts';
import { deflate, squeak } from './sounds.ts';

const FEST = ['#e8465a', '#ffcf3f', '#3aa7e0', '#4fbf4a', '#f4ecd6'];
/** Seconds a burst balloon takes to blow itself out. */
const SPENT = 3;
/** How near one of them has music of its own, and how near the crate under it is drawn, in metres. */
const MERRY = 70;
const CRATED = 200;
/** How long a prize stays on the map after its balloon burst, in ticks. */
const MAPPED = 2400;
/** How far over the crate its parachute is held. */
const HARNESS = 1.6;

export class Procession {
  private readonly stage: Stage;
  /** The way they go round, once there is a world to go round. */
  private route: Route | null = null;
  /** How many more hits each took when last told. */
  private hits: readonly number[] = [];
  /** When each was last hit, by the clock that everything moves by. */
  private readonly hitAt = BALLOONS.map(() => -9);
  /** Those seen to burst, or burst before this player came. */
  private readonly gone = new Set<number>();

  constructor(stage: Stage) {
    this.stage = stage;
  }

  /** Has those hit since the last view heard. `first` is for the first view there is. */
  told(v: View, first: boolean) {
    const hits = v.parade ?? [];
    hits.forEach((left, n) => {
      // Not what had already been done to it before they came.
      if (first) {
        if (!left) this.gone.add(n);
      } else if (left < (this.hits[n] ?? TOUGH)) {
        this.struck(v, n, left);
      }
    });
    this.hits = hits;
  }
  private struck(v: View, n: number, left: number) {
    const { now, sound, burst } = this.stage;
    this.hitAt[n] = now();
    if (left) {
      if (!this.route) return;
      const b = balloonAt(this.route, n, v.tick);
      sound(squeak, b.x, b.y, b.z);
      return;
    }
    const q = prizeOf(v, n);
    if (!q || this.gone.has(n)) return;
    this.gone.add(n);
    const [x, y, z] = q.from;
    sound(deflate, x, y, z, 1);
    for (const c of FEST) burst([x, y + 4, z], [0, 1, 0], c, 16, 1);
  }

  plan(v: View) {
    const w = this.stage.world();
    if (v.parade && w) this.route ??= routeOver(w);
  }

  draw(v: View, tick: number, clock: number) {
    if (this.route && v.parade) {
      for (let n = 0; n < BALLOONS.length; n++) {
        if (v.parade[n]) {
          this.drawBalloon(this.route, n, v.parade[n], tick, clock);
          continue;
        }
        const q = prizeOf(v, n);
        if (q) this.drawBurst(q, n, tick);
      }
    }
    for (const q of v.prizes ?? []) this.drawPrize(q, tick, clock);
  }
  private drawBalloon(route: Route, n: number, left: number, tick: number, clock: number) {
    const { field, now } = this.stage;
    const c = field.cam.position;
    const b = balloonAt(route, n, tick);
    const since = now() - this.hitAt[n];
    const shake = since < 1 ? Math.sin(since * 26) * (1 - since) * 0.16 : 0;
    if (Math.hypot(b.x - c.x, b.y - c.y, b.z - c.z) < MERRY) want('surprise');
    if (!field.inView(b.x, b.y - 2, b.z, 11)) return;
    const r = field.things.rig
      .reset()
      .move(b.x, b.y, b.z)
      .ry(b.yaw)
      .rz(shake + Math.sin(clock * 0.6 + n) * 0.05)
      .rx(Math.sin(clock * 0.45 + n * 2) * 0.05);
    balloon(r, BALLOONS[n], clock + n, left / TOUGH);
    if (Math.hypot(b.x - c.x, b.z - c.z) < CRATED) crate(r.move(0, -UNDER, 0).scale(0.9), false);
  }
  /** It blows itself about until there is nothing left of it. */
  private drawBurst(q: Prize, n: number, tick: number) {
    const u = ((tick - q.at) * TICK) / SPENT;
    if (u < 0 || u >= 1 || still()) return;
    const k = 1 - u;
    const [x, y, z] = q.from;
    const r = this.stage.field.things.rig
      .reset()
      .move(x + Math.sin(u * 17) * 9 * u, y + 4 + u * 16 + Math.sin(u * 23) * 4, z + Math.cos(u * 15) * 9 * u)
      .ry(u * 19)
      .rx(u * 26)
      .scale(k);
    balloon(r, BALLOONS[n], 0, k, false);
  }
  private drawPrize(q: Prize, tick: number, clock: number) {
    const { field } = this.stage;
    const r = field.things.rig;
    const { x, y, z, left } = prizeAt(q, tick);
    if (!field.inView(x, y + 2, z, 6)) return;
    if (!left) {
      crate(r.reset().move(x, y, z).ry(q.id), true);
      return;
    }
    const a = {
      open: clamp((1 - left) * 6, 0.2, 1),
      head: q.id + clock * 0.3,
      nose: 0,
      bank: Math.sin(clock * 1.2 + q.id) * 0.15,
      left: 0,
      right: 0,
    };
    canopy(hung(r, x, y + HARNESS, z, a), a, FEST[q.id % 4], clock);
    crate(
      hung(r, x, y + HARNESS, z, a)
        .move(0, -HARNESS, 0)
        .scale(0.9),
      false,
    );
  }

  blocks(v: View | null, way: Way) {
    const at = this.stage.view()?.tick;
    if (!v?.parade || !this.route || at === undefined) return null;
    return meetsAny(this.route, v.parade, at, ...way);
  }

  pins(v: View, tick: number): Pin[] {
    const { route } = this;
    const pins: Pin[] = [];
    v.parade?.forEach((left, n) => {
      if (!left || !route) return;
      const b = balloonAt(route, n, tick);
      pins.push({ x: b.x, z: b.z, c: FEST[n % 4], kind: 'spot' });
    });
    for (const q of v.prizes ?? []) {
      if (tick < q.at + MAPPED) pins.push({ x: q.p[0], z: q.p[2], c: GOLD, kind: 'crate' });
    }
    return pins;
  }
}

/** What the `n`th balloon let go of, if it has burst. */
const prizeOf = (v: View, n: number) => v.prizes?.find(q => q.id === n + 1);
