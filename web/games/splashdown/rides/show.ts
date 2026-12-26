// What the rides look and sound like. All of it follows from the match's ticks and who is on what, so whoever watches
// sees the same cars and the same geysers.
import { MeshLambertMaterial } from 'three';
import { forDevice } from '../../../kit/input/device.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { clamp, lerp, angle as turn } from '../../../kit/math.ts';
import { Boxes, type Light } from '../../../kit/three/boxes.ts';
import { TICK } from '../../../shared/protocol.ts';
import { lit } from '../../../engine/shading.ts';
import type { Sound } from '../../../engine/sounds.ts';
import { overlaps, type World } from '../../../engine/world.ts';
import type { Show, Spot } from '../parts.ts';
import { hitCar } from './hull.ts';
import {
  AIMED,
  BANG,
  BAY,
  CAR,
  ENDS,
  HANG,
  LOADED,
  SNOUT,
  barrelAt,
  cableAt,
  carAt,
  climbAt,
  gushAt,
  hangAt,
  newCar,
  ridesOf,
  stretchAt,
  type Bounce,
  type Cable,
  type Cannon,
  type Car,
  type Geyser,
  type Point,
  type Rides,
  type Track,
  type Zip,
} from './lines.ts';
import {
  BAR,
  CREAM,
  FLAGS,
  FUSE,
  GLOW,
  INK,
  SUN,
  barrel,
  bullwheel,
  cap,
  gantry,
  gondola,
  pylon,
  raft,
  trolley,
} from './models.ts';
import { SOFT } from '../dress/soft.ts';
import { EACH, ON } from './rides.ts';
import * as S from './sounds.ts';
import { canOpen, type Rail } from './step.ts';

/** Someone on something, as drawn: `a` and `b` are as in rides.ts Told, at the moment they are drawn. */
type Rider = {
  on: Rail['on'];
  n: number;
  a: number;
  b: number;
  seen: number;
  since: number;
  /** The last two they were told of: the tick, then a and b. */ was: [number, number, number];
  is: [number, number, number];
  /** Metres a second along a line or through the air, and how they swing under it: back, over to the right, and how fast each changes. */ v: number;
  pitch: number;
  roll: number;
  pitching: number;
  rolling: number;
  /** Where they are on a line, feet. */ x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  /** When the next piece of its noise is due. */ due: number;
};
type Line = {
  q: Zip;
  light: Float32Array[];
  posts: [boolean, boolean];
  /** When it was last let go of. */ sprung: number;
};
type Coach = {
  car: Car;
  open: number;
  spin: number;
  bell: number;
  light: Float32Array;
  lit: number;
  due: number;
  /** When it last set off. */ left: number;
  was: { open: boolean; left: number; pylon: number };
};
type Way = {
  c: Cable;
  ropes: Point[][];
  coaches: [Coach, Coach];
  wheel: number;
  tops: number[];
  light: Float32Array[];
};
type Gun = { c: Cannon; s: number; d: Point; fired: number; light: Float32Array; heard: number };
type Pad = {
  q: Bounce;
  is: string;
  at: number;
  press: number;
  pressing: number;
  lean: number;
  turn: number;
  light: Float32Array;
};
type Spout = { g: Geyser; warn: number; up: number; since: number; due: number; light: Float32Array };

const DAY: Light = [0, 0, 0, 1];
/** Metres between a line's flags, and how big they are close to. */
const APART = 2.6;
const FLAG = 0.44;
/** How far off a geyser and a cannon are heard, in metres. */
const EARSHOT = 170;
const REPORT = 300;
/** How far from the middle of its line each of a cable car's ropes is. */
const LANE = BAY;
const JUMP = () => forDevice({ keys: 'Press Space', pad: 'Press A', touch: 'Tap Jump' });

export const showRides: Show = ({ field, myId, me, world, view, tell, sound, burst, colour }) => {
  let w: World | null = null;
  let all: Rides | null = null;
  let solid: Boxes | null = null;
  let wet: Boxes | null = null;
  let lines: Line[] = [];
  let ways: Way[] = [];
  let guns: Gun[] = [];
  let pads: Pad[] = [];
  let spouts: Spout[] = [];
  /** The match's tick as this browser draws it, and seconds that only go on. */
  let clock = -1;
  let time = 0;
  let pixel = 0.001;
  const on = new Map<number, Rider>();
  const gush = { warn: 0, up: 0, since: 0 };
  const mineLight = new Float32Array([0, 0, 0, 1]);
  let mineLit = 0;
  let told = -1;
  const cam = field.cam;
  const far = (x: number, y: number, z: number) =>
    Math.hypot(x - cam.position.x, y - cam.position.y, z - cam.position.z);
  const lightAt = (x: number, y: number, z: number) => {
    const l = new Float32Array(4);
    field.light(x, y, z, l);
    return l;
  };
  /** At a place, or if it is too far off for that, faint and from its side. */
  function hear(s: Sound, x: number, y: number, z: number, loud = 1, reach = 40, follow?: () => Spot) {
    const d = far(x, y, z);
    if (d > reach) return;
    if (d < 26 || reach <= 46) {
      sound(s, x, y, z, loud, follow && { follow });
    } else {
      const a = cam.rotation.y;
      const side = ((x - cam.position.x) * Math.cos(a) - (z - cam.position.z) * Math.sin(a)) / d;
      tell(s, side * 0.8, loud * (1 - d / reach) ** 1.4 * 0.8);
    }
  }

  // ---- Puffs of smoke, steam and dust
  const MOST = 300;
  const P = 11;
  const puffs = new Float32Array(MOST * P);
  const shades = new Array<string>(MOST).fill(CREAM);
  let next = 0;
  /**
   * Lives `life` seconds, `size` across to begin with and `grow` times that at its end, and falls or rises as `lift`
   * says.
   */
  function puff(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    size: number,
    grow: number,
    lift: number,
    c = CREAM,
  ) {
    puffs.set([x, y, z, vx, vy, vz, 0, life, size, grow, lift], next * P);
    shades[next] = c;
    next = (next + 1) % MOST;
  }
  const spread = (n: number) => (Math.random() - 0.5) * 2 * n;
  function drift(dt: number) {
    for (let i = 0; i < MOST; i++) {
      const o = i * P;
      if (!puffs[o + 7]) continue;
      puffs[o + 6] += dt;
      if (puffs[o + 6] > puffs[o + 7]) {
        puffs[o + 7] = 0;
        continue;
      }
      const slow = Math.exp(-dt * 1.7);
      puffs[o + 3] *= slow;
      puffs[o + 4] = puffs[o + 4] * slow + puffs[o + 10] * dt;
      puffs[o + 5] *= slow;
      for (let k = 0; k < 3; k++) puffs[o + k] += puffs[o + 3 + k] * dt;
    }
  }
  function cloud(b: Boxes) {
    const r = b.rig;
    b.light = DAY;
    for (let i = 0; i < MOST; i++) {
      const o = i * P;
      const life = puffs[o + 7];
      if (!life) continue;
      const u = puffs[o + 6] / life;
      const s = puffs[o + 8] * lerp(1, puffs[o + 9], Math.sqrt(u)) * Math.min(1, (1 - u) * 3);
      r.reset()
        .move(puffs[o], puffs[o + 1], puffs[o + 2])
        .ry(i * 1.3 + u * 0.6)
        .rz(i * 0.7)
        .box(s, s * 0.86, s, shades[i]);
    }
  }

  // ---- What there is
  /** Whether something of the map's own stands at the end of a line to make it fast to. */
  const stands = (at: World, x: number, y: number, z: number) =>
    overlaps(at, x - 2.4, y + 0.7, z - 2.4, x + 2.4, y + 3.6, z + 2.4);
  function thin(t: Track): Point[] {
    const pts: Point[] = [];
    const n = t.x.length;
    const put = (i: number) => pts.push({ x: t.x[i], y: t.y[i] + CAR.rope, z: t.z[i] });
    // Only as many as its bends need.
    const split = (a: number, b: number) => {
      let worst = 0.05;
      let at = -1;
      for (let i = a + 1; i < b; i++) {
        const u = (i - a) / (b - a);
        const d = Math.hypot(
          t.x[i] - lerp(t.x[a], t.x[b], u),
          t.y[i] - lerp(t.y[a], t.y[b], u),
          t.z[i] - lerp(t.z[a], t.z[b], u),
        );
        if (d > worst) {
          worst = d;
          at = i;
        }
      }
      if (at < 0) {
        if (b - a > 40) {
          const m = (a + b) >> 1;
          split(a, m);
          split(m, b);
        } else {
          put(b);
        }
      } else {
        split(a, at);
        split(at, b);
      }
    };
    put(0);
    split(0, n - 1);
    return pts;
  }
  function open(now: World) {
    w = now;
    all = ridesOf(now);
    on.clear();
    clock = -1;
    if (all.none) {
      all = null;
      return;
    }
    if (!solid) {
      solid = new Boxes(5200, lit(new MeshLambertMaterial()));
      wet = new Boxes(700, lit(new MeshLambertMaterial({ transparent: true, opacity: 0.6, depthWrite: false })));
      solid.mesh.receiveShadow = true;
      wet.mesh.renderOrder = 2;
      field.stage.add(solid.mesh, wet.mesh);
    }
    lines = all.zips.map(q => ({
      q,
      sprung: -9,
      posts: [!stands(now, q.x0, q.y0 - ENDS, q.z0), !stands(now, q.x1, q.y1 - ENDS, q.z1)],
      light: [0.02, 0.35, 0.65, 0.98].map(u => lightAt(lerp(q.x0, q.x1, u), cableAt(q, u), lerp(q.z0, q.z1, u))),
    }));
    const coach = (): Coach => ({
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
    ways = all.cables.map(c => {
      const t = c.tracks[0];
      const tops = c.pylons.map(p => {
        let near = 0;
        let d = Infinity;
        for (let i = 0; i < t.x.length; i++) {
          const e = (t.x[i] - p.x) ** 2 + (t.z[i] - p.z) ** 2;
          if (e < d) {
            d = e;
            near = i;
          }
        }
        return t.y[near] + CAR.rope;
      });
      return {
        c,
        ropes: c.tracks.map(thin),
        coaches: [coach(), coach()],
        wheel: 0,
        tops,
        light: c.pylons.map((p, i) => lightAt(p.x + 1, tops[i], p.z)),
      };
    });
    guns = all.cannons.map(c => ({
      c,
      s: 0,
      d: barrelAt(c, 0, { x: 0, y: 0, z: 0 }),
      fired: -9,
      light: lightAt(c.pivot.x, c.pivot.y + 1.2, c.pivot.z),
      heard: -1,
    }));
    pads = all.bounces.map(q => ({
      q,
      is: now.marks![q.n].is ?? 'red',
      at: -9,
      press: 0,
      pressing: 0,
      lean: 0,
      turn: 0,
      light: lightAt(q.x, q.y + 0.6, q.z),
    }));
    spouts = all.geysers.map(g => ({ g, warn: 0, up: 0, since: -1e3, due: 0, light: lightAt(g.x, g.y + 1, g.z) }));
  }

  // ---- Who is on what
  function rider(id: number, kind: Rail['on'], n: number, tick: number, a: number, b: number): Rider {
    let r = on.get(id);
    if (!r || r.on !== kind || r.n !== n || (kind !== 'zip' && kind !== 'car' && a < r.is[1] - 2)) {
      const from = r;
      on.set(
        id,
        (r = {
          on: kind,
          n,
          a,
          b,
          seen: time,
          since: time,
          was: [tick, a, b],
          is: [tick, a, b],
          v: 0,
          pitch: 0,
          roll: 0,
          pitching: 0,
          rolling: 0,
          x: 0,
          y: 0,
          z: 0,
          vx: 0,
          vz: 0,
          due: 0,
        }),
      );
      starts(id, r, from);
    }
    r.seen = time;
    return r;
  }
  const place = (id: number): Spot | null => {
    if (id === myId) return me();
    const p = view()?.players.find(q => q.id === id)?.p;
    return p ? { x: p[0], y: p[1], z: p[2] } : null;
  };
  /** They have just got onto something, or been thrown. */
  function starts(id: number, r: Rider, from?: Rider) {
    const mine = id === myId;
    if (r.on === 'zip') {
      const q = lines.find(l => l.q.n === r.n)?.q;
      if (q && r.a < 0.2) {
        hear(S.clunk, q.x0, q.y0, q.z0, 1);
        r.rolling = 1.6;
        r.pitching = -1.4;
      }
    } else if (r.on === 'barrel') {
      const g = guns.find(g => g.c.n === r.n);
      if (g) hear(S.climbIn, g.c.pivot.x, g.c.pivot.y, g.c.pivot.z, 0.9);
    } else if (r.on === 'shot') {
      const g = guns.find(g => g.c.n === r.n);
      if (g && (from?.on === 'barrel' || r.a < 20)) fire(g, id);
    } else if (r.on === 'flung') {
      const p = pads.find(p => p.q.n === r.n);
      if (p && r.a < 20) {
        p.at = time;
        p.press = 1;
        p.pressing = 0;
        p.lean = still() ? 0 : 0.16;
        const s = place(id);
        p.turn = s ? Math.atan2(s.x - p.q.x, s.z - p.q.z) : 0;
        hear(S.boing(Math.min(1, 9 / p.q.up)), p.q.x, p.q.y, p.q.z, 1);
        for (let i = 0; i < 6; i++) {
          const a = i * 1.05;
          puff(
            p.q.x + Math.cos(a) * 2,
            p.q.y - 0.5,
            p.q.z + Math.sin(a) * 2,
            Math.cos(a) * 2,
            0.6,
            Math.sin(a) * 2,
            0.7,
            0.24,
            2,
            0.4,
            i % 2 ? '#e8dcb8' : CREAM,
          );
        }
      }
      if (from?.on === 'zip') {
        const l = lines.find(l => l.q.n === from.n);
        if (l) {
          l.sprung = time;
          if (mine) tell(S.twang, 0, 0.7);
          else hear(S.twang, from.x, from.y + 2, from.z, 0.8);
        }
      }
    }
  }
  function fire(g: Gun, id: number) {
    g.fired = time;
    g.s = BANG;
    const { from, d } = g.c;
    const x = from.x;
    const y = from.y + 1.65;
    const z = from.z;
    if (id === myId) {
      tell(S.boom, 0, 1);
      tell(S.wheee, 0, 0.7);
    } else {
      hear(S.boom, x, y, z, 1, REPORT);
      hear(S.wheee, x, y, z, 0.8, 90);
    }
    for (let i = 0; i < 34; i++) {
      const a = i * 0.65;
      const out = 1.5 + Math.random() * 4;
      const go = i < 16 ? 11 + Math.random() * 9 : 2 + Math.random() * 3;
      puff(
        x - d.x * 0.4,
        y - d.y * 0.4,
        z - d.z * 0.4,
        d.x * go + Math.cos(a) * out,
        d.y * go + spread(1.5),
        d.z * go + Math.sin(a) * out,
        0.9 + Math.random() * 1.3,
        0.6 + Math.random() * 0.5,
        2.8,
        0.7,
        i % 5 ? CREAM : '#d8d2c6',
      );
    }
    for (const c of FLAGS) burst([x, y, z], [d.x * 1.4, d.y * 1.4, d.z * 1.4], c, 9, 0.9);
  }
  /** They are off it, on their feet or not. */
  function ends(id: number, r: Rider) {
    const l = r.on === 'zip' ? lines.find(l => l.q.n === r.n) : undefined;
    if (l) {
      l.sprung = time;
      if (r.a > 0.97) {
        if (id === myId) tell(S.brake, 0, 0.7);
        else hear(S.brake, l.q.x1, l.q.y1 - 1.5, l.q.z1, 0.8);
        for (let i = 0; i < 5; i++)
          puff(
            l.q.x1 + spread(0.4),
            l.q.y1 - HANG + 0.1,
            l.q.z1 + spread(0.4),
            l.q.dx * 2 + spread(1),
            0.7,
            l.q.dz * 2 + spread(1),
            0.6,
            0.2,
            2.2,
            0.2,
            '#e8dcb8',
          );
      }
    }
    const p = r.on === 'shot' ? place(id) : null;
    const m = id === myId ? me() : null;
    if (p && !m?.air && r.a > 30) {
      if (m) tell(S.poof, 0, 1);
      else hear(S.poof, p.x, p.y, p.z, 1);
      for (let i = 0; i < 20; i++) {
        const a = i * 0.63;
        const v = 2 + Math.random() * 2.6;
        puff(
          p.x,
          p.y + 0.3,
          p.z,
          Math.cos(a) * v,
          0.6 + Math.random() * 1.8,
          Math.sin(a) * v,
          0.8 + Math.random() * 0.8,
          0.5,
          2.4,
          0.5,
          i % 4 ? CREAM : '#e4d5a8',
        );
      }
    }
  }

  /**
   * Under a line's cable, where whoever hangs from it is: their feet. Anyone else is drawn `on` a little, more nearly
   * under their hand than their eyes are.
   */
  function hangs(r: Rider, q: Zip, x: number, y: number, z: number, on = 0) {
    const u = clamp(r.a, 0, 1);
    const swing = (r.pitch * 0.3 - on) * Math.min(1, (time - r.since) * 2.4, ((1 - u) * q.l) / 3);
    hangAt(q, u, r);
    r.x += x - q.dx * swing;
    r.y += y;
    r.z += z - q.dz * swing;
  }
  function follow(id: number, r: Rider, dt: number, tick: number) {
    if (id !== myId || !me()) {
      const [t0, a0, b0] = r.was;
      const [t1, a1, b1] = r.is;
      const u = t1 > t0 ? clamp((tick - t0) / (t1 - t0), 0, 1.5) : 1;
      const a = r.a;
      r.a = lerp(a0, a1, u);
      r.b = lerp(b0, b1, u);
      if (r.on === 'zip') {
        const l = lines.find(l => l.q.n === r.n);
        if (l && dt) {
          r.v += clamp(((r.a - a) * stretchAt(l.q, r.a)) / dt - r.v, -30 * dt, 30 * dt);
          hangs(r, l.q, 0, 0, 0, 0.32);
        }
      }
    }
    if (r.on === 'zip' && dt) {
      // A weight on a string: thrown back as they gather speed, forward as they are braked, and never quite still.
      const l = lines.find(l => l.q.n === r.n)!;
      const calm = still();
      const slope = climbAt(l.q, r.a) / l.q.l;
      const lag = clamp(1 - r.a, 0, 1) * l.q.l < 14 && r.v > 7 ? 0.55 : r.v < 14 && r.a < 0.5 ? -0.32 : slope * 0.4;
      r.pitching += (22 * ((calm ? 0 : lag + 0.05 * Math.sin(time * 2.3 + id)) - r.pitch) - 3.2 * r.pitching) * dt;
      r.rolling += (20 * ((calm ? 0 : 0.09 * Math.sin(time * 1.7 + id * 2)) - r.roll) - 2.4 * r.rolling) * dt;
      r.pitch = clamp(r.pitch + r.pitching * dt, -0.7, 0.8);
      r.roll = clamp(r.roll + r.rolling * dt, -0.5, 0.5);
      if ((r.due -= dt) <= 0) {
        r.due = S.PIECE / 2;
        if (id === myId && me()) {
          tell(S.whirr(r.v), 0, 0.55);
        } else {
          hear(S.whirr(r.v), r.x, r.y + 2, r.z, 0.9, 46, () => r);
        }
      }
    } else if (r.on === 'shot' && !still()) {
      // A trail of smoke behind them, for a while.
      const p = place(id);
      if (p && time - r.since < 2.2 && (r.due -= dt) <= 0) {
        r.due = 0.035;
        puff(
          p.x + spread(0.2),
          p.y + 0.9 + spread(0.2),
          p.z + spread(0.2),
          spread(0.4),
          spread(0.4),
          spread(0.4),
          1.5,
          0.5 * (1.2 - (time - r.since) / 2.4),
          1.9,
          0.3,
          Math.random() < 0.3 ? '#d8d2c6' : CREAM,
        );
      }
    }
  }

  // ---- What goes by the clock
  function coaches(dt: number) {
    for (const way of ways)
      way.c.tracks.forEach((t, i) => {
        const o = way.coaches[i];
        const c = carAt(way.c, i as 0 | 1, clock, o.car);
        const mine = me()?.rail;
        const inside = mine?.on === 'car' && all!.cables[mine.n] === way.c && mine.c === i;
        const d = far(c.x, c.y + 1, c.z);
        o.open += ((c.open ? 1 : 0) - o.open) * Math.min(1, dt * 7);
        o.spin -= (c.v * dt) / 0.14;
        if (!i) way.wheel += (c.v * dt) / 2;
        const ring = c.at >= 0 && c.left < 2.2 && c.left > 0.9;
        o.bell += ((ring && !still() ? Math.sin(time * 24) * 0.7 : 0) - o.bell) * Math.min(1, dt * 20);
        if (d < 60) {
          if (c.at >= 0 && c.left < 2.2 && o.was.left >= 2.2) hear(S.ding, c.x, c.y + 2, c.z, 0.9);
          if (c.open !== o.was.open) hear(S.gates, c.x, c.y + 0.6, c.z, 0.8);
          if (c.v && (o.due -= dt) <= 0) {
            o.due = S.PIECE / 2;
            if (inside) tell(S.hum(Math.abs(c.v)), 0, 0.4);
            else hear(S.hum(Math.abs(c.v)), c.x, c.y + 3, c.z, 0.7, 46, () => o.car);
          }
          let p = -1;
          way.c.pylons.forEach((q, n) => {
            if ((q.x - c.x) ** 2 + (q.z - c.z) ** 2 < 9) p = n;
          });
          if (p >= 0 && p !== o.was.pylon) hear(S.clatter, c.x, c.y + 3.5, c.z, 0.8);
          o.was.pylon = p;
        }
        if (c.at >= 0) o.left = time;
        o.was.open = c.open;
        o.was.left = c.at >= 0 ? c.left : 99;
        if (d < 160 && time > o.lit) {
          o.lit = time + 0.15 + Math.random() * 0.1;
          field.light(c.x, c.y + 1.4, c.z, o.light);
        }
      });
  }
  function cannons(dt: number) {
    for (const g of guns) {
      let s = -1;
      for (const r of on.values()) {
        if (r.on === 'barrel' && r.n === g.c.n) s = r.a;
      }
      const { x, y, z } = g.c.pivot;
      if (s < 0) {
        g.heard = -1;
        g.s = Math.max(0, Math.min(g.s, AIMED + 40) - dt * 60 * (time - g.fired < 1.1 ? 0 : 0.7));
      } else {
        // What there is to hear while they wait, each as its time comes.
        for (const [when, what, loud] of [
          [LOADED * 0.6, S.winding, 0.8],
          [AIMED, S.fizz((BANG - AIMED) * TICK), 0.8],
          [AIMED + 4, S.roll((BANG - AIMED - 8) * TICK), 1],
        ] as const) {
          if (s >= when && g.heard < when) hear(what, x, y + 1, z, loud, 70);
        }
        g.heard = s;
        g.s = s;
      }
      barrelAt(g.c, g.s, g.d);
    }
  }
  function bouncy(dt: number) {
    for (const p of pads) {
      p.pressing += (-150 * p.press - (still() ? 24 : 5.5) * p.pressing) * dt;
      p.press += p.pressing * dt;
      p.lean *= Math.exp(-dt * 2.4);
      if (Math.abs(p.press) + Math.abs(p.pressing) < 0.002) p.press = p.pressing = 0;
    }
  }
  function waters(dt: number) {
    for (const o of spouts) {
      const { g } = o;
      const before = o.since;
      gushAt(g, clock, gush);
      o.warn = gush.warn;
      o.up = gush.up;
      o.since = gush.since;
      const d = far(g.x, g.y + 2, g.z);
      if (d > 420) continue;
      if (before < 0 && before > -30 && o.since >= 0) {
        hear(S.whoosh, g.x, g.y + 2, g.z, 1, EARSHOT);
        for (const c of ['#dff5ff', '#ffffff']) burst([g.x, g.y + 0.5, g.z], [0, 1, 0], c, 14, 1.2);
      }
      const busy = o.warn > 0 || o.up > 0;
      if ((o.due -= dt) <= 0 && busy) {
        o.due = S.PIECE / 2;
        hear(o.up ? S.gush(o.up) : S.rumble(o.warn), g.x, g.y + 1, g.z, o.up ? 1 : 0.9, o.up ? EARSHOT : 80);
      }
      // Steam: a wisp to begin with, then billows, and a cloud drifting off the top.
      const k = still() ? 0.35 : 1;
      const top = g.y + g.h * o.up;
      if (Math.random() < dt * k * (o.up ? 26 : o.warn * 16 + 0.8)) {
        const s = o.up ? 1 : 0.5 + o.warn * 0.7;
        puff(
          g.x + spread(1.3),
          g.y + 0.3,
          g.z + spread(1.3),
          spread(0.7 + o.up * 2.5),
          1.4 + o.warn * 2.6 + o.up * 2,
          spread(0.7 + o.up * 2.5),
          1.8 + s,
          0.55 * s + 0.2,
          2.6,
          0.5,
          '#ffffff',
        );
      }
      if (o.up > 0.2 && Math.random() < dt * 22 * k)
        puff(
          g.x + spread(1.6),
          top - Math.random() * 6,
          g.z + spread(1.6),
          1.6 + spread(2.4),
          1 + spread(1),
          spread(2.4),
          3.2,
          1.6,
          2.4,
          0.35,
          '#ffffff',
        );
    }
  }

  // ---- Drawing
  /** Something thin and long, never thinner than it takes to be seen from here without coming and going. */
  function strand(
    b: Boxes,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    t: number,
    c: string,
    least = 1.3,
  ) {
    const d = far((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    b.rig.reset().limb(ax, ay, az, bx, by, bz, Math.max(t, d * pixel * least), c);
  }
  function zip(b: Boxes, l: Line) {
    const { q } = l;
    const r = b.rig;
    const n = clamp(Math.ceil(q.l / 7), 6, 34);
    const age = time - l.sprung;
    const spring = age < 1.6 && !still() ? 0.32 * Math.exp(-age * 2.6) * Math.sin(age * 26) : 0;
    const yaw = Math.atan2(-q.dx, -q.dz);
    if (!field.inView((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, (q.z0 + q.z1) / 2, Math.hypot(q.l, q.y0 - q.y1) / 2 + 8))
      return;
    const X = (u: number) => lerp(q.x0, q.x1, u);
    const Y = (u: number) => cableAt(q, u) + spring * Math.sin(u * Math.PI * 3);
    const Z = (u: number) => lerp(q.z0, q.z1, u);
    const over = (u: number) => 0.14 + 0.62 * Math.min(1, 9 * u * (1 - u));
    for (let i = 0; i < n; i++) {
      const u = i / n;
      const v = (i + 1) / n;
      const m = (u + v) / 2;
      if (!field.inView(X(m), Y(m), Z(m), q.l / n)) continue;
      b.light = l.light[Math.round(m * 3)];
      strand(b, X(u), Y(u), Z(u), X(v), Y(v), Z(v), 0.055, '#39414f');
      strand(b, X(u), Y(u) + over(u), Z(u), X(v), Y(v) + over(v), Z(v), 0.025, INK, 0.6);
    }
    // Its flags, fewer and larger the further off they are, so that a line is a row of bright dots from across the bay.
    for (let i = 1, m = Math.floor(q.l / APART); i < m; i++) {
      const u = i / m;
      const x = X(u);
      const z = Z(u);
      const y = Y(u) + over(u);
      const s = Math.max(FLAG, far(x, y, z) * pixel * 3.6);
      if (i % 2 ** Math.max(0, Math.ceil(Math.log2((s * 1.5) / APART))) || !field.inView(x, y, z, 1.5)) continue;
      b.light = l.light[Math.round(u * 3)];
      const flap = still() ? 0 : Math.sin(time * 4.2 + i * 1.9) * 0.3;
      const c = FLAGS[i % FLAGS.length];
      r.reset()
        .move(x, y, z)
        .ry(yaw + Math.PI / 2)
        .rx(flap)
        .box(s, s * 0.5, 0.05, c, 0, -s * 0.25, 0)
        .box(s * 0.62, s * 0.4, 0.05, c, 0, -s * 0.68, 0)
        .box(s * 0.26, s * 0.3, 0.05, c, 0, -s, 0);
    }
    if (l.posts[0]) {
      b.light = l.light[0];
      gantry(
        r
          .reset()
          .move(q.x0, q.y0 - ENDS, q.z0)
          .ry(yaw),
      );
    }
    if (l.posts[1]) {
      b.light = l.light[3];
      gantry(
        r
          .reset()
          .move(q.x1, q.y1 - ENDS, q.z1)
          .ry(yaw + Math.PI),
      );
    }
    // One waits at the top, once the last is well away.
    let near = Infinity;
    for (const o of on.values()) {
      if (o.on === 'zip' && o.n === q.n) near = Math.min(near, o.a * q.l);
    }
    const d = far(q.x0, q.y0, q.z0);
    const come = clamp((near - 5) / 4, 0, 1);
    if (d < 70 && come > 0) {
      b.light = l.light[0];
      const u = 0.6 / q.l;
      trolley(
        r
          .reset()
          .move(X(u), Y(u) + (1 - come) * 0.5, Z(u))
          .ry(yaw)
          .rx(Math.atan2(climbAt(q, 0), q.l))
          .scale(0.3 + 0.7 * come),
        0,
        still() ? 0 : Math.sin(time * 1.6) * 0.07,
        d < 25,
      );
    }
  }
  /** Whatever someone on a line holds on to, and their own arm as they see it. */
  function held(b: Boxes, id: number, o: Rider) {
    const l = lines.find(l => l.q.n === o.n);
    if (!l) return;
    const { q } = l;
    const u = clamp(o.a, 0, 1);
    const x = lerp(q.x0, q.x1, u);
    const y = cableAt(q, u);
    const z = lerp(q.z0, q.z1, u);
    const d = far(x, y, z);
    const r = b.rig;
    if (d > 130 || !field.inView(x, y, z, 1)) return;
    b.light = id === myId ? mineLight : l.light[Math.round(u * 3)];
    trolley(
      r
        .reset()
        .move(x, y, z)
        .ry(Math.atan2(-q.dx, -q.dz))
        .rx(Math.atan2(climbAt(q, u), q.l)),
      ((-u * q.l) / 0.085) % 6.283,
      -o.pitch * 0.6,
      d < 25,
    );
    const m = me();
    if (id !== myId || !m || Math.hypot(cam.position.x - o.x, cam.position.y - o.y - 1.65, cam.position.z - o.z) > 0.5)
      return;
    // From a shoulder out of sight below, up to the bar.
    const a = cam.rotation.y;
    const s = Math.sin(a);
    const c = Math.cos(a);
    const sx = cam.position.x - c * 0.36 - s * 0.08;
    const sy = cam.position.y - 0.56;
    const sz = cam.position.z + s * 0.36 - c * 0.08;
    const hx = x;
    const hy = y - BAR + 0.05;
    const hz = z;
    const e = 0.7;
    const ex = lerp(sx, hx, e);
    const ey = lerp(sy, hy, e);
    const ez = lerp(sz, hz, e);
    r.reset()
      .limb(sx, sy, sz, ex, ey, ez, 0.078, colour(myId))
      .limb(ex, ey, ez, lerp(sx, hx, 0.93), lerp(sy, hy, 0.93), lerp(sz, hz, 0.93), 0.062, CREAM);
    r.reset().move(hx, hy, hz).ry(Math.atan2(-q.dx, -q.dz)).box(0.12, 0.11, 0.12, '#e9b48a');
    for (let i = 0; i < 4; i++) r.box(0.026, 0.1, 0.03, '#d99f76', -0.045 + i * 0.03, 0.01, -0.07);
  }
  function cable(b: Boxes, way: Way) {
    const r = b.rig;
    b.light = DAY;
    way.ropes.forEach(pts => {
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i - 1];
        const q = pts[i];
        const m = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) / 2;
        if (!field.inView((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2, m)) continue;
        strand(b, p.x, p.y, p.z, q.x, q.y, q.z, 0.09, '#39414f', 1.5);
        if (far(p.x, p.y, p.z) < 70) strand(b, p.x, p.y - 0.42, p.z, q.x, q.y - 0.42, q.z, 0.045, '#6d7788');
      }
    });
    way.c.pylons.forEach((p, i) => {
      const h = way.tops[i] - p.foot;
      if (field.inView(p.x, p.foot + h / 2, p.z, h / 2 + 3)) {
        b.light = way.light[i];
        pylon(r.reset().move(p.x, p.foot, p.z).ry(Math.atan2(-p.dx, -p.dz)), h, LANE, far(p.x, way.tops[i], p.z) < 60);
      }
    });
    for (const m of way.c.stops) {
      if (far(m.x, m.y, m.z) < 90 && field.inView(m.x, m.y + 4, m.z, 3)) {
        b.light = [0, 0, 0, 0.62];
        bullwheel(r.reset().move(m.x, m.y + 0.25 + CAR.rope, m.z), way.wheel, LANE);
      }
    }
    way.coaches.forEach((o, i) => {
      const c = o.car;
      if (!field.inView(c.x, c.y + 1.6, c.z, 3.2)) return;
      b.light = o.light;
      gondola(
        r.reset().move(c.x, c.y, c.z).ry(Math.atan2(-c.dx, -c.dz)),
        i,
        o.open,
        o.spin % 6.283,
        o.bell,
        far(c.x, c.y, c.z) < 50,
      );
    });
  }
  function gun(b: Boxes, g: Gun) {
    const { pivot: p } = g.c;
    const r = b.rig;
    if (!field.inView(p.x, p.y, p.z, 5)) return;
    const { d } = g;
    const age = time - g.fired;
    const wait = g.heard;
    const el = Math.asin(clamp(d.y, -1, 1));
    const calm = still();
    const tense = wait > BANG - 26 ? (wait - BANG + 26) / 26 : 0;
    const fat =
      age < 1.4
        ? -0.55 * Math.exp(-age * 4) * Math.cos(age * 19)
        : tense * tense * (1 + (calm ? 0 : 0.18 * Math.sin(time * 70)));
    const kick = age < 1.4 ? 0.85 * Math.exp(-age * 5) : tense * 0.18;
    const shake = calm || wait < AIMED ? 0 : (0.012 * (wait - AIMED)) / (BANG - AIMED);
    b.light = g.light;
    const fuse = wait >= AIMED ? 1 - (wait - AIMED) / (BANG - AIMED) : time - g.fired < 2.6 ? 0 : 1;
    r.reset()
      .move(p.x + Math.sin(time * 91) * shake, p.y + Math.sin(time * 77) * shake, p.z)
      .ry(Math.atan2(-d.x, -d.z))
      .rx(el);
    barrel(r, fat, kick, fuse);
    if (wait >= AIMED && fuse > 0) {
      b.light = GLOW;
      r.push()
        .move(0, FUSE.up + fuse * 0.62, FUSE.back + fuse * 0.2 + kick)
        .ry(time * 9)
        .rz(time * 7);
      const s = 0.16 + (calm ? 0 : 0.07 * Math.sin(time * 40));
      r.box(s, s, s, '#fff3b0')
        .rx(0.8)
        .box(s * 1.6, 0.05, 0.05, SUN)
        .box(0.05, s * 1.7, 0.05, '#ff9a2e')
        .box(0.05, 0.05, s * 1.5, SUN);
      r.pop();
    }
    if (age < 0.09) {
      b.light = GLOW;
      r.box(1.7, 1.7, 0.7, '#fff3b0', 0, 0, -SNOUT - 0.4).box(1, 1, 1.6, SUN, 0, 0, -SNOUT - 0.9);
    }
  }
  function water(b: Boxes, s: Boxes, o: Spout) {
    const { g } = o;
    const d = far(g.x, g.y, g.z);
    if (d > 500 || !field.inView(g.x, g.y + g.h / 2, g.z, g.h / 2 + 4)) return;
    const t = still() ? 0 : time;
    const r = b.rig;
    const q = s.rig;
    const wide = Math.max(1, d / 60);
    const froth = d > 90 ? q : r;
    b.light = DAY;
    s.light = o.light;
    // It heaves and spits first.
    if (o.warn > 0) {
      for (let i = 0; i < 6; i++) {
        const f = (t * (0.7 + o.warn) + i * 0.37) % 1;
        const a = i * 2.4;
        const R = 0.2 + 0.75 * ((i * 0.618) % 1);
        const k = Math.sin(f * Math.PI) * (0.2 + 0.4 * o.warn);
        q.reset()
          .move(g.x + Math.cos(a) * R, g.y + k * 0.25, g.z + Math.sin(a) * R)
          .ry(a)
          .box(k, k * 0.7, k, i % 2 ? '#bdeefc' : '#e9fbff');
      }
      const spit = Math.max(0, Math.sin(t * 5.1) * Math.sin(t * 1.7 + 1)) * o.warn * 2.6;
      if (spit > 0.1) {
        for (let i = 0; i < 3; i++)
          q.reset()
            .move(g.x + (i - 1) * 0.2, g.y, g.z + (i % 2) * 0.2)
            .rz((i - 1) * 0.1)
            .up(0.3 - i * 0.05, spit * (1 - i * 0.22), 0.3, i ? '#bdeefc' : '#ffffff');
      }
    }
    if (o.up <= 0) return;
    const h = g.h * o.up;
    const thin = clamp(o.up * 2, 0.3, 1);
    // Water in the middle going up fast, froth round it, and all of it breaking up at the top.
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257 + t * 1.3;
      const R = i ? 0.34 : 0;
      const top = h * [1.02, 0.86, 0.74, 0.93, 0.66][i] * (1 + 0.05 * Math.sin(t * 9 + i * 2));
      s.light = DAY;
      q.reset()
        .move(g.x + Math.cos(a) * R, g.y - 0.2, g.z + Math.sin(a) * R)
        .ry(a)
        .up(
          (i ? 0.5 : 0.8) * thin * wide,
          top,
          (i ? 0.5 : 0.8) * thin * wide,
          i % 2 ? (d > 90 ? '#7fcdea' : '#c4edfb') : '#eefbff',
        );
    }
    const n = 22;
    for (let i = 0; i < n; i++) {
      const f = (i / n + t * 0.9) % 1;
      const y = f * h;
      const R = (0.75 + 0.35 * Math.sin(i * 2.1) + 1.5 * f * f * f) * thin * wide;
      const a = i * 2.4 + t * 2;
      froth
        .reset()
        .move(g.x + Math.cos(a) * 0.4 * (0.5 + f), g.y + y, g.z + Math.sin(a) * 0.4 * (0.5 + f))
        .ry(a)
        .box(R * 1.5, (h / n) * 1.7, R * 1.5, i % 3 ? '#ffffff' : '#cdeffb');
    }
    for (let i = 0; i < 26; i++) {
      const f = (t * (0.55 + 0.02 * (i % 7)) + i * 0.381) % 1;
      const a = i * 2.4;
      const R = (0.5 + 4.4 * f) * thin;
      const y = h + 1.4 + 5 * f * (1 - f) * 2 - 13 * f * f;
      const k = 0.5 * (1.1 - f) * wide;
      q.reset()
        .move(g.x + Math.cos(a) * R, g.y + y, g.z + Math.sin(a) * R)
        .ry(a + t)
        .box(k, k * 1.6, k, i % 3 ? '#ffffff' : '#c4edfb');
    }
    // From far off it is solid white, under a head of steam that leans away on the wind.
    if (d > 90) {
      for (let i = 0; i < 9; i++) {
        const f = (i / 9 + t * 0.12) % 1;
        const k = Math.sin(Math.PI * Math.min(1, f * 1.15 + 0.1)) * (1.5 + 2.6 * f) * wide * thin * 0.8;
        const a = i * 2.4;
        q.reset()
          .move(g.x + f * 9 * thin + Math.cos(a) * wide * 0.5, g.y + h + 1 + f * 5, g.z + Math.sin(a) * wide * 0.5)
          .ry(a + f)
          .rz(a)
          .box(k, k * 0.8, k, i % 3 ? '#ffffff' : '#dcf1f8');
      }
    }
    // Round its foot it comes back down.
    for (let i = 0; i < 12; i++) {
      const f = (t * 1.6 + i * 0.27) % 1;
      const a = i * 0.524;
      const R = 1 + 1.9 * f;
      const k = 0.4 * (1 - f * 0.6);
      r.reset()
        .move(g.x + Math.cos(a) * R, g.y + 1.5 * f * (1 - f) * 2.2, g.z + Math.sin(a) * R)
        .ry(a)
        .box(k, k, k, '#ffffff');
    }
  }

  /**
   * From the field to the frame someone's arms are drawn in, for how `h` holds them, as arena.ts and models.ts fighter
   * turn them.
   */
  function toHips(
    x: number,
    y: number,
    z: number,
    h: { yaw: number; pitch: number; roll: number },
  ): [number, number, number] {
    let c = Math.cos(h.yaw);
    let s = Math.sin(h.yaw);
    let a = x * c - z * s;
    let b = y;
    let e = x * s + z * c;
    c = Math.cos(h.pitch);
    s = Math.sin(h.pitch);
    [b, e] = [b * c + e * s, e * c - b * s];
    c = Math.cos(-h.roll);
    s = Math.sin(-h.roll);
    [a, b] = [a * c + b * s, b * c - a * s];
    return [a / 0.94, (b + 1.25) / 0.94 - 0.67, e / 0.94];
  }
  const yawFor = (id: number) =>
    id === myId && me() ? cam.rotation.y : (view()?.players.find(p => p.id === id)?.p?.[3] ?? 0);

  return {
    view(v) {
      if (!all || v.tick === told) return;
      told = v.tick;
      const m = me();
      for (let i = 0; i < v.riders.length; i += EACH) {
        const [id, kind, n, a, b] = v.riders.slice(i, i + EACH);
        if (id === myId && m) continue;
        const r = rider(id, ON[kind], n, v.tick, a, b);
        r.was = r.is;
        r.is = [v.tick, a, b];
        r.seen = Infinity;
      }
      for (const [id, r] of on) {
        if (!(id === myId && m) && r.seen !== Infinity) {
          on.delete(id);
          ends(id, r);
        } else if (id !== myId) r.seen = time;
      }
    },
    frame(dt, tick, part) {
      const now = world();
      if (now && now !== w) open(now);
      if (!all) return;
      time += dt;
      pixel = (2 * Math.tan((cam.fov * Math.PI) / 360)) / innerHeight;
      // Yours to the tick while you are near something that goes by it, and otherwise the one everyone else is drawn
      // at.
      const m = me();
      const own = m?.rail;
      const to = m?.by ? m.by.t - 1 + part : tick;
      clock =
        own?.on === 'car' || clock < 0 || Math.abs(to - clock) > 40
          ? to
          : clock + dt * 60 + (to - clock - dt * 60) * Math.min(1, dt * 3);
      if (m && own) {
        const back = 1 - part;
        const r = rider(
          myId,
          own.on,
          own.on === 'car' ? own.n * 2 + own.c : own.n,
          tick,
          own.on === 'zip' ? own.u : own.on === 'car' ? own.f : own.t,
          own.on === 'car' ? own.g : 0,
        );
        r.is = r.was = [tick, own.on === 'zip' || own.on === 'car' ? 0 : own.t, 0];
        if (own.on === 'zip') {
          const l = lines.find(l => l.q.n === own.n);
          if (l) {
            r.v = own.v;
            r.a = own.u - ((own.v * TICK) / stretchAt(l.q, own.u)) * back;
            hangs(r, l.q, own.x, own.y, own.z);
          }
        } else if (own.on === 'car') {
          r.a = own.f - own.vf * TICK * back;
          r.b = own.g - own.vg * TICK * back;
        } else {
          r.a = own.t - back;
        }
      } else if (m) {
        const r = on.get(myId);
        if (r) {
          on.delete(myId);
          ends(myId, r);
        }
      }
      for (const [id, r] of on) follow(id, r, dt, tick);
      coaches(dt);
      cannons(dt);
      bouncy(dt);
      waters(dt);
      drift(dt);
      if (own?.on === 'zip' && time > mineLit) {
        mineLit = time + 0.15;
        field.light(m!.x, m!.y + 1.4, m!.z, mineLight);
      }
    },
    seat(id) {
      const r = on.get(id);
      if (!r) return null;
      if (r.on === 'zip') return r;
      const c = r.on === 'car' ? ways[r.n >> 1]?.coaches[r.n & 1].car : undefined;
      if (!c) return null;
      r.x = c.x + c.dx * r.a - c.dz * r.b;
      r.y = c.y;
      r.z = c.z + c.dz * r.a + c.dx * r.b;
      return r;
    },
    hang(id) {
      const r = on.get(id);
      if (!r) return null;
      if (r.on === 'zip') {
        const l = lines.find(l => l.q.n === r.n);
        if (!l) return null;
        const { q } = l;
        const u = clamp(r.a, 0, 1);
        const yaw = yawFor(id);
        const off = turn(yaw - Math.atan2(-q.dx, -q.dz));
        const h = { yaw, pitch: r.pitch * Math.cos(off), roll: r.roll + r.pitch * Math.sin(off) + 0.2 };
        // Their legs up until they are clear of the deck.
        return {
          ...h,
          sit: u * q.l < 2.6,
          grip: toHips(lerp(q.x0, q.x1, u) - r.x, cableAt(q, u) - BAR - r.y - 1.25, lerp(q.z0, q.z1, u) - r.z, h),
        };
      }
      if (r.on === 'barrel') {
        const g = guns.find(g => g.c.n === r.n);
        if (!g || r.a < 14) return null;
        const { d } = g;
        return {
          yaw: Math.atan2(-d.x, -d.z),
          pitch: Math.asin(clamp(d.y, -1, 1)) - Math.PI / 2,
          roll: 0,
          hands: [
            [-0.3, 0.1, -0.2],
            [0.3, 0.1, -0.2],
          ],
        };
      }
      if (r.on !== 'shot') return null;
      // Head first, one fist out in front.
      const g = guns.find(g => g.c.n === r.n);
      const t = r.a * TICK;
      if (!g) return null;
      const { v } = g.c;
      const vy = v.y - 14 * t;
      const el = Math.atan2(vy, Math.hypot(v.x, v.z));
      const roll = still() ? 0 : Math.max(0, 1 - t / 1.4) ** 2 * 12.57;
      return { yaw: Math.atan2(-v.x, -v.z), pitch: el - 1.35, roll, grip: [-0.3, 1.32, -0.1] };
    },
    air: () => (me()?.rail?.on === 'shot' ? { yaw: 0, roll: 0, up: 0.5, back: 5.5 } : null),
    idle: () => me()?.rail?.on === 'barrel',
    draw() {
      if (!all || !solid || !wet) return;
      solid.begin();
      wet.begin();
      for (const l of lines) zip(solid, l);
      for (const [id, r] of on) {
        if (r.on === 'zip') held(solid, id, r);
      }
      for (const way of ways) cable(solid, way);
      for (const g of guns) gun(solid, g);
      for (const p of pads) {
        if (field.inView(p.q.x, p.q.y, p.q.z, 3)) {
          solid.light = p.light;
          const r = solid.rig.reset().move(p.q.x, p.q.y, p.q.z);
          if (p.is === 'raft') raft(r, p.press);
          else if (p.is in SOFT) SOFT[p.is](r, p.press);
          else cap(r, p.is, p.press, p.lean * Math.cos((time - p.at) * 11), p.turn, far(p.q.x, p.q.y, p.q.z) < 40);
        }
      }
      for (const s of spouts) water(wet, solid, s);
      cloud(wet);
      solid.end();
      wet.end();
    },
    ask() {
      const m = me();
      const r = m?.rail;
      if (!m || !w || !all) return null;
      if (r?.on === 'zip') return r.t < 200 ? `${JUMP()} to let go` : null;
      if (r?.on === 'car') {
        const c = ways[r.n]?.coaches[r.c].car;
        return !c
          ? null
          : c.at >= 0
            ? `Off in ${Math.max(1, Math.ceil(c.left))} s`
            : time - ways[r.n].coaches[r.c].left < 6
              ? `${JUMP()} to jump out`
              : null;
      }
      if (r?.on === 'barrel')
        return r.t < AIMED ? `${JUMP()} to climb out` : `${Math.max(1, Math.ceil(((BANG - r.t) * TICK) / 0.45))}…`;
      if (canOpen(w, m)) return `${JUMP()} to open your parachute`;
      if (r) return null;
      for (const s of spouts) {
        if ((m.x - s.g.x) ** 2 + (m.z - s.g.z) ** 2 < 9 && Math.abs(m.y - s.g.y) < 3)
          return s.up > 0
            ? null
            : s.warn > 0
              ? 'Stand on it: here it comes'
              : `It goes off in ${Math.max(1, Math.ceil(-s.since * TICK))} s`;
      }
      for (const way of ways) {
        for (const [i, stop] of way.c.stops.entries()) {
          if ((m.x - stop.x) ** 2 + (m.z - stop.z) ** 2 < 26 && Math.abs(m.y - stop.y) < 2) {
            if (way.coaches.some(o => o.car.at === i)) return null;
            for (let t = 60; t < 60 * 120; t += 30) {
              for (const c of [0, 1] as const) {
                if (carAt(way.c, c, clock + t, spare).at === i)
                  return `The next car is here in ${Math.ceil(t * TICK)} s`;
              }
            }
          }
        }
      }
      return null;
    },
    blocks: (...way) => all && hitCar(all, Math.round(clock), ...way),
  };
};
const spare = newCar();
