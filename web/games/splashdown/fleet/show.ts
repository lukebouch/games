// What the browser draws, plays and says of the fleet: each one gliding between what the server tells, yours as you
// drive it, the camera behind it, its noises, wakes and dust, and the paint on it.
import { SOAKED } from '../screen/streams.ts';
import { MeshLambertMaterial } from 'three';
import { Boxes } from '../../../kit/three/boxes.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { angle, clamp, lerp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Hang } from '../screen/given.ts';
import { WET_FOR } from '../../../engine/paintwork.ts';
import { lit } from '../../../engine/shading.ts';
import { cast } from '../../../engine/world.ts';
import { nearby, type Show, type Spot } from '../parts.ts';
import type { View } from '../protocol.ts';
import { SPEC, WHEELS, isBoat } from './craft.ts';
import { AGROUND, ALOFT, BOOST, CRAFT, HORN, SKID, type Craft } from './drive.ts';
import { colourOf, craft, handsOn, type Look } from './models.ts';
import { into, loose, out, seatAt, under, type Pose } from './solid.ts';
import { EACH, REACH, SEATS, besideOf, levelWith, lies, stopped, unhelm } from './told.ts';
import { PIECE, bump, getIn, horn, land, motor, scrape, skid, slap } from './sounds.ts';

/** How far off they are drawn at all, in metres, and within what they are drawn in full and in part. */
const SEEN = 170;
const FULL = 20;
const PART = 55;
/** How far off a motor is heard. */
const HEARD = 46;
/** Shares of its height that the camera tries, from the lowest. */
const RISES = [0, 0.25, 0.6, 1];
/**
 * Where the camera is for whoever drives each: how far over their eye, and how far back, and further the faster it
 * goes.
 */
const CAMERA: Record<Craft, readonly [up: number, back: number]> = {
  cart: [1.3, 5.4],
  buggy: [1.4, 5.8],
  jetski: [1.4, 5.6],
  speedboat: [1.9, 8.2],
  sub: [2, 8.4],
  pedalo: [1.6, 6],
};
/** What lies behind one: foam or dust, a spot of it every so often, for so long. */
const TRAIL = 28;
const EVERY = 0.09;
const LASTS = 2.4;
/** The most wet marks kept on one. */
const MARKS = 28;
/** Seconds that how to drive it stays up. */
const TAUGHT = 7;
type Mark = Spot & { b: number; c: string; nx: number; ny: number; nz: number; s: number; at: number };
type Ship = Pose &
  Look & {
    id: number;
    kind: Craft;
    seats: number[];
    light: Float32Array;
    lit: number;
    /** As told or worked out, before what is only for looks. */ to: Pose;
    vx: number;
    vy: number;
    vz: number;
    raw: number;
    fell: number;
    marks: Mark[];
    /** x, y, z, which way it went, when, and how much. */ trail: Float32Array;
    next: number;
    laid: number;
    /** When the next piece of each noise is due, and how fast its motor turned in the last. */ hum: number;
    rub: number;
    toot: number;
    knock: number;
    rev: number;
    at: Spot[];
    hang: Hang & { yaw: number };
  };

/** Every one of them as it was last drawn, for whatever else is in one. */
export const drawnFleet: { all: readonly (Pose & { kind: Craft })[] } = { all: [] };

export const showFleet: Show = stage => {
  const { field, me, myId, world, tell, sound } = stage;
  const ships: Ship[] = [];
  const hist: { tick: number; f: number[] }[] = [];
  const poses: [Pose, Craft][] = [];
  const solid = new Boxes(4200, lit(new MeshLambertMaterial()));
  const foam = new Boxes(900, lit(new MeshLambertMaterial({ transparent: true, opacity: 0.5, depthWrite: false })));
  solid.mesh.receiveShadow = true;
  foam.mesh.renderOrder = 1;
  drawnFleet.all = ships;
  let v: View | null = null;
  let time = 0;
  let added = false;
  /**
   * Where the camera has turned to with what they drive, which way they looked, how much of that was our doing, and
   * when they last looked round for themselves.
   */
  let round = 0;
  let looked = 0;
  let ours = 0;
  let free = -9;
  let since = -9;
  let was = '';
  let high = 0;
  let step = 0;
  /** Two, turn about, as the last one is compared with the next. */
  let camera = { yaw: 0, roll: 0, up: 0, back: 0 };
  let spare = { ...camera };

  /** The one you are in and your seat in it, by your own controls. */
  const mine = (): readonly [Ship, number] | null => {
    const m = me();
    const id = m?.drive?.id ?? m?.seat?.id;
    return m && id !== undefined && ships[id] ? [ships[id], m.seat?.n ?? 0] : null;
  };
  const make = (id: number, f: readonly number[], o: number): Ship => {
    const kind = CRAFT[f[o]];
    const p = { x: f[o + 1], y: f[o + 2], z: f[o + 3], yaw: f[o + 4], pitch: f[o + 5], roll: f[o + 6] };
    return {
      id,
      kind,
      ...p,
      to: { ...p },
      vx: 0,
      vy: 0,
      vz: 0,
      raw: 0,
      fell: 0,
      seats: [0, 0, 0, 0],
      light: new Float32Array([0, 0, 0, 1]),
      lit: -9,
      steer: 0,
      gas: 0,
      speed: 0,
      on: 0,
      t: 0,
      spin: id,
      drop: [0, 0, 0, 0],
      n: id,
      far: 2,
      manned: false,
      marks: [],
      trail: new Float32Array(TRAIL * 6).fill(-99),
      next: 0,
      laid: 0,
      hum: 0,
      rub: 0,
      toot: 0,
      knock: 0,
      rev: 0,
      at: SPEC[kind].seats.map(() => ({ x: 0, y: 0, z: 0 })),
      hang: { yaw: 0, pitch: 0, roll: 0, sit: true },
    };
  };

  /** Where everyone else's are: between the two views either side of the moment drawn. */
  function follow(tick: number) {
    while (hist.length > 2 && hist[1].tick <= tick) hist.shift();
    const a = hist[0];
    const b = hist[1] ?? a;
    if (!a) return;
    const k = b === a ? 0 : clamp((tick - a.tick) / (b.tick - a.tick || 1), 0, 1);
    for (let o = 0, i = 0; o < a.f.length; o += EACH, i++) {
      const f = a.f;
      const g = b.f;
      const s = (ships[i] ??= make(i, f, o));
      const p = s.to;
      const near =
        Math.abs(g[o + 1] - f[o + 1]) + Math.abs(g[o + 2] - f[o + 2]) + Math.abs(g[o + 3] - f[o + 3]) < 5 ? k : 0;
      p.x = lerp(f[o + 1], g[o + 1], near);
      p.y = lerp(f[o + 2], g[o + 2], near);
      p.z = lerp(f[o + 3], g[o + 3], near);
      p.yaw = f[o + 4] + angle(g[o + 4] - f[o + 4]) * near;
      p.pitch = lerp(f[o + 5], g[o + 5], near);
      p.roll = lerp(f[o + 6], g[o + 6], near);
      s.raw = lerp(f[o + 7], g[o + 7], near);
      s.on = f[o + 9];
      const { steer, gas } = unhelm(f[o + 8]);
      s.steer += (steer - s.steer) * 0.25;
      s.gas += (gas - s.gas) * 0.25;
      for (let j = 0; j < SEATS; j++) {
        const id = f[o + 10 + j];
        if (id && !s.seats[j] && v && v.tick > 60) sound(getIn, p.x, p.y + 0.6, p.z, 0.6);
        s.seats[j] = id;
      }
    }
  }
  /** Yours goes by your own controls, a tick ahead of the server's word, and what the word changes is eased in. */
  function ahead(s: Ship, n: number, dt: number, part: number) {
    const m = me()!;
    const d = m.drive;
    const back = (1 - part) * TICK;
    const k = 1 - Math.exp(-dt * 16);
    const p = s.to;
    let x: number;
    let y: number;
    let z: number;
    let yaw: number;
    let pitch: number;
    let roll: number;
    let turn = 0;
    if (d) {
      ({ x, y, z, yaw, pitch, roll, turn } = d);
      s.steer = d.steer;
      s.gas = d.gas;
      s.on = d.on;
      s.raw = -Math.sin(d.yaw) * d.vx - Math.cos(d.yaw) * d.vz;
    } else {
      // A passenger is told only where they are, and the rest of it follows from their seat.
      const f = hist[hist.length - 1].f;
      const o = s.id * EACH;
      const before = hist[hist.length - 2]?.f ?? f;
      const gap = Math.max(1, hist[hist.length - 1].tick - (hist[hist.length - 2]?.tick ?? 0));
      yaw = f[o + 4];
      pitch = f[o + 5];
      roll = f[o + 6];
      turn = clamp(angle(f[o + 4] - before[o + 4]) / (gap * TICK), -3, 3);
      const seat = seatAt({ x: 0, y: 0, z: 0, yaw, pitch, roll }, SPEC[s.kind].seats[n]);
      x = m.x - seat.x;
      y = m.y - seat.y;
      z = m.z - seat.z;
      const { steer, gas } = unhelm(f[o + 8]);
      s.steer = steer;
      s.gas = gas;
      s.raw = f[o + 7];
      s.on = f[o + 9];
    }
    x -= m.vx * back;
    y -= m.vy * back;
    z -= m.vz * back;
    yaw -= turn * back;
    if (was !== `${s.id}` || Math.hypot(x - s.x, y - s.y, z - s.z) > 5) {
      was = `${s.id}`;
      Object.assign(s, { x, y, z, yaw, pitch, roll });
    }
    p.x = s.x + m.vx * dt;
    p.y = s.y + m.vy * dt;
    p.z = s.z + m.vz * dt;
    p.yaw = s.yaw + turn * dt;
    p.x += (x - p.x) * k;
    p.y += (y - p.y) * k;
    p.z += (z - p.z) * k;
    p.yaw = angle(p.yaw + angle(yaw - p.yaw) * k);
    p.pitch = s.pitch + (pitch - s.pitch) * k;
    p.roll = s.roll + (roll - s.roll) * k;
    s.seats[n] = myId;
  }
  /** Foam behind a boat, dust behind wheels. */
  function lay(s: Ship, much: number, y: number) {
    s.laid = time;
    const o = s.next * 6;
    const back = SPEC[s.kind].long * 0.8;
    const t = s.trail;
    t[o] = s.x + Math.sin(s.yaw) * back;
    t[o + 1] = y;
    t[o + 2] = s.z + Math.cos(s.yaw) * back;
    t[o + 3] = s.yaw;
    t[o + 4] = time;
    t[o + 5] = much;
    s.next = (s.next + 1) % TRAIL;
  }
  function noises(s: Ship, dt: number, own: boolean) {
    const c = field.cam.position;
    const d = Math.hypot(s.x - c.x, s.y - c.y, s.z - c.z);
    const top = SPEC[s.kind].top;
    const aloft = !!(s.on & ALOFT);
    const wheels = s.kind in WHEELS;
    const boat = isBoat(s.kind);
    s.hum -= dt;
    s.rub -= dt;
    s.toot -= dt;
    s.knock -= dt;
    const lost = Math.abs(s.speed) - Math.abs(s.raw);
    if (d < HEARD) {
      const play = (f: Parameters<typeof sound>[0], loud: number, goes = false) =>
        own ? tell(f, 0, loud * 0.55) : sound(f, s.x, s.y + 0.6, s.z, loud, goes ? { follow: () => s } : undefined);
      if (s.manned && s.hum <= 0) {
        const rev = clamp(
          Math.abs(s.raw) / top + (aloft && !own ? 0.1 : 0) + (s.on & BOOST ? 0.12 : 0) + Math.abs(s.gas) * 0.08,
          0,
          1.25,
        );
        s.hum = PIECE / 2;
        play(motor(s.kind, s.rev, rev, Math.abs(s.gas)), 0.9, true);
        s.rev = rev;
      }
      if (s.rub <= 0) {
        if (s.on & SKID && wheels) {
          s.rub = PIECE / 2;
          play(skid(clamp(Math.abs(s.raw) / 10, 0.3, 1)), 0.7, true);
        } else if (s.on & AGROUND && boat && Math.abs(s.raw) > 0.4) {
          s.rub = PIECE / 2;
          play(scrape, 0.6, true);
        }
      }
      if (s.on & HORN) {
        if (s.toot <= 0) {
          s.toot = 0.85;
          play(horn(s.kind), 1, true);
        }
      } else {
        s.toot = Math.min(s.toot, 0.2);
      }
      if (aloft) s.fell = Math.min(s.fell, s.vy);
      else if (s.fell < -1.6) {
        const hard = clamp(-s.fell / 11, 0.15, 1);
        play(wheels || s.on & AGROUND ? land(hard) : slap(hard), 0.9);
        if (boat && !(s.on & AGROUND)) {
          for (const f of [-0.6, 0.6]) {
            const p = out(s, 0, 0, f * SPEC[s.kind].long);
            stage.splash(p.x, p.y, p.z, clamp(hard * 0.9, 0.2, 0.8));
          }
        }
        s.fell = 0;
      }
      if (lost > 2.6 && dt < 0.06 && s.knock <= 0 && Math.abs(s.speed) > 3) {
        s.knock = 0.4;
        play(bump(clamp(lost / 11, 0.25, 1)), 0.9);
      }
    }
    if (!aloft) s.fell = 0;
  }
  function move(s: Ship, dt: number, own: boolean) {
    const p = s.to;
    const w = world();
    const t = still() ? 0 : time;
    const k = 1 - Math.exp(-dt * 12);
    const boat = isBoat(s.kind);
    const c = field.cam.position;
    const d = Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z);
    if (dt > 0) {
      s.vx += ((p.x - s.x) / dt - s.vx) * k;
      s.vy += ((p.y - s.y) / dt - s.vy) * k;
      s.vz += ((p.z - s.z) / dt - s.vz) * k;
    }
    s.manned = !!s.seats[0];
    s.t = t;
    noises(s, dt, own);
    s.speed = s.raw;
    s.spin += (s.kind === 'speedboat' || s.kind === 'sub' ? s.speed * 0.5 + s.gas * 6 : s.speed) * dt;
    s.x = p.x;
    s.y = p.y;
    s.z = p.z;
    s.yaw = p.yaw;
    s.pitch = p.pitch;
    s.roll = p.roll;
    s.far = d < FULL ? 0 : d < PART ? 1 : 2;
    if (!w || d > SEEN) return;
    if (time - s.lit > 0.25) {
      s.lit = time;
      field.light(s.x, s.y + 0.9, s.z, s.light);
    }
    const wheels = WHEELS[s.kind];
    const fast = Math.abs(s.raw);
    const afloat = boat && !(s.on & (AGROUND | ALOFT));
    if (wheels && d < PART) {
      // Each wheel finds the ground for itself.
      const drop = s.drop as number[];
      const [track, front, back] = wheels;
      for (let i = 0; i < 4; i++) {
        const at = out(s, i & 1 ? track : -track, 0, i < 2 ? -front : -back);
        const to = s.on & ALOFT ? -0.16 : clamp(under(w, at.x, at.z, at.y) - at.y, -0.2, 0.2);
        drop[i] += (to - drop[i]) * (1 - Math.exp(-dt * 22));
      }
    }
    if (still() || time - s.laid < EVERY) return;
    if (afloat && fast > 1.4) lay(s, clamp(fast / 11, 0.15, 1), s.y);
    else if (s.kind === 'sub' && fast > 2 && s.y > -1.6) lay(s, 0.4, s.y + 0.3);
    else if (wheels && !(s.on & ALOFT) && (s.on & SKID ? fast > 2 : fast > 6 && loose(w, s.x, s.z)))
      lay(s, clamp(fast / 14, 0.3, 1) * (s.on & SKID ? 1.2 : 0.8), s.y);
  }
  function behind(s: Ship) {
    const wheels = s.kind in WHEELS;
    const w = world();
    const wide = SPEC[s.kind].wide;
    const r = foam.rig;
    for (let i = 0; i < TRAIL; i++) {
      const o = i * 6;
      const t = s.trail;
      const a = (time - t[o + 4]) / LASTS;
      const much = t[o + 5];
      if (a > 1 || a < 0) continue;
      const x = t[o];
      const y = t[o + 1];
      const z = t[o + 2];
      if (wheels) {
        const c = w ? (w.terrain.cap[Math.floor(z + w.d / 2) * w.w + Math.floor(x + w.w / 2)] ?? '#d8c08a') : '#d8c08a';
        const q = (0.25 + a * 0.9) * much * (1 - a * a);
        for (const e of [-1, 1])
          r.reset()
            .move(x + Math.cos(t[o + 3]) * e * wide * 0.8, y + 0.16 + a * 0.8, z - Math.sin(t[o + 3]) * e * wide * 0.8)
            .ry(i * 1.3 + a)
            .rx(i)
            .box(q, q, q, c);
      } else {
        const half = wide * 0.75 + a * 2.6 * much;
        const q = (0.55 - a * 0.4) * (0.4 + much * 0.6);
        r.reset()
          .move(x, y + 0.03 - a * 0.02, z)
          .ry(t[o + 3]);
        for (const e of [-1, 1])
          r.push()
            .move(e * half, 0, 0)
            .ry(-e * 0.28)
            .box(q, 0.05, 1.5 * much + 0.4, '#f4fdff')
            .pop();
        if (a < 0.55)
          r.box(
            wide * 1.3 * (1 - a),
            0.04,
            1.2 * much + 0.4,
            i & 1 ? '#e6fbff' : '#c9f3fb',
            Math.sin(i * 2.1) * 0.12,
            0,
            0,
          );
      }
    }
  }
  /** Water thrown out either side of the bow. */
  function spray(s: Ship) {
    const fast = clamp((Math.abs(s.speed) - 5) / 12, 0, 1);
    const sp = SPEC[s.kind];
    if (!fast || s.on & (ALOFT | AGROUND) || s.far > 1) return;
    const r = foam.rig.reset().move(s.x, s.y, s.z).ry(s.yaw);
    const n = s.far ? 5 : 11;
    for (let i = 0; i < n; i++) {
      for (const e of [-1, 1]) {
        const a = (time * 2.6 + i / n + (e > 0 ? 0.04 : 0)) % 1;
        const q = (0.2 - a * 0.11) * (0.6 + fast * 0.7);
        r.box(
          q,
          q,
          q * 1.5,
          i & 1 ? '#ffffff' : '#c9f3fb',
          e * (sp.wide * 0.86 + a * (0.9 + fast)),
          a * (1 - a) * (1.4 + fast * 2.2) * (0.7 + ((i * 7) % 5) * 0.12),
          -sp.long * 0.42 + a * (1.6 + fast * 2.4) + (i % 3) * 0.24,
        );
      }
    }
  }
  /** Water on it, flat against whichever of its sides it hit, until it has dried there as it does on a wall. */
  function paint(s: Ship) {
    const r = solid.rig;
    while (s.marks.length && time - s.marks[0].at > WET_FOR) s.marks.shift();
    for (const { x, y, z, nx, ny, nz, c, s: size, b, at } of s.marks) {
      const big = size * Math.min(1, (WET_FOR - time + at) / 8);
      r.push().move(x, y, z);
      if (Math.abs(ny) > Math.abs(nx) && Math.abs(ny) > Math.abs(nz)) r.rx(Math.PI / 2);
      else if (Math.abs(nx) > Math.abs(nz)) r.ry(Math.PI / 2);
      r.rz(b * 1.7)
        .box(big, big * 0.8, 0.05, c)
        .box(big * 0.55, big * 1.25, 0.056, c);
      if (s.far < 1)
        r.box(big * 0.3, big * 0.3, 0.05, c, big * 0.78, big * 0.4, 0).box(
          big * 0.22,
          big * 0.22,
          0.05,
          c,
          -big * 0.6,
          -big * 0.62,
          0,
        );
      r.pop();
    }
  }
  const nearest = (): Ship | null => {
    const m = me();
    if (!m || m.rail || m.mount || (m.swim?.under && !ships.some(s => s.kind === 'sub'))) return null;
    let best: Ship | null = null;
    let near = REACH;
    for (const s of ships) {
      if (!levelWith(s, m.y) || !s.seats.slice(0, SPEC[s.kind].seats.length).includes(0)) continue;
      const d = besideOf(s, m.x, m.z);
      if (d < near) {
        near = d;
        best = s;
      }
    }
    return best;
  };
  const G = () => forDevice({ keys: 'Press G', pad: 'Press Left', touch: 'Tap Take' });

  return {
    is: 'craft',
    view(next) {
      v = next;
      if (!hist.length || next.tick > hist[hist.length - 1].tick) hist.push({ tick: next.tick, f: next.fleet });
      if (hist.length > 40) hist.shift();
      for (const e of next.events) {
        if (e.e === 'ding') {
          for (const s of ships) {
            const p = lies(s, s.kind, e.at, e.n);
            if (!p || s.marks.some(m => m.b === e.b)) continue;
            const n = into(s, e.n[0], e.n[1], e.n[2]);
            s.marks.push({ ...p, b: e.b, c: SOAKED, nx: n.x, ny: n.y, nz: n.z, s: 0.26 + (e.b % 5) * 0.035, at: time });
            if (s.marks.length > MARKS) s.marks.shift();
            break;
          }
        }
      }
    },
    frame(dt, tick, part) {
      time += dt;
      step = dt;
      if (!v || !hist.length) return;
      follow(tick);
      const own = mine();
      if (own && v.phase !== 'over') ahead(own[0], own[1], dt, part);
      else was = '';
      for (const s of ships) {
        move(s, dt, s === own?.[0]);
        // At rest on the water they rock a little.
        if ((isBoat(s.kind) || s.kind === 'sub') && !(s.on & AGROUND) && !still()) {
          const k = 0.5 + 0.5 / (1 + Math.abs(s.speed) * 0.4);
          s.y += Math.sin(time * 1.3 + s.id * 2) * 0.035 * k;
          s.roll += Math.sin(time * 0.9 + s.id) * 0.022 * k;
          s.pitch += Math.sin(time * 1.1 + s.id * 3) * 0.014 * k;
        }
        const seats = SPEC[s.kind].seats;
        for (let i = 0; i < seats.length; i++) {
          if (s.seats[i]) seatAt(s, seats[i], s.at[i]);
        }
      }
      if (own && since < 0) since = time;
      else if (!own) since = -9;
      // Behind whatever they drive, the view comes round with it, but only once they have done looking about for
      // themselves.
      const look = field.cam.rotation.y;
      const s = own?.[1] === 0 ? own[0] : null;
      if (!s) {
        ours = 0;
        free = -9;
      } else {
        if (Math.abs(angle(look - looked - ours)) > 0.006 && time - since > 0.2) free = time;
        const e = clamp((time - free - 0.8) / 0.7, 0, 1);
        const rate = (still() ? 9 : 3.4) * clamp(Math.abs(s.speed) / 3 + (time - since < 1.2 ? 1 : 0), 0, 1) * e;
        ours = angle(s.yaw - look) * (1 - Math.exp(-dt * rate));
        round = angle(round + ours);
      }
      looked = look;
    },
    seat(id) {
      if (id === myId) {
        const own = mine();
        return own ? own[0].at[own[1]] : null;
      }
      for (const s of ships) {
        const n = s.seats.indexOf(id);
        if (n >= 0) return s.at[n];
      }
      return null;
    },
    hang(id) {
      let s: Ship | undefined;
      let n = 0;
      if (id === myId) {
        const own = mine();
        if (own) [s, n] = own;
      } else {
        for (const o of ships) {
          const i = o.seats.indexOf(id);
          if (i >= 0) {
            s = o;
            n = i;
            break;
          }
        }
      }
      if (!s) return null;
      const h: Hang = { yaw: s.yaw, pitch: s.pitch, roll: s.roll, sit: true };
      const hands = n ? null : handsOn(s.kind, s.steer);
      if (hands) return { ...h, hands };
      // A passenger turns in their seat toward what they aim at.
      const look = id === myId ? field.cam.rotation.y : (v?.players.find(p => p.id === id)?.p?.[3] ?? s.yaw);
      return { ...h, yaw: s.yaw + clamp(angle(look - s.yaw), -1.3, 1.3) };
    },
    air() {
      const own = mine();
      const w = world();
      if (!own || own[1] || !w) return null;
      const [s] = own;
      const [up, back] = CAMERA[s.kind];
      const x = s.at[0].x;
      const y = s.at[0].y + 1.65;
      const z = s.at[0].z;
      const roof = cast(w, x, y, z, 0, 1, 0, up + 0.4);
      const far = back + Math.min(3, Math.abs(s.speed) * 0.09);
      const look = field.cam.rotation.y;
      const tip = field.cam.rotation.x;
      const flat = Math.cos(tip);
      // Coming out from under an awning it would look down on that, so it stays as low as it must to see them till it
      // is out as well.
      const over = roof ? Math.max(0, roof.dist - 0.4) : up;
      let best = -1;
      // Nor does it go up past the edge of it, only as far as all is clear on the way there.
      for (const u of RISES) {
        if (!cast(w, x, y + u * over, z, Math.sin(look) * flat, -Math.sin(tip), Math.cos(look) * flat, far + 0.4))
          best = u * over;
        else if (best >= 0) break;
      }
      if (best < 0) best = over;
      high += (best - high) * (since === time ? 1 : 1 - Math.exp(-step * (best < high ? 14 : 3)));
      [camera, spare] = [spare, camera];
      camera.yaw = round;
      camera.roll = still() ? 0 : s.roll * 0.3;
      camera.up = Math.min(high, over);
      camera.back = far;
      return camera;
    },
    draw(now, light) {
      if (!added) {
        added = true;
        field.things.mesh.parent?.add(solid.mesh, foam.mesh);
      }
      const c = field.cam.position;
      solid.begin();
      foam.begin();
      foam.light = light;
      for (const s of ships) {
        const d = Math.hypot(s.x - c.x, s.y - c.y, s.z - c.z);
        if (d > SEEN) continue;
        if (field.inView(s.x, s.y, s.z, 16)) {
          behind(s);
          if (isBoat(s.kind)) spray(s);
        }
        if (!field.inView(s.x, s.y + 0.8, s.z, 3.6)) continue;
        solid.light = s.light;
        const at = (r: typeof solid.rig) => r.reset().move(s.x, s.y, s.z).ry(s.yaw).rx(s.pitch).rz(-s.roll);
        craft(at(solid.rig), s.kind, s, s.kind === 'sub' ? at(foam.rig) : null);
        if (s.marks.length && s.far < 2) paint(s);
        const w = world();
        if (w && s.kind in WHEELS && s.far < 2 && !(s.on & ALOFT))
          field.shades.rig
            .reset()
            .move(s.x, s.y + 0.015, s.z)
            .ry(s.yaw)
            .rx(s.pitch)
            .rz(-s.roll)
            .box(SPEC[s.kind].wide * 2.3, 0.004, SPEC[s.kind].long * 2.2, '#000');
      }
      solid.end();
      foam.end();
    },
    ask() {
      const m = me();
      if (!m || v?.phase !== 'play') return null;
      const own = mine();
      if (!own) {
        const s = nearest();
        return s ? `${G()} to ${s.seats[0] ? 'ride in' : 'drive'} the ${SPEC[s.kind].name}` : null;
      }
      const [s, n] = own;
      if (n) return !s.seats[0] ? `${G()} to take the wheel` : time - since < TAUGHT ? `${G()} to get out` : null;
      if (time - since > TAUGHT) return null;
      const off = `${forDevice({ keys: 'G', pad: 'Left', touch: 'Take' })} to get out`;
      if (s.kind === 'sub')
        return `${forDevice({ keys: 'C dives · Space comes up', pad: 'B dives · A comes up', touch: 'Crouch dives · Jump comes up' })} · ${off}`;
      if (SPEC[s.kind].boost > 1)
        return `${forDevice({ keys: 'Hold Space', pad: 'Hold A', touch: 'Hold Jump' })} for a boost · ${off}`;
      return forDevice({
        keys: `E for the horn · ${off}`,
        pad: `RB for the horn · ${off}`,
        touch: 'Tap Take to get out',
      });
    },
    gadget: () => {
      const own = mine();
      return own && !own[1] ? 'Horn' : null;
    },
    idle: () => {
      const own = mine();
      return !!own && !own[1];
    },
    meters() {
      const d = me()?.drive;
      return !d
        ? []
        : SPEC[d.kind].boost > 1 && d.fuel < 0.995
          ? [{ label: 'Boost', n: d.fuel, c: '#ffd23f', low: d.fuel < 0.1 }]
          : [];
    },
    /** Only empty ones. */
    pins() {
      const m = me();
      const own = mine();
      return !m || m.aboard
        ? []
        : nearby(
            ships.filter(s => s !== own?.[0] && !s.seats.some(Boolean)),
            m,
            110,
            s => SPEC[s.kind].name,
            s => colourOf(s.kind, s.n),
          );
    },
    blocks(...way) {
      poses.length = 0;
      for (const s of ships) poses.push([s, s.kind]);
      return stopped(poses, ...way);
    },
  };
};
