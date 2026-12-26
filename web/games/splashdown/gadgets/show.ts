// What the browser draws and says of the jetpack and the hook: flames, smoke, the rope, how people are held by them,
// and what they wear.
import { BACK } from '../screen/models.ts';
import { ALIVE } from '../fight/messages.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { angle, clamp, lerp } from '../../../kit/math.ts';
import type { Hang } from '../screen/given.ts';
import type { Frame, Rig } from '../../../kit/three/rig.ts';
import { bubbler } from '../sea/bubbles.ts';
import { seaAt } from '../sea/surface.ts';
import type { Show, Spot } from '../parts.ts';
import type { View } from '../protocol.ts';
import { ROPE, flames, grapnel, wornHook, wornJets, wornKey } from './models.ts';
import { PIECE, WIND, boil, caught, ignite, loosed, roar, splutter, thrown, wind } from './sounds.ts';
import { FUEL, pulled } from './step.ts';
import { HOOK_ON, JETS_ON, KEY_ON, LINE, held } from './tools.ts';
import { TANK_ON } from '../sea/swim.ts';

/** Someone using one of them, as drawn: eased from how they were to how they are. */
type User = {
  /** The last frame they used it in, and that their back and hand were drawn in. */ seen: number;
  drawn: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  /** How hard it burns, 0 to 1, and when more of its noise and smoke is due. */ jet: boolean;
  k: number;
  hum: number;
  smoke: number;
  /** Whether their hook is out and has caught, where its end is, and for how long it has been. */ line: boolean;
  on: boolean;
  ex: number;
  ey: number;
  ez: number;
  out: number;
  reel: number;
  /** Where the middle of their back is, and their hand. */ back: Frame;
  hand: Spot;
  hang: Hang;
};
/** A puff of smoke. The pool is all there ever is, the oldest used again first. */
type Puff = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  s: number;
  at: number;
  life: number;
};
const MOST = 170;
const BUBBLES = 160;
/** How far off any of it is drawn, in metres, and how far off only the flames and the rope are. */
const SEEN = 70;
const FAR = 170;
/** Where their left hand has hold of the rope, with their gun in the other. */
const GRIP = [-0.14, 1.3, -0.16] as const;
/** Flames light themselves. */
const FIRE = [1.5, 1.35, 1.1, 1] as const;
/** Into how many pieces the rope is drawn while it flies. */
const PIECES = 9;
/** Where the rope leaves your own hand, from your eye, out of the corner of it: right, up and ahead. */
const MINE = [-0.72, -0.5, 0.5] as const;

export const showGadgets: Show = stage => {
  const { field, myId, me, world, tell, sound, burst, view } = stage;
  const air = bubbler(stage, BUBBLES);
  const all = new Map<number, User>();
  const puffs: Puff[] = Array.from({ length: MOST }, () => ({
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    s: 0,
    at: 1,
    life: 0,
  }));
  const kit = new Map<number, number>();
  const tanks = new Set<number>();
  const jetting = new Set<number>();
  const lines = new Map<number, number>();
  let time = 0;
  let step = 0;
  let count = 0;
  let next = 0;
  let within = 0;
  let spent = false;
  const off = (n: number) => (Math.random() - 0.5) * 2 * n;
  function start(p: Spot, yaw: number): User {
    return {
      seen: count,
      drawn: -1,
      x: p.x,
      y: p.y,
      z: p.z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw,
      jet: false,
      k: 0,
      hum: 0,
      smoke: 0,
      line: false,
      on: false,
      ex: p.x,
      ey: p.y + 1.4,
      ez: p.z,
      out: 0,
      reel: 0,
      back: new Float64Array(12),
      hand: { x: p.x, y: p.y + 1.4, z: p.z },
      hang: { yaw, pitch: 0, roll: 0, aims: true },
    };
  }
  const heard = (id: number, s: Parameters<typeof tell>[0], q: Spot, loud: number, goes = false) => {
    if (id === myId) tell(s, 0, loud * 0.6);
    else sound(s, q.x, q.y + 1, q.z, loud, goes ? { follow: () => q } : undefined);
  };
  const topOver = (x: number, y: number, z: number) => {
    const w = world();
    const s = w?.deeps ? seaAt(w, x, z, me()?.tide) : null;
    return s && y < s.y ? s.y : null;
  };

  /** How they lean while a jetpack carries them, and how they hang from a rope. */
  function hold(q: User, dt: number) {
    const k = 1 - Math.exp(-dt * 10);
    const { hang } = q;
    const s = Math.sin(q.yaw);
    const c = Math.cos(q.yaw);
    if (q.line && q.on) {
      // Drawn out along the rope, one arm ahead of them.
      const dx = q.ex - q.x;
      const dy = q.ey - q.y - 1.25;
      const dz = q.ez - q.z;
      const flat = Math.hypot(dx, dz);
      const to = flat > 0.6 ? Math.atan2(-dx, -dz) : q.yaw;
      const up = Math.atan2(flat, Math.max(0.2, dy + 1.5));
      hang.yaw = angle(hang.yaw + angle(to - hang.yaw) * k);
      hang.pitch += (-clamp(up, 0, 1.2) * 0.85 - hang.pitch) * k;
      hang.roll += (0 - hang.roll) * k;
      hang.grip = GRIP;
    } else {
      const on = -s * q.vx - c * q.vz;
      const over = c * q.vx - s * q.vz;
      hang.yaw = q.yaw;
      hang.pitch += (-clamp(on / 13, -0.6, 1) * 0.5 - hang.pitch) * k;
      hang.roll += (clamp(over / 13, -1, 1) * 0.3 - hang.roll) * k;
      hang.grip = undefined;
    }
  }
  function burning(id: number, q: User, p: Spot, dt: number, left: number) {
    const top = topOver(p.x, p.y + 0.6, p.z);
    const wet = top !== null;
    const c = field.cam.position;
    const d = Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z);
    q.hum -= dt;
    if (q.hum <= 0) {
      q.hum = PIECE / 2;
      heard(id, wet ? boil : roar(left), q, wet ? 0.7 : 1.1, true);
    }
    q.smoke -= dt * (still() ? 0.25 : 1);
    if (q.smoke > 0 || d > SEEN) return;
    q.smoke = 0.028;
    const m = q.back;
    const seen = q.drawn === count;
    for (const s of [-1, 1]) {
      // From under each nozzle, or thereabouts while they aren't drawn.
      const a = s * 0.2;
      const x = seen ? m[9] + m[0] * a - m[3] * 0.75 + m[6] * 0.13 : p.x + off(0.2);
      const y = seen ? m[10] + m[1] * a - m[4] * 0.75 + m[7] * 0.13 : p.y + 0.1;
      const z = seen ? m[11] + m[2] * a - m[5] * 0.75 + m[8] * 0.13 : p.z + off(0.2);
      if (top !== null) {
        air.add(x, y, z, q.vx * 0.3 + off(0.9), -1.5, q.vz * 0.3 + off(0.9), 0.07 + Math.random() * 0.16, top);
        continue;
      }
      const f = puffs[next];
      next = (next + 1) % MOST;
      f.x = x;
      f.y = y;
      f.z = z;
      f.at = 0;
      f.vx = q.vx * 0.35 + off(0.7);
      f.vy = q.vy * 0.3 - 3.2 + off(0.6);
      f.vz = q.vz * 0.35 + off(0.7);
      f.s = 0.1 + Math.random() * 0.08;
      f.life = 0.7 + Math.random() * 0.6;
    }
  }
  /** The rope's end, eased to where the server last had it, or where your own hook has got to. */
  function reaching(id: number, q: User, v: View, dt: number) {
    const m = id === myId ? me() : null;
    const l = m?.line;
    const i = lines.get(id) ?? -1;
    const was = q.line;
    const held = q.on;
    if (m ? !l : i < 0) {
      if (was) {
        q.line = q.on = false;
        heard(id, loosed, q, 0.5);
      }
      return;
    }
    let x, y, z, on;
    if (m && l) {
      const f = clamp((l.t - 1 + within) / l.n, 0, 1);
      const back = l.on || l.t <= l.n ? 1 : clamp(1 - (l.t - 1 + within - l.n) / 15, 0, 1);
      const k = f * back;
      on = pulled(m);
      x = lerp(q.hand.x, l.x, k);
      y = lerp(q.hand.y, l.y, k);
      z = lerp(q.hand.z, l.z, k);
    } else {
      on = v.lines[i + 4] === 1;
      const k = !was || (on && !held) ? 1 : 1 - Math.exp(-dt * 26);
      x = lerp(q.ex, v.lines[i + 1], k);
      y = lerp(q.ey, v.lines[i + 2], k);
      z = lerp(q.ez, v.lines[i + 3], k);
    }
    if (!was) {
      q.out = 0;
      q.on = false;
      heard(id, thrown, q, 0.7);
    }
    q.line = true;
    q.out += dt;
    q.ex = x;
    q.ey = y;
    q.ez = z;
    if (on && !held) {
      if (id === myId) tell(caught, 0, clamp(1.1 - Math.hypot(x - q.x, z - q.z) / 60, 0.45, 1));
      else sound(caught, x, y, z, 1);
      const d = Math.hypot(q.x - x, q.y + 1 - y, q.z - z) || 1;
      burst([x, y, z], [(q.x - x) / d, 0.6, (q.z - z) / d], '#ffe9a8', 7, 0.5, false);
      q.reel = 0;
    }
    q.on = on;
    if (on && (q.reel -= dt) <= 0) {
      q.reel = WIND * 0.85;
      heard(id, wind, q, 0.4, true);
    }
  }
  function rope(r: Rig, q: User, id: number) {
    const { hand } = q;
    const dx = q.ex - hand.x;
    const dy = q.ey - hand.y;
    const dz = q.ez - hand.z;
    const d = Math.hypot(dx, dy, dz);
    if (d < 0.15) return;
    // Loose while it flies, in a wave that dies down as it pulls tight.
    const slack = still() ? 0 : (q.on ? Math.max(0, 0.35 - q.out * 0.6) : 0.35) * Math.min(1, d / 6);
    const own = id === myId && q.drawn < count;
    const n = own || slack > 0.01 ? PIECES : 1;
    const sx = dz / d;
    const sz = -dx / d;
    let ax = hand.x;
    let ay = hand.y;
    let az = hand.z;
    for (let i = 1; i <= n; i++) {
      // Your own starts right by your eye, so it is thinnest there, in short pieces that grow.
      const f = own ? (i / n) ** 2 : i / n;
      const w = Math.sin(f * 11 - time * 34) * slack * Math.sin(f * Math.PI);
      const bx = hand.x + dx * f + sx * w;
      const by = hand.y + dy * f + Math.cos(f * 9 - time * 29) * slack * 0.6 * Math.sin(f * Math.PI);
      const bz = hand.z + dz * f + sz * w;
      r.reset().limb(ax, ay, az, bx, by, bz, own ? clamp(0.008 + d * f * 0.006, 0.01, 0.045) : 0.045, ROPE);
      ax = bx;
      ay = by;
      az = bz;
    }
    const near = Math.min(d, 0.4) / d;
    grapnel(
      r
        .reset()
        .move(q.ex - dx * near, q.ey - dy * near, q.ez - dz * near)
        .ry(Math.atan2(-dx, -dz))
        .rx(Math.atan2(dy, Math.hypot(dx, dz)))
        .rz(q.on ? 0 : time * 14)
        .scale(1.15),
    );
  }
  function smoke(r: Rig, dt: number) {
    const c = field.cam.position;
    for (const f of puffs) {
      if (f.at >= f.life) continue;
      f.at += dt;
      const e = Math.min(1, dt * 2.6);
      f.vx -= f.vx * e;
      f.vz -= f.vz * e;
      f.vy += (0.5 - f.vy) * e;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.z += f.vz * dt;
      if (!field.inView(f.x, f.y, f.z, 0.5)) continue;
      const u = f.at / f.life;
      const d = Math.hypot(f.x - c.x, f.y - c.y, f.z - c.z);
      const s = f.s * (1 + u * 3.2) * Math.min(1, (1 - u) * 2.2) * clamp((d - 0.7) / 1.5, 0, 1);
      if (s < 0.004) continue;
      r.reset()
        .move(f.x, f.y, f.z)
        .ry(f.s * 70 + u)
        .rx(f.s * 40)
        .box(s, s, s, u < 0.12 ? '#ffb052' : u < 0.3 ? '#efe6da' : '#dcd8d2');
    }
  }
  return {
    view(v) {
      kit.clear();
      tanks.clear();
      jetting.clear();
      lines.clear();
      for (let i = 0; i < v.kit.length; i += 2) kit.set(v.kit[i], v.kit[i + 1]);
      for (let i = 0; i < v.divers.length; i += 2) {
        if (v.divers[i + 1] & TANK_ON) tanks.add(v.divers[i]);
      }
      for (const id of v.jetting) jetting.add(id);
      for (let i = 0; i < v.lines.length; i += LINE) lines.set(v.lines[i], i);
    },
    frame(dt, _tick, part) {
      time += dt;
      step = dt;
      count++;
      within = part;
    },
    hang(id) {
      const q = all.get(id);
      return q && q.seen >= count - 1 && (q.jet || (q.line && q.on)) ? q.hang : null;
    },
    back: id => !!((kit.get(id) ?? 0) & JETS_ON),
    wear(id, r) {
      const g = kit.get(id) ?? 0;
      const q = all.get(id);
      const tanked = tanks.has(id);
      if (!g && !q) return;
      if (g & JETS_ON) {
        r.m.set(BACK);
        wornJets(r, tanked);
      }
      if (g & HOOK_ON) {
        r.m.set(BACK);
        wornHook(r, !!q?.line);
      }
      if (g & KEY_ON) {
        r.m.set(BACK);
        wornKey(r, still() ? 0 : time + id);
      }
      if (!q) return;
      q.back.set(BACK);
      q.drawn = count;
      // Their left hand, up on the rope, or at their side while it flies.
      const m = BACK;
      const [x, y, z] = q.hang.grip && q.on ? [GRIP[0], GRIP[1] - 0.34, GRIP[2] - 0.2] : [-0.34, 0.12, -0.45];
      q.hand.x = m[9] + m[0] * x + m[3] * y + m[6] * z;
      q.hand.y = m[10] + m[1] * x + m[4] * y + m[7] * z;
      q.hand.z = m[11] + m[2] * x + m[5] * y + m[8] * z;
    },
    draw(_now, light, at) {
      const v = view();
      const c = field.cam.position;
      const things = field.things;
      const r = things.rig;
      if (!v) return;
      const over = v.phase === 'over';
      const m = me();
      for (const { id, f, p: told } of v.players) {
        const p = f & ALIVE && !over ? at(id) : undefined;
        const mine = id === myId && !!m;
        const away = mine && !!(m.drive || m.seat || held(m));
        const jet = !!p && !away && (mine ? !!m.jet : jetting.has(id));
        const line = !!p && !away && (mine ? !!m.line : lines.has(id));
        let q = all.get(id);
        if (!p || (!jet && !line && !q)) {
          if (q) all.delete(id);
          continue;
        }
        const yaw = mine ? field.cam.rotation.y : (told?.[3] ?? 0);
        if (!q) all.set(id, (q = start(p, yaw)));
        if (jet || line) q.seen = count;
        if (step > 0) {
          const e = 1 - Math.exp(-step * 14);
          q.vx += (clamp((p.x - q.x) / step, -40, 40) - q.vx) * e;
          q.vy += (clamp((p.y - q.y) / step, -40, 40) - q.vy) * e;
          q.vz += (clamp((p.z - q.z) / step, -40, 40) - q.vz) * e;
        }
        q.x = p.x;
        q.y = p.y;
        q.z = p.z;
        q.yaw = mine ? yaw : angle(q.yaw + angle(yaw - q.yaw) * (1 - Math.exp(-step * 18)));
        if (q.drawn < count) {
          // Your own hand is only at the edge of your sight, and anyone else's about where it would be.
          if (mine) {
            const { x: px, y: ry } = field.cam.rotation;
            const cp = Math.cos(px);
            const sp = Math.sin(px);
            const cy = Math.cos(ry);
            const sy = Math.sin(ry);
            const [a, b, g] = MINE;
            q.hand.x = c.x + cy * a + sy * sp * b - sy * cp * g;
            q.hand.y = c.y + cp * b + sp * g;
            q.hand.z = c.z - sy * a + cy * sp * b - cy * cp * g;
          } else {
            q.hand.x = p.x;
            q.hand.y = p.y + 1.4;
            q.hand.z = p.z;
          }
        }
        if (jet && !q.jet) {
          heard(id, ignite, q, 1);
          q.hum = 0;
        } else if (!jet && q.jet && mine && !m.fuel && m.fuel !== undefined) tell(splutter, 0, 0.6);
        q.jet = jet;
        q.k += ((jet ? 1 : 0) - q.k) * (1 - Math.exp(-step * (jet ? 22 : 14)));
        if (jet) burning(id, q, p, step, mine ? (m.fuel ?? FUEL) / FUEL : 0.6);
        reaching(id, q, v, step);
        hold(q, step);
        const d = Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z);
        if (q.k > 0.03 && q.drawn === count && d < FAR) {
          things.light = FIRE;
          r.reset();
          r.m.set(q.back);
          flames(r, tanks.has(id), q.k, still() ? 0 : time + id);
        }
        things.light = light;
        if (q.line && d < FAR) rope(r, q, id);
        if (q.seen < count && q.k < 0.02) all.delete(id);
      }
      things.light = light;
      smoke(r, step);
      air.draw(step);
      if (m) spent = m.fuel === 0 || (spent && (m.fuel ?? FUEL) < FUEL * 0.2);
    },
    worn() {
      const m = me();
      return [m?.jets && 'Jetpack', m?.hook && 'Grappling hook'].filter(s => typeof s === 'string');
    },
    meters() {
      const m = me();
      return !m?.jets || m.fuel === undefined
        ? []
        : [
            {
              label: 'Fuel',
              n: Math.round((m.fuel / FUEL) * 50) / 50,
              c: '#ffb52e',
              low: spent || m.fuel < FUEL * 0.2,
            },
          ];
    },
    gadget() {
      const m = me();
      return m?.hook && !m.drive && !m.seat && !held(m) ? 'Hook' : null;
    },
  };
};
