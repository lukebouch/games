// Water in the air: each shot is a jet back along the way it came, to where the next one starts, so that a gun held
// down makes one long stream from its muzzle to whatever it is wetting.
import { MACHINE, PISTOL, RPG, SNIPER, isOdd, specOf, type Gun } from '../fight/numbers.ts';
import type { Ball } from '../../../engine/ball.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { TICK } from '../../../shared/protocol.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { saving } from '../../../kit/canvas/battery.ts';

/** What water thrown about is made of, for Spray to take in turn. */
export const DROPS: readonly string[] = ['#ffffff', '#d6faff', '#8fd9d2'];
/** Water on whoever it got: their body, and your own screen. */
export const SOAKED = '#62d0fa';
const BODY = '#62d0fa';
const PALE = '#a8ebff';
const SHINE = '#ffffff';
const BEAD = '#d9f7ff';

/**
 * What a jet needs to know of a shot. `d` is how far from its true place it is drawn at first, and `age` is in seconds.
 */
export type Shot = {
  by: number;
  mine: boolean;
  seed: number;
  gun: Gun;
  ball: Ball;
  px: number;
  py: number;
  pz: number;
  dx: number;
  dy: number;
  dz: number;
  age: number;
  spent: boolean;
  sentry?: boolean;
};
type Spot = { x: number; y: number; z: number };
/**
 * `age` goes on after it lands at `end`, until the last of its water has got there. `next` is the shot after it from
 * the same gun, and `before` the one that runs into it, until that is done. `sx` on is how far its muzzle has moved
 * since.
 */
type Jet = {
  of: Shot;
  age: number;
  end: number;
  next?: Jet;
  before?: Jet;
  sx: number;
  sy: number;
  sz: number;
  /** Where it was last seen in flight, and on which frame, or 0. */ x: number;
  y: number;
  z: number;
  seen: number;
  /** Whether it has been put to your muzzle. */ held?: boolean;
};

/** Where the muzzle that a shot left is now, or null if that isn't known. */
type Muzzle = (s: Shot) => Spot | null;

/** Boxes drawn in a frame at most. They share the field's 9000 with everyone and everything that moves. */
export const MOST = 1500;
/** How thick a jet is. */
const THICK: Partial<Record<Gun, number>> = { [MACHINE]: 0.1, [SNIPER]: 0.085, [PISTOL]: 0.055 };
const look = (gun: Gun) => THICK[gun] ?? 0.075;
/** For how many seconds one runs if nothing follows. */
const span = (gun: Gun) => (gun === SNIPER ? 0.075 : Math.min(specOf(gun).fire * TICK, 0.2));
/** The most pieces to a jet, and how many there are to a metre, by how near it comes to the eye. */
const PARTS = 10;
function fineness(near: number) {
  if (near < 9) return 1.1;
  if (near < 24) return 0.6;
  return near < 55 ? 0.3 : 0.12;
}
/** Further than this, in metres, and two shots are not of the same stream. */
const APART = 5;
/** More jets than this at once is a great many. */
const CROWD = 70;
/** Seconds in which a shot is drawn over from its muzzle to its true path. */
const settles = (s: Shot, myId: number) => (s.by === myId ? 0.11 : 0.22);

export class Streams {
  private jets = new Map<Shot, Jet>();
  /** The last shot from each gun, told apart by who fired it and whether a sentry of theirs did. */
  private last = new Map<string, Jet>();
  private readonly myId: number;
  private readonly inView: (x: number, y: number, z: number, r: number) => boolean;
  /** Drawn in the last frame. */
  count = 0;
  /** The frame being drawn: how many there have been, how far through a tick it is and when, and from where it is seen. */
  private frame = 0;
  private part = 0;
  private now = 0;
  private eye: Spot = { x: 0, y: 0, z: 0 };
  /** Nothing is to move about that needn't, there is a battery to save, or there are a great many of them. */
  private calm = false;
  private saver = false;
  private crowd = false;
  constructor(myId: number, inView: Streams['inView']) {
    this.myId = myId;
    this.inView = inView;
  }
  clear() {
    this.jets.clear();
    this.last.clear();
  }
  /** Whether a shot of this gun's is a jet, rather than something with a shape of its own. */
  static jets(gun: Gun) {
    return !isOdd(gun) && gun !== RPG;
  }

  /**
   * A shot has been fired. One against a wall close by may be over before it is ever drawn, and its water is still to
   * be seen.
   */
  add(s: Shot) {
    if (!Streams.jets(s.gun)) return;
    const key = `${s.by} ${s.sentry ? 'sentry' : ''} ${s.gun}`;
    const was = this.last.get(key);
    const j: Jet = { of: s, age: 0, end: Infinity, sx: 0, sy: 0, sz: 0, x: 0, y: 0, z: 0, seen: 0 };
    // Only one that comes straight after runs into it. Others leave a gap, as a trigger let go does.
    if (was && s.gun !== SNIPER && was.age < span(s.gun) * 1.7) {
      was.next = j;
      if (this.jets.has(was.of)) j.before = was;
    }
    this.jets.set(s, j);
    this.last.set(key, j);
  }
  /**
   * Draws every jet, `k` of the way from the last tick to the next. `shots` are those still in the air, and `from` is
   * where a muzzle is now, or null if that isn't known.
   */
  draw(shots: readonly Shot[], r: Rig, eye: Spot, dt: number, k: number, now: number, from: Muzzle) {
    this.frame++;
    this.count = 0;
    this.part = k;
    this.now = now;
    this.eye = eye;
    this.calm = still();
    this.saver = saving();
    this.crowd = this.jets.size > CROWD;
    for (const s of shots) {
      if (!s.spent) this.follow(s);
    }
    for (const [s, j] of this.jets) {
      if (j.seen === this.frame) continue;
      // It has landed, or the server has it so. What was behind it still comes.
      if (j.end === Infinity) this.lands(s, j);
      j.age += dt;
    }
    for (const [s, j] of this.jets) {
      if (s.mine && !j.held) this.hold(j, from);
    }
    for (const [s, j] of this.jets) {
      const tail = Math.max(0, j.next ? j.next.age : j.age - span(s.gun));
      const head = Math.min(j.age, j.end);
      if (j.end === Infinity || head > tail) this.jet(j, tail, head, r, from);
      else this.drained(j);
    }
    for (const [key, j] of this.last) {
      if (!this.jets.has(j.of) && (j.age += dt) > 1) this.last.delete(key);
    }
  }
  /** One in flight goes on. */
  private follow(s: Shot) {
    const j = this.jets.get(s);
    if (!j) return;
    const b = s.ball;
    j.seen = this.frame;
    j.age = s.age;
    j.x = s.px + (b.x - s.px) * this.part;
    j.y = s.py + (b.y - s.py) * this.part;
    j.z = s.pz + (b.z - s.pz) * this.part;
  }
  /**
   * Your own starts at your muzzle, even if the server's word came, or it landed, before it was ever drawn. The one
   * before it runs back to it, and would run into your eye otherwise.
   */
  private hold(j: Jet, from: Muzzle) {
    const s = j.of;
    const { b } = this;
    const m = from(s);
    if (m) {
      s.dx = s.dy = s.dz = 0;
      this.at(j, 0, b);
      s.dx = m.x - b.x;
      s.dy = m.y - b.y;
      s.dz = m.z - b.z;
    }
    j.held = true;
  }
  /**
   * All of its water has got there. One that landed sooner than the one before it, on something nearer, is kept until
   * that has landed too: that one ends where this one's age says, and would hang there for good if it stopped.
   */
  private drained(j: Jet) {
    if (j.before) return;
    const after = j.next;
    this.jets.delete(j.of);
    if (after) after.before = j.next = undefined;
  }
  private lands(s: Shot, j: Jet) {
    const b = s.ball;
    const speed = Math.hypot(b.vx, b.vy, b.vz) || 1;
    // It went a little further after it was last drawn.
    if (j.seen) {
      j.end = j.age + Math.min(0.05, Math.hypot(b.x - j.x, b.y - j.y, b.z - j.z) / speed);
    } else {
      j.end = Math.max(1, specOf(s.gun).life - b.t) * TICK;
      s.dx = s.dy = s.dz = 0;
    }
    j.age = Math.max(j.age, j.end);
  }
  /**
   * Where a shot's water is once it has flown for `t` seconds. Worked back from where the shot has got to, so that it
   * follows the way it really came.
   */
  private at(j: Jet, t: number, out: Spot) {
    const s = j.of;
    const b = s.ball;
    const back = Math.min(j.age, j.end) - t;
    const q = Math.max(0, 1 - t / settles(s, this.myId));
    const f = j.end === Infinity ? this.part : 1;
    out.x = s.px + (b.x - s.px) * f - b.vx * back + s.dx * q;
    out.y = s.py + (b.y - s.py) * f - b.vy * back - (b.g * back * back) / 2 + s.dy * q;
    out.z = s.pz + (b.z - s.pz) * f - b.vz * back + s.dz * q;
  }
  private readonly a: Spot = { x: 0, y: 0, z: 0 };
  private readonly b: Spot = { x: 0, y: 0, z: 0 };
  private readonly to: Spot = { x: 0, y: 0, z: 0 };
  /** Draws the water of one that left its gun between `tail` and `head` seconds ago. */
  private jet(j: Jet, tail: number, head: number, r: Rig, from: Muzzle) {
    const { a, b, saver, crowd } = this;
    this.at(j, tail, b);
    this.join(j, tail, from);
    this.at(j, head, a);
    const length = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    if (length < 0.02) return;
    const near = this.nearest(j);
    // Fewer pieces to each while there are a great many.
    const fine = length * fineness(near) * (saver ? 0.5 : 1) * (crowd ? 0.6 : 1);
    const parts = Math.max(1, Math.min(PARTS, Math.ceil(fine)));
    this.sway(j, tail, head, head, a);
    for (let i = 0; i < parts; i++) {
      const t = head + ((tail - head) * (i + 1)) / parts;
      const mid = head + ((tail - head) * (i + 0.5)) / parts;
      this.at(j, t, b);
      this.sway(j, tail, head, t, b);
      if (!this.piece(r, j.of, i, mid, near)) return;
    }
  }
  /**
   * Its tail, at b, is wherever the water after it has got to, or the muzzle while there is none, so that a stream swung
   * about bends rather than breaks.
   */
  private join(j: Jet, tail: number, from: Muzzle) {
    const { b, to } = this;
    let end: Spot | null = null;
    if (j.next) {
      if (j.next.end === Infinity) {
        this.at(j.next, Math.min(j.next.age, j.next.end), to);
        end = to;
      }
    } else if (tail === 0) end = from(j.of);
    if (end) {
      j.sx = end.x - b.x;
      j.sy = end.y - b.y;
      j.sz = end.z - b.z;
    }
    // Too far to be the same stream: they were moved, or a view came late.
    if (Math.hypot(j.sx, j.sy, j.sz) > APART) j.sx = j.sy = j.sz = 0;
  }
  /** How near the eye it comes, from a to b. */
  private nearest(j: Jet) {
    const { a, b, eye } = this;
    return Math.min(
      Math.hypot(a.x - eye.x, a.y - eye.y, a.z - eye.z),
      Math.hypot(b.x + j.sx - eye.x, b.y + j.sy - eye.y, b.z + j.sz - eye.z),
      Math.hypot((a.x + b.x) / 2 - eye.x, (a.y + b.y) / 2 - eye.y, (a.z + b.z) / 2 - eye.z),
    );
  }
  /** Moves what left the gun `t` seconds ago over by its share of how far the muzzle has gone since, and has it waver. */
  private sway(j: Jet, tail: number, head: number, t: number, p: Spot) {
    const share = tail === head ? 0 : (head - t) / (head - tail);
    p.x += j.sx * share;
    p.y += j.sy * share;
    p.z += j.sz * share;
    if (this.calm) return;
    // By when it left the gun, so that one shot's water runs into the next's.
    const e = this.now - t;
    const wide = Math.min(1, t * 5) * 0.045;
    p.x += Math.sin(e * 31) * wide;
    p.y += Math.sin(e * 43 + 2) * wide * 0.7;
    p.z += Math.cos(e * 37) * wide;
  }
  /**
   * Draws piece `i` of a jet, from a to b, whose middle left the gun `mid` seconds ago, and moves a on to b. `near` is
   * how near all of the jet comes. False once there is no room for more.
   */
  private piece(r: Rig, s: Shot, i: number, mid: number, near: number) {
    const { a, b, calm, saver } = this;
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const dz = a.z - b.z;
    const l = Math.hypot(dx, dy, dz);
    const x = (a.x + b.x) / 2;
    const y = (a.y + b.y) / 2;
    const z = (a.z + b.z) / 2;
    a.x = b.x;
    a.y = b.y;
    a.z = b.z;
    if (l < 0.001 || !this.inView(x, y, z, l / 2 + 0.2)) return true;
    if (this.count + 3 > MOST) return false;
    const e = this.now - mid;
    // It spreads as it goes, though what comes right at the eye stays thin enough to see past. Further off it is drawn
    // a little thicker, or it would come and go between the pixels.
    const spread =
      look(s.gun) * (0.6 + Math.min(1.5, mid * 3.2)) * (calm ? 1 : 0.88 + 0.24 * Math.abs(Math.sin(e * 60)));
    const past = s.by === this.myId ? this.closest(x, y, z, dx, dy, dz, l) / 0.5 : this.off(x, y, z) / 3;
    const wide = Math.max(spread, near * 0.0016) * Math.min(1, past);
    r.reset()
      .move(x, y, z)
      .ry(Math.atan2(-dx, -dz))
      .rx(Math.atan2(dy, Math.hypot(dx, dz)))
      .box(wide, wide, l * 1.04, (i + s.seed) % 3 ? BODY : PALE);
    this.count++;
    if (near < 30 && !saver) {
      r.box(wide * 0.45, wide * 0.3, l * 0.8, SHINE, -wide * 0.2, wide * 0.42, 0);
      this.count++;
    }
    const beads = near < 18 && !calm && !saver && !this.crowd;
    if (beads && mid > 0.05 && !((i + s.seed) & 1)) {
      const q = 0.028 + 0.012 * ((s.seed + i) % 3);
      r.box(q, q, q * 1.9, BEAD, Math.sin(e * 47 + i) * wide * 1.9, Math.cos(e * 31 + i) * wide * 1.7, 0);
      this.count++;
    }
    return true;
  }
  private off(x: number, y: number, z: number) {
    return Math.hypot(x - this.eye.x, y - this.eye.y, z - this.eye.z);
  }
  /** How near the eye any of a piece comes: `l` long about its middle x, y, z, with dx, dy, dz from its tail to its head. */
  private closest(x: number, y: number, z: number, dx: number, dy: number, dz: number, l: number) {
    const { eye } = this;
    const along = ((eye.x - x) * dx + (eye.y - y) * dy + (eye.z - z) * dz) / (l * l);
    const u = Math.max(-0.5, Math.min(0.5, along));
    return this.off(x + dx * u, y + dy * u, z + dz * u);
  }
}
