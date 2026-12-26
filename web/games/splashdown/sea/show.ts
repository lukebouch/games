// What the browser draws and says of swimmers: how they are held, their bubbles and splashes, their breath and what
// they wear for it.
import { gunModel } from '../screen/guns.ts';
import { BACK, FEET } from '../screen/models.ts';
import { ALIVE, FIRING, RELOADING, gunOf, type PlayerView } from '../fight/messages.ts';
import { sunk } from '../../../engine/world.ts';
import { clamp, lerp } from '../../../kit/math.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { forDevice } from '../../../kit/input/device.ts';
import type { Hang } from '../screen/given.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import type { Show, Spot } from '../parts.ts';
import type { View } from '../protocol.ts';
import { bubbler } from './bubbles.ts';
import { worn, wornFin } from './models.ts';
import { PIECE, bubbles, deep, gasp, heart, plunge, regulator, stroke, surface } from './sounds.ts';
import { seaAt } from './surface.ts';
import { BREATH, FINS, FIN_ON, PACE, TANK_ON } from './swim.ts';

/**
 * Someone in the water as drawn, eased from how they were to how they are, and what is due next: a breath out, a
 * stroke's sound, a fleck of foam.
 */
type Swimmer = {
  /** The last frame they were drawn in. */ seen: number;
  under: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  stroke: number;
  hard: number;
  flat: number;
  follow: number;
  up: number;
  busy: number;
  breath: number;
  foam: number;
  beat: number;
  hang: Hang & {
    swim: { stroke: number; hard: number; flat: number; follow: number };
    hands?: [[number, number, number], [number, number, number]];
  };
  reach: [[number, number, number], [number, number, number]];
};
/** What floats or falls off them: foam and drips. The pool is all there ever is, the oldest used again first. */
type Fleck = {
  kind: 0 | 1;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  s: number;
  at: number;
  life: number;
  top: number;
};
const FOAM = 0;
const DRIP = 1;
const MOST = 200;
const BUBBLES = 220;
/** How far off any of that is drawn, in metres. */
const SEEN = 55;
/**
 * How high over their feet a swimmer turns about, at the top and under water, where they are doubled up in all that can
 * be hit.
 */
const TOP = 1.25;
const UNDER = 0.62;
/**
 * Stretched out they lean this far forward, in radians, under water and at the top, where they also lie this much
 * lower, and treading water this far.
 */
const LAID = 1.38;
const LYING = 1.24;
const SUNK = 0.16;
const TREAD = 0.14;
/** Seconds for which they keep hold of their gun once they have used it. */
const ARMED = 1.1;
/** Seconds after getting out for which they drip. */
const WET = 3;
/** Foam is as bright as the light in it. */
const WHITE = [0.24, 0.26, 0.3, 0.8] as const;
/** Breath under this share of it is running low. */
const LOW = 0.3;
/** Seconds that how to dive is shown for, the first time they swim. */
const TAUGHT = 7;

export const showSwimmers: Show = stage => {
  const { field, myId, me, world, tell, sound, splash, view } = stage;
  const air = bubbler(stage, BUBBLES);
  const all = new Map<number, Swimmer>();
  const dripping = new Map<number, { until: number; due: number }>();
  const flecks: Fleck[] = Array.from({ length: MOST }, () => ({
    kind: 0,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    s: 0,
    at: 1,
    life: 0,
    top: 0,
  }));
  const heights = new Map<number, { y: number; vy: number }>();
  let time = 0;
  let step = 0;
  let count = 0;
  let next = 0;
  let beat = 0;
  let hum = 0;
  let swam = 0;
  let low = false;
  let players = new Map<number, PlayerView>();
  let gear = new Map<number, number>();
  const surfaceAt = (x: number, z: number) => {
    const w = world();
    return w?.deeps ? (seaAt(w, x, z, me()?.tide)?.y ?? null) : null;
  };
  function add(
    kind: Fleck['kind'],
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    s: number,
    life: number,
    top = 0,
  ) {
    const f = flecks[next];
    next = (next + 1) % MOST;
    f.kind = kind;
    f.x = x;
    f.y = y;
    f.z = z;
    f.vx = vx;
    f.vy = vy;
    f.vz = vz;
    f.s = s;
    f.at = 0;
    f.life = life;
    f.top = top;
  }
  const off = (n: number) => (Math.random() - 0.5) * 2 * n;
  const near = (x: number, y: number, z: number) => {
    const c = field.cam.position;
    return Math.hypot(x - c.x, y - c.y, z - c.z) < SEEN;
  };
  function puff(x: number, y: number, z: number, n: number, wide: number, top: number) {
    if (near(x, y, z)) {
      for (let i = 0; i < n; i++)
        air.add(
          x + off(wide),
          y + off(wide),
          z + off(wide),
          off(0.5),
          0.6 + Math.random() * 0.7,
          off(0.5),
          0.045 + Math.random() ** 2 * 0.12,
          top,
        );
    }
  }
  /** Someone else is heard where they are, and you in your own ears. */
  const heard = (id: number, s: Parameters<typeof tell>[0], q: Spot, loud: number) => {
    if (id === myId) tell(s, 0, loud);
    else sound(s, q.x, q.y + 1, q.z, loud * 0.8);
  };

  /** Which are swimming now: you by your own controls, and others by what the server says. */
  function swimming(id: number, v: View): 0 | 1 | 2 {
    const m = id === myId ? me() : null;
    if (m) return !m.swim || m.drive || m.seat || m.rail ? 0 : m.swim.under ? 2 : 1;
    for (let i = 0; i < v.swimmers.length; i += 2) {
      if (v.swimmers[i] === id) return v.swimmers[i + 1] ? 2 : 1;
    }
    return 0;
  }
  function start(p: Spot, under: boolean): Swimmer {
    const reach: Swimmer['reach'] = [
      [0, 0, 0],
      [0, 0, 0],
    ];
    return {
      seen: count,
      under,
      x: p.x,
      y: p.y,
      z: p.z,
      vx: 0,
      vy: 0,
      vz: 0,
      stroke: Math.random() * 6,
      hard: 0,
      flat: 0,
      follow: 0,
      up: under ? UNDER : TOP,
      busy: 0,
      breath: 1 + Math.random(),
      foam: 0,
      beat: 0,
      reach,
      hang: { yaw: 0, pitch: 0, roll: 0, up: TOP, swim: { stroke: 0, hard: 0, flat: 0, follow: 0 } },
    };
  }
  /** Carries one on by a frame, from where they have got to. */
  function carry(id: number, q: Swimmer, p: Spot, under: boolean, dt: number) {
    const k = 1 - Math.exp(-dt * 9);
    const top = surfaceAt(p.x, p.z) ?? p.y + 1.3;
    const pv = players.get(id);
    q.seen = count;
    if (dt > 0) {
      const e = 1 - Math.exp(-dt * 12);
      q.vx += ((p.x - q.x) / dt - q.vx) * e;
      q.vy += ((p.y - q.y) / dt - q.vy) * e;
      q.vz += ((p.z - q.z) / dt - q.vz) * e;
    }
    q.x = p.x;
    q.y = p.y;
    q.z = p.z;
    const yaw = pv?.p?.[3] ?? 0;
    const on = -Math.sin(yaw) * q.vx - Math.cos(yaw) * q.vz;
    const across = Math.hypot(q.vx, q.vz);
    const speed = Math.hypot(q.vx, q.vy, q.vz);
    const fast = clamp(speed / PACE, 0, 1);
    const ahead = under ? on > -0.4 || across < 0.5 : on > across * 0.5;
    const flat = under ? (ahead ? lerp(0.62, 1, fast) : 0.35) : ahead ? clamp((across - 0.7) / 1.6, 0, 1) * 0.92 : 0;
    q.hard += (lerp(under ? 0.22 : 0.3, 1, fast) - q.hard) * k;
    q.flat += (flat - q.flat) * k * 0.7;
    q.follow += ((under ? flat : 0) - q.follow) * k;
    q.up += ((under ? UNDER : TOP) - q.up) * k;
    const pace = lerp(2.6, gear.get(id)! & FIN_ON ? 7.5 : 9, fast) * (speed > FINS * 1.2 ? 1.3 : 1);
    q.stroke += pace * dt;
    if (pv && pv.f & (FIRING | RELOADING)) q.busy = ARMED;
    else q.busy = Math.max(0, q.busy - dt);
    // A gun in both hands, unless they are busy swimming.
    const { hang, reach } = q;
    const free = !q.busy && speed > 0.9;
    const a = q.stroke * 0.5;
    hang.pitch = -lerp(TREAD, under ? LAID : LYING, q.flat);
    hang.up = q.up - (under ? 0 : SUNK * q.flat);
    hang.swim.stroke = q.stroke;
    hang.swim.hard = q.hard;
    hang.swim.flat = q.flat;
    hang.swim.follow = q.follow;
    hang.roll = !under && free ? Math.sin(a) * 0.3 * q.flat : 0;
    if (free) {
      for (const s of [0, 1]) {
        const side = s ? 1 : -1;
        const h = reach[s];
        if (under) {
          const u = Math.max(0, Math.sin(a));
          h[0] = side * (0.16 + 0.56 * u);
          h[1] = 0.82 + 0.4 * Math.cos(a);
          h[2] = -0.24 + 0.1 * u;
        } else {
          const b = a + s * Math.PI;
          h[0] = side * (0.3 + 0.12 * Math.abs(Math.sin(b)));
          h[1] = 0.6 + 0.62 * Math.cos(b);
          h[2] = -0.08 - 0.42 * Math.sin(b);
        }
      }
    }
    hang.hands = free ? reach : undefined;
    // Each stroke is heard, and at the top it throws up a little water.
    q.beat -= dt * 0.5 * pace;
    if (q.beat < 0) {
      q.beat += Math.PI;
      if (fast > 0.45) {
        heard(id, stroke(under), p, 0.5);
        if (!under && near(p.x, p.y, p.z)) field.ripples.add(p.x, p.z, 0.26);
      }
    }
    if (under) {
      q.breath -= dt;
      // Out past one ear or the other and up behind them, clear of their own sight.
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const e = q.beat > 1.5 ? 0.42 : -0.42;
      const fx = p.x + c * e + s * 0.25;
      const fz = p.z - s * e + c * 0.25;
      if (q.breath < 0) {
        const tanked = !!(gear.get(id)! & TANK_ON);
        q.breath = tanked ? 3.4 : 2.6 + Math.random() * 1.6;
        puff(fx, p.y + 0.85, fz, tanked ? 9 : 5, 0.1, top);
        heard(id, tanked ? regulator : bubbles, p, tanked ? 0.5 : 0.35);
      }
      // More of them the faster they go: a whole trail behind a dive from high up.
      if (speed > 2 && Math.random() < dt * speed * speed * 0.35)
        puff(p.x - q.vx * 0.12, p.y + 0.55 - q.vy * 0.12, p.z - q.vz * 0.12, speed > 7 ? 2 : 1, 0.26, top);
    } else if (across > 0.8 && !still() && near(p.x, top, p.z)) {
      // Foam behind them, wider the faster they go.
      q.foam -= dt * across;
      if (q.foam < 0) {
        q.foam += 0.2;
        const b = 0.75 * q.flat;
        add(
          FOAM,
          p.x - (q.vx / across) * b + off(0.22),
          top + 0.015,
          p.z - (q.vz / across) * b + off(0.22),
          (q.vz / across) * off(0.35),
          0,
          (-q.vx / across) * off(0.35),
          0.07 + Math.random() * 0.09,
          0.9 + Math.random() * 0.7,
        );
        if (Math.random() < 0.3)
          add(
            DRIP,
            p.x - (q.vx / across) * b + off(0.15),
            top + 0.06,
            p.z - (q.vz / across) * b + off(0.15),
            off(0.7),
            1.4 + Math.random() * 1.3,
            off(0.7),
            0.05 + Math.random() * 0.05,
            0.7,
            top,
          );
      }
    }
  }
  /** Into the water, or under it, or back up out of it. */
  function changed(id: number, p: Spot, was: Swimmer | undefined, under: boolean, vy: number) {
    const top = surfaceAt(p.x, p.z);
    if (top === null) return;
    if (!was) {
      const hard = clamp(-vy / 16, 0.15, 1);
      splash(p.x, top, p.z, 0.35 + hard * 0.75);
      heard(id, plunge(hard), p, 0.55 + 0.45 * hard);
      puff(p.x, top - 0.7, p.z, Math.round(6 + 22 * hard), 0.35 + 0.3 * hard, top);
    } else if (under) {
      splash(p.x, top, p.z, 0.3);
      puff(p.x, p.y + 0.9, p.z, 7, 0.25, top);
    } else {
      splash(p.x, top, p.z, 0.28);
      heard(id, id === myId && (me()?.breath ?? BREATH) < BREATH * 0.5 ? gasp : surface, p, 0.6);
    }
  }
  function mine(dt: number) {
    const m = me();
    const w = world();
    const c = field.cam.position;
    hum -= dt;
    if (w && hum <= 0 && sunk(w, c.x, c.y, c.z)) {
      hum = PIECE / 2;
      tell(deep, 0, 0.7);
    }
    if (m?.swim && !m.swim.under) swam += dt;
    else if (m?.swim) swam = Math.max(swam, TAUGHT);
    const left = (m?.breath ?? BREATH) / BREATH;
    low = !!m?.swim?.under && left < LOW;
    if (low && (beat -= dt) <= 0) {
      beat = lerp(0.5, 1.25, Math.max(0, left) / LOW);
      tell(heart(1 - Math.max(0, left) / LOW), 0, 1);
    }
  }
  function drawn(r: Rig, dt: number) {
    const c = field.cam.position;
    for (const f of flecks) {
      if (f.at >= f.life) continue;
      f.at += dt;
      if (f.kind === DRIP) f.vy -= 11 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.z += f.vz * dt;
      // Drips are lost in the water.
      if (f.kind === DRIP && f.vy < 0 && f.y < f.top) {
        f.at = f.life;
        continue;
      }
      if (!field.inView(f.x, f.y, f.z, 0.3)) continue;
      // None right in front of anyone's eyes.
      const u = f.at / f.life;
      const near = clamp((Math.hypot(f.x - c.x, f.y - c.y, f.z - c.z) - 0.4) / 0.8, 0, 1);
      if (!near) continue;
      r.reset().move(f.x, f.y, f.z);
      if (f.kind === FOAM) {
        const s = near * f.s * (1 + u * 1.6) * Math.min(1, (1 - u) * 2.4);
        r.ry(f.s * 60).box(s, 0.025, s * 0.7, '#f4fdff');
      } else {
        r.box(f.s * near, f.s * 1.5 * near, f.s * near, '#d6faff');
      }
    }
  }
  return {
    view(v) {
      players = new Map(v.players.map(p => [p.id, p]));
      gear = new Map();
      for (let i = 0; i < v.divers.length; i += 2) gear.set(v.divers[i], v.divers[i + 1]);
    },
    frame(dt) {
      time += dt;
      step = dt;
      count++;
    },
    hang(id) {
      const q = all.get(id);
      return q && q.seen >= count - 1 ? q.hang : null;
    },
    // The tank, or their gun while both hands swim.
    back(id) {
      const q = all.get(id);
      return !!((gear.get(id) ?? 0) & TANK_ON) || (!!q?.hang.hands && q.seen >= count - 1);
    },
    wear(id, r) {
      const g = gear.get(id) ?? 0;
      const q = all.get(id);
      const pv = players.get(id);
      if (g & TANK_ON) {
        r.m.set(BACK);
        worn(r);
      }
      if (g & FIN_ON) {
        for (const f of FEET) {
          r.m.set(f);
          wornFin(r);
        }
      }
      // Their gun is slung while both hands swim.
      if (q?.hang.hands && q.seen >= count - 1 && pv) {
        r.m.set(BACK);
        r.move(0.08, -0.08, g & TANK_ON ? 0.27 : 0.08)
          .rz(0.6)
          .rx(-Math.PI / 2)
          .scale(0.62);
        gunModel(r, gunOf(pv.f), '#f4ecd6');
      }
    },
    draw(_now, _light, at) {
      const v = view();
      const w = world();
      if (!v || !w?.deeps) return;
      for (const { id, f } of v.players) {
        const p = f & ALIVE ? at(id) : undefined;
        const how = p ? swimming(id, v) : 0;
        const q = all.get(id);
        let fall = heights.get(id);
        if (!fall) heights.set(id, (fall = { y: p?.y ?? 0, vy: 0 }));
        if (p && step > 0) {
          if (!how) fall.vy += (clamp((p.y - fall.y) / step, -30, 30) - fall.vy) * 0.4;
          fall.y = p.y;
        }
        if (!p || !how) {
          if (q) {
            all.delete(id);
            if (p && q.seen >= count - 1) dripping.set(id, { until: time + WET, due: 0 });
          }
          const d = dripping.get(id);
          if (!d || !p || time > d.until) dripping.delete(id);
          else if ((d.due -= step) < 0 && near(p.x, p.y, p.z)) {
            d.due = lerp(0.2, 0.03, (d.until - time) / WET);
            add(
              DRIP,
              p.x + off(0.3),
              p.y + 0.4 + Math.random() * 1.2,
              p.z + off(0.3),
              off(0.2),
              0,
              off(0.2),
              0.03 + Math.random() * 0.035,
              0.55,
              p.y + 0.02,
            );
          }
          continue;
        }
        const under = how === 2;
        let n = q;
        if (!n) {
          all.set(id, (n = start(p, under)));
          dripping.delete(id);
        }
        if (!q || q.under !== under) changed(id, p, q, under, fall.vy);
        n.under = under;
        carry(id, n, p, under, step);
      }
      field.things.light = WHITE;
      drawn(field.things.rig, step);
      air.draw(step);
      mine(step);
    },
    blocks(ox, oy, oz, dx, dy, dz) {
      // Nothing stops them, but paint is seen to go in and come out.
      if (!dy) return null;
      const y = surfaceAt(ox, oz);
      if (y !== null && (oy - y) * (oy + dy - y) < 0) {
        const f = (y - oy) / dy;
        splash(ox + dx * f, y, oz + dz * f, 0.24);
      }
      return null;
    },
    worn() {
      const m = me();
      return [m?.scuba && 'Scuba tank', m?.fins && 'Fins'].filter(s => typeof s === 'string');
    },
    meters() {
      const m = me();
      return m?.breath === undefined || (!m.swim && m.breath > BREATH * 0.9)
        ? []
        : [
            {
              label: 'Breath',
              n: Math.round((Math.max(0, m.breath) / BREATH) * 50) / 50,
              c: '#6fdcff',
              low: m.breath < BREATH * LOW,
            },
          ];
    },
    warn: () =>
      low
        ? forDevice({
            keys: 'Nearly out of breath: Space to come up',
            pad: 'Nearly out of breath: A to come up',
            touch: 'Nearly out of breath: hold Jump to come up',
          })
        : null,
    ask() {
      return me()?.swim && swam < TAUGHT
        ? forDevice({
            keys: 'Look down and swim, or hold C, to dive',
            pad: 'Look down and swim, or hold B, to dive',
            touch: 'Look down and swim, or hold Crouch, to dive',
          })
        : null;
    },
  };
};
