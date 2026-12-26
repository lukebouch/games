// The legend itself as it is drawn: how it stands and turns, eased toward where it is and what it is at.
import { angle, clamp } from '../../../../kit/math.ts';
import { SOAKED } from '../../screen/streams.ts';
import { clamp01 } from '../bones.ts';
import { giant, type Big } from '../giants.ts';
import { floorAt, restAt } from '../land.ts';
import { BOLT, CALM, CHARGE, GO, HIDE, LOOK, paceOf } from '../way.ts';
import { BIRD, GOLDEN, HARE, MOSSY, type Scene } from './scene.ts';
import { wake } from './water.ts';

/** How far off it is drawn, and the one in the sky, in metres. */
const SEEN = 340;
const SKYWARD = 700;
/** Seconds from one look at how light it is there to the next. */
const RELIT = 0.25;
/** Those acts that are ways over the ground, which whatever goes sideways turns its side to. */
const WAYS: ReadonlySet<number> = new Set([CALM, GO, CHARGE, BOLT]);
const GAITS: Readonly<Record<number, number>> = { [GO]: 1, [BOLT]: 2, [CHARGE]: 2 };
/** How quickly each turns. */
function turns(kind: number): number {
  if (kind === HARE) return 12;
  return kind === BIRD ? 4 : 4.5;
}

export class Figure {
  private readonly c: Scene;
  private readonly pose: Big;
  /** When the light on it was last looked up. */
  private lit = -9;
  /** Which of its sides goes first, 1 or -1, or 0 for one that goes head first. */
  private side = 0;

  constructor(c: Scene) {
    this.c = c;
    this.pose = poseOf(c);
  }
  clear() {
    this.lit = -9;
  }
  /** `dt` is how long it is since it was last drawn. */
  draw(dt: number, zoom: number) {
    const { c } = this;
    const { d, k, kind, field, boxes, r } = c;
    this.settle(dt);
    const eye = field.cam.position;
    const seen = Math.hypot(d.x - eye.x, d.y - eye.y, d.z - eye.z) * zoom;
    const big = Math.max(...k.size);
    if (seen > (kind === BIRD ? SKYWARD : SEEN) || !field.inView(d.x, d.y + k.size[2] / 2, d.z, big * 1.1)) return;
    if (c.now - this.lit > RELIT) {
      this.lit = c.now;
      field.light(d.x, d.y + (kind === BIRD ? 0 : 2), d.z, c.light);
    }
    this.hold(seen, big);
    boxes.light = kind === HARE ? GOLDEN : c.light;
    r.reset().move(d.x, d.y, d.z).ry(d.yaw);
    // These are drawn larger the further off they are: the one in the sky to be made out from anywhere.
    if (kind === BIRD && seen > 90) r.scale(Math.min(1.8, 1 + (seen - 90) / 300));
    else if (kind === HARE && seen > 25) r.scale(Math.min(1.7, 1 + (seen - 25) / 90));
    giant(r, kind, this.pose);
    this.shade(seen);
  }
  /** Whatever goes sideways turns whichever side is nearer. */
  private sideOf(heading: number): number {
    const { k, act, d } = this.c;
    if (!k.sideways || !WAYS.has(act[0])) return 0;
    return angle(d.yaw - heading) > 0 ? 1 : -1;
  }
  /** Eases it toward where it is and what it is at, `dt` seconds on. */
  private settle(dt: number) {
    const { d, at, k, kind, act, s, field } = this.c;
    const [what] = act;
    const fresh = !d.seen;
    const ease = (rate: number) => (fresh ? 1 : 1 - Math.exp(-dt * rate));
    const { yaw: yaw0, y: y0 } = d;
    const jump = Math.hypot(at.x - d.x, at.z - d.z);
    const leaps = jump > 9;
    const slide = leaps ? 1 : ease(jump > 1 ? 10 : 28);
    d.x += (at.x - d.x) * slide;
    d.z += (at.z - d.z) * slide;
    d.y += (at.y - d.y) * (leaps ? 1 : ease(kind === BIRD ? 5 : 11));
    const going = at.rest < 0 && at.v > 0.05 && kind !== BIRD;
    const heading = Math.atan2(-at.dx, -at.dz);
    const side = this.sideOf(heading);
    this.side = side;
    const yaw = side ? heading + (side * Math.PI) / 2 : heading;
    if (!side || going || fresh) d.yaw = angle(d.yaw + angle(yaw - d.yaw) * ease(turns(kind)));
    const moves = dt > 0 && !fresh;
    const spin = moves ? angle(d.yaw - yaw0) / dt : 0;
    const rise = moves ? (d.y - y0) / dt : 0;
    d.go += ((going ? clamp01(at.v / (paceOf(k.pace, what) * 0.55)) : 0) - d.go) * ease(10);
    if (going) d.gait = GAITS[what] ?? 0;
    // Anybody close by has the feeling of being looked at.
    const eye = field.cam.position;
    const look = angle(Math.atan2(-(eye.x - d.x), -(eye.z - d.z)) - d.yaw);
    const looks = Math.hypot(d.x - eye.x, d.y - eye.y, d.z - eye.z) < 30 && Math.abs(look) < 1.9;
    d.turn += ((looks ? clamp(look, -1, 1) : Math.sin(s.now() * 0.4) * 0.5) - d.turn) * ease(3);
    d.lean += ((kind === BIRD ? clamp(spin * 0.9, -0.6, 0.6) : 0) - d.lean) * ease(4);
    d.climb += (clamp(rise * 0.1, -0.5, 0.5) - d.climb) * ease(4);
    d.seen = true;
  }
  /** Fills in its pose, `seen` metres off, `big` being its longest side. */
  private hold(seen: number, big: number) {
    const { pose: p } = this;
    const { d, at, act, kind, told, s, into } = this.c;
    const flies = kind === BIRD ? 1 : 0;
    p.t = s.now();
    p.act = act[0];
    p.at = into;
    p.rest = at.rest;
    p.v = at.v;
    p.s = at.s;
    p.go = d.go;
    p.gait = d.gait;
    p.turn = d.turn;
    p.spread = flies;
    p.off = flies;
    p.lean = this.side ? Math.cos(d.yaw) * at.dx - Math.sin(d.yaw) * at.dz : d.lean;
    p.climb = d.climb;
    p.alert = act[0] === LOOK ? 1 : 0;
    p.coat = told.coat;
    p.hurt = told.hurt / 100;
    p.cross = told.cross;
    p.over = told.hurt >= 100;
    p.far = seen < 45 + big * 2 ? 0 : seen < 120 + big * 3 ? 1 : 2;
  }
  /** Its shadow on the ground, or what it does to the water. */
  private shade(seen: number) {
    const { c } = this;
    const { d, k, kind, land } = c;
    if (c.act[0] === HIDE || kind === BIRD) return;
    if (kind === MOSSY) {
      if (seen < 200) wake(c);
      return;
    }
    if (seen < 90)
      c.shades.rig
        .reset()
        .move(d.x, floorAt(land!, d.x, d.z) + 0.02, d.z)
        .ry(d.yaw)
        .box(k.size[1] * 1.3, 0.004, k.size[0] * 1.5, '#000');
  }
}
/** A pose of nothing much, whose feet find the ground wherever the legend is drawn. */
function poseOf(c: Scene): Big {
  return {
    n: 1,
    look: 0,
    act: 0,
    rest: 0,
    v: 0,
    s: 0,
    off: 0,
    t: 0,
    gait: 0,
    go: 0,
    down: 0,
    lie: 0,
    alert: 0,
    warn: 0,
    spread: 0,
    turn: 0,
    lean: 0,
    climb: 0,
    wet: 0,
    coat: [],
    paint: () => SOAKED,
    load: null,
    far: 0,
    at: 0,
    hurt: 0,
    cross: 0,
    over: false,
    floor(x, z) {
      const { land, d } = c;
      if (!land) return 0;
      const { big, needs } = c.k;
      const sin = Math.sin(d.yaw) * big;
      const cos = Math.cos(d.yaw) * big;
      const y = restAt(land, needs, d.x + x * cos + z * sin, d.z + z * cos - x * sin) - d.y;
      return Math.abs(y) > 1.6 ? 0 : y / big;
    },
  };
}
