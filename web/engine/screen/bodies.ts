// Where everyone is drawn: others a moment ago, as the views come in, and you as you will be.
import { still } from '../../kit/canvas/motion.ts';
import { angle, lerp } from '../../kit/math.ts';
import { TICK } from '../../shared/protocol.ts';
import { cast } from '../world.ts';
import { ALIVE, CLIMBING, CROUCHED, GROUNDED, RELOADING, WADING } from '../match/states.ts';
import { OUT_FOR } from './figure/limbs.ts';
import type { PlayerSeen } from './match.ts';
import type { Mine, Play } from './play.ts';

/** How somebody is drawn. */
export type Body = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  vx: number;
  vz: number;
  shown: boolean;
  /** How far through a stride they are, in radians, and how hard they run, from 0 to 1. */
  stride: number;
  pace: number;
  /** From 0 standing to 1. */
  crouch: number;
  /** 1 as they fire, and how far through a reload, or -1. */
  kick: number;
  load: number;
  /** Seconds since they went out, or -1, and the colour of what hit them. */
  out: number;
  paint: string;
  /** The light where they are, looked up now and then, and when it is next. */
  light: Float32Array;
  next: number;
  /** What the last view of them said: PlayerView's `f` and `life`. */
  f: number;
  life: number;
  shade: Shade;
};
/** What is under them, and how far down, looked up again once they have moved from x, y, z. `ground` is NaN for nothing. */
type Shade = { x: number; y: number; z: number; ground: number; far: number };

const newBody = (): Body => ({
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  pitch: 0,
  vx: 0,
  vz: 0,
  shown: false,
  stride: 0,
  pace: 0,
  crouch: 0,
  kick: 0,
  load: -1,
  out: -1,
  paint: '#fff',
  light: new Float32Array([0, 0, 0, 1]),
  next: 0,
  f: 0,
  life: -1,
  shade: { x: NaN, y: NaN, z: NaN, ground: NaN, far: 0 },
});

type Seat = { x: number; y: number; z: number; vx?: number; vz?: number };
/** What a game knows of its own. */
type Ways = {
  /** Ticks that it takes whoever is seen as `f` to reload. */
  reload(f: number): number;
  /** Your own `f`, as you are drawn before the server says so. `going` is that the match is being played. */
  mine(f: number, going: boolean): number;
  /** Where whatever they are in has them, besides the coaster. With a speed they walk about in it. */
  inside(id: number): Seat | null;
};

/** Ticks a second. */
const RATE = Math.round(1 / TICK);
/** Metres a second at a full run, radians of a stride to each metre, and radians a second up a ladder. */
const FULL = 5;
const STRIDE = 2.15;
const CLIMBS = 9;
/** Seconds between two looks at the light on somebody, and how many of them are looked at in a frame. */
const LIGHT_REST = 0.12;
const LIGHTS = 3;
/** How far down a shadow is cast from, from just over their feet. */
const KNEE = 0.4;
const FAR_DOWN = 3.4;

export class Bodies {
  /** Nobody is to be seen, so nor is what they do to the water. */
  unseen = false;
  private readonly play: Play;
  private readonly ways: Ways;
  private readonly all = new Map<number, Body>();
  /** Everyone in the views either side of the moment that they are drawn at. */
  private readonly before = new Roll();
  private readonly after = new Roll();
  private lit = 0;
  private readonly scratch = new Float32Array(4);
  constructor(play: Play, ways: Ways) {
    this.play = play;
    this.ways = ways;
  }
  of(id: number): Body {
    let b = this.all.get(id);
    if (!b) this.all.set(id, (b = newBody()));
    return b;
  }
  get(id: number) {
    return this.all.get(id);
  }
  /** Lets go of whoever has left. */
  keep(players: readonly PlayerSeen[]) {
    for (const id of this.all.keys()) {
      if (!players.some(p => p.id === id)) this.all.delete(id);
    }
  }

  /**
   * Where everyone else is drawn, a moment ago. When the views are late, they carry on as they were going for a moment,
   * rather than stop dead.
   */
  move(now: number, dt: number) {
    const { match, ahead, eyes, between, rails } = this.play;
    const { a, b, f } = match.shown(now);
    this.before.read(a.v);
    this.after.read(b.v);
    for (const p of match.view.players) {
      const d = this.of(p.id);
      this.age(d, p, dt);
      if (p.id === match.myId && ahead.me) {
        const seat = rails.mine ?? this.ways.inside(p.id);
        if (seat) put(eyes.feet, seat);
        else ahead.at(between.part, eyes.feet);
        this.moveMine(d, p, ahead.me, dt);
        continue;
      }
      const from = this.before.get(p.id);
      const to = this.after.get(p.id);
      const q = seenAs(from, to, f >= 1 || a === b);
      const gone = !(p.f & ALIVE) && p.id === match.myId;
      if (gone || !q?.p) {
        if (d.out < 0) d.shown = false;
        continue;
      }
      if (d.out >= 0 && q.life === d.life) continue;
      this.moveOther(d, q, q === from && to?.p && to.life === q.life ? to.p : q.p, f, dt);
    }
  }
  private age(d: Body, p: PlayerSeen, dt: number) {
    d.kick = Math.max(0, d.kick - dt * 7);
    if (d.load >= 0) {
      d.load += (dt * RATE) / this.ways.reload(p.f);
      if (d.load > 1) d.load = -1;
    }
    if (d.out < 0) return;
    d.out += dt;
    if (d.out <= OUT_FOR) return;
    d.out = -1;
    d.shown = false;
  }
  private moveOther(d: Body, q: PlayerSeen, to: NonNullable<PlayerSeen['p']>, f: number, dt: number) {
    const { match, rails, field } = this.play;
    d.out = -1;
    const [x, y, z, yaw, pitch] = q.p!;
    const cars = match.world.coaster;
    const inside = this.ways.inside(q.id);
    const seat: Seat | null = cars && q.car !== undefined ? rails.seat(cars[q.car]) : inside;
    const walks = seat?.vx !== undefined;
    const nx = seat?.x ?? lerp(x, to[0], f);
    const ny = seat?.y ?? lerp(y, to[1], f);
    const nz = seat?.z ?? lerp(z, to[2], f);
    const jump = !d.shown || d.life !== q.life;
    if (jump) {
      d.stride = q.id;
      d.pace = 0;
    }
    const stands = jump || !dt;
    const k = Math.min(1, dt * 14);
    d.vx += ((walks ? seat.vx! : stands ? 0 : (nx - d.x) / dt) - d.vx) * k;
    d.vz += ((walks ? (seat.vz ?? 0) : stands ? 0 : (nz - d.z) / dt) - d.vz) * k;
    const speed = seat && !walks ? 0 : Math.hypot(d.vx, d.vz);
    d.pace += (Math.min(1, speed / FULL) - d.pace) * Math.min(1, dt * 12);
    const was = d.stride;
    d.stride += (q.f & CLIMBING ? CLIMBS : strideOf(d, speed, d.vx, d.vz)) * dt;
    const stepped = Math.floor(was / Math.PI) !== Math.floor(d.stride / Math.PI);
    if (stepped && !this.unseen && q.f & WADING && q.f & GROUNDED && !still() && field.inView(nx, ny, nz, 2))
      field.ripples.add(nx, nz, 0.24);
    d.crouch += ((q.f & CROUCHED ? 1 : 0) - d.crouch) * Math.min(1, dt * 14);
    d.yaw = jump ? yaw : yaw + angle(to[3] - yaw) * f;
    d.pitch = lerp(pitch, to[4], f);
    d.x = nx;
    d.y = ny;
    d.z = nz;
    d.f = q.f;
    d.life = q.life;
    d.shown = true;
    if (!(q.f & RELOADING) && d.load > 0.3) d.load = -1;
  }
  /** You, as others see you but without the wait. The camera says whether you are drawn. */
  private moveMine(d: Body, p: PlayerSeen, m: Mine, dt: number) {
    const { match, input, eyes, feel, between } = this.play;
    const going = match.view.phase === 'play';
    const speed = going ? Math.hypot(m.vx, m.vz) : 0;
    d.x = eyes.feet.x;
    d.y = eyes.feet.y + feel.climb.at(between.part);
    d.z = eyes.feet.z;
    d.yaw = input.yaw;
    d.pitch = input.pitch;
    d.out = -1;
    d.pace += (Math.min(1, speed / FULL) - d.pace) * Math.min(1, dt * 12);
    const climbs = going && Math.abs(m.vy) > 0.1 ? CLIMBS : 0;
    d.stride += (m.climb ? climbs : strideOf(d, speed, m.vx, m.vz)) * dt;
    d.crouch += (+m.crouch - d.crouch) * Math.min(1, dt * 14);
    d.kick = still() ? 0 : feel.kick;
    d.load = m.reload ? 1 - m.reload / m.refill : -1;
    d.f = this.ways.mine(p.f, going);
  }

  // ---- drawing them ----

  startLights() {
    this.lit = 0;
  }
  /** The light on them, looked up afresh for a few of them in each frame. */
  lightOn(d: Body, now: number) {
    if (now > d.next && this.lit < LIGHTS) {
      d.next = now + LIGHT_REST;
      this.lit++;
      const { scratch } = this;
      this.play.field.light(d.x, d.y + 1, d.z, scratch);
      for (let i = 0; i < 4; i++) d.light[i] += (scratch[i] - d.light[i]) * 0.6;
    }
    return d.light;
  }
  /** Their shadow on whatever is under them, smaller the further down that is. */
  drawShadow(d: Body) {
    const { field, match } = this.play;
    const { shade } = d;
    // Never so from NaN, so for now nobody has a shadow.
    if (Math.abs(d.x - shade.x) + Math.abs(d.y - shade.y) + Math.abs(d.z - shade.z) > 0.02) {
      shade.x = d.x;
      shade.y = d.y;
      shade.z = d.z;
      const under = cast(match.world, d.x, d.y + KNEE, d.z, 0, -1, 0, FAR_DOWN);
      shade.ground = under ? under.y : NaN;
      shade.far = under ? under.dist : 0;
    }
    if (Number.isNaN(shade.ground)) return;
    const s = 1 - (shade.far - KNEE) / FAR_DOWN;
    field.shades.rig
      .reset()
      .move(d.x, shade.ground + 0.012, d.z)
      .ry(d.yaw)
      .box(1.18 * s, 0.004, 0.94 * s, '#000');
  }
}

const put = (to: { x: number; y: number; z: number }, at: Seat) => {
  to.x = at.x;
  to.y = at.y;
  to.z = at.z;
};
/** The view of them to go by, of those before and after the moment. They aren't there until they have come in anew. */
function seenAs(from: PlayerSeen | undefined, to: PlayerSeen | undefined, reached: boolean) {
  const came = to?.p && (!from?.p || from.life !== to.life);
  if (came) return reached ? to : undefined;
  return from?.p ? from : undefined;
}
/** How fast they go through a stride, backwards when they walk backwards. */
function strideOf(d: Body, speed: number, vx: number, vz: number) {
  const back = vx * -Math.sin(d.yaw) + vz * -Math.cos(d.yaw) < -0.5;
  return Math.max(speed * STRIDE, d.pace > 0.05 ? 2 : 0) * (back ? -1 : 1);
}

/** The players of a view by their ids, looked up once for each view. */
class Roll {
  private of: unknown = null;
  private readonly players = new Map<number, PlayerSeen>();
  read(v: { players: readonly PlayerSeen[] }) {
    if (v === this.of) return;
    this.of = v;
    this.players.clear();
    for (const p of v.players) this.players.set(p.id, p);
  }
  get(id: number) {
    return this.players.get(id);
  }
}
