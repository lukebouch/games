// Where it is all seen from: behind a plane, and for whoever is only looking on, from in front of it, from the ground
// and from beyond the hoop. Around a match it shows you your plane, your pilot under a sheet, and whoever won.
import type { PerspectiveCamera } from 'three';
import * as land from '../land.ts';
import * as physics from '../physics.ts';
import type { Shot } from './director.ts';
import type { Drawn } from '../flying/drawn.ts';
import { ABREAST, BEHIND } from './parade.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { angle, clamp, lerp } from '../../../kit/math.ts';

/**
 * Where the camera is from the plane, how quickly it follows, how much of the plane's lean and pitch it shares, and how
 * far down it looks.
 */
const BACK = 23;
const UP = 5.4;
const FOLLOW = 7;
const TILT = 0.07;
const NOD = 0.42;
const DOWN = 0.14;
const FOV = 57;
const FOV_BOOST = 8;
/**
 * How many seconds ahead it looks for what will be in its way, by when it wants to be clear of that, and how much of
 * the way in it comes in a second.
 */
const SOON = 0.7;
const BY = 0.2;
const CLOSE = 1.2;
/** Goes to where it should be without ever starting or stopping short, `w` being how quickly. */
class Glide {
  at: number;
  private v = 0;
  private w: number;
  constructor(at: number, w: number) {
    this.at = at;
    this.w = w;
  }
  set(to: number) {
    this.at = to;
    this.v = 0;
  }
  to(to: number, dt: number) {
    const d = this.at - to;
    const k = (this.v + this.w * d) * dt;
    const e = Math.exp(-this.w * dt);
    this.at = to + (d + k) * e;
    this.v = (this.v - this.w * k) * e;
  }
  /** No lower than this, whatever it takes. */
  least(to: number, dt: number) {
    if (this.at >= to) return;
    this.v = dt ? clamp((to - this.at) / dt, 0, 20) : 0;
    this.at = to;
  }
}
type At = { x: number; y: number; z: number };
const THEN: At = { x: 0, y: 0, z: 0 };
const smooth = (t: number) => {
  t = clamp(t, 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
};
/**
 * Keeps the camera off the hoop's rim. It looks along the way the plane goes for where they would touch, settles well
 * before then which way round to go, and eases over, so it never jumps.
 */
class Rim {
  /** Where on the rim it is going round, as an angle, and which way it goes, if it is. */
  private at = 0;
  private way: number[] | null = null;
  private push = 0;
  off(c: At, d: Drawn, h: land.Spot, dt: number, cut: boolean) {
    const R = land.HOOP - 1.5;
    const room = 5.5;
    const AHEAD = 30;
    const cp = Math.cos(d.pitch);
    const ux = -Math.sin(d.yaw) * cp;
    const uy = Math.sin(d.pitch);
    const uz = -Math.cos(d.yaw) * cp;
    if (cut) {
      this.way = null;
      this.push = 0;
    }
    if (!this.way && Math.hypot(h.x - c.x, h.y - c.y, h.z - c.z) > R + AHEAD + room) return;
    // Where it goes by nearest to the rim, or to the bit of it that it is going round: how far off, and from which
    // side.
    let near = this.way ? Infinity : room;
    let x = 0;
    let y = 0;
    let z = 0;
    let soon = 0;
    let on = this.at;
    for (let i = -12; i < (this.way ? 13 : 36); i++) {
      const a = this.way ? this.at + i * 0.05 : (i / 48) * Math.PI * 2;
      const o = Math.cos(a) * R;
      const wx = h.x + o * Math.cos(h.yaw) - c.x;
      const wy = h.y + Math.sin(a) * R - c.y;
      const wz = h.z - o * Math.sin(h.yaw) - c.z;
      const t = wx * ux + wy * uy + wz * uz;
      if (!this.way && (t < 0 || t > AHEAD)) continue;
      const ex = ux * t - wx;
      const ey = uy * t - wy;
      const ez = uz * t - wz;
      const far = Math.hypot(ex, ey, ez);
      if (far < near) {
        near = far;
        on = a;
        x = ex;
        y = ey;
        z = ez;
        soon = 1 - smooth(Math.abs(t) / AHEAD);
      }
    }
    if (!this.way) {
      if (near >= room) return;
      const l = near || 1;
      this.way = near > 0.01 ? [x / l, y / l, z / l] : [0, 1, 0];
    }
    this.at = on;
    const w = this.way;
    const want = Math.max(0, room - (x * w[0] + y * w[1] + z * w[2])) * soon;
    this.push += (Math.min(want, room * 1.6) - this.push) * (1 - Math.exp(-dt * 14));
    c.x += w[0] * this.push;
    c.y += w[1] * this.push;
    c.z += w[2] * this.push;
    if (!soon && this.push < 0.05) {
      this.way = null;
      this.push = 0;
    }
  }
}
/** Over the trees, where there are any: how high to stand over ground that is so high. */
const tops = (h: number) => h + (h > 1.5 ? 11.5 : 4);
/** Whether there is nothing but air between two places, and so much of it over the ground on the way. */
function open(a: At, b: At, over = 1.5) {
  for (let i = 1; i < 10; i++) {
    const f = i / 10;
    const x = lerp(a.x, b.x, f);
    const y = lerp(a.y, b.y, f);
    const z = lerp(a.z, b.z, f);
    if (y < land.surface(x, z) + over * Math.min(1, i / 3) || land.blocked(x, y, z, 1)) return false;
  }
  return true;
}
/**
 * What there is to look at this frame. `d` is who is watched, if they are up, `fast` whether they are boosting, and
 * `shot` how someone looking on sees them. `fallen` is where your pilot is, `left` how long until the match starts, and
 * `lap` how many are abreast in the lap of honor.
 */
export type Sight = {
  who: number;
  d: Drawn | undefined;
  fast: boolean;
  hoop: land.Spot;
  shot: Shot;
  others: ReadonlyMap<number, Drawn>;
  fallen: At | null;
  left: number;
  lap: number;
};
export class Eye {
  /** Where it is and which way it looks. `seen` is who it last followed. */
  readonly at = { x: 0, y: 90, z: 620, yaw: 0, pitch: -0.1, lean: 0, fov: FOV, seen: 0 };
  /** The shot it was asked for can't be had any more, and whoever chose it should choose again. */
  lost = false;
  /** Where to look from instead of where the camera would be: x, y, z, yaw, pitch and how wide. */
  from: number[] | null = null;
  private shake = 0;
  private jolt = 0;
  private time = 0;
  private stand: (At & { who: number }) | null = null;
  private last: Shot = 'chase';
  private down = 0;
  private round = 0;
  private over = 0;
  private drift = 0;
  private room = new Glide(1, 9);
  private lift = new Glide(0, 9);
  private cam: PerspectiveCamera;
  private rim = new Rim();
  /** Until there is somebody to look at it looks up the fjord, or it would be in the ground. */
  constructor(cam: PerspectiveCamera) {
    this.cam = cam;
    this.put(this.at.pitch, this.at.yaw, 0);
  }
  /** Somebody new, or somewhere new: go there at once. */
  cut() {
    this.at.seen = 0;
  }
  /**
   * Knocked, 0 to 1. It is a nod and a tremble that is over in a moment, and only ever turns the camera a little, so
   * nothing is lost sight of.
   */
  knock(k: number) {
    this.shake = Math.max(this.shake, k);
    this.jolt = this.time;
  }

  look(dt: number, s: Sight) {
    const { who, d, fast, hoop, shot, fallen, left, lap } = s;
    const c = this.at;
    this.time += dt;
    if (shot !== this.last) {
      this.last = shot;
      this.stand = null;
      this.cut();
    }
    if (!fallen) this.down = 0;
    if (lap) {
      if (d?.on) this.abreast(dt, d, lap);
    } else if (fallen) this.after(dt, fallen);
    else if (shot === 'hoop') this.beyond(dt, hoop, d);
    else if (d?.on && ((shot === 'ground' && this.below(dt, d, who)) || (shot === 'front' && this.ahead(dt, d, who))))
      this.lost = false;
    else if (d?.on) {
      this.lost = shot !== 'chase';
      this.behind(dt, d, who, fast, hoop);
      if (s.others.size) this.clear(dt, s);
      if (left > 0 && !still()) this.greet(d, left);
    }
    this.tremble(dt);
    if (this.from) {
      const [x, y, z, yaw = 0, pitch = 0, fov = FOV] = this.from;
      Object.assign(c, { x, y, z, yaw, pitch });
      this.cam.fov = fov;
      this.cam.position.set(x, y, z);
      this.cam.rotation.set(pitch, yaw, 0, 'YXZ');
    }
    this.cam.updateMatrixWorld();
  }
  private put(pitch: number, yaw: number, lean: number) {
    const c = this.at;
    const look = this.cam;
    look.fov = c.fov;
    look.position.set(c.x, c.y, c.z);
    look.rotation.order = 'YXZ';
    look.rotation.set(pitch, yaw, lean);
  }
  /** Behind a plane, as it is flown. */
  private behind(dt: number, d: Drawn, who: number, fast: boolean, hoop: land.Spot) {
    const c = this.at;
    const cut = c.seen !== who + 0.5 || !dt;
    const k = cut ? 1 : 1 - Math.exp(-dt * FOLLOW);
    c.seen = who + 0.5;
    c.yaw += angle(d.yaw - c.yaw) * (cut ? 1 : 1 - Math.exp(-dt * (FOLLOW * 0.75)));
    c.pitch += (d.pitch * NOD - c.pitch) * k;
    c.lean += ((still() ? 0 : (d.w / physics.TURN) * TILT) - c.lean) * k;
    // Tall screens see less to the sides, so they stand further off.
    const wide = clamp(this.cam.aspect / 1.5, 0.55, 1);
    const back = BACK / Math.sqrt(wide);
    const cp = Math.cos(c.pitch);
    const sp = Math.sin(c.pitch);
    // Closer in, if the ground or something built is in the way of it.
    const right = clamp(1 - this.cam.aspect, 0, 0.5) * 6;
    // Where it would be in so many seconds, going on as they are, so much of the way back.
    const on = (t: number, f: number): At => {
      const go = d.v * t;
      const flat = Math.cos(d.pitch) * go;
      const a = c.yaw + d.w * t;
      const s = Math.sin(a);
      const q = Math.cos(a);
      const b = cp * back + sp * UP;
      THEN.x = d.x - Math.sin(d.yaw) * flat + (s * b + q * right) * f;
      THEN.y = d.y + Math.sin(d.pitch) * go + (cp * UP - sp * back) * f;
      THEN.z = d.z - Math.cos(d.yaw) * flat + (q * b - s * right) * f;
      return THEN;
    };
    const over = (p: At, by: number) => p.y - land.surface(p.x, p.z) - by;
    // How much of the way back there is room for then.
    const free = (t: number) => {
      let f = 1;
      for (; f > 0.25; f -= 0.08) {
        const p = on(t, f);
        if (over(p, 2) > 0 && !land.blocked(p.x, p.y, p.z, 1.2) && (f * 0.6 < 0.2 || over(on(t, f * 0.6), 0.8) > 0))
          break;
      }
      return f;
    };
    // It begins to come in, or up over a rock, well before it has to, so that it is never thrown.
    // Whatever is beyond where they would crash, they will steer clear of.
    const { room, lift } = this;
    let soon = 0;
    let want = 1;
    let up = 0;
    while (!cut && soon < SOON && over(on(soon + 0.05, 0), 1) > 0) soon += 0.05;
    for (let t = 0; t <= soon; t += 0.05) want = Math.min(want, free(t) + Math.max(0, t - BY) * CLOSE);
    if (cut) room.set(want);
    else room.to(want, dt);
    for (let t = 0; t <= soon; t += 0.02)
      up = Math.max(up, -over(on(t, room.at), 1.6) * smooth((SOON - t) / (SOON - BY)));
    if (cut) {
      lift.set(up);
    } else {
      lift.to(up, dt);
      lift.least(-over(on(0, room.at), 1.6), dt);
    }
    Object.assign(c, on(0, room.at));
    c.y += lift.at;
    const from = Math.atan2(c.x - d.x, c.z - d.z);
    this.rim.off(c, d, hoop, dt, cut);
    // A tall screen sees so little to the sides that it turns to them as it goes round, or they would be out of sight.
    const turn = angle(Math.atan2(c.x - d.x, c.z - d.z) - from) * clamp(1.5 - this.cam.aspect, 0, 0.9);
    c.fov += (FOV + (fast && !still() ? FOV_BOOST : 0) - c.fov) * (1 - Math.exp(-dt * 5));
    this.put(c.pitch - DOWN - Math.atan2(lift.at, back * room.at) * 0.7, c.yaw + turn, c.lean);
  }
  /**
   * Before the start: round from your plane's nose to where it is flown from, which it reaches a moment before anyone
   * may move. `left` is in seconds.
   */
  private greet(d: Drawn, left: number) {
    const c = this.at;
    const u = smooth(1 - (left - 0.3) / 2.5);
    const far = 1 - u;
    if (!far) return;
    // As a turn round the plane, a distance and a height, each ending as it already is.
    const s = Math.sin(d.yaw);
    const q = Math.cos(d.yaw);
    const dx = c.x - d.x;
    const dz = c.z - d.z;
    const back = dx * s + dz * q;
    const right = dx * q - dz * s;
    const y = c.y - d.y;
    const a0 = Math.atan2(right, back);
    const r0 = Math.hypot(right, back);
    const turn = a0 - 2.55 * far;
    const r = lerp(
      r0,
      11.5 * Math.max(1, Math.sqrt(1.25 / this.cam.aspect)),
      far * (1 - 0.25 * Math.sin(far * Math.PI)),
    );
    const up = lerp(y, 0.9, far);
    const aim = (h: number, r: number) => -Math.atan2(h, r);
    const yaw0 = angle(this.cam.rotation.y - (d.yaw + a0));
    const pitch0 = this.cam.rotation.x - aim(y, r0);
    const look = d.yaw + turn;
    const b = Math.cos(turn) * r;
    const e = Math.sin(turn) * r;
    c.x = d.x + b * s + e * q;
    c.z = d.z + b * q - e * s;
    c.y = d.y + up;
    // It is kept to the right of a wide screen and low on a tall one, clear of the count in the middle, until it is
    // nearly over.
    const { aspect } = this.cam;
    const tall = aspect < 1;
    const half = Math.tan(((c.fov / 2) * Math.PI) / 180);
    const aside = far * (2 - far);
    this.put(
      aim(up, r) + pitch0 * u + Math.atan((tall ? 0.36 : 0.12) * half) * aside,
      look + yaw0 * u + Math.atan((tall ? 0 : 0.46) * half * aspect) * aside,
      0,
    );
  }
  /** Off the poles and the wings of whoever flies by, for those looking on. */
  private clear(dt: number, { who, d, others }: Sight) {
    const c = this.at;
    const was = { x: c.x, y: c.y, z: c.z };
    for (const s of land.strung()) {
      for (const e of [s.a, s.b]) {
        const x = c.x - e[0];
        const z = c.z - e[2];
        const r = Math.hypot(x, z) || 1e-3;
        if (r < 5 && c.y < e[1] + 4) {
          c.x = e[0] + (x / r) * 5;
          c.z = e[2] + (z / r) * 5;
        }
      }
    }
    let up = 0;
    for (const [id, o] of others) {
      if (id !== who && o.on) {
        const r = Math.hypot(o.x - c.x, (o.y - c.y) * 1.4, o.z - c.z);
        if (r < 15) up = Math.max(up, 15 - r);
      }
    }
    this.drift += (up - this.drift) * (1 - Math.exp(-dt * 5));
    c.y += this.drift;
    const look = this.cam;
    look.position.set(c.x, c.y, c.z);
    if (d && this.drift > 0.05) look.rotation.x -= Math.atan2(c.y - was.y, 23) * 0.8;
    // What it follows is not moved by any of this.
    Object.assign(c, was);
  }
  /** Looks straight at something, turning no faster than is comfortable unless it has just cut there. */
  private aim(dt: number, to: At, fresh: boolean, rate = 6) {
    const c = this.at;
    const yaw = Math.atan2(c.x - to.x, c.z - to.z);
    const pitch = Math.atan2(to.y - c.y, Math.hypot(to.x - c.x, to.z - c.z));
    const k = fresh ? 1 : 1 - Math.exp(-dt * rate);
    c.yaw += angle(yaw - c.yaw) * k;
    c.pitch += (pitch - c.pitch) * k;
    this.put(c.pitch, c.yaw, 0);
  }
  /** Going along in front of them, looking back. False if there isn't room. */
  private ahead(dt: number, d: Drawn, who: number) {
    const c = this.at;
    const fresh = c.seen !== who + 0.3;
    if (fresh) c.lean = d.yaw;
    c.lean += angle(d.yaw - c.lean) * (1 - Math.exp(-dt * 2.2));
    const a = c.lean + 2.62;
    const r = 19;
    const x = d.x + Math.sin(a) * r;
    const z = d.z + Math.cos(a) * r;
    const y = Math.max(d.y + 2.6, tops(land.highest(x, z, -Math.sin(d.yaw), -Math.cos(d.yaw), 36, 6)));
    if (land.blocked(x, y, z, 4) || y > d.y + 14 || !open({ x, y, z }, d)) {
      c.lean = 0;
      return false;
    }
    c.seen = who + 0.3;
    c.x = x;
    c.z = z;
    c.y = fresh ? y : lerp(c.y, y, 1 - Math.exp(-dt * 5));
    c.fov = 52;
    this.aim(dt, { x: d.x + Math.sin(d.yaw) * 5, y: d.y - 0.5, z: d.z + Math.cos(d.yaw) * 5 }, fresh, 9);
    return true;
  }
  /** From where they are about to go by. False once they have, or if they can't be seen from there. */
  private below(dt: number, d: Drawn, who: number) {
    const c = this.at;
    const fresh = this.stand?.who !== who;
    if (fresh) {
      const t = 1.9;
      const x0 = d.x - Math.sin(d.yaw) * d.v * t;
      const z0 = d.z - Math.cos(d.yaw) * d.v * t;
      this.stand = null;
      for (const k of [d.w > 0 ? 1 : -1, d.w > 0 ? -1 : 1]) {
        const x = x0 + Math.cos(d.yaw) * 17 * k;
        const z = z0 - Math.sin(d.yaw) * 17 * k;
        const y = Math.max(tops(land.surface(x, z)), d.y - 14);
        if (
          !land.blocked(x, y, z, 6) &&
          y < d.y + 8 &&
          land.strung().every(s => [s.a, s.b].every(e => Math.hypot(e[0] - x, e[2] - z) > 9)) &&
          open({ x, y, z }, d, 9)
        ) {
          this.stand = { x, y, z, who };
          break;
        }
      }
      if (!this.stand) return false;
    }
    const s = this.stand!;
    const far = Math.hypot(d.x - s.x, d.y - s.y, d.z - s.z);
    if (far > 170 || (!fresh && !open(s, d, 4))) {
      this.stand = null;
      return false;
    }
    // Through a longer lens the further off they are, so that they are never a speck.
    c.seen = 0;
    c.x = s.x;
    c.y = s.y;
    c.z = s.z;
    c.fov = clamp(FOV * (26 / far) ** 0.62, 18, FOV);
    this.aim(dt, { x: d.x, y: d.y, z: d.z }, fresh, 14);
    return true;
  }
  /**
   * Down with a crash: back and up from it, to watch the pilot come down, from the nearest side they can be seen from.
   */
  private after(dt: number, p: At) {
    const c = this.at;
    const wide = clamp(this.cam.aspect / 1.5, 0.55, 1);
    const r = 20 / wide;
    if (!this.down) {
      this.down = 1e-4;
      this.round = 0;
      this.over = 0;
      c.pitch = this.cam.rotation.x;
      c.yaw = this.cam.rotation.y;
      c.lean = this.cam.rotation.z;
    }
    this.down += dt;
    c.seen = 0;
    c.lean *= Math.exp(-dt * 4);
    const a = Math.atan2(c.x - p.x, c.z - p.z);
    if (!still()) {
      const stand = (turn: number, up: number) => {
        const s = Math.sin(a + turn);
        const q = Math.cos(a + turn);
        const x = p.x + s * r;
        const z = p.z + q * r;
        return { x, z, y: Math.max(p.y - 1, land.highest(x, z, -s, -q, r * 0.7, 4) + 4) + up };
      };
      // If a rock or a house stands in the way, a little further round, or higher. It looks again now and then, as they
      // drift.
      if (Math.floor(this.down * 4) !== Math.floor((this.down - dt) * 4)) {
        this.round = this.over = 0;
        find: for (const up of [0, 9, 20]) {
          for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) {
            if (open(stand(turn, up), p)) {
              this.round = turn;
              this.over = up;
              break find;
            }
          }
        }
      }
      const t = stand(clamp(this.round, -0.6, 0.6), this.over);
      const k = 1 - Math.exp(-dt * 2.4 * Math.min(1, this.down * 3));
      const n = { x: lerp(c.x, t.x, k), y: lerp(c.y, t.y, k), z: lerp(c.z, t.z, k) };
      // Along whatever it comes up against, not stopped by it.
      if (land.blocked(n.x, n.y, n.z, 1.5)) n.y = c.y;
      if (!land.blocked(n.x, n.y, n.z, 1.5)) Object.assign(c, n);
      c.y = Math.max(c.y, land.surface(c.x, c.z) + 2);
    }
    c.fov += (FOV - 5 - c.fov) * (1 - Math.exp(-dt * 3));
    const lean = c.lean;
    this.aim(dt, { x: p.x, y: p.y - 3.4, z: p.z }, false, 3.6 * Math.min(1, this.down * 4));
    this.cam.rotation.z = lean;
  }
  /**
   * Alongside the lap of honor, looking back at whoever leads it, or on a wide screen at all who won, kept to the left
   * of a wide screen and the top of a tall one, where no card is.
   */
  private abreast(dt: number, d: Drawn, front: number) {
    const c = this.at;
    const fresh = c.seen !== 0.7;
    const look = this.cam;
    const tall = look.aspect < 1;
    if (fresh) {
      this.drift = 0;
      c.lean = d.yaw;
      c.seen = 0.7;
    }
    if (!still()) this.drift += dt;
    c.lean += angle(d.yaw - c.lean) * (1 - Math.exp(-dt * 1.6));
    const a = c.lean - 2.62 - 0.3 * Math.sin(this.drift * 0.2 + 0.2);
    const r = (tall ? 25 : 21) + (front - 1) * (tall ? 6 : 15.5 / look.aspect);
    const up = 2.8 + 1.7 * Math.sin(this.drift * 0.27);
    // The middle of those who won (parade.ts): with an even number of them it is beside the leader.
    const row = tall ? 0 : front - 1;
    const aside = ((row % 2) * -ABREAST) / 2;
    const back = (row / 4) * BEHIND;
    const s = Math.sin(c.lean);
    const q = Math.cos(c.lean);
    const x = d.x + q * aside + s * back;
    const z = d.z - s * aside + q * back;
    c.x = x + Math.sin(a) * r;
    c.z = z + Math.cos(a) * r;
    c.y = d.y + up;
    c.fov = 50;
    const half = Math.tan(((c.fov / 2) * Math.PI) / 180);
    const pitch = -Math.atan2(up, r);
    this.put(
      pitch - Math.atan((tall ? 0.44 : 0.1) * half),
      a - Math.atan((tall ? 0 : row ? 0.4 : 0.53) * half * look.aspect),
      0,
    );
    c.yaw = look.rotation.y;
    c.pitch = look.rotation.x;
  }
  /**
   * From beyond the hoop, a little above it and to one side, so that it is seen open and they come through it towards
   * you. A tall screen sees less to the sides, so there it is nearer to the way they come.
   */
  private beyond(dt: number, hoop: land.Spot, d: Drawn | undefined) {
    const c = this.at;
    const fresh = !this.stand;
    if (!this.stand) {
      const way = d ? Math.atan2(hoop.x - d.x, hoop.z - d.z) : hoop.yaw;
      const tall = clamp(1.5 - this.cam.aspect, 0, 0.8) * 1.25;
      const r = 62 / Math.sqrt(Math.min(1, this.cam.aspect));
      const through = hoop.yaw + (Math.cos(way - hoop.yaw) < 0 ? Math.PI : 0);
      const a = through + angle(way - through) * tall;
      const at = (turn: number) => {
        const by = a + turn * (1 - tall * 0.6);
        const s = Math.sin(by);
        const q = Math.cos(by);
        const x = hoop.x + s * r;
        const z = hoop.z + q * r;
        return { x, z, y: Math.max(hoop.y + 8, tops(land.highest(x, z, -s, -q, 30, 6))), who: 0 };
      };
      const stands = [0.45, -0.45, 0.75, -0.75, 0.1, 1.1, -1.1].map(at);
      const sees = stands.filter(p => !land.blocked(p.x, p.y, p.z, 4) && open(p, hoop));
      // Best of all is where they are in the picture beside it, however much from the side they come. The last two see
      // it nearly from its edge.
      const wide = Math.atan(Math.tan((22 * Math.PI) / 180) * this.cam.aspect);
      const both = (p: At) =>
        !d || Math.abs(angle(Math.atan2(p.x - d.x, p.z - d.z) - Math.atan2(p.x - hoop.x, p.z - hoop.z))) < wide;
      this.stand =
        sees.find(p => both(p) && stands.indexOf(p) < 5 && (!d || open(p, d))) ??
        sees.find(p => !d || open(p, d)) ??
        sees[0] ??
        stands[2];
    }
    const s = this.stand;
    c.seen = 0;
    c.x = s.x;
    c.y = s.y;
    c.z = s.z;
    c.fov = 44;
    this.aim(
      dt,
      d?.on ? { x: lerp(hoop.x, d.x, 0.3), y: lerp(hoop.y, d.y, 0.3), z: lerp(hoop.z, d.z, 0.3) } : hoop,
      fresh,
      4,
    );
  }
  private tremble(dt: number) {
    if (this.shake <= 0) return;
    this.shake = Math.max(0, this.shake - dt * 2.6);
    if (still()) return;
    const t = this.time - this.jolt;
    const k = this.shake * this.shake;
    const look = this.cam;
    look.rotation.x += (Math.sin(t * 41) * 0.011 - Math.exp(-t * 9) * 0.016) * k;
    look.rotation.y += Math.sin(t * 33 + 1) * 0.008 * k;
    look.rotation.z += Math.sin(t * 27) * 0.016 * k;
  }
}
